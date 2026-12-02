import { normaliseDigits } from '../chat/contact-detector';

/**
 * Removes what identifies a person before staff text goes to the AI provider: names of the people
 * involved, email addresses, links, and any long run of digits (phones, ID and account numbers).
 * It cannot recognise an address written in a sentence, so addresses are never sent as fields and
 * the page says to check the text.
 */
export function redact(text: string | null | undefined, names: Record<string, string | null | undefined> = {}): string {
  let out = normaliseDigits(text ?? '');
  out = out.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]');
  out = out.replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]');
  // Seven or more digits, allowing spaces, dots, dashes and brackets between them.
  out = out.replace(/\+?\d(?:[\s().-]*\d){6,}/g, '[number]');
  const parts = Object.entries(names).flatMap(([role, name]) => {
    const full = name?.trim();
    if (!full) return [];
    return [full, ...full.split(/\s+/).filter((w) => w.length >= 3)].map((word) => ({ role, word }));
  }).sort((a, b) => b.word.length - a.word.length);
  for (const { role, word } of parts) {
    const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`, 'giu'), `[${role}]`);
  }
  return out;
}
