import { delayReason } from './job-delays';

describe('delayReason', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const ago = (m: number) => new Date(now.getTime() - m * 60_000);
  const limits = { notStartedMinutes: 30, confirmHours: 24 };
  const job = { status: 'ACCEPTED', scheduledFrom: null, bookedAt: null, etaMinutes: null, since: null };

  it('a booking is late only after its start (or the booking, whichever is later) plus the grace', () => {
    expect(delayReason({ ...job, bookedAt: ago(29) }, limits, now)).toBeNull();
    expect(delayReason({ ...job, bookedAt: ago(30) }, limits, now)).toBe('NOT_ON_THE_WAY');
    expect(delayReason({ ...job, bookedAt: ago(600), scheduledFrom: ago(10) }, limits, now)).toBeNull();
    expect(delayReason(job, limits, now)).toBeNull();
  });

  it('on the way is late at one and a half times the promised time', () => {
    expect(delayReason({ ...job, status: 'EN_ROUTE', etaMinutes: 20, since: ago(29) }, limits, now)).toBeNull();
    expect(delayReason({ ...job, status: 'EN_ROUTE', etaMinutes: 20, since: ago(30) }, limits, now)).toBe('ARRIVING_LATE');
    expect(delayReason({ ...job, status: 'EN_ROUTE', since: ago(89) }, limits, now)).toBeNull();
    expect(delayReason({ ...job, status: 'EN_ROUTE' }, limits, now)).toBeNull();
  });

  it('unconfirmed finished work counts after a day; other states never', () => {
    expect(delayReason({ ...job, status: 'AWAITING_CONFIRMATION', since: ago(24 * 60) }, limits, now)).toBe('NOT_CONFIRMED');
    expect(delayReason({ ...job, status: 'IN_PROGRESS', since: ago(9999) }, limits, now)).toBeNull();
  });
});
