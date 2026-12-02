import { costMicros, parsePrices } from './pricing';
import { redact } from './redaction';

describe('redact', () => {
  const names = { customer: 'Ayesha Khan', professional: 'Bilal' };

  it('removes names (whole words, any case), emails, links and long numbers', () => {
    const out = redact('AYESHA called Bilal on +92 300-123 4567, mail a.k@x.com, see www.site.pk/a and CNIC 42101-1234567-1. Ayesha Khan agreed.', names);
    expect(out).toBe('[customer] called [professional] on [number], mail [email], see [link] and CNIC [number]. [customer] agreed.');
  });

  it('catches numbers written in Urdu and Arabic digits', () => {
    expect(redact('فون ۰۳۰۰۱۲۳۴۵۶۷', {})).toContain('[number]');
    expect(redact('رقم ٠٣٠٠١٢٣٤٥٦٧', {})).toContain('[number]');
  });

  it('leaves prices, short numbers and other words alone', () => {
    expect(redact('Paid Rs 2,500 at 14:30 for 3 taps. Khanna fixed it.', names)).toBe('Paid Rs 2,500 at 14:30 for 3 taps. Khanna fixed it.');
    expect(redact(null, names)).toBe('');
  });
});

describe('AI cost', () => {
  const prices = parsePrices('{"m":{"input":0.5,"output":2},"bad":{"input":"x","output":1},"neg":{"input":-1,"output":1}}');

  it('is per million tokens, in millionths of a dollar', () => {
    expect(costMicros(prices, 'm', { inputTokens: 1000, outputTokens: 200 })).toBe(900);
  });

  it('is unknown, never zero, without a price or a token count', () => {
    expect(Object.keys(prices)).toEqual(['m']);
    expect(costMicros(prices, 'other', { inputTokens: 1, outputTokens: 1 })).toBeNull();
    expect(costMicros(prices, 'm', undefined)).toBeNull();
    expect(parsePrices('not json')).toEqual({});
    expect(parsePrices(undefined)).toEqual({});
  });
});
