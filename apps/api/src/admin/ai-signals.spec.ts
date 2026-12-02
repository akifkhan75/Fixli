import { anomalies, highCancellers, sharedDevices } from './ai-signals';

describe('signal rules', () => {
  it('flags every account on a phone shared by three or more', () => {
    expect(sharedDevices([{ deviceId: 'd', userIds: ['a', 'b'] }])).toEqual([]);
    expect(sharedDevices([{ deviceId: 'd', userIds: ['a', 'b', 'c'] }]).map((f) => [f.userId, f.detail.others])).toEqual([['a', ['b', 'c']], ['b', ['a', 'c']], ['c', ['a', 'b']]]);
  });

  it('flags many cancellations only when they are most of the requests', () => {
    expect(highCancellers([{ userId: 'a', cancelled: 4, total: 4 }, { userId: 'b', cancelled: 5, total: 10 }, { userId: 'c', cancelled: 6, total: 10 }]).map((f) => f.userId)).toEqual(['c']);
  });
});

describe('anomalies', () => {
  it('reports a last week far from the usual, up or down', () => {
    expect(anomalies([{ metric: 'a', weeks: [10, 11, 9, 10, 12, 10, 11, 30] }])).toEqual([{ metric: 'a', latest: 30, usual: 10.4, spread: expect.any(Number) }]);
    expect(anomalies([{ metric: 'b', weeks: [40, 42, 41, 39, 40, 5] }])).toHaveLength(1);
  });

  it('ignores ordinary noise, tiny counts and too little history', () => {
    expect(anomalies([{ metric: 'a', weeks: [10, 14, 8, 12, 9, 13] }])).toEqual([]);
    expect(anomalies([{ metric: 'b', weeks: [0, 0, 0, 0, 0, 2] }])).toEqual([]);
    expect(anomalies([{ metric: 'c', weeks: [1, 1, 1, 90] }])).toEqual([]);
  });
});
