import { createHash } from 'crypto';

/** Who or what a flag is being asked about. Anything unknown never satisfies a condition on it. */
export interface FlagContext {
  userId?: string;
  userType?: string;
  country?: string | null;
  city?: string | null;
  /** Service category names, e.g. PLUMBING. */
  categories?: string[];
  signedUpAt?: Date | null;
}

export interface FlagRule {
  when: {
    countries?: string[];
    cities?: string[];
    categories?: string[];
    userTypes?: string[];
    userIds?: string[];
    signedUpAfter?: string;
    signedUpBefore?: string;
  };
  /** Only this share of users (stable per user and flag); left out = everyone who matches. */
  percent?: number;
  value: boolean;
}

/** 0-99, the same for a user and flag every time, and independent between flags. */
export function bucket(userId: string, key: string): number {
  return createHash('sha256').update(`${userId}:${key}`).digest().readUInt32BE(0) % 100;
}

const norm = (s: string) => s.trim().toLowerCase();
const among = (list: string[] | undefined, given: string | null | undefined) => !list?.length || (!!given && list.some((x) => norm(x) === norm(given)));

export function matches(rule: FlagRule, ctx: FlagContext, key: string): boolean {
  const w = rule.when;
  if (!among(w.countries, ctx.country) || !among(w.cities, ctx.city) || !among(w.userTypes, ctx.userType)) return false;
  // Ids are exact: no case folding.
  if (w.userIds?.length && !(ctx.userId && w.userIds.includes(ctx.userId))) return false;
  if (w.categories?.length && !ctx.categories?.some((c) => among(w.categories, c))) return false;
  if (w.signedUpAfter && !(ctx.signedUpAt && ctx.signedUpAt >= new Date(w.signedUpAfter))) return false;
  if (w.signedUpBefore && !(ctx.signedUpAt && ctx.signedUpAt < new Date(w.signedUpBefore))) return false;
  if (rule.percent !== undefined && rule.percent < 100 && !(ctx.userId && bucket(ctx.userId, key) < rule.percent)) return false;
  return true;
}

/** The first matching rule, or -1. */
export function firstMatch(rules: FlagRule[], ctx: FlagContext, key: string): number {
  return rules.findIndex((r) => matches(r, ctx, key));
}
