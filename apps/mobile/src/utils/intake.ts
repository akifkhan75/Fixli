import type { CatalogCategory, CatalogQuestion, Words } from '../services/api';

/** What the person has entered so far, by question key. Numbers stay as typed until sending. */
export type DraftAnswers = Record<string, string | string[] | boolean>;

/** Words in the app's language, else English. */
export const words = (w: Words | undefined | null, locale: string) => w?.[locale] || w?.en || '';

/** The questions for this category and these problems, in the order staff set. */
export function questionsFor(category: Pick<CatalogCategory, 'questions'> | undefined, issueCodes: string[]): CatalogQuestion[] {
  return (category?.questions ?? []).filter((q) => !q.issueCode || issueCodes.includes(q.issueCode));
}

const filled = (v: DraftAnswers[string] | undefined) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'string' && !v.trim());
const validNumber = (v: string) => /^\d{1,7}(\.\d+)?$/.test(v.trim()) && Number(v) <= 1_000_000;

/** True when every required question is answered and every number typed is a number. */
export function answersComplete(questions: CatalogQuestion[], answers: DraftAnswers): boolean {
  return questions.every((q) => {
    const v = answers[q.key];
    if (!filled(v)) return !q.required;
    return q.type !== 'NUMBER' || validNumber(String(v));
  });
}

/**
 * What to send: only answers to questions being asked (a changed problem drops old ones). A
 * category with no questions sends nothing at all.
 */
export function answersToSend(questions: CatalogQuestion[], answers: DraftAnswers): Record<string, unknown> | undefined {
  if (!questions.length) return undefined;
  const out: Record<string, unknown> = {};
  for (const q of questions) {
    const v = answers[q.key];
    if (!filled(v)) continue;
    // A choice that staff have since removed is not sent.
    const offered = new Set((q.options ?? []).map((o) => o.value));
    if (q.type === 'NUMBER') out[q.key] = Number(String(v).trim());
    else if (q.type === 'TEXT') out[q.key] = String(v).trim();
    else if (q.type === 'SINGLE') { if (typeof v === 'string' && offered.has(v)) out[q.key] = v; }
    else if (q.type === 'MULTI') { const kept = (Array.isArray(v) ? v : []).filter((x) => offered.has(x)); if (kept.length) out[q.key] = kept; }
    else if (typeof v === 'boolean') out[q.key] = v;
  }
  return out;
}
