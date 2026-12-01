import { answersComplete, answersToSend, questionsFor, words } from '../utils/intake';
import type { CatalogQuestion } from '../services/api';

const q = (key: string, type: CatalogQuestion['type'], extra: Partial<CatalogQuestion> = {}): CatalogQuestion => ({ key, type, issueCode: null, required: false, label: { en: key }, options: null, ...extra });
const choose = { options: [{ value: 'a', label: { en: 'A' } }, { value: 'b', label: { en: 'B' } }] };
const questions = [q('floor', 'SINGLE', { required: true, ...choose }), q('rooms', 'MULTI', choose), q('pets', 'YESNO'), q('count', 'NUMBER'), q('note', 'TEXT'), q('leak', 'YESNO', { issueCode: 'leaking_tap', required: true })];

describe('intake questions', () => {
  it('asks a problem question only when that problem is chosen', () => {
    expect(questionsFor({ questions }, []).map((x) => x.key)).not.toContain('leak');
    expect(questionsFor({ questions }, ['leaking_tap']).map((x) => x.key)).toContain('leak');
    expect(questionsFor(undefined, [])).toEqual([]);
  });

  it('is complete once required questions are answered and numbers are numbers', () => {
    const asked = questionsFor({ questions }, []);
    expect(answersComplete(asked, {})).toBe(false);
    expect(answersComplete(asked, { floor: 'a' })).toBe(true);
    expect(answersComplete(asked, { floor: 'a', count: 'two' })).toBe(false);
    expect(answersComplete(asked, { floor: 'a', count: ' 2.5 ' })).toBe(true);
    expect(answersComplete(questionsFor({ questions }, ['leaking_tap']), { floor: 'a', leak: false })).toBe(true);
  });

  it('sends only what is asked and still offered, with numbers as numbers', () => {
    expect(answersToSend(questionsFor({ questions }, []), { floor: 'a', rooms: ['b', 'gone'], pets: false, count: '3', note: '  hi ', leak: true })).toEqual({ floor: 'a', rooms: ['b'], pets: false, count: 3, note: 'hi' });
    expect(answersToSend(questionsFor({ questions }, []), { floor: 'gone', note: '   ' })).toEqual({});
    expect(answersToSend([], { floor: 'a' })).toBeUndefined();
  });

  it('falls back to English words', () => {
    expect(words({ en: 'Floor', ur: 'منزل' }, 'ur')).toBe('منزل');
    expect(words({ en: 'Floor' }, 'ar')).toBe('Floor');
    expect(words(null, 'en')).toBe('');
  });
});
