import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { prismaMock } from '../testing/prisma-mock';
import { AdminAiService } from './admin-ai.service';

describe('AdminAiService', () => {
  let prisma: any;
  const audit = { record: jest.fn() };
  const flags = { get: jest.fn() };
  const ai = { staffDraft: jest.fn() };
  let svc: AdminAiService;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma = prismaMock();
    flags.get.mockResolvedValue(true);
    ai.staffDraft.mockResolvedValue('A draft.');
    svc = new AdminAiService(prisma, audit as any, flags as any, ai as any);
  });

  it('switched off: every helper refuses before reading anything or calling the model', async () => {
    flags.get.mockResolvedValue(false);
    for (const call of [() => svc.summariseIncident('i', 's'), () => svc.summariseDispute('d', 's'), () => svc.explainAnomaly('Requests', 's')]) {
      await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(ai.staffDraft).not.toHaveBeenCalled();
    expect(prisma.incident.findUnique).not.toHaveBeenCalled();
    expect(await svc.helpers()).toEqual({ enabled: false });
  });

  it('an incident goes to the model without names or numbers, and the draft is audited', async () => {
    prisma.incident.findUnique.mockResolvedValue({ type: 'SOS', kind: 'GAS', severity: 'PROPERTY_DAMAGE', status: 'OPEN', targetId: 't', latitude: 24.9, longitude: 67.1, description: 'Ayesha says Bilal rang 03001234567', reporter: { name: 'Ayesha Khan' }, notes: [{ text: 'Called Ayesha' }] });
    prisma.user.findUnique.mockResolvedValue({ name: 'Bilal' });
    const out = await svc.summariseIncident('i', 's');
    const prompt = ai.staffDraft.mock.calls[0][2] as string;
    expect(prompt).not.toMatch(/Ayesha|Bilal|0300|24\.9|67\.1/);
    expect(prompt).toContain('[reporter]');
    expect(prompt).toContain('untrusted DATA');
    expect(out).toEqual({ draft: 'A draft.', note: expect.stringContaining('AI draft') });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'ai.draft_made', entityType: 'Incident', entityId: 'i' }));
  });

  it('a dispute is redacted the same way; unknown records are 404', async () => {
    prisma.dispute.findUnique.mockResolvedValue({ category: 'QUALITY', status: 'OPEN', reason: 'Bilal left', description: 'mail ayesha@x.com', appealReason: null, raisedBy: { name: 'Ayesha' }, project: null, jobRequest: { title: 'Tap for Ayesha', status: 'COMPLETED', customer: { name: 'Ayesha' }, assignedWorker: { user: { name: 'Bilal' } }, events: [{ type: 'STARTED', createdAt: new Date(0) }] } });
    await svc.summariseDispute('d', 's');
    expect(ai.staffDraft.mock.calls[0][2]).not.toMatch(/Ayesha|Bilal|ayesha@/);
    prisma.dispute.findUnique.mockResolvedValue(null);
    await expect(svc.summariseDispute('x', 's')).rejects.toBeInstanceOf(NotFoundException);
    prisma.incident.findUnique.mockResolvedValue(null);
    await expect(svc.summariseIncident('x', 's')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('explains only a figure that is unusual, from numbers alone', async () => {
    jest.spyOn(svc, 'anomalies').mockResolvedValue({ items: [{ metric: 'Requests', latest: 30, usual: 10, spread: 1 }], series: [] as never });
    await svc.explainAnomaly('Requests', 's');
    expect(ai.staffDraft).toHaveBeenCalledWith('s', 'staff_anomaly', expect.stringContaining('"latest":30'));
    await expect(svc.explainAnomaly('Disputes opened', 's')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists signals with who they are about, and dismisses once', async () => {
    prisma.fraudSignal.findMany.mockResolvedValue([{ id: 'f', userId: 'u' }]);
    prisma.user.findMany.mockResolvedValue([{ id: 'u', name: 'U' }]);
    expect((await svc.signals('OPEN')).items[0].user).toMatchObject({ name: 'U' });
    prisma.fraudSignal.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await svc.dismiss('f', 's', 'family phone');
    await expect(svc.dismiss('f', 's', 'again')).rejects.toMatchObject({ response: { code: 'SIGNAL_CLOSED' } });
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
