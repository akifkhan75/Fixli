import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { firstMatch, FlagContext, FlagRule } from './flag-rules';

/** The switches staff may change without a release. Anything else is rejected. */
export const FLAGS = {
  REQUIRE_JOB_PHOTOS: { type: 'boolean', description: 'Start and Finish need a photo (or a stated reason).', env: 'REQUIRE_JOB_PHOTOS', default: true },
  AI_STAFF_HELPERS: { type: 'boolean', description: 'Staff may ask the AI to summarise incidents and disputes and explain figures. Sends redacted text to the AI provider (O9).', env: null, default: false },
  SHOW_PRICE_BANDS: { type: 'boolean', description: 'Show approved price ranges on the request review screen (O1).', env: null, default: false },
} as const;
export type FlagKey = keyof typeof FLAGS;

const TTL = 30_000;

interface Stored { value: unknown; rules: FlagRule[]; version: number; setByStaff: boolean }

@Injectable()
export class FeatureFlagsService {
  /** Per flag, never per user: rules are evaluated on each call. */
  private cache = new Map<string, { at: number; stored: Stored }>();
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  private async load(key: FlagKey): Promise<Stored> {
    const hit = this.cache.get(key);
    if (hit && hit.at > Date.now() - TTL) return hit.stored;
    const row = await this.prisma.featureFlag.findUnique({ where: { key } });
    const def = FLAGS[key];
    const envVal = def.env ? this.config.get(def.env) : undefined;
    // Database value if staff set one, else the environment, else the default.
    const set = row?.value !== undefined && row?.value !== null;
    const stored: Stored = {
      value: set ? row!.value : envVal !== undefined ? envVal : def.default,
      rules: Array.isArray(row?.rules) ? (row!.rules as unknown as FlagRule[]) : [],
      version: row?.version ?? 0,
      setByStaff: set,
    };
    this.cache.set(key, { at: Date.now(), stored });
    return stored;
  }

  /** The flag's default: what applies to anyone no rule picks out. */
  async get<T = unknown>(key: FlagKey): Promise<T> {
    return (await this.load(key)).value as T;
  }

  /** The value for one person or job: the first matching rule, else the default. */
  async value<T = unknown>(key: FlagKey, ctx?: FlagContext): Promise<T> {
    const { value, rules } = await this.load(key);
    if (!ctx) return value as T;
    const i = firstMatch(rules, ctx, key);
    return (i < 0 ? value : rules[i].value) as T;
  }

  /** Every flag's value for this caller: values only, never the rules (they name other people). */
  async resolveAll(ctx: FlagContext): Promise<Record<string, unknown>> {
    return Object.fromEntries(await Promise.all((Object.keys(FLAGS) as FlagKey[]).map(async (k) => [k, await this.value(k, ctx)])));
  }

  /** Staff: what would this person get, and why. */
  async explain(key: FlagKey, ctx: FlagContext) {
    const { value, rules } = await this.load(key);
    const i = firstMatch(rules, ctx, key);
    return { value: i < 0 ? value : rules[i].value, matchedRule: i < 0 ? null : i };
  }

  async list() {
    return Promise.all((Object.keys(FLAGS) as FlagKey[]).map(async (key) => {
      const { value, rules, version, setByStaff } = await this.load(key);
      return { key, ...FLAGS[key], value, rules, version, setByStaff };
    }));
  }

  async set(key: FlagKey, value: boolean, staffId: string) {
    await this.prisma.featureFlag.upsert({
      where: { key }, create: { key, value: value as Prisma.InputJsonValue, updatedById: staffId }, update: { value: value as Prisma.InputJsonValue, updatedById: staffId },
    });
    this.cache.delete(key);
  }

  /** Replace the rules. Refused (null) when someone saved since `baseVersion`. */
  async setRules(key: FlagKey, rules: FlagRule[], baseVersion: number, staffId: string): Promise<{ before: FlagRule[]; version: number } | null> {
    const out = await this.prisma.$transaction(async (tx) => {
      await tx.featureFlag.upsert({ where: { key }, create: { key }, update: {} });
      const before = await tx.featureFlag.findUniqueOrThrow({ where: { key } });
      const r = await tx.featureFlag.updateMany({
        where: { key, version: baseVersion },
        data: { rules: rules as unknown as Prisma.InputJsonValue, version: { increment: 1 }, updatedById: staffId },
      });
      return r.count ? { before: (before.rules ?? []) as unknown as FlagRule[], version: baseVersion + 1 } : null;
    });
    this.cache.delete(key);
    return out;
  }
}
