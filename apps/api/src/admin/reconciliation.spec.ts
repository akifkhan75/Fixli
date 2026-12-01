import { Books, expectedKeys, reconcile } from './reconciliation';

const empty = (): Books => ({ released: [], direct: [], cash: [], payouts: [], refunds: [], chargebacks: [], settlements: [], entries: new Map(), balances: [] });
const now = new Date('2026-12-02T00:00:00Z');

describe('reconcile', () => {
  const books: Books = {
    ...empty(),
    released: [{ id: 'p', milestoneId: 'm', amount: 100, releasedAmount: 80, commission: 8 }],
    direct: [{ id: 'q', milestoneId: 'n', commission: 5 }],
    cash: [{ id: 'c', jobRequestId: 'j' }],
    payouts: [{ id: 'o', amount: 50, status: 'FAILED' }],
    refunds: [{ id: 'r', amount: 10, status: 'SENT', afterRelease: true, createdAt: now }],
    chargebacks: [{ id: 'b', amount: 7, chargedProfessional: true }],
    settlements: [{ id: 's', amount: 20 }],
  };
  const right = new Map(Object.entries({ 'escrow:m': -80, 'commission:stage:m': 8, 'commission:stage:n': 5, 'commission:j': 12, 'payout:o': 50, 'payout-reversal:o': -50, 'refund:r': 10, 'chargeback:b': 7, 'settlement:s': -20 }));

  it('is silent when every record has its ledger entry with the right sign and amount', () => {
    expect(reconcile({ ...books, entries: right }, now)).toEqual([]);
    expect(expectedKeys(books)).toEqual(expect.arrayContaining([...right.keys()]));
  });

  it('names each missing entry', () => {
    expect(reconcile(books, now).map((m) => m.kind).sort()).toEqual(['CASH_FEE', 'CHARGEBACK', 'ESCROW_CREDIT', 'PAYOUT', 'PAYOUT_REVERSAL', 'REFUND', 'SETTLEMENT', 'STAGE_FEE', 'STAGE_FEE']);
  });

  it('catches a wrong sign, a wrong amount and a reversal without a failure', () => {
    const wrong = new Map(right).set('payout:o', -50).set('escrow:m', -100);
    expect(reconcile({ ...books, entries: wrong }, now)).toEqual([
      expect.objectContaining({ kind: 'ESCROW_CREDIT', expected: -80, actual: -100 }),
      expect.objectContaining({ kind: 'PAYOUT', expected: 50, actual: -50 }),
    ]);
    const out = reconcile({ ...empty(), payouts: [{ id: 'o', amount: 50, status: 'RECORDED' }], entries: new Map([['payout:o', 50], ['payout-reversal:o', -50]]) }, now);
    expect(out.map((m) => m.kind)).toEqual(['PAYOUT_REVERSAL']);
  });

  it('flags refunds stuck for a day, not fresh ones, and ignores uncharged chargebacks', () => {
    const r = (hours: number) => ({ id: `r${hours}`, amount: 1, status: 'PENDING', afterRelease: false, createdAt: new Date(now.getTime() - hours * 3600_000) });
    expect(reconcile({ ...empty(), refunds: [r(1), r(25)], chargebacks: [{ id: 'b', amount: 1, chargedProfessional: false }] }, now).map((m) => m.id)).toEqual(['r25']);
  });

  it('a balance that is not the sum of its entries is reported', () => {
    expect(reconcile({ ...empty(), balances: [{ workerId: 'w', balance: 5, ledgerSum: 4 }, { workerId: 'x', balance: 2, ledgerSum: 2 }] }, now)).toEqual([expect.objectContaining({ kind: 'BALANCE', id: 'w', expected: 4, actual: 5 })]);
  });
});
