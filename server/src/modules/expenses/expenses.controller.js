const ApiError = require('../../core/ApiError');
const asyncHandler = require('../../core/asyncHandler');
const { findOwned, validBody, ok } = require('../../core/helpers');
const { Group, Expense } = require('./expenses.models');
const { splitEqually, checkExactShares, computeBalances, simplifyDebts } = require('./splits');

const findGroup = (req) => findOwned(Group, req.params.id, req.user._id, 'Group');

/** Bumps updatedAt so recently used groups sort first in the list. */
const touchGroup = (group) => Group.updateOne({ _id: group._id }, { $set: { updatedAt: new Date() } }, { timestamps: false });

/** Balance summary for one group: per-member balances, suggested payments, totals. */
function summarise(group, expenses) {
  const memberIds = group.members.map((m) => m._id);
  const balances = computeBalances(memberIds, expenses);
  const me = group.me();
  return {
    balances: group.members.map((m) => ({ member: m._id, name: m.name, isMe: m.isMe, amount: balances.get(String(m._id)) || 0 })),
    settleUp: simplifyDebts(balances),
    totalSpent: expenses.filter((e) => e.kind === 'expense').reduce((sum, e) => sum + e.amount, 0),
    myBalance: me ? balances.get(String(me._id)) || 0 : 0,
  };
}

/**
 * Builds the stored `shares` array from the request, after checking that every
 * person mentioned actually belongs to this group.
 */
function buildShares(group, { amount, paidBy, splitType, participants, shares }) {
  const assertMember = (memberId, label) => {
    if (!group.hasMember(memberId)) throw ApiError.badRequest(`${label} is not in this group`, [{ field: label === 'Payer' ? 'paidBy' : 'participants', message: `${label} is not in this group` }]);
  };
  assertMember(paidBy, 'Payer');

  if (splitType === 'exact') {
    if (!shares?.length) throw ApiError.badRequest('Add how much each person owes', [{ field: 'shares', message: 'Add how much each person owes' }]);
    shares.forEach((s) => assertMember(s.member, 'Someone in the split'));
    const problem = checkExactShares(amount, shares);
    if (problem) throw ApiError.badRequest(problem, [{ field: 'shares', message: problem }]);
    return shares.filter((s) => s.amount > 0).map((s) => ({ member: s.member, amount: s.amount }));
  }

  // Equal split; default to everyone in the group.
  const people = participants?.length ? participants : group.members.map((m) => m._id);
  people.forEach((p) => assertMember(p, 'Someone in the split'));
  return splitEqually(amount, people);
}

// ---------- groups ----------

/**
 * Every group with totals and the user's own balance.
 * Balances are computed in JS from the group's expenses - simple and exact,
 * and fine for personal-scale data (see README "Known limitations").
 */
async function groupsWithBalances(userId) {
  const groups = await Group.find({ user: userId }).sort({ updatedAt: -1 });
  const expenses = await Expense.find({ group: { $in: groups.map((g) => g._id) } }).select('group kind amount paidBy shares');

  const byGroup = new Map(groups.map((g) => [String(g._id), []]));
  expenses.forEach((e) => byGroup.get(String(e.group))?.push(e));

  return groups.map((g) => {
    const { totalSpent, myBalance } = summarise(g, byGroup.get(String(g._id)));
    return { ...g.toJSON(), totalSpent, myBalance, expenseCount: byGroup.get(String(g._id)).length };
  });
}

/** Totals across all groups, for the home dashboard. */
async function moneyOverview(userId) {
  const groups = await groupsWithBalances(userId);
  return {
    groups: groups.length,
    owedToMe: groups.reduce((sum, g) => sum + Math.max(g.myBalance, 0), 0),
    iOwe: groups.reduce((sum, g) => sum + Math.max(-g.myBalance, 0), 0),
    topGroups: groups.slice(0, 4).map(({ _id, name, myBalance, totalSpent }) => ({ _id, name, myBalance, totalSpent })),
  };
}

/** GET /api/groups */
const listGroups = asyncHandler(async (req, res) => {
  ok(res, await groupsWithBalances(req.user._id));
});

/** POST /api/groups  { name, members: ["Rahul", "Priya"] } - the owner is added automatically. */
const createGroup = asyncHandler(async (req, res) => {
  const { name, members } = validBody(req);
  const group = await Group.create({
    user: req.user._id,
    name,
    members: [{ name: req.user.name, isMe: true }, ...members.map((m) => ({ name: m }))],
  });
  ok(res, group, 201);
});

/** GET /api/groups/:id - group, all expenses (newest first) and the balance summary. */
const getGroup = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const expenses = await Expense.find({ group: group._id }).sort({ date: -1, createdAt: -1 });
  ok(res, { group, expenses, ...summarise(group, expenses) });
});

/** PATCH /api/groups/:id  { name?, addMembers?: ["New person"] } */
const updateGroup = asyncHandler(async (req, res) => {
  const { name, addMembers } = validBody(req, { requireSome: true });
  const group = await findGroup(req);
  if (name) group.name = name;
  (addMembers || []).forEach((m) => group.members.push({ name: m }));
  await group.save(); // schema validators catch duplicates / size limits
  ok(res, group);
});

/** PATCH /api/groups/:id/members/:memberId  { name } */
const renameMember = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const member = group.members.id(req.params.memberId);
  if (!member) throw ApiError.notFound('Member not found');
  member.name = req.body.name;
  await group.save();
  ok(res, group);
});

/** DELETE /api/groups/:id/members/:memberId - only if they have no expenses yet. */
const removeMember = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const member = group.members.id(req.params.memberId);
  if (!member) throw ApiError.notFound('Member not found');
  if (member.isMe) throw ApiError.badRequest('You cannot remove yourself from your own group');

  const involved = await Expense.exists({ group: group._id, $or: [{ paidBy: member._id }, { 'shares.member': member._id }] });
  if (involved) {
    throw ApiError.conflict(`${member.name} is part of existing expenses. Delete or edit those first.`);
  }
  member.deleteOne();
  await group.save();
  ok(res, group);
});

/** DELETE /api/groups/:id - removes the group and all its expenses. */
const deleteGroup = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const { deletedCount } = await Expense.deleteMany({ group: group._id });
  await group.deleteOne();
  ok(res, { id: group._id, deletedExpenses: deletedCount });
});

// ---------- expenses ----------

/** POST /api/groups/:id/expenses */
const createExpense = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const data = validBody(req);
  if (!data.date) delete data.date; // "" would be stored as null and skip the default (today)
  const splitType = data.splitType || 'equal';
  const shares = buildShares(group, { ...data, splitType });

  const expense = await Expense.create({ ...data, splitType, shares, user: req.user._id, group: group._id, kind: 'expense' });
  await touchGroup(group);
  ok(res, expense, 201);
});

/** PATCH /api/groups/:id/expenses/:expenseId - any field; shares are recalculated. */
const updateExpense = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const expense = await Expense.findOne({ _id: req.params.expenseId, group: group._id });
  if (!expense) throw ApiError.notFound('Expense not found');
  if (expense.kind === 'settlement') throw ApiError.badRequest('Settlements cannot be edited; delete and record it again');

  const changes = validBody(req, { requireSome: true });
  // Merge with current values so a partial update (e.g. only `amount`) still re-splits correctly.
  const merged = {
    amount: changes.amount ?? expense.amount,
    paidBy: changes.paidBy ?? expense.paidBy,
    splitType: changes.splitType ?? expense.splitType,
    participants: changes.participants ?? expense.shares.map((s) => s.member),
    shares: changes.shares ?? (changes.amount ? undefined : expense.shares),
  };
  expense.set({ ...changes, shares: buildShares(group, merged), splitType: merged.splitType });
  await expense.save();
  ok(res, expense);
});

/** DELETE /api/groups/:id/expenses/:expenseId */
const deleteExpense = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const expense = await Expense.findOneAndDelete({ _id: req.params.expenseId, group: group._id });
  if (!expense) throw ApiError.notFound('Expense not found');
  ok(res, { id: expense._id });
});

/** POST /api/groups/:id/settlements  { from, to, amount } - "from paid to back". */
const settle = asyncHandler(async (req, res) => {
  const group = await findGroup(req);
  const { from, to, amount, date } = validBody(req);
  if (String(from) === String(to)) throw ApiError.badRequest('Choose two different people');
  if (!group.hasMember(from) || !group.hasMember(to)) throw ApiError.badRequest('Both people must be in this group');

  const fromName = group.members.id(from).name;
  const toName = group.members.id(to).name;
  const settlement = await Expense.create({
    user: req.user._id,
    group: group._id,
    kind: 'settlement',
    description: `${fromName} paid ${toName}`,
    amount,
    paidBy: from,
    splitType: 'exact',
    shares: [{ member: to, amount }],
    date: date || undefined,
  });
  await touchGroup(group);
  ok(res, settlement, 201);
});

module.exports = {
  listGroups,
  createGroup,
  getGroup,
  updateGroup,
  renameMember,
  removeMember,
  deleteGroup,
  createExpense,
  updateExpense,
  deleteExpense,
  settle,
  summarise,
  moneyOverview,
};
