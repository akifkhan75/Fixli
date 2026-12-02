/** Used when the professional gave no arrival time with their price. */
export const DEFAULT_ETA_MINUTES = 60;
/** On the way for this many times the promised arrival time counts as late. */
export const ETA_GRACE = 1.5;

export interface DelayInput {
  status: string;
  scheduledFrom: Date | null;
  bookedAt: Date | null;
  etaMinutes: number | null;
  /** When the job entered its current status. */
  since: Date | null;
}

/** Why staff should look at a live job, or null when it is on time. */
export function delayReason(j: DelayInput, limits: { notStartedMinutes: number; confirmHours: number }, now: Date): string | null {
  const minutes = (from: Date) => Math.floor((now.getTime() - from.getTime()) / 60_000);
  if (j.status === 'ACCEPTED') {
    // A booking for later is only late after its start time; "now" bookings count from the booking.
    const starts = [j.scheduledFrom, j.bookedAt].filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0];
    return starts && minutes(starts) >= limits.notStartedMinutes ? 'NOT_ON_THE_WAY' : null;
  }
  if (j.status === 'EN_ROUTE') {
    return j.since && minutes(j.since) >= (j.etaMinutes ?? DEFAULT_ETA_MINUTES) * ETA_GRACE ? 'ARRIVING_LATE' : null;
  }
  if (j.status === 'AWAITING_CONFIRMATION') {
    return j.since && minutes(j.since) >= limits.confirmHours * 60 ? 'NOT_CONFIRMED' : null;
  }
  return null;
}
