import type { AiUsage } from './providers/ai-provider';

/** USD per million tokens, per model. From AI_PRICES; nothing is assumed. */
export type Prices = Record<string, { input: number; output: number }>;

/** AI_PRICES='{"model-name":{"input":0.1,"output":0.4}}'. Bad entries are ignored. */
export function parsePrices(json: string | undefined): Prices {
  if (!json?.trim()) return {};
  try {
    const raw = JSON.parse(json) as Record<string, { input?: unknown; output?: unknown }>;
    const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    return Object.fromEntries(Object.entries(raw).flatMap(([m, p]) => (p && ok(p.input) && ok(p.output) ? [[m, { input: p.input, output: p.output }]] : [])));
  } catch {
    return {};
  }
}

/** Millionths of a dollar (price per million × tokens), or null when this model has no price. */
export function costMicros(prices: Prices, model: string, usage: AiUsage | undefined): number | null {
  const p = prices[model];
  if (!p || !usage) return null;
  return Math.round(usage.inputTokens * p.input + usage.outputTokens * p.output);
}
