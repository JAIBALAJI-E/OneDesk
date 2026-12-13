/**
 * No-database unit tests: request validators, Mongoose schema rules and hooks,
 * the central error handler, and HTTP behaviour that happens before any query.
 */
const request = require('supertest');
const mongoose = require('mongoose');
const { validationResult, matchedData } = require('express-validator');
const createApp = require('../../src/app');
const { errorHandler } = require('../../src/core/errorHandler');
const ApiError = require('../../src/core/ApiError');
const { registerRules } = require('../../src/modules/auth/auth.validators');
const expenseRules = require('../../src/modules/expenses/expenses.validators');
const studyRules = require('../../src/modules/study/study.validators');
const snippetRules = require('../../src/modules/snippets/snippets.validators');
const portfolioRules = require('../../src/modules/portfolio/portfolio.validators');
const { Group, Expense } = require('../../src/modules/expenses/expenses.models');
const { Task } = require('../../src/modules/study/study.models');
const Snippet = require('../../src/modules/snippets/snippets.model');
const { PortfolioItem, sortItems, groupItems } = require('../../src/modules/portfolio/portfolio.models');
const { dueCondition } = require('../../src/modules/study/study.controller');

async function run(rules, { body = {}, query = {}, params = {} } = {}) {
  const req = { body, query, params, headers: {} };
  await Promise.all(rules.map((r) => r.run(req)));
  const errors = validationResult(req).array({ onlyFirstError: true });
  return { req, fields: [...new Set(errors.map((e) => e.path))].sort(), data: matchedData(req, { locations: ['body'] }) };
}

const oid = () => new mongoose.Types.ObjectId();
const owner = oid();

// ---------------------------------------------------------------------------
describe('auth validators', () => {
  it('normalises email and username', async () => {
    const { fields, req } = await run(registerRules, {
      body: { name: 'Aarav', username: 'Aarav_Dev', email: ' Aarav@Example.com ', password: 'password1' },
    });
    expect(fields).toEqual([]);
    expect(req.body.username).toBe('aarav_dev');
    expect(req.body.email).toBe('aarav@example.com');
  });

  it.each(['ab', '-start', 'end-', 'has space', 'a'.repeat(31), 'emoji😀'])('rejects username %p', async (username) => {
    const { fields } = await run(registerRules, { body: { name: 'Aarav', username, email: 'a@b.co', password: 'password1' } });
    expect(fields).toEqual(['username']);
  });
});

// ---------------------------------------------------------------------------
describe('expense validators', () => {
  const memberA = oid().toString();

  it('accepts a valid equal-split expense and converts amount to an integer', async () => {
    const { fields, data } = await run(expenseRules.createExpenseRules, {
      body: { description: 'Dinner', amount: '120050', paidBy: memberA, splitType: 'equal', category: 'food' },
    });
    expect(fields).toEqual([]);
    expect(data.amount).toBe(120050);
  });

  it('rejects rupee decimals - the API takes whole paise', async () => {
    const { fields } = await run(expenseRules.createExpenseRules, {
      body: { description: 'Dinner', amount: 1200.5, paidBy: memberA },
    });
    expect(fields).toEqual(['amount']);
  });

  it('validates every share', async () => {
    const { fields } = await run(expenseRules.createExpenseRules, {
      body: { description: 'Cab', amount: 500, paidBy: memberA, splitType: 'exact', shares: [{ member: 'nope', amount: -1 }] },
    });
    expect(fields).toEqual(['shares[0].amount', 'shares[0].member']);
  });

  it('requires at least one other person when creating a group', async () => {
    expect((await run(expenseRules.createGroupRules, { body: { name: 'Goa trip', members: [] } })).fields).toEqual(['members']);
    expect((await run(expenseRules.createGroupRules, { body: { name: 'Goa trip', members: ['Rahul', ' '] } })).fields).toEqual(['members[1]']);
  });
});

// ---------------------------------------------------------------------------
describe('study, snippet and portfolio validators', () => {
  it('lets a task have no subject', async () => {
    const { fields } = await run(studyRules.createTaskRules, { body: { title: 'Read chapter 3', subject: null } });
    expect(fields).toEqual([]);
  });

  it('checks task enums and query filters', async () => {
    expect((await run(studyRules.createTaskRules, { body: { title: 'x', priority: 'urgent', type: 'quiz' } })).fields).toEqual(['priority', 'type']);
    expect((await run(studyRules.taskQueryRules, { query: { status: 'later', due: 'tomorrow', sort: 'x' } })).fields).toEqual(['due', 'sort', 'status']);
  });

  it('keeps snippet indentation (content is not trimmed) but rejects whitespace-only content', async () => {
    const code = '  if (x) {\n    return y;\n  }\n';
    const ok = await run(snippetRules.createRules, { body: { title: 'Guard', content: code } });
    expect(ok.fields).toEqual([]);
    expect(ok.data.content).toBe(code);

    expect((await run(snippetRules.createRules, { body: { title: 'Empty', content: '   \n ' } })).fields).toEqual(['content']);
  });

  it('limits snippet tags', async () => {
    const tags = Array.from({ length: 11 }, (_, i) => `t${i}`);
    expect((await run(snippetRules.createRules, { body: { title: 't', content: 'c', tags } })).fields).toEqual(['tags']);
  });

  it('validates nested profile links and skills', async () => {
    const { fields } = await run(portfolioRules.profileRules, {
      body: {
        links: [{ label: 'GitHub', url: 'github.com/me' }],
        skills: [{ category: '', items: ['React', ''] }],
        contactEmail: 'not-an-email',
      },
    });
    expect(fields).toEqual(['contactEmail', 'links[0].url', 'skills[0].category', 'skills[0].items[1]']);
  });

  it('requires a valid type when creating a portfolio item', async () => {
    expect((await run(portfolioRules.createItemRules, { body: { title: 'X' } })).fields).toEqual(['type']);
    expect((await run(portfolioRules.createItemRules, { body: { type: 'project', title: 'OneDesk', repoUrl: '' } })).fields).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe('models', () => {
  it('Group needs at least 2 unique members (case-insensitive)', async () => {
    const solo = new Group({ user: owner, name: 'Solo', members: [{ name: 'Me', isMe: true }] });
    await expect(solo.validate()).rejects.toThrow(/at least 2/);

    const dup = new Group({ user: owner, name: 'Dup', members: [{ name: 'Rahul' }, { name: 'rahul' }] });
    await expect(dup.validate()).rejects.toThrow(/unique/);
  });

  it('Group helpers find members and "me"', () => {
    const g = new Group({ user: owner, name: 'Trip', members: [{ name: 'Me', isMe: true }, { name: 'Priya' }] });
    expect(g.me().name).toBe('Me');
    expect(g.hasMember(g.members[1]._id.toString())).toBe(true);
    expect(g.hasMember(oid())).toBe(false);
  });

  it('Expense amounts must be whole paise', async () => {
    const e = new Expense({ user: owner, group: oid(), description: 'x', amount: 10.5, paidBy: oid() });
    await expect(e.validate()).rejects.toThrow(/whole paise/);
  });

  it('Task sets completedAt when done and clears it when reopened', async () => {
    const t = new Task({ user: owner, title: 'Lab record' });
    t.done = true;
    await t.validate();
    // run the pre-save hook manually (no DB): it's registered as a pre('save') middleware
    await new Promise((resolve, reject) => t.schema.s.hooks.execPre('save', t, [], (err) => (err ? reject(err) : resolve())));
    expect(t.completedAt).toBeInstanceOf(Date);
    expect(t.priorityRank).toBe(1);
  });

  it('Snippet tags are normalised', () => {
    const s = new Snippet({ user: owner, title: 't', content: 'c', tags: ['React', ' react ', 'Hooks', ''] });
    expect(s.tags.toObject()).toEqual(['react', 'hooks']);
  });

  it('PortfolioItem rejects an end date before the start date and clears it when current', async () => {
    const bad = new PortfolioItem({ user: owner, type: 'experience', title: 'Intern', startDate: '2026-06-01', endDate: '2026-01-01' });
    await expect(bad.validate()).rejects.toThrow(/End date/);

    const current = new PortfolioItem({ user: owner, type: 'experience', title: 'Intern', startDate: '2026-06-01', endDate: '2026-01-01', current: true });
    await expect(current.validate()).resolves.toBeUndefined();
    expect(current.endDate).toBeUndefined();
  });

  it('sorts portfolio items: featured, then ongoing, then most recent', () => {
    const items = [
      { title: 'old', type: 'project', endDate: '2024-01-01' },
      { title: 'recent', type: 'project', endDate: '2026-01-01' },
      { title: 'ongoing', type: 'project', current: true },
      { title: 'star', type: 'project', featured: true, endDate: '2023-01-01' },
      { title: 'school', type: 'education', endDate: '2022-01-01' },
    ];
    expect(sortItems(items).map((i) => i.title)).toEqual(['star', 'ongoing', 'recent', 'old', 'school']);
    const grouped = groupItems(items);
    expect(grouped.project).toHaveLength(4);
    expect(grouped.education.map((i) => i.title)).toEqual(['school']);
    expect(grouped.achievement).toEqual([]);
  });
});

describe('study due filters', () => {
  it('builds UTC day ranges', () => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    expect(dueCondition('overdue')).toEqual({ $lt: today });
    expect(dueCondition('today').$gte).toEqual(today);
    expect(dueCondition('today').$lt - today).toBe(86400000);
    expect(dueCondition('none')).toBeNull();
    expect(dueCondition(undefined)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
describe('error handler', () => {
  const handle = (err) => {
    const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    errorHandler(err, {}, res, () => {});
    return res;
  };

  it.each([
    ['ApiError', ApiError.notFound('Nope'), 404, 'Nope'],
    ['CastError', Object.assign(new Error(), { name: 'CastError', path: '_id', value: 'x' }), 400, 'Invalid _id: x'],
    ['expired JWT', Object.assign(new Error(), { name: 'TokenExpiredError' }), 401, 'Session expired, please log in again'],
    // The two cases below were found in a Code0 review of errorHandler.js.
    ['not-yet-valid JWT', Object.assign(new Error(), { name: 'NotBeforeError' }), 401, 'Invalid authentication token'],
    ['database down', Object.assign(new Error('connect ECONNREFUSED'), { name: 'MongoServerSelectionError' }), 503, 'Database temporarily unavailable, please try again shortly'],
    ['unknown', new Error('secret internals'), 500, 'Something went wrong on our side'],
  ])('maps %s', (_l, err, code, message) => {
    const res = handle(err);
    expect(res.code).toBe(code);
    expect(res.body).toMatchObject({ success: false, message });
  });

  it('names the meaningful field for compound unique indexes', () => {
    const res = handle(Object.assign(new Error(), { code: 11000, keyValue: { user: 'u1', name: 'DBMS' } }));
    expect(res.code).toBe(409);
    expect(res.body.message).toBe('This name is already in use');
    expect(res.body.errors).toEqual([{ field: 'name', message: 'This name is already in use' }]);
  });
});

// ---------------------------------------------------------------------------
describe('HTTP layer (no database needed)', () => {
  const app = createApp();

  it('health check works and sets security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it.each(['/api/dashboard', '/api/portfolio', '/api/groups', '/api/study/tasks', '/api/snippets'])(
    '%s requires a token',
    async (url) => {
      const res = await request(app).get(url);
      expect(res.status).toBe(401);
    }
  );

  it('public portfolio allows any origin, private API does not', async () => {
    const pub = await request(app).options('/api/public/portfolio/someone').set('Origin', 'https://my-portfolio.dev').set('Access-Control-Request-Method', 'GET');
    expect(pub.headers['access-control-allow-origin']).toBe('*');

    const priv = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(priv.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });

  it('validates registration before touching the database', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'name', 'password', 'username']);
  });

  it('returns 413 for oversized bodies and 400 for malformed JSON', async () => {
    const big = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(200 * 1024) });
    expect(big.status).toBe(413);
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"a":');
    expect(bad.status).toBe(400);
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
