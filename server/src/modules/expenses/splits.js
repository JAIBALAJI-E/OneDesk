/**
 * Pure money logic for the expense splitter: no database, no Express.
 *
 * All amounts are INTEGER PAISE (₹1 = 100). Using integers instead of
 * floating-point rupees avoids errors like 0.1 + 0.2 !== 0.3, so balances
 * always add up to exactly zero.
 *
 * Member ids are compared as strings so ObjectIds and plain strings both work.
 */

const id = (value) => String(value);

/**
 * Splits `amount` equally between members. Paise that can't be divided evenly
 * go one each to the first members, so the shares always sum to `amount`.
 *   splitEqually(1000, [a, b, c]) -> 334, 333, 333
 */
function splitEqually(amount, memberIds) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Amount must be a positive whole number of paise');
  if (!memberIds.length) throw new Error('At least one person must share the expense');

  const unique = [...new Set(memberIds.map(id))];
  const base = Math.floor(amount / unique.length);
  const remainder = amount - base * unique.length;
  return unique.map((member, i) => ({ member, amount: base + (i < remainder ? 1 : 0) }));
}

/**
 * Checks custom ("exact") shares. Returns an error message, or null if valid.
 */
function checkExactShares(amount, shares) {
  if (!shares.length) return 'Add at least one share';
  const seen = new Set();
  let total = 0;
  for (const share of shares) {
    if (!Number.isInteger(share.amount) || share.amount < 0) return 'Each share must be a whole number of paise, 0 or more';
    const key = id(share.member);
    if (seen.has(key)) return 'Each person can only appear once in the split';
    seen.add(key);
    total += share.amount;
  }
  if (total !== amount) {
    return `Shares add up to ${formatRupees(total)} but the expense is ${formatRupees(amount)}`;
  }
  if (shares.every((s) => s.amount === 0)) return 'At least one share must be more than zero';
  return null;
}

/**
 * Net balance per member across all expenses and settlements.
 *   positive -> the group owes them money
 *   negative -> they owe the group
 * The payer is credited the full amount; everyone in `shares` is debited their part.
 * A settlement "A paid B ₹X" is stored as paidBy A, shares [{ B, X }], so it fits the same formula.
 */
function computeBalances(memberIds, expenses) {
  const balances = new Map(memberIds.map((m) => [id(m), 0]));
  const add = (member, delta) => balances.set(id(member), (balances.get(id(member)) || 0) + delta);

  for (const expense of expenses) {
    add(expense.paidBy, expense.amount);
    for (const share of expense.shares) add(share.member, -share.amount);
  }
  return balances;
}

/**
 * Turns balances into the smallest practical list of payments ("who pays whom").
 * Greedy: repeatedly match the person owed the most with the person who owes the most.
 * This needs at most (n - 1) payments for n people.
 */
function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];
  for (const [member, amount] of balances) {
    if (amount > 0) creditors.push({ member, amount });
    else if (amount < 0) debtors.push({ member, amount: -amount });
  }
  const byAmountDesc = (a, b) => b.amount - a.amount || a.member.localeCompare(b.member);

  const transfers = [];
  while (creditors.length && debtors.length) {
    creditors.sort(byAmountDesc);
    debtors.sort(byAmountDesc);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);

    transfers.push({ from: debtor.member, to: creditor.member, amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }
  return transfers;
}

/** 123456 -> "₹1,234.56" (Indian digit grouping). */
function formatRupees(paise) {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100).toLocaleString('en-IN');
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}₹${rupees}.${rest}`;
}

module.exports = { splitEqually, checkExactShares, computeBalances, simplifyDebts, formatRupees };
