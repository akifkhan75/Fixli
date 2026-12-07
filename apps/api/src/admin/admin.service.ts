import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { delayReason } from './job-delays';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { SessionService } from '../auth/session.service';
import { AdminRole, ALL_PERMISSIONS, roleCatalog } from '../common/auth/permissions';

/** "0300 1234567" -> "03•••••567". Staff without pii.view never get full contact details. */
export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const d = phone.replace(/\s/g, '');
  return d.length <= 5 ? '•••' : `${d.slice(0, 3)}${'•'.repeat(Math.max(3, d.length - 6))}${d.slice(-3)}`;
}
export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [name, domain] = email.split('@');
  return `${name.slice(0, 1)}•••@${domain ?? ''}`;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly config: ConfigService,
  ) {}

  // Users
  /** Newest first, paged; contact details masked without pii.view. */
  async searchUsers(f: { q?: string; type?: string; status?: string; cursor?: string }, fullPii: boolean) {
    const take = 50;
    const q = f.q?.trim() ?? '';
    const digits = q.replace(/\D/g, '');
    const rows = await this.prisma.user.findMany({
      where: {
        ...(f.type ? { type: f.type as any } : {}),
        ...(f.status ? { status: f.status as any } : {}),
        ...(q ? {
          OR: [
            { id: q },
            { name: { contains: q, mode: 'insensitive' as const } },
            ...(digits.length >= 4 ? [{ phone: { contains: digits.slice(-10) } }] : []),
            { email: { contains: q, mode: 'insensitive' as const } },
          ],
        } : {}),
      },
      select: { id: true, name: true, phone: true, email: true, type: true, status: true, createdAt: true, worker: { select: { activationStatus: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(f.cursor ? { cursor: { id: f.cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, take);
    return {
      items: fullPii ? items : items.map((u) => ({ ...u, phone: maskPhone(u.phone), email: maskEmail(u.email) })),
      nextCursor: rows.length > take ? rows[take - 1].id : null,
    };
  }

  /** One person for staff: no full contact details here (that is the audited userDetail). */
  async userOverview(id: string, can: { finance: boolean }) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, name: true, phone: true, email: true, type: true, status: true, countryCode: true, locale: true, createdAt: true, lastLoginAt: true,
        worker: {
          select: {
            activationStatus: true, isVerified: true, rating: true, noShowCount: true, ledgerBalance: true, currency: true, balanceBlocked: true,
            verifications: { orderBy: { createdAt: 'desc' }, select: { id: true, type: true, status: true, createdAt: true, expiresAt: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const mine = { OR: [{ customerId: id }, { assignedWorkerId: id }] };
    const [jobs, jobCount, disputes, incidents, history] = await Promise.all([
      this.prisma.jobRequest.findMany({ where: mine, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, title: true, status: true, createdAt: true } }),
      this.prisma.jobRequest.count({ where: mine }),
      this.prisma.dispute.findMany({ where: { OR: [{ raisedById: id }, { jobRequest: mine }] }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, reason: true, status: true, createdAt: true } }),
      this.prisma.incident.findMany({ where: { OR: [{ reporterId: id }, { targetId: id }] }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, type: true, kind: true, severity: true, status: true, createdAt: true, reporterId: true } }),
      this.prisma.auditLog.findMany({ where: { entityId: id, action: { in: ['user.suspended', 'user.reactivated'] } }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, action: true, actorId: true, after: true, createdAt: true } }),
    ]);
    const { worker, phone, email, ...rest } = user;
    const money = worker && can.finance ? { ledgerBalance: worker.ledgerBalance, currency: worker.currency, balanceBlocked: worker.balanceBlocked } : null;
    return {
      ...rest,
      phone: maskPhone(phone), email: maskEmail(email),
      worker: worker ? { activationStatus: worker.activationStatus, isVerified: worker.isVerified, rating: worker.rating, noShowCount: worker.noShowCount, verifications: worker.verifications, money } : null,
      jobs, jobCount, disputes, incidents: incidents.map(({ reporterId, ...i }) => ({ ...i, reportedByThem: reporterId === id })), history,
    };
  }

  async userDetail(id: string, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, name: true, phone: true, email: true, type: true, status: true, countryCode: true, locale: true, createdAt: true, lastLoginAt: true,
        worker: { select: { activationStatus: true, isVerified: true, rating: true } },
        _count: { select: { jobRequests: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    await this.audit.record({ actorId: adminId, action: 'user.contact_viewed', entityType: 'User', entityId: id });
    return user;
  }

  async suspendUser(id: string, adminId: string, reason: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true, status: true, type: true } });
    if (!user) throw new NotFoundException('User not found');
    if (id === adminId) throw new BadRequestException({ code: 'CANNOT_SUSPEND_SELF', message: 'You cannot suspend your own account.' });
    if (user.type === 'admin') {
      throw new BadRequestException({
        code: 'USE_STAFF_SUSPEND',
        message: 'Staff accounts are suspended from Staff & access, not Users.',
      });
    }

    await this.prisma.user.update({ where: { id }, data: { status: 'SUSPENDED' } });
    // Out everywhere at once: sessions, live connections and push tokens.
    await this.sessions.revokeAllExcept(id);
    await this.audit.record({
      actorId: adminId, action: 'user.suspended', entityType: 'User', entityId: id,
      before: { status: user.status }, after: { status: 'SUSPENDED', reason },
    });
    return { id, status: 'SUSPENDED' };
  }

  /** Prevent locking the portal by removing or suspending the last active Super Admin. */
  private async assertNotLastActiveSuperAdmin(id: string) {
    const others = await this.prisma.user.count({
      where: { type: 'admin', status: 'ACTIVE', id: { not: id }, adminRoles: { has: 'Super Admin' } },
    });
    if (!others) {
      throw new ForbiddenException({
        code: 'LAST_SUPER_ADMIN',
        message: 'Cannot remove or suspend the last active Super Admin.',
      });
    }
  }

  // Jobs
  /** Newest first, paged. With `delayed`, only live jobs that are late, longest waiting first. */
  async getJobsList(f: { status?: string; q?: string; delayed?: boolean; cursor?: string }, fullPii: boolean, now = new Date()) {
    const take = 50;
    const q = f.q?.trim();
    const search = q ? {
      OR: [
        { id: { endsWith: q } },
        { customer: { name: { contains: q, mode: 'insensitive' as const } } },
        { assignedWorker: { user: { name: { contains: q, mode: 'insensitive' as const } } } },
      ],
    } : {};
    const include = {
      customer: { select: { id: true, name: true, phone: true } },
      assignedWorker: { select: { id: true, user: { select: { name: true, phone: true } } } },
      category: { select: { name: true } },
    };
    const mask = <J extends { customer: { id: string; name: string; phone: string | null } | null; assignedWorker: { id: string; user: { name: string; phone: string | null } } | null }>(j: J) => (fullPii ? j : {
      ...j,
      location: null, latitude: null, longitude: null,
      customer: j.customer ? { ...j.customer, phone: maskPhone(j.customer.phone) } : null,
      assignedWorker: j.assignedWorker ? { id: j.assignedWorker.id, user: { ...j.assignedWorker.user, phone: maskPhone(j.assignedWorker.user.phone) } } : null,
    });

    if (f.delayed) {
      const rows = await this.prisma.jobRequest.findMany({
        where: { ...search, status: { in: ['ACCEPTED', 'EN_ROUTE', 'AWAITING_CONFIRMATION'] } },
        include: {
          ...include,
          offers: { where: { status: 'ACCEPTED' }, select: { etaMinutes: true } },
          events: { where: { toStatus: { in: ['EN_ROUTE', 'AWAITING_CONFIRMATION'] } }, orderBy: { createdAt: 'desc' }, select: { toStatus: true, createdAt: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 500,
      });
      const limits = { notStartedMinutes: Number(this.config.get('DELAY_NOT_STARTED_MINUTES') ?? 30), confirmHours: Number(this.config.get('DELAY_CONFIRM_HOURS') ?? 24) };
      const items = rows.flatMap(({ offers, events, ...j }) => {
        const delay = delayReason({
          status: j.status, scheduledFrom: j.scheduledFrom, bookedAt: j.bookedAt, etaMinutes: offers[0]?.etaMinutes ?? null,
          since: events.find((e) => e.toStatus === j.status)?.createdAt ?? null,
        }, limits, now);
        return delay ? [{ ...mask(j), delay }] : [];
      });
      return { items, nextCursor: null };
    }

    const rows = await this.prisma.jobRequest.findMany({
      where: { ...search, ...(f.status ? { status: f.status as any } : {}) },
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(f.cursor ? { cursor: { id: f.cursor }, skip: 1 } : {}),
    });
    return { items: rows.slice(0, take).map(mask), nextCursor: rows.length > take ? rows[take - 1].id : null };
  }



  // Audits
  async getAuditLogs(skip = 0, take = 100) {
    return this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip, take });
  }

  // Safety Incidents
  async getIncidents(status?: string, skip = 0, take = 50) {
    return this.prisma.incident.findMany({
      where: status ? { status } : {},
      include: {
        reporter: { select: { name: true, type: true } },
        jobRequest: { select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });
  }

  // Payments
  async getPayments(skip = 0, take = 50) {
    return this.prisma.payment.findMany({ orderBy: { createdAt: 'desc' }, skip, take });
  }

  // Catalog
  async getCatalog() {
    return this.prisma.serviceCategory.findMany({ include: { services: true } });
  }

  // Country Config
  async getCountryConfigs() {
    return this.prisma.countryConfig.findMany();
  }

  // Reviews
  async getReportedReviews(skip = 0, take = 50) {
    // Real report flags arrive in F6; until then the queue is the lowest ratings, newest first.
    return this.prisma.review.findMany({ where: { rating: 1 }, orderBy: { createdAt: 'desc' }, skip, take });
  }

  // Staff
  async listStaff() {
    return this.prisma.user.findMany({
      where: { type: 'admin' },
      select: { id: true, name: true, email: true, status: true, adminRoles: true, totpEnabledAt: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Role → permission matrix for the Staff & access UI. */
  rbacCatalog() {
    return { roles: roleCatalog(), permissions: ALL_PERMISSIONS };
  }

  async setRoles(id: string, adminId: string, roles: AdminRole[]) {
    const staff = await this.prisma.user.findFirst({ where: { id, type: 'admin' }, select: { id: true, adminRoles: true } });
    if (!staff) throw new NotFoundException('Staff member not found');
    const unique = [...new Set(roles)];
    if (!unique.length) {
      throw new BadRequestException({ code: 'ROLES_REQUIRED', message: 'Pick at least one role.' });
    }
    if (id === adminId && !unique.includes('Super Admin')) {
      // Prevents locking everyone out of staff management by accident.
      throw new ForbiddenException({ code: 'CANNOT_DEMOTE_SELF', message: 'Ask another Super Admin to change your own roles.' });
    }
    if (staff.adminRoles.includes('Super Admin') && !unique.includes('Super Admin')) {
      await this.assertNotLastActiveSuperAdmin(id);
    }
    await this.prisma.user.update({ where: { id }, data: { adminRoles: unique } });
    // Live feeds and open pages re-authorise with the new roles.
    if (id !== adminId) await this.sessions.revokeAllExcept(id);
    await this.audit.record({ actorId: adminId, action: 'staff.roles_changed', entityType: 'User', entityId: id, before: { roles: staff.adminRoles }, after: { roles: unique } });
    return { id, roles: unique };
  }

  async resetTwoFactor(id: string, adminId: string, reason: string) {
    const staff = await this.prisma.user.findFirst({ where: { id, type: 'admin' }, select: { id: true } });
    if (!staff) throw new NotFoundException('Staff member not found');
    await this.prisma.user.update({ where: { id }, data: { totpSecret: null, totpEnabledAt: null, totpRecoveryHashes: [], totpLastStep: null } });
    await this.sessions.revokeAllExcept(id);
    await this.audit.record({ actorId: adminId, action: 'staff.2fa_reset', entityType: 'User', entityId: id, after: { reason } });
    return { id, twoFactor: 'reset' };
  }

  async suspendStaff(id: string, adminId: string, reason: string) {
    const staff = await this.prisma.user.findFirst({
      where: { id, type: 'admin' },
      select: { id: true, status: true, adminRoles: true },
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    if (id === adminId) throw new BadRequestException({ code: 'CANNOT_SUSPEND_SELF', message: 'You cannot suspend your own account.' });
    if (staff.status === 'SUSPENDED') return { id, status: 'SUSPENDED' as const };
    if (staff.adminRoles.includes('Super Admin')) await this.assertNotLastActiveSuperAdmin(id);

    await this.prisma.user.update({ where: { id }, data: { status: 'SUSPENDED' } });
    await this.sessions.revokeAllExcept(id);
    await this.audit.record({
      actorId: adminId, action: 'staff.suspended', entityType: 'User', entityId: id,
      before: { status: staff.status }, after: { status: 'SUSPENDED', reason },
    });
    return { id, status: 'SUSPENDED' as const };
  }

  async reactivateStaff(id: string, adminId: string, reason: string) {
    const staff = await this.prisma.user.findFirst({
      where: { id, type: 'admin' },
      select: { id: true, status: true },
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    if (staff.status !== 'SUSPENDED') {
      throw new BadRequestException({ code: 'NOT_SUSPENDED', message: 'This staff account is not suspended.' });
    }
    await this.prisma.user.update({
      where: { id },
      data: { status: 'ACTIVE', failedLoginAttempts: 0, lockoutUntil: null },
    });
    await this.audit.record({
      actorId: adminId, action: 'staff.reactivated', entityType: 'User', entityId: id,
      before: { status: 'SUSPENDED' }, after: { status: 'ACTIVE', reason },
    });
    return { id, status: 'ACTIVE' as const };
  }
}
