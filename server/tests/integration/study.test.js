const createApp = require('../../src/app');
const { Task } = require('../../src/modules/study/study.models');
const db = require('../helpers/db');
const { registerUser, isoDay, fields } = require('../helpers/api');

const app = createApp();
beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

async function setup() {
  const u = await registerUser(app);
  const dbms = (await u.client.post('/api/study/subjects', { name: 'DBMS', code: 'CS301', color: '#0ea5e9', examDate: isoDay(10) })).body.data;
  const os = (await u.client.post('/api/study/subjects', { name: 'Operating Systems', examDate: isoDay(3) })).body.data;
  return { ...u, dbms, os };
}

describe('subjects', () => {
  it('creates subjects and rejects a duplicate name (case-insensitive)', async () => {
    const { client } = await setup();
    const dup = await client.post('/api/study/subjects', { name: 'dbms' });
    expect(dup.status).toBe(409);
    expect(fields(dup)).toEqual(['name']);
  });

  it('lists subjects with progress and days to exam, soonest exam first', async () => {
    const { client, dbms } = await setup();
    await client.post('/api/study/tasks', { title: 'ER diagrams', subject: dbms._id, dueDate: isoDay(-2) }); // overdue
    const t2 = (await client.post('/api/study/tasks', { title: 'Normalization', subject: dbms._id })).body.data; // no due date
    await client.patch(`/api/study/tasks/${t2._id}`, { done: true });

    const subjects = (await client.get('/api/study/subjects')).body.data;
    expect(subjects.map((s) => s.name)).toEqual(['Operating Systems', 'DBMS']);
    const d = subjects.find((s) => s.name === 'DBMS');
    expect(d.daysToExam).toBe(10);
    // the undated task must NOT count as overdue (regression: missing dates compare < any date in $lt)
    expect(d.progress).toEqual({ total: 2, done: 1, overdue: 1, percent: 50 });
  });

  it('deletes a subject together with its tasks', async () => {
    const { client, dbms, user } = await setup();
    await client.post('/api/study/tasks', { title: 'Revise SQL', subject: dbms._id });
    const res = await client.delete(`/api/study/subjects/${dbms._id}`);
    expect(res.body.data.deletedTasks).toBe(1);
    expect(await Task.countDocuments({ user: user._id })).toBe(0);
  });
});

describe('tasks', () => {
  it('creates a general task without a subject and with a subject', async () => {
    const { client, os } = await setup();
    const general = await client.post('/api/study/tasks', { title: 'Buy lab coat' });
    expect(general.status).toBe(201);
    expect(general.body.data.subject).toBeNull();

    const linked = await client.post('/api/study/tasks', { title: 'Paging problems', subject: os._id, priority: 'high', type: 'assignment' });
    expect(linked.body.data.subject).toMatchObject({ name: 'Operating Systems' }); // populated
  });

  it("refuses another user's subject", async () => {
    const a = await setup();
    const b = await registerUser(app);
    const res = await b.client.post('/api/study/tasks', { title: 'Sneaky', subject: a.dbms._id });
    expect(res.status).toBe(404);
  });

  it('marks done (sets completedAt) and reopens', async () => {
    const { client } = await setup();
    const t = (await client.post('/api/study/tasks', { title: 'Lab record' })).body.data;
    const done = (await client.patch(`/api/study/tasks/${t._id}`, { done: true })).body.data;
    expect(done.completedAt).toEqual(expect.any(String));
    const reopened = (await client.patch(`/api/study/tasks/${t._id}`, { done: false })).body.data;
    expect(reopened.completedAt).toBeNull();
  });

  it('filters by status, due window, subject and search; sorts undated last', async () => {
    const { client, dbms, os } = await setup();
    const mk = (body) => client.post('/api/study/tasks', body);
    await mk({ title: 'Overdue OS', subject: os._id, dueDate: isoDay(-1) });
    await mk({ title: 'Today DBMS', subject: dbms._id, dueDate: isoDay(0), priority: 'high' });
    await mk({ title: 'Next week DBMS', subject: dbms._id, dueDate: isoDay(5) });
    await mk({ title: 'Someday', dueDate: '' });
    const doneTask = (await mk({ title: 'Finished', dueDate: isoDay(0) })).body.data;
    await client.patch(`/api/study/tasks/${doneTask._id}`, { done: true });

    const titles = async (qs) => (await client.get(`/api/study/tasks${qs}`)).body.data.map((t) => t.title);

    expect(await titles('')).toEqual(['Overdue OS', 'Today DBMS', 'Next week DBMS', 'Someday']); // open, by due, undated last
    expect(await titles('?status=done')).toEqual(['Finished']);
    expect(await titles('?due=overdue')).toEqual(['Overdue OS']);
    expect(await titles('?due=today')).toEqual(['Today DBMS']);
    expect(await titles('?due=week')).toEqual(['Today DBMS', 'Next week DBMS']);
    expect(await titles('?due=none')).toEqual(['Someday']);
    expect(await titles(`?subject=${dbms._id}`)).toEqual(['Today DBMS', 'Next week DBMS']);
    expect(await titles('?subject=none&status=all')).toEqual(expect.arrayContaining(['Someday', 'Finished']));
    expect(await titles('?search=dbms')).toEqual(['Today DBMS', 'Next week DBMS']);
    expect(await titles('?sort=priority')).toEqual(expect.arrayContaining(['Today DBMS']));
    expect((await titles('?sort=priority'))[0]).toBe('Today DBMS');
  });

  it('overview counts overdue / today / week and lists upcoming exams', async () => {
    const { client } = await setup();
    await client.post('/api/study/tasks', { title: 'a', dueDate: isoDay(-3) });
    await client.post('/api/study/tasks', { title: 'b', dueDate: isoDay(0) });
    await client.post('/api/study/tasks', { title: 'c', dueDate: isoDay(4) });

    const o = (await client.get('/api/study/overview')).body.data;
    expect(o).toMatchObject({ overdue: 1, dueToday: 1, dueThisWeek: 2 });
    expect(o.focus.map((t) => t.title)).toEqual(['a', 'b']);
    expect(o.upcomingExams.map((e) => [e.name, e.daysToExam])).toEqual([['Operating Systems', 3], ['DBMS', 10]]);
  });
});
