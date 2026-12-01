import { bucket, firstMatch, matches, FlagRule } from './flag-rules';
import { FeatureFlagsService } from './feature-flags.service';

const rule = (when: FlagRule['when'], extra: Partial<FlagRule> = {}): FlagRule => ({ when, value: true, ...extra });

describe('flag rules', () => {
  const ctx = { userId: 'u1', userType: 'worker', country: 'PK', city: 'Karachi', categories: ['PLUMBING'], signedUpAt: new Date('2026-06-01') };

  it('every condition must hold; names ignore case, ids do not', () => {
    expect(matches(rule({ countries: ['PK'], cities: ['karachi'], categories: ['plumbing'], userTypes: ['worker'], userIds: ['u1'] }), ctx, 'K')).toBe(true);
    for (const when of [{ countries: ['AE'] }, { cities: ['Lahore'] }, { categories: ['PAINTING'] }, { userTypes: ['customer'] }, { userIds: ['U1'] }]) {
      expect(matches(rule(when), ctx, 'K')).toBe(false);
    }
  });

  it('a condition on something unknown never matches', () => {
    for (const when of [{ countries: ['PK'] }, { cities: ['Karachi'] }, { categories: ['PLUMBING'] }, { userIds: ['u1'] }, { signedUpAfter: '2026-01-01' }]) {
      expect(matches(rule(when), {}, 'K')).toBe(false);
    }
    expect(matches(rule({}, { percent: 50 }), {}, 'K')).toBe(false);
  });

  it('sign-up cohorts: from the first date, before the second', () => {
    expect(matches(rule({ signedUpAfter: '2026-06-01', signedUpBefore: '2026-06-02' }), ctx, 'K')).toBe(true);
    expect(matches(rule({ signedUpBefore: '2026-06-01' }), ctx, 'K')).toBe(false);
  });

  it('a percentage is stable per user, close to the share asked for, and grows without dropping anyone', () => {
    expect(bucket('u1', 'K')).toBe(bucket('u1', 'K'));
    const users = Array.from({ length: 2000 }, (_, i) => `user-${i}`);
    const in20 = users.filter((userId) => matches(rule({}, { percent: 20 }), { userId }, 'K'));
    expect(in20.length).toBeGreaterThan(320);
    expect(in20.length).toBeLessThan(480);
    expect(in20.every((userId) => matches(rule({}, { percent: 40 }), { userId }, 'K'))).toBe(true);
    expect(users.filter((u) => bucket(u, 'K') < 20)).not.toEqual(users.filter((u) => bucket(u, 'OTHER') < 20));
  });

  it('the first matching rule wins', () => {
    expect(firstMatch([rule({ cities: ['Lahore'] }), rule({ countries: ['PK'] }), rule({})], ctx, 'K')).toBe(1);
    expect(firstMatch([rule({ cities: ['Lahore'] })], ctx, 'K')).toBe(-1);
  });
});

describe('FeatureFlagsService targeting', () => {
  const prisma: any = { featureFlag: { findUnique: jest.fn() } };
  const config: any = { get: jest.fn(() => undefined) };

  it('without a context the default applies even if a rule would match everyone', async () => {
    prisma.featureFlag.findUnique.mockResolvedValue({ value: null, rules: [{ when: {}, value: false }], version: 1 });
    const flags = new FeatureFlagsService(prisma, config);
    expect(await flags.get('REQUIRE_JOB_PHOTOS')).toBe(true);
    expect(await flags.value('REQUIRE_JOB_PHOTOS')).toBe(true);
    expect(await flags.value('REQUIRE_JOB_PHOTOS', { userId: 'u' })).toBe(false);
  });

  it('the cache is per flag, and rules are judged for each caller', async () => {
    prisma.featureFlag.findUnique.mockClear();
    prisma.featureFlag.findUnique.mockResolvedValue({ value: false, rules: [{ when: { userIds: ['a'] }, value: true }], version: 1 });
    const flags = new FeatureFlagsService(prisma, config);
    expect([await flags.value('SHOW_PRICE_BANDS', { userId: 'a' }), await flags.value('SHOW_PRICE_BANDS', { userId: 'b' })]).toEqual([true, false]);
    expect(prisma.featureFlag.findUnique).toHaveBeenCalledTimes(1);
    expect(await flags.explain('SHOW_PRICE_BANDS', { userId: 'a' })).toEqual({ value: true, matchedRule: 0 });
    expect(JSON.stringify(await flags.resolveAll({ userId: 'b' }))).not.toContain('userIds');
  });
});
