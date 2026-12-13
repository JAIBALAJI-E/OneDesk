const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { Expense } = require('../../src/modules/expenses/expenses.models');
const db = require('../helpers/db');
const { registerUser, fields } = require('../helpers/api');

const app = createApp();
beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

/** Creates "Goa trip" with me + Rahul + Priya; returns ids by name. */
async function goaTrip(client) {
  const res = await client.post('/api/groups', { name: 'Goa trip', members: ['Rahul', 'Priya'] });
  expect(res.status).toBe(201);
  const group = res.body.data;
  const ids = Object.fromEntries(group.members.map((m) => [m.isMe ? 'me' : m.name.toLowerCase(), m._id]));
  return { group, ids, url: `/api/groups/${group._id}` };
}

const balanceOf = (detail, name) => detail.balances.find((b) => b.name === name || (name === 'me' && b.isMe)).amount;

describe('groups', () => {
  it('adds the owner as "me" automatically', async () => {
    const { client, user } = await registerUser(app);
    const { group } = await goaTrip(client);
    expect(group.members).toHaveLength(3);
    expect(group.members[0]).toMatchObject({ name: user.name, isMe: true });
  });

  it('rejects duplicate member names', async () => {
    const { client } = await registerUser(app);
    const res = await client.post('/api/groups', { name: 'Flat', members: ['Rahul', 'rahul'] });
    expect(res.status).toBe(400);
  });

  it('adds, renames and removes members (but not ones with expenses)', async () => {
    const { client } = await registerUser(app);
    const { ids, url } = await goaTrip(client);

    const added = await client.patch(url, { addMembers: ['Kabir'] });
    expect(added.body.data.members.map((m) => m.name)).toContain('Kabir');
    const kabir = added.body.data.members.find((m) => m.name === 'Kabir')._id;

    const renamed = await client.patch(`${url}/members/${kabir}`, { name: 'Kabir S' });
    expect(renamed.body.data.members.map((m) => m.name)).toContain('Kabir S');

    // Kabir isn't in this split, so he stays removable; Rahul (the payer) is not.
    await client.post(`${url}/expenses`, { description: 'Taxi', amount: 600, paidBy: ids.rahul, participants: [ids.me, ids.rahul] });
    const blocked = await client.delete(`${url}/members/${ids.rahul}`);
    expect(blocked.status).toBe(409);

    const removed = await client.delete(`${url}/members/${kabir}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data.members).toHaveLength(3);

    const self = await client.delete(`${url}/members/${ids.me}`);
    expect(self.status).toBe(400);
  });
});

describe('expenses and balances', () => {
  it('splits equally between everyone by default, with leftover paise handled', async () => {
    const { client } = await registerUser(app);
    const { ids, url } = await goaTrip(client);

    const res = await client.post(`${url}/expenses`, { description: 'Dinner', amount: 1000, paidBy: ids.me, category: 'food' });
    expect(res.status).toBe(201);
    expect(res.body.data.shares.map((s) => s.amount).sort()).toEqual([333, 333, 334]);

    const detail = (await client.get(url)).body.data;
    expect(detail.totalSpent).toBe(1000);
    expect(detail.myBalance).toBe(1000 - res.body.data.shares.find((s) => s.member === ids.me).amount);
    expect(detail.balances.reduce((sum, b) => sum + b.amount, 0)).toBe(0);
  });

  it('supports exact splits and checks they add up', async () => {
    const { client } = await registerUser(app);
    const { ids, url } = await goaTrip(client);

    const wrong = await client.post(`${url}/expenses`, {
      description: 'Hotel', amount: 9000, paidBy: ids.priya, splitType: 'exact',
      shares: [{ member: ids.me, amount: 4000 }, { member: ids.rahul, amount: 4000 }],
    });
    expect(wrong.status).toBe(400);
    expect(fields(wrong)).toEqual(['shares']);

    const right = await client.post(`${url}/expenses`, {
      description: 'Hotel', amount: 9000, paidBy: ids.priya, splitType: 'exact',
      shares: [{ member: ids.me, amount: 4000 }, { member: ids.rahul, amount: 5000 }, { member: ids.priya, amount: 0 }],
    });
    expect(right.status).toBe(201);
    expect(right.body.data.shares).toHaveLength(2); // zero shares are dropped

    const detail = (await client.get(url)).body.data;
    expect(balanceOf(detail, 'Priya')).toBe(9000);
    expect(balanceOf(detail, 'Rahul')).toBe(-5000);
    expect(balanceOf(detail, 'me')).toBe(-4000);
  });

  it('rejects payers or participants who are not in the group', async () => {
    const { client } = await registerUser(app);
    const { ids, url } = await goaTrip(client);
    const stranger = new mongoose.Types.ObjectId().toString();

    expect((await client.post(`${url}/expenses`, { description: 'x', amount: 100, paidBy: stranger })).status).toBe(400);
    expect((await client.post(`${url}/expenses`, { description: 'x', amount: 100, paidBy: ids.me, participants: [stranger] })).status).toBe(400);
  });

  it('suggests settle-up payments and records settlements', async () => {
    const { client } = await registerUser(app);
    const { ids, url } = await goaTrip(client);
    await client.post(`${url}/expenses`, { description: 'Fuel', amount: 3000, paidBy: ids.me }); // 1000 each

    let detail = (await client.get(url)).body.data;
    expect(detail.settleUp).toEqual(
      expect.arrayContaining([
        { from: ids.rahul, to: ids.me, amount: 1000 },
        { from: ids.priya, to: ids.me, amount: 1000 },
      ])
    );

    const settled = await client.post(`${url}/settlements`, { from: ids.rahul, to: ids.me, amount: 1000 });
    expect(settled.status).toBe(201);
    expect(settled.body.data).toMatchObject({ kind: 'settlement', description: 'Rahul paid ' + detail.balances.find((b) => b.isMe).name });

    detail = (await client.get(url)).body.data;
    expect(balanceOf(detail, 'Rahul')).toBe(0);
    expect(detail.settleUp).toEqual([{ from: ids.priya, to: ids.me, amount: 1000 }]);
    expect(detail.totalSpent).toBe(3000); // settlements aren't spending

    const sameperson = await client.post(`${url}/settlements`, { from: ids.me, to: ids.me, amount: 10 });
    expect(sameperson.status).toBe(400);
  });

  it('re-splits when an expense amount is edited, and deletes', async () => {
    const { client } = await registerUser(app);
    const { ids, url } = await goaTrip(client);
    const created = (await client.post(`${url}/expenses`, { description: 'Snacks', amount: 300, paidBy: ids.me, participants: [ids.me, ids.rahul] })).body.data;

    const edited = await client.patch(`${url}/expenses/${created._id}`, { amount: 500 });
    expect(edited.status).toBe(200);
    expect(edited.body.data.shares.map((s) => s.amount)).toEqual([250, 250]);
    expect(edited.body.data.shares.map((s) => s.member).sort()).toEqual([ids.me, ids.rahul].sort());

    expect((await client.delete(`${url}/expenses/${created._id}`)).status).toBe(200);
    expect((await client.get(url)).body.data.expenses).toHaveLength(0);
  });

  it('lists groups with my balance and deletes a group with its expenses', async () => {
    const { client } = await registerUser(app);
    const { ids, url, group } = await goaTrip(client);
    await client.post(`${url}/expenses`, { description: 'Fuel', amount: 3000, paidBy: ids.rahul });

    const list = (await client.get('/api/groups')).body.data;
    expect(list[0]).toMatchObject({ name: 'Goa trip', totalSpent: 3000, myBalance: -1000, expenseCount: 1 });

    const del = await client.delete(url);
    expect(del.body.data.deletedExpenses).toBe(1);
    expect(await Expense.countDocuments({ group: group._id })).toBe(0);
  });

  it("hides other users' groups behind 404", async () => {
    const owner = await registerUser(app);
    const intruder = await registerUser(app);
    const { ids, url } = await goaTrip(owner.client);

    expect((await intruder.client.get(url)).status).toBe(404);
    expect((await intruder.client.post(`${url}/expenses`, { description: 'x', amount: 1, paidBy: ids.me })).status).toBe(404);
    expect((await intruder.client.delete(url)).status).toBe(404);
    expect((await intruder.client.get('/api/groups')).body.data).toEqual([]);
  });
});
