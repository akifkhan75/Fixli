import { VerificationExpirySweeper } from './verification-expiry.sweeper';

describe('VerificationExpirySweeper', () => {
  const prisma: any = { verificationCase: { findMany: jest.fn(), updateMany: jest.fn(), count: jest.fn(), update: jest.fn() }, worker: { update: jest.fn() } };
  const lease: any = { runExclusive: jest.fn((_n: string, _ms: number, fn: () => unknown) => fn()), expect: jest.fn() };
  const config: any = { get: jest.fn() };
  const notifications: any = { notify: jest.fn() };
  const audit: any = { record: jest.fn() };
  const make = () => new VerificationExpirySweeper(prisma, lease, config, notifications, audit);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.verificationCase.findMany.mockResolvedValue([]);
    prisma.verificationCase.updateMany.mockResolvedValue({ count: 1 });
  });

  it('expires past documents, tells the professional and removes the badge for an ID with no newer copy', async () => {
    prisma.verificationCase.findMany.mockResolvedValueOnce([{ id: 'c1', workerId: 'w', type: 'ID' }, { id: 'c2', workerId: 'w', type: 'INSURANCE' }]);
    prisma.verificationCase.count.mockResolvedValue(0);
    expect(await make().sweep()).toEqual({ expired: 2, warned: 0 });
    expect(prisma.worker.update).toHaveBeenCalledTimes(1);
    expect(prisma.worker.update).toHaveBeenCalledWith({ where: { id: 'w' }, data: { isVerified: false } });
    expect(notifications.notify.mock.calls.map((c: any[]) => c[0].type)).toEqual(['verification.expired', 'verification.expired']);
    expect(audit.record).toHaveBeenCalledTimes(2);
  });

  it('keeps the badge when a newer approved copy exists, and skips a case someone else already moved', async () => {
    prisma.verificationCase.findMany.mockResolvedValueOnce([{ id: 'c1', workerId: 'w', type: 'SELFIE' }, { id: 'c2', workerId: 'w', type: 'ID' }]);
    prisma.verificationCase.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    prisma.verificationCase.count.mockResolvedValue(1);
    expect((await make().sweep())!.expired).toBe(1);
    expect(prisma.worker.update).not.toHaveBeenCalled();
  });

  it('warns once about documents that run out soon', async () => {
    prisma.verificationCase.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'c3', workerId: 'w', type: 'TRADE_LICENSE' }]);
    const now = new Date('2026-12-01T00:00:00Z');
    expect(await make().sweep(now)).toEqual({ expired: 0, warned: 1 });
    expect(prisma.verificationCase.findMany.mock.calls[1][0].where).toMatchObject({ expiryNotifiedAt: null, expiresAt: { gt: now, lte: new Date('2026-12-31T00:00:00Z') } });
    expect(prisma.verificationCase.update).toHaveBeenCalledWith({ where: { id: 'c3' }, data: { expiryNotifiedAt: now } });
  });

  it('runs on a timer only when background jobs are on', () => {
    config.get.mockReturnValue(false);
    make().onModuleInit();
    expect(lease.expect).not.toHaveBeenCalled();
    config.get.mockReturnValue(true);
    const s = make();
    s.onModuleInit();
    expect(lease.expect).toHaveBeenCalledWith('verification-expiry', 3_600_000);
    s.onModuleDestroy();
  });
});
