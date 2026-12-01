import { routes } from '@fixli/shared';
import type { VerificationType } from '@prisma/client';
import { NotificationService } from '../notifications/notifications.service';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../common/audit/audit.service';
import { latestCases } from '../workers/onboarding';
import { decryptField, maskIdNumber } from '../common/crypto/field-crypto';
import { VerificationDecisionDto, VerificationQueryDto } from './dto/admin.dto';
import { EXPIRY_WARNING_DAYS, NEEDS_EXPIRY } from './verification-expiry';
import { OPEN_DISPUTE_STATUSES } from '../disputes/dispute-status';

@Injectable()
export class AdminVerificationService {
  constructor(
    private readonly notifications: NotificationService,
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async list(q: VerificationQueryDto) {
    const limit = q.limit ?? 20;
    const soon = new Date(Date.now() + EXPIRY_WARNING_DAYS * 86_400_000);
    const rows = await this.prisma.verificationCase.findMany({
      where: {
        ...(q.expiring ? { status: 'APPROVED' as const, expiresAt: { not: null, lte: soon } } : { status: q.status ?? 'SUBMITTED' }),
        ...(q.type ? { type: q.type } : {}),
      },
      // Oldest first: fair queue. Expiring documents: the next to run out first.
      orderBy: q.expiring ? [{ expiresAt: 'asc' as const }, { id: 'asc' as const }] : [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
      take: limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      select: {
        id: true, type: true, status: true, createdAt: true, expiresAt: true, reference: true,
        worker: { select: { id: true, activationStatus: true, user: { select: { name: true, phone: true } } } },
      },
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    // The ID number is never in a list: masked only (the full value is an audited reveal).
    const items = page.map(({ reference, ...r }) => ({ ...r, referenceMasked: maskIdNumber(reference) }));
    return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
  }

  /** Case detail with short-lived links to the private documents. Every view is audited (CNIC rules, doc 22 L2). */
  async detail(id: string, adminId: string) {
    const c = await this.prisma.verificationCase.findUnique({
      where: { id },
      include: {
        worker: {
          select: {
            id: true, activationStatus: true, isVerified: true, createdAt: true,
            user: { select: { name: true, phone: true, countryCode: true } },
            verifications: { orderBy: { createdAt: 'desc' }, select: { id: true, type: true, status: true, createdAt: true, reason: true } },
          },
        },
      },
    });
    if (!c) throw new NotFoundException('Case not found');
    const documents = await Promise.all(c.documentKeys.map(async (key) => ({ url: await this.storage.signedUrlForKey(key, 300) })));
    await this.audit.record({ actorId: adminId, action: 'verification.documents_viewed', entityType: 'VerificationCase', entityId: id });
    const { documentKeys, reference, ...rest } = c;
    return { ...rest, referenceMasked: maskIdNumber(reference), documents };
  }

  /** Full ID number (permission verification.reveal); every reveal is written to the audit log. */
  async revealReference(id: string, adminId: string) {
    const c = await this.prisma.verificationCase.findUnique({ where: { id }, select: { reference: true, workerId: true, type: true } });
    if (!c) throw new NotFoundException('Case not found');
    if (!c.reference) throw new NotFoundException('This case has no ID number');
    await this.audit.record({ actorId: adminId, action: 'verification.reference_revealed', entityType: 'VerificationCase', entityId: id, after: { workerId: c.workerId, type: c.type } });
    return { id, reference: decryptField(c.reference) };
  }

  async decide(id: string, adminId: string, dto: VerificationDecisionDto) {
    if (dto.decision !== 'APPROVE' && !dto.reason?.trim()) {
      throw new BadRequestException({ code: 'REASON_REQUIRED', message: 'Please tell the worker what to fix.' });
    }
    const status = dto.decision === 'APPROVE' ? 'APPROVED' : dto.decision === 'REJECT' ? 'REJECTED' : 'NEEDS_INFO';

    const expiresAt = status === 'APPROVED' && dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && expiresAt.getTime() <= Date.now()) throw new BadRequestException({ code: 'ALREADY_EXPIRED', message: 'That date has passed. Ask for a current document.' });
    // A licence or insurance can only be approved with its date.
    const undatable = status === 'APPROVED' && !expiresAt;

    // Only an open case can be decided, once.
    const claimed = await this.prisma.verificationCase.updateMany({
      where: { id, status: 'SUBMITTED', ...(undatable ? { type: { notIn: NEEDS_EXPIRY as VerificationType[] } } : {}) },
      data: { status, reviewerId: adminId, reviewedAt: new Date(), reason: dto.reason?.trim() || null, expiresAt },
    });
    if (claimed.count === 0) {
      const exists = await this.prisma.verificationCase.findUnique({ where: { id }, select: { type: true, status: true } });
      if (!exists) throw new NotFoundException('Case not found');
      if (undatable && exists.status === 'SUBMITTED' && NEEDS_EXPIRY.includes(exists.type)) {
        throw new BadRequestException({ code: 'EXPIRY_REQUIRED', message: 'Enter the date this document runs out.' });
      }
      throw new ConflictException({ code: 'ALREADY_DECIDED', message: 'Someone already reviewed this case.' });
    }
    const c = await this.prisma.verificationCase.findUniqueOrThrow({ where: { id }, select: { workerId: true, type: true } });
    await this.audit.record({ actorId: adminId, action: `verification.${status.toLowerCase()}`, entityType: 'VerificationCase', entityId: id, after: { workerId: c.workerId, type: c.type, reason: dto.reason, expiresAt } });

    await this.notifications.notify({
      type: status === 'APPROVED' ? 'verification.approved' : 'verification.needs_fix',
      userIds: [c.workerId], eventKey: `verification:${id}`,
      params: { doc: c.type, reason: dto.reason?.trim() || undefined },
      data: { url: routes.workerDocuments() },
    });
    await this.syncWorkerStatus(c.workerId);
    if (status === 'APPROVED' && (c.type === 'ID' || c.type === 'SELFIE')) await this.restoreBadge(c.workerId);
    return { id, status };
  }

  /**
   * A professional who was already approved and lost the badge (an expired ID or selfie) gets it
   * back once the latest copy of both is approved.
   */
  private async restoreBadge(workerId: string) {
    const cases = latestCases(await this.prisma.verificationCase.findMany({ where: { workerId }, orderBy: { createdAt: 'desc' }, select: { type: true, status: true } }));
    if (!['ID', 'SELFIE'].every((t) => cases.find((c) => c.type === t)?.status === 'APPROVED')) return;
    await this.prisma.worker.updateMany({ where: { id: workerId, isVerified: false, activationStatus: { in: ['ACTIVE', 'SUSPENDED'] } }, data: { isVerified: true } });
  }

  /**
   * A worker becomes ACTIVE (and "verified") only when the latest ID and SELFIE cases are both
   * approved. A rejected/needs-info case sends a pending worker back to fix it.
   */
  private async syncWorkerStatus(workerId: string) {
    const worker = await this.prisma.worker.findUnique({ where: { id: workerId }, select: { activationStatus: true } });
    if (!worker || worker.activationStatus !== 'PENDING_REVIEW') return;

    const cases = latestCases(await this.prisma.verificationCase.findMany({ where: { workerId }, orderBy: { createdAt: 'desc' }, select: { type: true, status: true } }));
    const state = (t: string) => cases.find((c) => c.type === t)?.status;

    if (state('ID') === 'APPROVED' && state('SELFIE') === 'APPROVED') {
      await this.prisma.worker.update({ where: { id: workerId }, data: { activationStatus: 'ACTIVE', isVerified: true } });
      await this.audit.record({ action: 'worker.activated', entityType: 'Worker', entityId: workerId });
      await this.notifications.notify({ type: 'worker.activated', userIds: [workerId], eventKey: `worker.activated:${workerId}`, params: {}, data: { url: routes.workerToday() } });
    } else if (['REJECTED', 'NEEDS_INFO'].some((s) => state('ID') === s || state('SELFIE') === s)) {
      await this.prisma.worker.update({ where: { id: workerId }, data: { activationStatus: 'ONBOARDING' } });
    }
  }

  async stats() {
    const [users, workersByStatus, jobsByStatus, openDisputes, pendingVerifications] = await Promise.all([
      this.prisma.user.groupBy({ by: ['type'], _count: true }),
      this.prisma.worker.groupBy({ by: ['activationStatus'], _count: true }),
      this.prisma.jobRequest.groupBy({ by: ['status'], _count: true }),
      this.prisma.dispute.count({ where: { status: { in: OPEN_DISPUTE_STATUSES } } }),
      this.prisma.verificationCase.count({ where: { status: 'SUBMITTED' } }),
    ]);
    const toMap = <T extends string>(rows: { _count: number }[] , key: string) =>
      Object.fromEntries((rows as any[]).map((r) => [r[key] as T, r._count]));
    return {
      users: toMap(users, 'type'),
      workers: toMap(workersByStatus, 'activationStatus'),
      jobs: toMap(jobsByStatus, 'status'),
      openDisputes,
      pendingVerifications,
    };
  }
}
