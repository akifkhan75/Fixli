import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { LeaseService } from '../common/lease/lease.service';
import { DomainEvents } from '../common/events/domain-events';
import { expectedKeys, reconcile } from './reconciliation';

const LIMIT = 5000;
const EVERY_MS = 6 * 3600_000;
const NIGHTLY_DAYS = 35;

/** Reads the books for a period and runs the checks; a background run alerts Finance. */
@Injectable()
export class ReconciliationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReconciliationService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly lease: LeaseService,
    private readonly config: ConfigService,
    private readonly events: DomainEvents,
  ) {}

  onModuleInit() {
    if (this.config.get('RUN_BACKGROUND_JOBS') === true) {
      this.lease.expect('reconciliation', EVERY_MS);
      this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.error(e)), EVERY_MS);
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  sweep(now = new Date()) {
    return this.lease.runExclusive('reconciliation', 30 * 60_000, async () => {
      const r = await this.report(new Date(now.getTime() - NIGHTLY_DAYS * 86_400_000), now, now);
      if (r.mismatches.length) {
        this.logger.error(`Money records disagree in ${r.mismatches.length} place(s): ${r.mismatches.slice(0, 5).map((m) => `${m.kind} ${m.id}`).join(', ')}`);
        this.events.emit('admin.reconciliation_mismatch', { count: r.mismatches.length });
      }
      return r.mismatches.length;
    });
  }

  async report(from: Date, to: Date, now = new Date()) {
    const range = { gte: from, lt: to };
    const stage = { select: { id: true, milestoneId: true, amount: true, releasedAmount: true, commission: true }, take: LIMIT };
    const [released, direct, cash, payouts, refunds, chargebacks, settlements, held, balances] = await Promise.all([
      this.prisma.projectPayment.findMany({ where: { method: 'CARD', status: 'RELEASED', releasedAt: range }, ...stage }),
      this.prisma.projectPayment.findMany({ where: { method: 'DIRECT', status: 'RELEASED', releasedAt: range }, ...stage }),
      this.prisma.payment.findMany({ where: { status: 'CONFIRMED', confirmedAt: range, jobRequest: { assignedWorkerId: { not: null } } }, select: { id: true, jobRequestId: true, amount: true }, take: LIMIT }),
      this.prisma.payout.findMany({ where: { createdAt: range }, select: { id: true, amount: true, status: true }, take: LIMIT }),
      this.prisma.refund.findMany({ where: { createdAt: range }, select: { id: true, amount: true, status: true, afterRelease: true, createdAt: true }, take: LIMIT }),
      this.prisma.chargeback.findMany({ where: { status: 'LOST', decidedAt: range }, select: { id: true, amount: true, chargedProfessional: true }, take: LIMIT }),
      this.prisma.settlement.findMany({ where: { status: 'COMPLETED', reviewedAt: range }, select: { id: true, amount: true }, take: LIMIT }),
      // Held now, whatever the period: it is what Fixli should have in the bank for customers.
      this.prisma.projectPayment.aggregate({ where: { method: 'CARD', status: { in: ['HELD', 'REFUND_PENDING'] } }, _sum: { amount: true, refundedAmount: true } }),
      // Balances are checked for everyone: a broken one matters whenever it broke.
      this.prisma.$queryRaw<{ workerId: string; balance: number; ledgerSum: number }[]>`
        SELECT w.id AS "workerId", w."ledgerBalance" AS balance, COALESCE(SUM(e.amount), 0)::int AS "ledgerSum"
        FROM "Worker" w LEFT JOIN "LedgerEntry" e ON e."workerId" = w.id
        GROUP BY w.id HAVING w."ledgerBalance" <> COALESCE(SUM(e.amount), 0)
        LIMIT ${LIMIT}`,
    ]);
    const books = { released, direct, cash, payouts, refunds, chargebacks, settlements };
    const keys = expectedKeys(books);
    const found = keys.length ? await this.prisma.ledgerEntry.findMany({ where: { idempotencyKey: { in: keys } }, select: { idempotencyKey: true, amount: true } }) : [];
    const entries = new Map(found.map((e) => [e.idempotencyKey!, e.amount]));
    const byType = await this.prisma.ledgerEntry.groupBy({ by: ['type'], where: { createdAt: range }, _sum: { amount: true } });
    const sum = (xs: { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0);
    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      totals: {
        heldNow: (held._sum.amount ?? 0) - (held._sum.refundedAmount ?? 0),
        cardReleased: released.reduce((n, p) => n + (p.releasedAmount ?? p.amount), 0),
        cashConfirmed: sum(cash),
        payouts: sum(payouts.filter((p) => p.status === 'RECORDED')),
        refundsSent: sum(refunds.filter((r) => r.status === 'SENT')),
        settlements: sum(settlements),
      },
      ledger: Object.fromEntries(byType.map((t) => [t.type, t._sum.amount ?? 0])) as Record<string, number>,
      mismatches: reconcile({ ...books, entries, balances }, now),
      /** True when a list hit the row limit: narrow the period. */
      truncated: [released, direct, cash, payouts, refunds, chargebacks, settlements].some((x) => x.length >= LIMIT),
    };
  }
}
