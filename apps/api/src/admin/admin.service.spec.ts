import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AdminService, maskEmail, maskPhone } from './admin.service';

describe('masking', () => {
  it('phones keep the first 3 and last 3 digits', () => {
    expect(maskPhone('+92 300 1234567')).toBe('+92•••••••567');
    expect(maskPhone('12345')).toBe('•••');
    expect(maskPhone(null)).toBeNull();
  });
  it('emails keep the first letter and the domain', () => {
    expect(maskEmail('ali@example.com')).toBe('a•••@example.com');
    expect(maskEmail(undefined)).toBeNull();
  });
});

describe('AdminService', () => {
  const prisma: any = {
    user: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn(), count: jest.fn() },
    jobRequest: { findMany: jest.fn(), count: jest.fn() }, dispute: { findMany: jest.fn() }, auditLog: { findMany: jest.fn() }, incident: { findMany: jest.fn() }, payment: { findMany: jest.fn() },
    serviceCategory: { findMany: jest.fn() }, countryConfig: { findMany: jest.fn() }, review: { findMany: jest.fn() },
  };
  const audit = { record: jest.fn() };
  const sessions = { revokeAllExcept: jest.fn() };
  const config = { get: jest.fn() };
  const svc = new AdminService(prisma, audit as any, sessions as any, config as any);
  beforeEach(() => jest.resetAllMocks());

  it('search matches phones by their last digits, pages, and masks unless allowed', async () => {
    const row = (i: number) => ({ id: `u${i}`, phone: '+923001234567', email: 'ali@x.com' });
    prisma.user.findMany.mockResolvedValue(Array.from({ length: 51 }, (_, i) => row(i)));
    const masked = await svc.searchUsers({ q: '0300 123 4567', type: 'worker', status: 'ACTIVE' }, false);
    expect(masked.items).toHaveLength(50);
    expect(masked.nextCursor).toBe('u49');
    expect(masked.items[0].phone).toContain('•');
    const where = prisma.user.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ type: 'worker', status: 'ACTIVE' });
    expect(where.OR.some((c: any) => c.phone)).toBe(true);
    prisma.user.findMany.mockResolvedValue([row(1)]);
    const full = await svc.searchUsers({ cursor: 'u49' }, true);
    expect(full).toMatchObject({ nextCursor: null, items: [{ phone: '+923001234567' }] });
    expect(prisma.user.findMany.mock.calls[1][0]).toMatchObject({ where: {}, cursor: { id: 'u49' }, skip: 1 });
  });

  it('overview: masked contact, money only for finance, never audited as a contact view', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u', phone: '+923001234567', email: 'ali@x.com', worker: { ledgerBalance: 5, currency: 'PKR', balanceBlocked: false, verifications: [] } });
    prisma.jobRequest.findMany.mockResolvedValue([]);
    prisma.jobRequest.count.mockResolvedValue(0);
    prisma.dispute.findMany.mockResolvedValue([]);
    prisma.incident.findMany.mockResolvedValue([{ id: 'i', reporterId: 'u' }]);
    prisma.auditLog.findMany.mockResolvedValue([]);
    const o = await svc.userOverview('u', { finance: false });
    expect(o.phone).toContain('•');
    expect(o.worker!.money).toBeNull();
    expect(o.incidents[0]).toEqual({ id: 'i', reportedByThem: true });
    expect((await svc.userOverview('u', { finance: true })).worker!.money).toMatchObject({ ledgerBalance: 5 });
    expect(audit.record).not.toHaveBeenCalled();
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(svc.userOverview('x', { finance: true })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('opening a user is audited; unknown user is 404', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u' });
    await svc.userDetail('u', 'a');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'user.contact_viewed' }));
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(svc.userDetail('x', 'a')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('suspend: signs them out everywhere, audits, refuses self, staff, and unknown', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u', status: 'ACTIVE', type: 'customer' });
    await expect(svc.suspendUser('a', 'a', 'x')).rejects.toBeInstanceOf(BadRequestException);
    expect(await svc.suspendUser('u', 'a', 'abuse')).toEqual({ id: 'u', status: 'SUSPENDED' });
    expect(sessions.revokeAllExcept).toHaveBeenCalledWith('u');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'user.suspended' }));
    prisma.user.findUnique.mockResolvedValue({ id: 's', status: 'ACTIVE', type: 'admin' });
    await expect(svc.suspendUser('s', 'a', 'x')).rejects.toBeInstanceOf(BadRequestException);
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(svc.suspendUser('x', 'a', 'r')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('job list hides location and masks phones unless allowed', async () => {
    const job = { id: 'j', location: 'home', latitude: 1, longitude: 2, customer: { id: 'c', name: 'C', phone: '+923001234567' }, assignedWorker: { id: 'w', user: { name: 'W', phone: '+923007654321' } } };
    prisma.jobRequest.findMany.mockResolvedValue([job, { id: 'k', customer: null, assignedWorker: null }]);
    const masked: any = await svc.getJobsList({ status: 'CREATED' }, false);
    expect(masked.items[0]).toMatchObject({ location: null, latitude: null });
    expect(masked.items[0].customer.phone).toContain('•');
    expect(masked.items[0].assignedWorker.user.phone).toContain('•');
    expect(masked.items[1].customer).toBeNull();
    expect(prisma.jobRequest.findMany.mock.calls[0][0].where).toEqual({ status: 'CREATED' });
    const full: any = await svc.getJobsList({ q: 'ali' }, true);
    expect(full.items[0].location).toBe('home');
    expect(prisma.jobRequest.findMany.mock.calls[1][0].where.OR).toHaveLength(3);
  });

  it('the delayed list keeps only late jobs and says why', async () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const ago = (m: number) => new Date(now.getTime() - m * 60_000);
    const base = { customer: null, assignedWorker: null, scheduledFrom: null, bookedAt: null, offers: [], events: [] };
    prisma.jobRequest.findMany.mockResolvedValue([
      { ...base, id: 'late', status: 'ACCEPTED', bookedAt: ago(45) },
      { ...base, id: 'later', status: 'ACCEPTED', bookedAt: ago(500), scheduledFrom: new Date(now.getTime() + 3600_000) },
      { ...base, id: 'road', status: 'EN_ROUTE', offers: [{ etaMinutes: 20 }], events: [{ toStatus: 'EN_ROUTE', createdAt: ago(31) }] },
      { ...base, id: 'fine', status: 'EN_ROUTE', events: [{ toStatus: 'EN_ROUTE', createdAt: ago(31) }] },
      { ...base, id: 'silent', status: 'AWAITING_CONFIRMATION', events: [{ toStatus: 'AWAITING_CONFIRMATION', createdAt: ago(25 * 60) }] },
    ]);
    const out: any = await svc.getJobsList({ delayed: true }, true, now);
    expect(out.items.map((j: any) => [j.id, j.delay])).toEqual([['late', 'NOT_ON_THE_WAY'], ['road', 'ARRIVING_LATE'], ['silent', 'NOT_CONFIRMED']]);
    expect(out.items[0]).not.toHaveProperty('events');
  });

  it('plain lists delegate', async () => {
    await svc.getAuditLogs(); await svc.getIncidents('OPEN'); await svc.getIncidents(); await svc.getPayments(); await svc.getCatalog();
    await svc.getCountryConfigs(); await svc.getReportedReviews(); await svc.listStaff();
    expect(prisma.incident.findMany.mock.calls[0][0].where).toEqual({ status: 'OPEN' });
    expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({ type: 'admin' });
  });

  describe('staff', () => {
    it('roles: de-duplicated; cannot demote yourself; others are signed out to re-authorise', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u', adminRoles: ['Support'] });
      expect(await svc.setRoles('u', 'a', ['Finance', 'Finance'] as any)).toEqual({ id: 'u', roles: ['Finance'] });
      expect(sessions.revokeAllExcept).toHaveBeenCalledWith('u');
      await expect(svc.setRoles('a', 'a', ['Support'] as any)).rejects.toBeInstanceOf(ForbiddenException);
      sessions.revokeAllExcept.mockClear();
      await svc.setRoles('a', 'a', ['Super Admin'] as any);
      expect(sessions.revokeAllExcept).not.toHaveBeenCalled();
      prisma.user.findFirst.mockResolvedValue(null);
      await expect(svc.setRoles('x', 'a', [] as any)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('roles: refuses emptying roles and demoting the last Super Admin', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u', adminRoles: ['Support'] });
      await expect(svc.setRoles('u', 'a', [] as any)).rejects.toBeInstanceOf(BadRequestException);
      prisma.user.findFirst.mockResolvedValue({ id: 'u', adminRoles: ['Super Admin'] });
      prisma.user.count.mockResolvedValue(0);
      await expect(svc.setRoles('u', 'a', ['Support'] as any)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('2FA reset wipes the secret and codes, signs them out, audits', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u' });
      expect(await svc.resetTwoFactor('u', 'a', 'lost phone')).toEqual({ id: 'u', twoFactor: 'reset' });
      expect(prisma.user.update.mock.calls[0][0].data).toMatchObject({ totpSecret: null, totpEnabledAt: null, totpRecoveryHashes: [] });
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'staff.2fa_reset' }));
      prisma.user.findFirst.mockResolvedValue(null);
      await expect(svc.resetTwoFactor('x', 'a', 'r')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('suspend staff: refuses self and last Super Admin; audits', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u', status: 'ACTIVE', adminRoles: ['Support'] });
      await expect(svc.suspendStaff('a', 'a', 'x')).rejects.toBeInstanceOf(BadRequestException);
      expect(await svc.suspendStaff('u', 'a', 'left company')).toEqual({ id: 'u', status: 'SUSPENDED' });
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'staff.suspended' }));
      prisma.user.findFirst.mockResolvedValue({ id: 'u', status: 'ACTIVE', adminRoles: ['Super Admin'] });
      prisma.user.count.mockResolvedValue(0);
      await expect(svc.suspendStaff('u', 'a', 'x')).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('reactivate staff: only when suspended', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u', status: 'ACTIVE' });
      await expect(svc.reactivateStaff('u', 'a', 'ok')).rejects.toBeInstanceOf(BadRequestException);
      prisma.user.findFirst.mockResolvedValue({ id: 'u', status: 'SUSPENDED' });
      expect(await svc.reactivateStaff('u', 'a', 'back')).toEqual({ id: 'u', status: 'ACTIVE' });
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'staff.reactivated' }));
    });
  });
});
