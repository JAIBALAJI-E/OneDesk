import { afterEach, describe, expect, it, vi } from 'vitest';
import { dateRange, daysUntil, formatDate, relativeDay, splitList, toInputMonth } from './format';
import { formatMoney, paiseToInput, previewEqualSplit, rupeesToPaise } from './money';
import { validateExpense, validateGroup, validatePortfolioItem, validateProfile, validateRegister } from './validation';

afterEach(() => vi.useRealTimers());

describe('money', () => {
  it.each([
    ['1200', 120000],
    ['1200.5', 120050],
    ['1200.50', 120050],
    ['1,200.05', 120005],
    ['₹ 99', 9900],
    ['0.1', 10],
    [450.5, 45050],
  ])('rupeesToPaise(%p) = %p', (input, expected) => {
    expect(rupeesToPaise(input)).toBe(expected);
  });

  it.each(['', 'abc', '12.345', '-5', '1e3', '12345678'])('rejects %p', (input) => {
    expect(rupeesToPaise(input)).toBeNull();
  });

  it('avoids floating point drift (0.1 + 0.2)', () => {
    expect(rupeesToPaise('0.1') + rupeesToPaise('0.2')).toBe(rupeesToPaise('0.3'));
  });

  it('formats with Indian grouping', () => {
    expect(formatMoney(12345678)).toBe('₹1,23,456.78');
    expect(formatMoney(50000, { compact: true })).toBe('₹500');
    expect(formatMoney(-250)).toBe('-₹2.50');
    expect(formatMoney(100, { sign: true })).toBe('+₹1.00');
    expect(paiseToInput(120005)).toBe('1200.05');
  });

  it('previews an equal split exactly like the server', () => {
    expect(previewEqualSplit(1000, 3)).toEqual([334, 333, 333]);
    expect(previewEqualSplit(0, 3)).toEqual([]);
  });
});

describe('dates', () => {
  it('formats stored UTC dates without day shifts', () => {
    expect(formatDate('2026-12-01T00:00:00.000Z')).toBe('1 Dec 2026');
    expect(toInputMonth('2026-07-01T00:00:00.000Z')).toBe('2026-07');
  });

  it('computes relative days from local today', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13, 10, 0));
    expect(daysUntil('2026-12-13T00:00:00.000Z')).toBe(0);
    expect(relativeDay('2026-12-14T00:00:00.000Z')).toBe('tomorrow');
    expect(relativeDay('2026-12-10T00:00:00.000Z')).toBe('3 days ago');
  });

  it('builds resume date ranges', () => {
    expect(dateRange('2025-01-01', '2025-06-01', false)).toBe('Jan 2025 – Jun 2025');
    expect(dateRange('2025-01-01', null, true)).toBe('Jan 2025 – Present');
    expect(dateRange('2025-03-01', '2025-03-01')).toBe('Mar 2025');
    expect(dateRange(null, null, false)).toBe('');
  });

  it('splits comma/line lists', () => {
    expect(splitList(' React, Node.js ,, hooks ')).toEqual(['React', 'Node.js', 'hooks']);
    expect(splitList('a\n\nb', '\n')).toEqual(['a', 'b']);
  });
});

const clean = (errors) => Object.fromEntries(Object.entries(errors).filter(([, v]) => v));

describe('validation', () => {
  it('register: username rules match the server', () => {
    const base = { name: 'Aarav', email: 'a@b.co', password: 'password1', confirmPassword: 'password1' };
    expect(clean(validateRegister({ ...base, username: 'aarav_dev' }))).toEqual({});
    expect(clean(validateRegister({ ...base, username: 'ab' })).username).toBeDefined();
    expect(clean(validateRegister({ ...base, username: 'bad-' })).username).toBeDefined();
  });

  it('expense: amount, participants and exact shares', () => {
    const base = { description: 'Dinner', amount: '900', paidBy: 'm1', splitType: 'equal', participants: ['m1'], shares: {} };
    expect(clean(validateExpense(base, {}))).toEqual({});
    expect(clean(validateExpense({ ...base, amount: '9.999' }, {})).amount).toBeDefined();
    expect(clean(validateExpense({ ...base, participants: [] }, {})).participants).toBeDefined();

    const exact = { ...base, splitType: 'exact', shares: { m1: '400', m2: '400' } };
    expect(clean(validateExpense(exact, {})).shares).toMatch(/add up/);
    expect(clean(validateExpense({ ...exact, shares: { m1: '400', m2: '500', m3: '' } }, {}))).toEqual({});
  });

  it('group: needs another person and unique names', () => {
    expect(clean(validateGroup({ name: 'Trip', members: ['', ' '] })).members).toBeDefined();
    expect(clean(validateGroup({ name: 'Trip', members: ['Rahul', 'rahul '] })).members).toMatch(/different/);
    expect(clean(validateGroup({ name: 'Trip', members: ['Rahul', ''] }))).toEqual({});
  });

  it('portfolio: URLs and date order (ignored when ongoing)', () => {
    const base = { title: 'X', url: '', repoUrl: '', startDate: '2026-05', endDate: '2026-01', current: false };
    expect(clean(validatePortfolioItem({ ...base, repoUrl: 'github.com/x' })).repoUrl).toBeDefined();
    expect(clean(validatePortfolioItem(base)).endDate).toBeDefined();
    expect(clean(validatePortfolioItem({ ...base, current: true }))).toEqual({});
  });

  it('profile: half-filled links are flagged, empty rows are ignored', () => {
    const base = { summary: '', links: [{ label: '', url: '' }, { label: 'GitHub', url: 'github.com' }] };
    expect(Object.keys(clean(validateProfile(base)))).toEqual(['links.1']);
  });
});
