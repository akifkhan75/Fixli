/** The marketplace controls (doc 12), as pure rules. Nothing here limits anything until staff set it. */
import { BadRequestException } from '@nestjs/common';
import { distanceKm } from '../matching/rules';

export const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH'] as const;
export const QUESTION_TYPES = ['SINGLE', 'MULTI', 'YESNO', 'NUMBER', 'TEXT'] as const;
export type Tr = Record<string, string>;

export interface Area { countryCode: string; city: string; latitude: number; longitude: number; radiusKm: number; categoryIds: string[] }

/** Is this place served for this kind of work? `areas` are the country's active ones; none = everywhere. */
export function inServiceArea(areas: Area[], place: { latitude?: number | null; longitude?: number | null; city?: string | null }, categoryId: string): boolean {
  if (!areas.length) return true;
  return areas.some((a) => {
    if (a.categoryIds.length && !a.categoryIds.includes(categoryId)) return false;
    if (place.latitude != null && place.longitude != null) return distanceKm(place.latitude, place.longitude, a.latitude, a.longitude) <= a.radiusKm;
    return !!place.city && place.city.trim().toLowerCase() === a.city.trim().toLowerCase();
  });
}

export interface Document { type: string; status: string; expiresAt: Date | null }

/** Required documents the professional does not currently hold. */
export function missingCredentials(required: string[], documents: Document[], now = new Date()): string[] {
  return required.filter((type) => !documents.some((d) => d.type === type && d.status === 'APPROVED' && (!d.expiresAt || d.expiresAt > now)));
}

export interface Question {
  key: string; type: string; issueCode: string | null; required: boolean; label: Tr;
  options: { value: string; label: Tr }[] | null;
}
export interface Answered { key: string; label: Tr; answer: Tr | string }

const yes: Tr = { en: 'Yes', ur: 'ہاں', ar: 'نعم' };
const no: Tr = { en: 'No', ur: 'نہیں', ar: 'لا' };
const bad = (error: { code: string; message: string }, key: string): never => { throw new BadRequestException({ ...error, details: { key } }); };

const joined = (labels: Tr[]): Tr => Object.fromEntries(Object.keys(labels[0] ?? {}).map((l) => [l, labels.map((x) => x[l] ?? x.en).join(', ')]));

/**
 * Checks answers against the questions that apply to the chosen problems and keeps a copy of the
 * words as asked, so later catalogue edits never change what a customer said.
 */
export function checkAnswers(questions: Question[], issueCodes: string[], answers: Record<string, unknown>): Answered[] {
  // Answers to anything not asked now are dropped, never refused: a phone may hold an older list
  // of questions, or a request that waited to be sent, and the customer could not fix either.
  const asked = questions.filter((q) => !q.issueCode || issueCodes.includes(q.issueCode));
  const out: Answered[] = [];
  for (const q of asked) {
    const raw = answers[q.key];
    const empty = raw === undefined || raw === null || raw === '' || (Array.isArray(raw) && !raw.length);
    if (empty) {
      if (q.required) bad({ code: 'QUESTION_REQUIRED', message: 'Please answer all the questions.' }, q.key);
      continue;
    }
    const invalid = () => bad({ code: 'INVALID_ANSWER', message: 'Please check your answers.' }, q.key);
    const option = (v: unknown) => q.options?.find((o) => o.value === v)?.label ?? invalid();
    let answer: Tr | string;
    if (q.type === 'SINGLE') answer = option(raw);
    else if (q.type === 'MULTI') answer = Array.isArray(raw) && new Set(raw).size === raw.length ? joined(raw.map(option)) : invalid();
    else if (q.type === 'YESNO') answer = typeof raw === 'boolean' ? (raw ? yes : no) : invalid();
    else if (q.type === 'NUMBER') answer = typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 && raw <= 1_000_000 ? String(raw) : invalid();
    else answer = typeof raw === 'string' && raw.trim().length <= 300 ? raw.trim() : invalid();
    out.push({ key: q.key, label: q.label, answer });
  }
  return out;
}
