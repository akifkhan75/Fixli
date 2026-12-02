/** Fixed rules for "worth a person's look", and for figures that moved unusually. */

export interface Finding { kind: string; userId: string; detail: Record<string, unknown> }

export const LIMITS = { accountsPerDevice: 3, noShows: 3, cancellations: 5, cancelShare: 0.5, flaggedMessages: 5, cashDisputes: 2 };

export function sharedDevices(rows: { deviceId: string; userIds: string[] }[]): Finding[] {
  return rows.filter((r) => r.userIds.length >= LIMITS.accountsPerDevice)
    .flatMap((r) => r.userIds.map((userId) => ({ kind: 'SHARED_DEVICE', userId, detail: { accounts: r.userIds.length, others: r.userIds.filter((u) => u !== userId).slice(0, 10) } })));
}

export function highCancellers(rows: { userId: string; cancelled: number; total: number }[]): Finding[] {
  return rows.filter((r) => r.cancelled >= LIMITS.cancellations && r.cancelled / r.total > LIMITS.cancelShare)
    .map((r) => ({ kind: 'CANCELLATIONS', userId: r.userId, detail: { cancelled: r.cancelled, of: r.total, days: 30 } }));
}

export interface Weekly { metric: string; weeks: number[] }
export interface Anomaly { metric: string; latest: number; usual: number; spread: number }

/** The last week against the ones before: more than two standard deviations (and not just by one or two). */
export function anomalies(series: Weekly[]): Anomaly[] {
  return series.flatMap(({ metric, weeks }) => {
    if (weeks.length < 5) return [];
    const before = weeks.slice(0, -1);
    const latest = weeks[weeks.length - 1];
    const mean = before.reduce((a, b) => a + b, 0) / before.length;
    const sd = Math.sqrt(before.reduce((a, b) => a + (b - mean) ** 2, 0) / before.length);
    return Math.abs(latest - mean) > Math.max(2 * sd, 3) ? [{ metric, latest, usual: Math.round(mean * 10) / 10, spread: Math.round(sd * 10) / 10 }] : [];
  });
}
