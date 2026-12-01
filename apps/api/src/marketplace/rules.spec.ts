import { checkAnswers, inServiceArea, missingCredentials, Question } from './rules';
import { MarketplaceService } from './marketplace.service';
import { SOS_WITHOUT_DOCUMENTS } from '../safety/sos-categories';

describe('service areas', () => {
  const karachi = { countryCode: 'PK', city: 'Karachi', latitude: 24.86, longitude: 67.0, radiusKm: 30, categoryIds: [] as string[] };

  it('no areas set up means everywhere', () => {
    expect(inServiceArea([], { city: 'Anywhere' }, 'c')).toBe(true);
  });

  it('by distance when there is a pin, by city name when there is not', () => {
    expect(inServiceArea([karachi], { latitude: 24.92, longitude: 67.09, city: 'Wrong' }, 'c')).toBe(true);
    expect(inServiceArea([karachi], { latitude: 31.5, longitude: 74.3, city: 'Karachi' }, 'c')).toBe(false);
    expect(inServiceArea([karachi], { city: ' karachi ' }, 'c')).toBe(true);
    expect(inServiceArea([karachi], {}, 'c')).toBe(false);
  });

  it('an area can serve only some services', () => {
    const some = { ...karachi, categoryIds: ['plumb'] };
    expect(inServiceArea([some], { city: 'Karachi' }, 'plumb')).toBe(true);
    expect(inServiceArea([some], { city: 'Karachi' }, 'paint')).toBe(false);
    expect(inServiceArea([some, karachi], { city: 'Karachi' }, 'paint')).toBe(true);
  });
});

describe('required documents', () => {
  const now = new Date('2026-12-01');
  it('needs each type approved and in date', () => {
    const docs = [{ type: 'TRADE_LICENSE', status: 'APPROVED', expiresAt: new Date('2027-01-01') }, { type: 'INSURANCE', status: 'APPROVED', expiresAt: new Date('2026-11-01') }, { type: 'ID', status: 'SUBMITTED', expiresAt: null }];
    expect(missingCredentials(['TRADE_LICENSE', 'INSURANCE', 'ID'], docs, now)).toEqual(['INSURANCE', 'ID']);
    expect(missingCredentials([], [], now)).toEqual([]);
    expect(missingCredentials(['ID'], [{ type: 'ID', status: 'APPROVED', expiresAt: null }], now)).toEqual([]);
  });
});

describe('intake answers', () => {
  const q = (key: string, type: string, extra: Partial<Question> = {}): Question => ({ key, type, issueCode: null, required: false, label: { en: key }, options: null, ...extra });
  const questions = [
    q('floor', 'SINGLE', { required: true, options: [{ value: 'g', label: { en: 'Ground', ur: 'گراؤنڈ' } }] }),
    q('rooms', 'MULTI', { options: [{ value: 'k', label: { en: 'Kitchen' } }, { value: 'b', label: { en: 'Bath' } }] }),
    q('pets', 'YESNO'), q('taps', 'NUMBER'), q('note', 'TEXT'), q('leak', 'YESNO', { issueCode: 'leaking_tap', required: true }),
  ];

  it('keeps the words as asked', () => {
    expect(checkAnswers(questions, [], { floor: 'g', rooms: ['k', 'b'], pets: false, taps: 2, note: ' side door ' })).toEqual([
      { key: 'floor', label: { en: 'floor' }, answer: { en: 'Ground', ur: 'گراؤنڈ' } },
      { key: 'rooms', label: { en: 'rooms' }, answer: { en: 'Kitchen, Bath' } },
      { key: 'pets', label: { en: 'pets' }, answer: expect.objectContaining({ en: 'No' }) },
      { key: 'taps', label: { en: 'taps' }, answer: '2' },
      { key: 'note', label: { en: 'note' }, answer: 'side door' },
    ]);
  });

  it('asks a problem question only when that problem is chosen, and drops answers to anything not asked', () => {
    expect(checkAnswers(questions, [], { floor: 'g', leak: true, gone: 'x' }).map((a) => a.key)).toEqual(['floor']);
    expect(() => checkAnswers(questions, ['leaking_tap'], { floor: 'g' })).toThrow(expect.objectContaining({ response: expect.objectContaining({ code: 'QUESTION_REQUIRED' }) }));
  });

  it.each([['floor', 'x'], ['rooms', ['k', 'k']], ['rooms', 'k'], ['pets', 'yes'], ['taps', -1], ['taps', '2'], ['note', 'x'.repeat(301)]])('refuses %s = %p', (key, value) => {
    expect(() => checkAnswers(questions, [], { floor: 'g', [key as string]: value })).toThrow(expect.objectContaining({ response: expect.objectContaining({ code: 'INVALID_ANSWER' }) }));
  });
});

describe('MarketplaceService', () => {
  const prisma: any = { serviceCategory: { findUnique: jest.fn(), findMany: jest.fn() }, worker: { findUnique: jest.fn() }, incident: { count: jest.fn() }, emergencyClass: { findUnique: jest.fn() }, serviceQuestion: { findMany: jest.fn() } };
  const svc = new MarketplaceService(prisma);
  beforeEach(() => jest.resetAllMocks());

  it('old apps send no answers: nothing is checked', async () => {
    expect(await svc.answers('c', [], undefined)).toBeUndefined();
    expect(prisma.serviceQuestion.findMany).not.toHaveBeenCalled();
  });

  it('a category with no controls never looks at the professional', async () => {
    prisma.serviceCategory.findUnique.mockResolvedValue({ requiredCredentials: [], riskLevel: 'LOW' });
    await expect(svc.assertQualified('w', 'c')).resolves.toBeUndefined();
    expect(prisma.worker.findUnique).not.toHaveBeenCalled();
  });

  it('names the missing document; high risk needs the badge and no open report', async () => {
    prisma.serviceCategory.findUnique.mockResolvedValue({ requiredCredentials: ['TRADE_LICENSE'], riskLevel: 'LOW' });
    prisma.worker.findUnique.mockResolvedValue({ isVerified: true, verifications: [] });
    await expect(svc.assertQualified('w', 'c')).rejects.toMatchObject({ response: { code: 'CREDENTIAL_REQUIRED', details: { missing: ['TRADE_LICENSE'] } } });
    prisma.serviceCategory.findUnique.mockResolvedValue({ requiredCredentials: [], riskLevel: 'HIGH' });
    prisma.incident.count.mockResolvedValue(1);
    await expect(svc.assertQualified('w', 'c')).rejects.toMatchObject({ response: { code: 'NOT_FOR_HIGH_RISK' } });
    prisma.incident.count.mockResolvedValue(0);
    await expect(svc.assertQualified('w', 'c')).resolves.toBeUndefined();
    prisma.worker.findUnique.mockResolvedValue({ isVerified: false, verifications: [] });
    await expect(svc.assertQualified('w', 'c')).rejects.toMatchObject({ response: { code: 'NOT_FOR_HIGH_RISK' } });
  });

  it('gas and water SOS ask for no documents; high risk rules still apply; electrical keeps them', async () => {
    expect(SOS_WITHOUT_DOCUMENTS).toEqual(['WATER', 'GAS']);
    prisma.serviceCategory.findUnique.mockResolvedValue({ requiredCredentials: ['TRADE_LICENSE'], riskLevel: 'LOW' });
    await expect(svc.assertQualified('w', 'c', { skipDocuments: true })).resolves.toBeUndefined();
    prisma.serviceCategory.findUnique.mockResolvedValue({ requiredCredentials: ['TRADE_LICENSE'], riskLevel: 'HIGH' });
    prisma.worker.findUnique.mockResolvedValue({ isVerified: false, verifications: [] });
    await expect(svc.assertQualified('w', 'c', { skipDocuments: true })).rejects.toMatchObject({ response: { code: 'NOT_FOR_HIGH_RISK' } });
    expect(MarketplaceService.qualifiedSql('c', { skipDocuments: true }).sql).not.toContain('requiredCredentials');
    expect(MarketplaceService.qualifiedSql('c').sql).toContain('requiredCredentials');
  });

  it('SOS falls back to the built-in trade when there is no rule, or the rule points nowhere', async () => {
    const plumb = { id: 'p', name: 'PLUMBING', isActive: true };
    prisma.emergencyClass.findUnique.mockResolvedValue(null);
    prisma.serviceCategory.findMany.mockResolvedValue([plumb]);
    expect(await svc.emergency('GAS', 'PLUMBING')).toEqual({ categoryId: 'p', acceptSeconds: null });
    prisma.emergencyClass.findUnique.mockResolvedValue({ categoryNames: ['GAS_FITTING'], acceptSeconds: 60 });
    expect(await svc.emergency('GAS', 'PLUMBING')).toEqual({ categoryId: 'p', acceptSeconds: 60 });
    prisma.serviceCategory.findMany.mockResolvedValue([plumb, { id: 'g', name: 'GAS_FITTING', isActive: true }]);
    expect((await svc.emergency('GAS', 'PLUMBING'))!.categoryId).toBe('g');
    prisma.serviceCategory.findMany.mockResolvedValue([]);
    expect(await svc.emergency('GAS', 'PLUMBING')).toBeNull();
  });
});
