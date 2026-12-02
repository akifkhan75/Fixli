import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { LeaseService } from '../common/lease/lease.service';
import { Finding, highCancellers, LIMITS, sharedDevices } from './ai-signals';

const EVERY_MS = 6 * 3600_000;
const days = (now: Date, n: number) => new Date(now.getTime() - n * 86_400_000);

/**
 * Looks for patterns with fixed rules, a few times a day on one instance. A signal is a prompt for
 * a person to look; nothing happens to an account by itself.
 */
@Injectable()
export class FraudService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FraudService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService, private readonly lease: LeaseService, private readonly config: ConfigService) {}

  onModuleInit() {
    if (this.config.get('RUN_BACKGROUND_JOBS') === true) {
      this.lease.expect('fraud-signals', EVERY_MS);
      this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.error(e)), EVERY_MS);
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  sweep(now = new Date()) {
    return this.lease.runExclusive('fraud-signals', 30 * 60_000, () => this.run(now));
  }

  private async findings(now: Date): Promise<Finding[]> {
    const month = days(now, 30);
    const [devices, selfDealing, cancels, noShows, sharers, cash] = await Promise.all([
      this.prisma.$queryRaw<{ deviceId: string; userIds: string[] }[]>`
        SELECT s."deviceId", array_agg(DISTINCT s."userId") AS "userIds" FROM "Session" s
        JOIN "User" u ON u.id = s."userId" AND u.type <> 'admin'
        WHERE s."createdAt" >= ${month}
        GROUP BY s."deviceId" HAVING count(DISTINCT s."userId") >= ${LIMITS.accountsPerDevice} LIMIT 500`,
      // The customer and the professional on one job, signed in from the same phone.
      this.prisma.$queryRaw<{ customerId: string; workerId: string; jobs: number }[]>`
        SELECT j."customerId", j."assignedWorkerId" AS "workerId", count(DISTINCT j.id)::int AS jobs FROM "JobRequest" j
        WHERE j."createdAt" >= ${days(now, 90)} AND j."assignedWorkerId" IS NOT NULL AND EXISTS (
          SELECT 1 FROM "Session" a JOIN "Session" b ON a."deviceId" = b."deviceId"
          WHERE a."userId" = j."customerId" AND b."userId" = j."assignedWorkerId")
        GROUP BY 1, 2 LIMIT 500`,
      this.prisma.$queryRaw<{ userId: string; cancelled: number; total: number }[]>`
        SELECT j."customerId" AS "userId", (count(*) FILTER (WHERE j.status = 'CANCELLED' AND j."cancelledById" = j."customerId"))::int AS cancelled, count(*)::int AS total
        FROM "JobRequest" j WHERE j."createdAt" >= ${month}
        GROUP BY j."customerId" HAVING count(*) FILTER (WHERE j.status = 'CANCELLED' AND j."cancelledById" = j."customerId") >= ${LIMITS.cancellations} LIMIT 500`,
      this.prisma.worker.findMany({ where: { noShowCount: { gte: LIMITS.noShows } }, select: { id: true, noShowCount: true }, take: 500 }),
      this.prisma.message.groupBy({ by: ['senderId'], where: { isFlagged: true, createdAt: { gte: month }, senderId: { not: null } }, _count: true, having: { senderId: { _count: { gte: LIMITS.flaggedMessages } } } }),
      this.prisma.$queryRaw<{ userId: string; disputes: number; side: string }[]>`
        SELECT x."userId", count(*)::int AS disputes, x.side FROM (
          SELECT j."assignedWorkerId" AS "userId", 'professional' AS side FROM "Dispute" d JOIN "JobRequest" j ON j.id = d."jobRequestId" WHERE d.category = 'PAYMENT' AND d."createdAt" >= ${days(now, 90)}
          UNION ALL
          SELECT j."customerId", 'customer' FROM "Dispute" d JOIN "JobRequest" j ON j.id = d."jobRequestId" WHERE d.category = 'PAYMENT' AND d."createdAt" >= ${days(now, 90)}
        ) x WHERE x."userId" IS NOT NULL GROUP BY x."userId", x.side HAVING count(*) >= ${LIMITS.cashDisputes} LIMIT 500`,
    ]);
    return [
      ...sharedDevices(devices),
      ...selfDealing.map((r) => ({ kind: 'SELF_DEALING', userId: r.workerId, detail: { customerId: r.customerId, jobs: r.jobs, days: 90 } })),
      ...highCancellers(cancels),
      ...noShows.map((w) => ({ kind: 'NO_SHOWS', userId: w.id, detail: { noShows: w.noShowCount } })),
      ...sharers.map((m) => ({ kind: 'CONTACT_SHARING', userId: m.senderId!, detail: { messages: m._count, days: 30 } })),
      ...cash.map((c) => ({ kind: 'CASH_DISPUTES', userId: c.userId, detail: { disputes: c.disputes, as: c.side, days: 90 } })),
    ];
  }

  /** One row per finding; seen again it is refreshed, and a dismissed one stays dismissed. */
  async run(now = new Date()): Promise<number> {
    const found = await this.findings(now);
    for (const f of found) {
      const key = `${f.kind}:${f.userId}`;
      const detail = f.detail as Prisma.InputJsonValue;
      await this.prisma.fraudSignal.upsert({ where: { key }, create: { key, kind: f.kind, userId: f.userId, detail, firstSeenAt: now, lastSeenAt: now }, update: { detail, lastSeenAt: now } });
    }
    return found.length;
  }
}
