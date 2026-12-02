import { LedgerService, taxOn } from './ledger.service';

describe('tax on the fee', () => {
  it('rounds to a whole minor unit', () => {
    expect(taxOn(30_000, 1600)).toBe(4_800);
    expect(taxOn(10_003, 1700)).toBe(1_701);
    expect(taxOn(30_000, 0)).toBe(0);
  });

  it('books nothing while the rate is zero, and one TAX entry keyed on the fee otherwise', async () => {
    const countries: any = { forWorker: jest.fn(async () => ({ tax: { rateBps: 0, label: 'Tax' } })) };
    const svc = new LedgerService({} as any, countries, {} as any);
    const post = jest.spyOn(svc, 'post').mockResolvedValue({ entry: { amount: 4_800 }, duplicate: false, becameBlocked: true } as any);
    const fee = { workerId: 'w', amount: 30_000, currency: 'PKR', feeKey: 'commission:j' };
    expect(await svc.postTax({} as any, fee)).toEqual({ amount: 0, becameBlocked: false });
    expect(post).not.toHaveBeenCalled();
    countries.forWorker.mockResolvedValue({ tax: { rateBps: 1600, label: 'Sales tax' } });
    expect(await svc.postTax({} as any, fee)).toEqual({ amount: 4_800, becameBlocked: true });
    expect(post.mock.calls[0][1]).toMatchObject({ type: 'TAX', amount: 4_800, idempotencyKey: 'tax:commission:j' });
  });
});
