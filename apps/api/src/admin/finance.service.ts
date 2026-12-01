import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { routes } from '@fixli/shared';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { NotificationService } from '../notifications/notifications.service';
import { LedgerService } from '../money/ledger.service';
import { CountryConfigService } from '../money/country-config.service';
import { MilestonesService } from '../projects/milestones.service';
import { ChargebackDecisionDto, ChargebackDto, ChargebackQuery, PayoutDto, PayoutQuery, RefundDto, RefundQuery } from './dto/finance.dto';

const TAKE = 50;
const paged = <T extends { id: string }>(rows: T[]) => ({ items: rows.slice(0, TAKE), nextCursor: rows.length > TAKE ? rows[TAKE - 1].id : null });
const cursorArgs = (cursor?: string) => ({ orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }], take: TAKE + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
const PAYMENT = { select: { id: true, amount: true, status: true, milestone: { select: { title: true, project: { select: { title: true, customer: { select: { name: true } } } } } } } };

/** Money leaving Fixli or taken back from it: payouts, refunds and chargebacks. All audited. */
@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationService,
    private readonly ledger: LedgerService,
    private readonly countries: CountryConfigService,
    private readonly milestones: MilestonesService,
  ) {}

  // ── payouts ────────────────────────────────────────────────
  async payouts(q: PayoutQuery) {
    const rows = await this.prisma.payout.findMany({ where: q.status ? { status: q.status } : {}, include: { worker: { select: { user: { select: { name: true } } } } }, ...cursorArgs(q.cursor) });
    return paged(rows.map(({ idempotencyKey, ...r }) => r));
  }

  /** Record money Fixli sent to a professional it owed. Never more than is owed, once per click. */
  async recordPayout(workerId: string, staffId: string, dto: PayoutDto) {
    const country = await this.countries.forWorker(workerId);
    if (!country.settlementRails.some((r) => r.id === dto.rail)) throw new BadRequestException({ code: 'UNKNOWN_RAIL', message: 'Choose one of the configured payment methods.' });
    const key = `payout:${dto.idempotencyKey}`;
    const out = await this.prisma.$transaction(async (tx) => {
      // Lock first: two staff paying the same professional see each other's payment.
      const [w] = await tx.$queryRaw<{ ledgerBalance: number }[]>`SELECT "ledgerBalance" FROM "Worker" WHERE id = ${workerId} FOR UPDATE`;
      if (!w) throw new NotFoundException('Worker not found');
      const seen = await tx.payout.findUnique({ where: { idempotencyKey: key } });
      if (seen) return { payout: seen, duplicate: true };
      if (dto.amount > -w.ledgerBalance) throw new ConflictException({ code: 'PAYOUT_ABOVE_OWED', message: 'That is more than Fixli owes this professional.' });
      const payout = await tx.payout.create({
        data: { workerId, amount: dto.amount, currency: country.currency, rail: dto.rail, reference: dto.reference.trim(), note: dto.note?.trim() || null, idempotencyKey: key, createdById: staffId },
      });
      await this.ledger.post(tx, { workerId, type: 'PAYOUT', amount: dto.amount, currency: country.currency, idempotencyKey: `payout:${payout.id}`, createdById: staffId, note: `${dto.rail} ${dto.reference.trim()}` });
      return { payout, duplicate: false };
    });
    const { idempotencyKey, ...payout } = out.payout;
    if (!out.duplicate) {
      await this.audit.record({ actorId: staffId, action: 'payout.recorded', entityType: 'Payout', entityId: payout.id, after: { workerId, amount: dto.amount, rail: dto.rail, reference: payout.reference } });
      await this.tell('payout.sent', workerId, payout);
    }
    return payout;
  }

  /** The transfer bounced: Fixli owes the money again. */
  async failPayout(id: string, staffId: string, reason: string) {
    const out = await this.prisma.$transaction(async (tx) => {
      const r = await tx.payout.updateMany({ where: { id, status: 'RECORDED' }, data: { status: 'FAILED', failReason: reason.trim(), failedById: staffId, failedAt: new Date() } });
      const p = await tx.payout.findUnique({ where: { id } });
      if (!p) throw new NotFoundException('Payout not found');
      if (!r.count) throw new ConflictException({ code: 'PAYOUT_ALREADY_FAILED', message: 'This payout is already marked as failed.' });
      const posted = await this.ledger.post(tx, { workerId: p.workerId, type: 'PAYOUT_REVERSAL', amount: -p.amount, currency: p.currency, idempotencyKey: `payout-reversal:${p.id}`, createdById: staffId, note: reason.trim() });
      return { p, becameBlocked: posted.becameBlocked };
    });
    await this.audit.record({ actorId: staffId, action: 'payout.failed', entityType: 'Payout', entityId: id, before: { status: 'RECORDED' }, after: { status: 'FAILED', reason } });
    await this.tell('payout.failed', out.p.workerId, out.p);
    return { id, status: 'FAILED' };
  }

  private tell(type: 'payout.sent' | 'payout.failed', workerId: string, p: { id: string; amount: number; currency: string }) {
    return this.notifications.notify({ type, userIds: [workerId], eventKey: `${type}:${p.id}`, params: { price: { minor: p.amount, currency: p.currency } }, data: { url: routes.workerEarnings() } });
  }

  // ── refunds ────────────────────────────────────────────────
  async refunds(q: RefundQuery) {
    const rows = await this.prisma.refund.findMany({ where: q.status ? { status: q.status } : {}, include: { projectPayment: PAYMENT }, ...cursorArgs(q.cursor) });
    return paged(rows.map(({ idempotencyKey, ...r }) => r));
  }

  async refund(paymentId: string, staffId: string, dto: RefundDto) {
    const out = await this.milestones.staffRefund(paymentId, staffId, dto);
    if (!('duplicate' in out)) {
      await this.audit.record({ actorId: staffId, action: 'payment.refunded_by_staff', entityType: 'ProjectPayment', entityId: paymentId, after: { amount: dto.amount, reason: dto.reason, refundId: out.refundId, status: out.status } });
    }
    return out;
  }

  // ── chargebacks ────────────────────────────────────────────
  async chargebacks(q: ChargebackQuery) {
    const rows = await this.prisma.chargeback.findMany({ where: q.status ? { status: q.status } : {}, include: { projectPayment: PAYMENT }, ...cursorArgs(q.cursor) });
    return paged(rows);
  }

  async logChargeback(paymentId: string, staffId: string, dto: ChargebackDto) {
    const c = await this.prisma.$transaction(async (tx) => {
      // Lock the payment: two people logging the same chargeback can't both pass the check.
      await tx.$queryRaw`SELECT id FROM "ProjectPayment" WHERE id = ${paymentId} FOR UPDATE`;
      const p = await tx.projectPayment.findUnique({ where: { id: paymentId }, include: { chargebacks: { where: { status: 'OPEN' }, select: { id: true } } } });
      if (!p) throw new NotFoundException('Payment not found');
      if (p.method !== 'CARD' || (p.status !== 'HELD' && p.status !== 'RELEASED')) throw new ConflictException({ code: 'NOT_A_CARD_PAYMENT', message: 'Only a held or released card payment can be charged back.' });
      if (p.chargebacks.length) throw new ConflictException({ code: 'CHARGEBACK_OPEN', message: 'A chargeback is already open for this payment.' });
      if (dto.amount > p.amount - p.refundedAmount) throw new ConflictException({ code: 'CHARGEBACK_TOO_HIGH', message: 'That is more than is left of this payment.' });
      return tx.chargeback.create({ data: { projectPaymentId: p.id, amount: dto.amount, currency: p.currency, reason: dto.reason.trim(), evidence: dto.evidence?.trim() || null, createdById: staffId } });
    });
    await this.audit.record({ actorId: staffId, action: 'chargeback.logged', entityType: 'Chargeback', entityId: c.id, after: { paymentId, amount: dto.amount, reason: dto.reason } });
    return c;
  }

  /**
   * WON: nothing moves. LOST: money still held is gone (less is released, or the stage is
   * cancelled); money already released is charged to the professional only if Finance says so.
   */
  async decideChargeback(id: string, staffId: string, dto: ChargebackDecisionDto) {
    const out = await this.prisma.$transaction(async (tx) => {
      const c = await tx.chargeback.findUnique({ where: { id }, include: { projectPayment: { include: { milestone: { include: { project: { select: { awardedWorkerId: true, title: true } } } } } } } });
      if (!c) throw new NotFoundException('Chargeback not found');
      const released = c.projectPayment.status === 'RELEASED';
      const lost = dto.status === 'LOST';
      if (lost && released && dto.chargeProfessional === undefined) {
        throw new BadRequestException({ code: 'SAY_WHO_PAYS', message: 'The money was already released: say whether the professional pays it back.' });
      }
      const charge = lost && released && dto.chargeProfessional === true;
      const r = await tx.chargeback.updateMany({ where: { id, status: 'OPEN' }, data: { status: dto.status, chargedProfessional: charge, decisionNote: dto.note.trim(), decidedById: staffId, decidedAt: new Date() } });
      if (!r.count) throw new ConflictException({ code: 'CHARGEBACK_DECIDED', message: 'This chargeback is already decided.' });
      if (lost && c.projectPayment.status === 'HELD') await this.milestones.loseHeldMoney(tx, c.projectPaymentId, c.amount);
      else if (lost) await tx.projectPayment.update({ where: { id: c.projectPaymentId }, data: { refundedAmount: { increment: c.amount } } });
      const workerId = c.projectPayment.milestone.project.awardedWorkerId;
      let becameBlocked = false;
      if (charge && workerId) {
        const posted = await this.ledger.post(tx, { workerId, type: 'CHARGEBACK', amount: c.amount, currency: c.currency, idempotencyKey: `chargeback:${c.id}`, createdById: staffId, note: `${c.projectPayment.milestone.project.title}: ${dto.note.trim()}`.slice(0, 300) });
        becameBlocked = posted.becameBlocked;
      }
      return { workerId, becameBlocked, charge };
    });
    await this.audit.record({ actorId: staffId, action: 'chargeback.decided', entityType: 'Chargeback', entityId: id, before: { status: 'OPEN' }, after: { status: dto.status, chargedProfessional: out.charge, note: dto.note } });
    if (out.becameBlocked) await this.ledger.notifyPaused(out.workerId!, `chargeback:${id}`);
    return { id, status: dto.status };
  }
}
