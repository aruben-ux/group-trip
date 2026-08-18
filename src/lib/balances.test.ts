import {
  centsToDollarString,
  computeBalances,
  formatCents,
  simplifyDebts,
  splitEqually,
  splitsAreValid,
} from './balances';

describe('splitEqually', () => {
  it('splits evenly when divisible', () => {
    expect(splitEqually(300, ['a', 'b', 'c'])).toEqual({ a: 100, b: 100, c: 100 });
  });

  it('distributes remainder cents to first uids in sorted order', () => {
    // 100 / 3 = 33 r1 -> a gets the extra cent
    expect(splitEqually(100, ['c', 'a', 'b'])).toEqual({ a: 34, b: 33, c: 33 });
  });

  it('always sums exactly to the amount', () => {
    for (const amount of [1, 7, 99, 1001, 12345]) {
      for (const n of [1, 2, 3, 5, 8]) {
        const uids = Array.from({ length: n }, (_, i) => `u${i}`);
        const splits = splitEqually(amount, uids);
        expect(Object.values(splits).reduce((a, b) => a + b, 0)).toBe(amount);
      }
    }
  });

  it('rejects empty participants and non-integer amounts', () => {
    expect(() => splitEqually(100, [])).toThrow();
    expect(() => splitEqually(10.5, ['a'])).toThrow();
    expect(() => splitEqually(-1, ['a'])).toThrow();
  });
});

describe('splitsAreValid', () => {
  it('accepts splits summing to the amount', () => {
    expect(splitsAreValid(100, { a: 60, b: 40 })).toBe(true);
  });
  it('rejects wrong sums, empty maps, negatives, and floats', () => {
    expect(splitsAreValid(100, { a: 60, b: 50 })).toBe(false);
    expect(splitsAreValid(100, {})).toBe(false);
    expect(splitsAreValid(100, { a: 150, b: -50 })).toBe(false);
    expect(splitsAreValid(100, { a: 50.5, b: 49.5 })).toBe(false);
  });
});

describe('computeBalances', () => {
  it('credits the payer and debits the splitters', () => {
    const balances = computeBalances(
      [{ amountCents: 300, paidBy: 'a', splits: { a: 100, b: 100, c: 100 } }],
      []
    );
    expect(balances.get('a')).toBe(200);
    expect(balances.get('b')).toBe(-100);
    expect(balances.get('c')).toBe(-100);
  });

  it('handles a payer not in the splits', () => {
    const balances = computeBalances(
      [{ amountCents: 200, paidBy: 'a', splits: { b: 100, c: 100 } }],
      []
    );
    expect(balances.get('a')).toBe(200);
    expect(balances.get('b')).toBe(-100);
    expect(balances.get('c')).toBe(-100);
  });

  it('offsets with settlements', () => {
    const balances = computeBalances(
      [{ amountCents: 200, paidBy: 'a', splits: { a: 100, b: 100 } }],
      [{ fromUid: 'b', toUid: 'a', amountCents: 100 }]
    );
    expect(balances.get('a')).toBe(0);
    expect(balances.get('b')).toBe(0);
  });

  it('always sums to zero across a messy scenario', () => {
    const balances = computeBalances(
      [
        { amountCents: 10000, paidBy: 'a', splits: { a: 3334, b: 3333, c: 3333 } },
        { amountCents: 4500, paidBy: 'b', splits: { a: 1500, b: 1500, c: 1500 } },
        { amountCents: 999, paidBy: 'c', splits: { a: 333, b: 333, c: 333 } },
      ],
      [{ fromUid: 'c', toUid: 'a', amountCents: 2000 }]
    );
    const total = [...balances.values()].reduce((x, y) => x + y, 0);
    expect(total).toBe(0);
  });
});

describe('simplifyDebts', () => {
  it('returns nothing when everyone is settled', () => {
    expect(simplifyDebts(new Map([['a', 0]]))).toEqual([]);
  });

  it('emits a single transaction for a simple debt', () => {
    const transactions = simplifyDebts(
      new Map([
        ['a', 100],
        ['b', -100],
      ])
    );
    expect(transactions).toEqual([{ fromUid: 'b', toUid: 'a', amountCents: 100 }]);
  });

  it('produces at most n-1 transactions and zeroes all balances', () => {
    const balances = new Map([
      ['a', 500],
      ['b', -200],
      ['c', -300],
      ['d', 250],
      ['e', -250],
    ]);
    const transactions = simplifyDebts(balances);
    expect(transactions.length).toBeLessThanOrEqual(4);

    const check = new Map(balances);
    for (const t of transactions) {
      check.set(t.fromUid, (check.get(t.fromUid) ?? 0) + t.amountCents);
      check.set(t.toUid, (check.get(t.toUid) ?? 0) - t.amountCents);
    }
    for (const v of check.values()) expect(v).toBe(0);
  });

  it('never emits zero or negative transactions', () => {
    const transactions = simplifyDebts(
      new Map([
        ['a', 1],
        ['b', -1],
        ['c', 0],
      ])
    );
    for (const t of transactions) expect(t.amountCents).toBeGreaterThan(0);
  });
});

describe('formatting', () => {
  it('formats cents as dollars', () => {
    expect(formatCents(1234)).toBe('$12.34');
    expect(formatCents(-5)).toBe('-$0.05');
    expect(formatCents(0)).toBe('$0.00');
  });
  it('renders payment-link amounts', () => {
    expect(centsToDollarString(1250)).toBe('12.50');
    expect(centsToDollarString(5)).toBe('0.05');
  });
});
