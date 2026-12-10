import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { routes } from '@trova/shared';
import { PrismaService } from '../database/prisma.service';
import { LeaseService } from '../common/lease/lease.service';
import { AuditService } from '../common/audit/audit.service';
import { NotificationService } from '../notifications/notifications.service';
import { EXPIRY_WARNING_DAYS } from './verification-expiry';

const EVERY_MS = 60 * 60_000;

/**
 * Hourly, on one instance (lease): warn professionals about documents that run out soon, and mark
 * the ones that have run out. An expired ID or selfie removes the "verified" badge.
 */
@Injectable()
export class VerificationExpirySweeper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VerificationExpirySweeper.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly lease: LeaseService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    if (this.config.get('RUN_BACKGROUND_JOBS') === true) {
      this.lease.expect('verification-expiry', EVERY_MS);
      this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.error(e)), EVERY_MS);
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  sweep(now = new Date()) {
    return this.lease.runExclusive('verification-expiry', 10 * 60_000, async () => ({
      expired: await this.expire(now),
      warned: await this.warn(now),
    }));
  }

  private async expire(now: Date) {
    const due = await this.prisma.verificationCase.findMany({
      where: { status: 'APPROVED', expiresAt: { not: null, lte: now } },
      select: { id: true, workerId: true, type: true }, take: 200,
    });
    let n = 0;
    for (const c of due) {
      const r = await this.prisma.verificationCase.updateMany({ where: { id: c.id, status: 'APPROVED' }, data: { status: 'EXPIRED' } });
      if (!r.count) continue;
      n++;
      // A newer approved copy of the same document keeps the badge.
      if ((c.type === 'ID' || c.type === 'SELFIE') && !(await this.prisma.verificationCase.count({ where: { workerId: c.workerId, type: c.type, status: 'APPROVED' } }))) {
        await this.prisma.worker.update({ where: { id: c.workerId }, data: { isVerified: false } });
      }
      await this.audit.record({ action: 'verification.expired', entityType: 'VerificationCase', entityId: c.id, after: { workerId: c.workerId, type: c.type } });
      await this.tell('verification.expired', c, `verification.expired:${c.id}`);
    }
    return n;
  }

  private async warn(now: Date) {
    const soon = new Date(now.getTime() + EXPIRY_WARNING_DAYS * 86_400_000);
    const due = await this.prisma.verificationCase.findMany({
      where: { status: 'APPROVED', expiryNotifiedAt: null, expiresAt: { gt: now, lte: soon } },
      select: { id: true, workerId: true, type: true }, take: 200,
    });
    for (const c of due) {
      await this.tell('verification.expiring', c, `verification.expiring:${c.id}`);
      await this.prisma.verificationCase.update({ where: { id: c.id }, data: { expiryNotifiedAt: now } });
    }
    return due.length;
  }

  private tell(type: 'verification.expired' | 'verification.expiring', c: { workerId: string; type: string }, eventKey: string) {
    return this.notifications.notify({ type, userIds: [c.workerId], eventKey, params: { doc: c.type }, data: { url: routes.workerDocuments() } });
  }
}
