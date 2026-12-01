import { BadRequestException, NotFoundException } from '@nestjs/common';
import { prismaMock } from '../testing/prisma-mock';
import { AdminMarketplaceService } from './admin-marketplace.service';

describe('AdminMarketplaceService', () => {
  let prisma: any;
  const audit = { record: jest.fn() };
  let svc: AdminMarketplaceService;
  const area = { countryCode: 'PK', name: ' Central ', city: ' Karachi ', latitude: 1, longitude: 2, radiusKm: 10 };
  const code = (c: string) => ({ response: { code: c } });

  beforeEach(() => {
    jest.resetAllMocks();
    prisma = prismaMock();
    svc = new AdminMarketplaceService(prisma, audit as any);
  });

  describe('category controls', () => {
    it('404s an unknown category', async () => {
      prisma.serviceCategory.findUnique.mockResolvedValue(null);
      await expect(svc.setControls('c', 's', {})).rejects.toBeInstanceOf(NotFoundException);
    });

    it('keeps only known languages, needs English, and reports who still qualifies', async () => {
      prisma.serviceCategory.findUnique.mockResolvedValue({ riskLevel: 'LOW', requiredCredentials: [], safetyTips: null });
      await expect(svc.setControls('c', 's', { safetyTips: { ur: 'x' } })).rejects.toMatchObject(code('ENGLISH_REQUIRED'));
      prisma.serviceCategory.update.mockResolvedValue({ riskLevel: 'HIGH', requiredCredentials: ['INSURANCE'], safetyTips: {} });
      prisma.worker.count.mockResolvedValueOnce(5).mockResolvedValueOnce(2);
      const out = await svc.setControls('c', 's', { riskLevel: 'HIGH', requiredCredentials: ['INSURANCE'], safetyTips: { en: ' Careful ', fr: 'non', ar: '' } });
      expect(prisma.serviceCategory.update.mock.calls[0][0].data.safetyTips).toEqual({ en: 'Careful' });
      expect(out).toMatchObject({ professionals: 5, holdingDocuments: 2 });
      expect(prisma.worker.count.mock.calls[1][0].where.AND).toHaveLength(1);
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'catalog.controls_saved' }));
    });

    it('an empty set of tips removes them', async () => {
      prisma.serviceCategory.findUnique.mockResolvedValue({ riskLevel: 'LOW', requiredCredentials: [] });
      prisma.serviceCategory.update.mockResolvedValue({ requiredCredentials: [] });
      prisma.worker.count.mockResolvedValue(0);
      await svc.setControls('c', 's', { safetyTips: {} });
      expect(String(prisma.serviceCategory.update.mock.calls[0][0].data.safetyTips)).toContain('DbNull');
    });
  });

  describe('questions', () => {
    const q = { key: 'floor', type: 'SINGLE' as const, label: { en: 'Floor?' }, options: [{ value: 'a', label: { en: 'A' } }, { value: 'b', label: { en: 'B' } }] };
    beforeEach(() => prisma.serviceCategory.findUnique.mockResolvedValue({ issues: [{ code: 'leak' }] }));

    it('refuses an unknown category, problem, or too few or repeated answers', async () => {
      prisma.serviceCategory.findUnique.mockResolvedValueOnce(null);
      await expect(svc.saveQuestion('c', 's', q)).rejects.toBeInstanceOf(NotFoundException);
      await expect(svc.saveQuestion('c', 's', { ...q, issueCode: 'nope' })).rejects.toMatchObject(code('UNKNOWN_PROBLEM'));
      await expect(svc.saveQuestion('c', 's', { ...q, options: [q.options[0]] })).rejects.toMatchObject(code('NEEDS_OPTIONS'));
      await expect(svc.saveQuestion('c', 's', { ...q, options: undefined })).rejects.toMatchObject(code('NEEDS_OPTIONS'));
      await expect(svc.saveQuestion('c', 's', { ...q, options: [q.options[0], q.options[0]] })).rejects.toMatchObject(code('DUPLICATE_OPTION'));
    });

    it('saves by key and keeps no answers for a yes/no question', async () => {
      prisma.serviceQuestion.upsert.mockResolvedValue({ id: 'q' });
      await svc.saveQuestion('c', 's', { ...q, type: 'YESNO', issueCode: 'leak' });
      const arg = prisma.serviceQuestion.upsert.mock.calls[0][0];
      expect(arg.where).toEqual({ categoryId_key: { categoryId: 'c', key: 'floor' } });
      expect(String(arg.create.options)).toContain('DbNull');
      expect(arg.create).toMatchObject({ issueCode: 'leak', required: false, isActive: true });
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'catalog.question_saved' }));
    });
  });

  describe('service areas', () => {
    it('trims, checks the services exist, and audits create and update', async () => {
      prisma.serviceCategory.count.mockResolvedValue(0);
      await expect(svc.createArea('s', { ...area, categoryIds: ['gone'] })).rejects.toBeInstanceOf(BadRequestException);
      prisma.serviceArea.create.mockResolvedValue({ id: 'a' });
      await svc.createArea('s', area);
      expect(prisma.serviceArea.create.mock.calls[0][0].data).toMatchObject({ name: 'Central', city: 'Karachi', categoryIds: [], isActive: true });
      prisma.serviceArea.findUnique.mockResolvedValueOnce(null);
      await expect(svc.updateArea('x', 's', area)).rejects.toBeInstanceOf(NotFoundException);
      prisma.serviceArea.findUnique.mockResolvedValue({ id: 'a' });
      prisma.serviceArea.update.mockResolvedValue({ id: 'a' });
      await svc.updateArea('a', 's', { ...area, isActive: false });
      expect(audit.record.mock.calls.map((c) => c[0].action)).toEqual(['config.area_created', 'config.area_updated']);
      await svc.areas();
    });
  });

  describe('emergencies', () => {
    it('lists every dispatching kind with the staff rule or the built-in one', async () => {
      prisma.emergencyClass.findMany.mockResolvedValue([{ kind: 'GAS', categoryNames: ['X'], acceptSeconds: 60 }]);
      const out = await svc.emergencyClasses();
      expect(out.find((x) => x.kind === 'GAS')).toMatchObject({ categoryNames: ['X'], acceptSeconds: 60, builtIn: 'PLUMBING' });
      expect(out.find((x) => x.kind === 'WATER')).toMatchObject({ categoryNames: null, builtIn: 'PLUMBING' });
    });

    it('saves only real services for a known kind, and reset audits only when there was a rule', async () => {
      await expect(svc.saveEmergencyClass('FIRE', 's', { categoryNames: ['A'] })).rejects.toBeInstanceOf(NotFoundException);
      prisma.serviceCategory.findMany.mockResolvedValueOnce([]);
      await expect(svc.saveEmergencyClass('GAS', 's', { categoryNames: ['A'] })).rejects.toMatchObject(code('UNKNOWN_CATEGORY'));
      prisma.serviceCategory.findMany.mockResolvedValue([{ name: 'A' }]);
      prisma.emergencyClass.upsert.mockResolvedValue({ kind: 'GAS' });
      await svc.saveEmergencyClass('GAS', 's', { categoryNames: ['A'] });
      prisma.emergencyClass.findUnique.mockResolvedValueOnce(null);
      await svc.resetEmergencyClass('GAS', 's');
      expect(prisma.emergencyClass.delete).not.toHaveBeenCalled();
      prisma.emergencyClass.findUnique.mockResolvedValue({ kind: 'GAS' });
      await svc.resetEmergencyClass('GAS', 's');
      expect(audit.record.mock.calls.map((c) => c[0].action)).toEqual(['config.emergency_saved', 'config.emergency_reset']);
    });
  });
});
