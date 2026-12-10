/** The checks that say whether Trova's money records agree with each other. Pure: easy to test. */

export interface Mismatch { kind: string; entity: string; id: string; expected: number | null; actual: number | null; message: string }

export interface Books {
  /** Card stages released in the period. */
  released: { id: string; milestoneId: string; releasedAmount: number | null; amount: number; commission: number | null }[];
  /** Direct stages released in the period. */
  direct: { id: string; milestoneId: string; commission: number | null }[];
  cash: { id: string; jobRequestId: string }[];
  payouts: { id: string; amount: number; status: string }[];
  refunds: { id: string; amount: number; status: string; afterRelease: boolean; createdAt: Date }[];
  chargebacks: { id: string; amount: number; chargedProfessional: boolean }[];
  settlements: { id: string; amount: number }[];
  /** Ledger entries for the keys above. */
  entries: Map<string, number>;
  balances: { workerId: string; balance: number; ledgerSum: number }[];
}

/** A refund the provider has not accepted after this long needs a person. */
export const STUCK_REFUND_HOURS = 24;

/** Every ledger key the checks will look up. */
export function expectedKeys(b: Omit<Books, 'entries' | 'balances'>): string[] {
  return [
    ...b.released.flatMap((p) => [`escrow:${p.milestoneId}`, `commission:stage:${p.milestoneId}`]),
    ...b.direct.map((p) => `commission:stage:${p.milestoneId}`),
    ...b.cash.map((p) => `commission:${p.jobRequestId}`),
    ...b.payouts.flatMap((p) => [`payout:${p.id}`, `payout-reversal:${p.id}`]),
    ...b.refunds.map((r) => `refund:${r.id}`),
    ...b.chargebacks.map((c) => `chargeback:${c.id}`),
    ...b.settlements.map((s) => `settlement:${s.id}`),
  ];
}

export function reconcile(b: Books, now = new Date()): Mismatch[] {
  const out: Mismatch[] = [];
  /** `expected` null: any amount will do, the entry only has to exist. */
  const need = (kind: string, entity: string, id: string, key: string, expected: number | null, message: string) => {
    const actual = b.entries.get(key);
    if (actual === undefined || (expected !== null && actual !== expected)) out.push({ kind, entity, id, expected, actual: actual ?? null, message });
  };
  for (const p of b.released) {
    need('ESCROW_CREDIT', 'ProjectPayment', p.id, `escrow:${p.milestoneId}`, -(p.releasedAmount ?? p.amount), 'Released card money is not credited to the professional correctly');
    need('STAGE_FEE', 'ProjectPayment', p.id, `commission:stage:${p.milestoneId}`, p.commission, "The stage's fee is not on the ledger correctly");
  }
  for (const p of b.direct) need('STAGE_FEE', 'ProjectPayment', p.id, `commission:stage:${p.milestoneId}`, p.commission, "The stage's fee is not on the ledger correctly");
  for (const p of b.cash) need('CASH_FEE', 'Payment', p.id, `commission:${p.jobRequestId}`, null, 'Confirmed cash with no fee booked');
  for (const p of b.payouts) {
    need('PAYOUT', 'Payout', p.id, `payout:${p.id}`, p.amount, 'Payout is not on the ledger correctly');
    if (p.status === 'FAILED') need('PAYOUT_REVERSAL', 'Payout', p.id, `payout-reversal:${p.id}`, -p.amount, 'Failed payout was not reversed');
    else if (b.entries.has(`payout-reversal:${p.id}`)) out.push({ kind: 'PAYOUT_REVERSAL', entity: 'Payout', id: p.id, expected: null, actual: b.entries.get(`payout-reversal:${p.id}`)!, message: 'Reversed on the ledger but not marked failed' });
  }
  for (const r of b.refunds) {
    if (r.status === 'SENT' && r.afterRelease) need('REFUND', 'Refund', r.id, `refund:${r.id}`, r.amount, 'Refund of released money is not charged back to the professional');
    if (r.status === 'PENDING' && now.getTime() - r.createdAt.getTime() > STUCK_REFUND_HOURS * 3600_000) {
      out.push({ kind: 'REFUND_STUCK', entity: 'Refund', id: r.id, expected: r.amount, actual: null, message: `The card provider has not accepted this refund for over ${STUCK_REFUND_HOURS} hours` });
    }
  }
  for (const c of b.chargebacks) if (c.chargedProfessional) need('CHARGEBACK', 'Chargeback', c.id, `chargeback:${c.id}`, c.amount, 'Chargeback was not charged to the professional');
  for (const s of b.settlements) need('SETTLEMENT', 'Settlement', s.id, `settlement:${s.id}`, -s.amount, 'Confirmed settlement is not on the ledger correctly');
  for (const w of b.balances) {
    if (w.balance !== w.ledgerSum) out.push({ kind: 'BALANCE', entity: 'Worker', id: w.workerId, expected: w.ledgerSum, actual: w.balance, message: 'Balance does not equal the sum of ledger entries' });
  }
  return out;
}
