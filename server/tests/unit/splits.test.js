const {
  splitEqually,
  checkExactShares,
  computeBalances,
  simplifyDebts,
  formatRupees,
} = require('../../src/modules/expenses/splits');

const sum = (arr) => arr.reduce((s, x) => s + x.amount, 0);

describe('splitEqually', () => {
  it('splits evenly when it divides', () => {
    expect(splitEqually(900, ['a', 'b', 'c'])).toEqual([
      { member: 'a', amount: 300 },
      { member: 'b', amount: 300 },
      { member: 'c', amount: 300 },
    ]);
  });

  it('gives leftover paise to the first people so nothing is lost', () => {
    const shares = splitEqually(1000, ['a', 'b', 'c']); // ₹10 / 3
    expect(shares.map((s) => s.amount)).toEqual([334, 333, 333]);
    expect(sum(shares)).toBe(1000);
  });

  it('gives a single leftover paise to the first people (100 over 3)', () => {
    expect(splitEqually(100, ['a', 'b', 'c'])).toEqual([
      { member: 'a', amount: 34 },
      { member: 'b', amount: 33 },
      { member: 'c', amount: 33 },
    ]);
  });

  it('always sums to the original amount (property check)', () => {
    for (let amount = 1; amount <= 2000; amount += 37) {
      for (let people = 1; people <= 7; people += 1) {
        const ids = Array.from({ length: people }, (_, i) => `m${i}`);
        const shares = splitEqually(amount, ids);
        expect(sum(shares)).toBe(amount);
        const amounts = shares.map((s) => s.amount);
        expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('ignores duplicate member ids', () => {
    expect(splitEqually(100, ['a', 'a', 'b'])).toEqual([
      { member: 'a', amount: 50 },
      { member: 'b', amount: 50 },
    ]);
  });

  it('rejects bad input', () => {
    expect(() => splitEqually(0, ['a'])).toThrow(/positive/);
    expect(() => splitEqually(10.5, ['a'])).toThrow(/whole/);
    expect(() => splitEqually(100, [])).toThrow(/At least one/);
  });
});

describe('checkExactShares', () => {
  it('accepts shares that add up', () => {
    expect(checkExactShares(1000, [{ member: 'a', amount: 700 }, { member: 'b', amount: 300 }])).toBeNull();
  });

  it('explains a mismatch in rupees', () => {
    expect(checkExactShares(1000, [{ member: 'a', amount: 600 }, { member: 'b', amount: 300 }])).toBe(
      'Shares add up to ₹9.00 but the expense is ₹10.00'
    );
  });

  it.each([
    ['empty', []],
    ['duplicate person', [{ member: 'a', amount: 500 }, { member: 'a', amount: 500 }]],
    ['negative', [{ member: 'a', amount: 1100 }, { member: 'b', amount: -100 }]],
    ['fractional paise', [{ member: 'a', amount: 999.5 }, { member: 'b', amount: 0.5 }]],
  ])('rejects %s', (_label, shares) => {
    expect(checkExactShares(1000, shares)).toEqual(expect.any(String));
  });
});

describe('computeBalances', () => {
  it('credits the payer and debits each share', () => {
    // a pays 900 for a, b, c equally
    const balances = computeBalances(['a', 'b', 'c'], [{ paidBy: 'a', amount: 900, shares: splitEqually(900, ['a', 'b', 'c']) }]);
    expect(Object.fromEntries(balances)).toEqual({ a: 600, b: -300, c: -300 });
  });

  it('treats a settlement as a payment that reduces debt', () => {
    const expenses = [
      { paidBy: 'a', amount: 900, shares: splitEqually(900, ['a', 'b', 'c']) },
      { paidBy: 'b', amount: 300, shares: [{ member: 'a', amount: 300 }] }, // b paid a back
    ];
    expect(Object.fromEntries(computeBalances(['a', 'b', 'c'], expenses))).toEqual({ a: 300, b: 0, c: -300 });
  });

  it('always nets to zero', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const expenses = [
      { paidBy: 'a', amount: 12345, shares: splitEqually(12345, ids) },
      { paidBy: 'c', amount: 999, shares: splitEqually(999, ['b', 'c']) },
      { paidBy: 'd', amount: 5000, shares: [{ member: 'a', amount: 1000 }, { member: 'b', amount: 4000 }] },
    ];
    const total = [...computeBalances(ids, expenses).values()].reduce((s, v) => s + v, 0);
    expect(total).toBe(0);
  });

  it('includes members with no expenses as zero and works with ObjectId-like ids', () => {
    const oid = { toString: () => 'x1' };
    const balances = computeBalances([oid, 'y'], []);
    expect(Object.fromEntries(balances)).toEqual({ x1: 0, y: 0 });
  });
});

describe('simplifyDebts', () => {
  const settle = (obj) => simplifyDebts(new Map(Object.entries(obj)));

  it('returns nothing when everyone is settled', () => {
    expect(settle({ a: 0, b: 0 })).toEqual([]);
  });

  it('pays the single creditor from each debtor', () => {
    expect(settle({ a: 600, b: -300, c: -300 })).toEqual([
      { from: 'b', to: 'a', amount: 300 },
      { from: 'c', to: 'a', amount: 300 },
    ]);
  });

  it('chains through instead of paying everyone separately', () => {
    // a owes 500 net, b owes 200 net, c is owed 400, d is owed 300
    const transfers = settle({ a: -500, b: -200, c: 400, d: 300 });
    expect(transfers.length).toBeLessThanOrEqual(3); // n - 1
    // applying the transfers zeroes every balance
    const after = { a: -500, b: -200, c: 400, d: 300 };
    transfers.forEach(({ from, to, amount }) => {
      after[from] += amount;
      after[to] -= amount;
    });
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });

  it('settles random groups completely in at most n-1 payments', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let round = 0; round < 50; round += 1) {
      const n = 2 + Math.floor(rand() * 6);
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const expenses = Array.from({ length: 1 + Math.floor(rand() * 8) }, () => {
        const amount = 1 + Math.floor(rand() * 50000);
        return { paidBy: ids[Math.floor(rand() * n)], amount, shares: splitEqually(amount, ids.filter(() => rand() > 0.3).concat(ids[0])) };
      });
      const balances = computeBalances(ids, expenses);
      const transfers = simplifyDebts(balances);

      expect(transfers.length).toBeLessThanOrEqual(n - 1);
      transfers.forEach((t) => expect(t.amount).toBeGreaterThan(0));
      const after = new Map(balances);
      transfers.forEach(({ from, to, amount }) => {
        after.set(from, after.get(from) + amount);
        after.set(to, after.get(to) - amount);
      });
      expect([...after.values()].every((v) => v === 0)).toBe(true);
    }
  });
});

describe('formatRupees', () => {
  it('uses Indian digit grouping and two decimals', () => {
    expect(formatRupees(12345678)).toBe('₹1,23,456.78');
    expect(formatRupees(5)).toBe('₹0.05');
    expect(formatRupees(-250)).toBe('-₹2.50');
  });
});
