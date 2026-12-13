const request = require('supertest');
const createApp = require('../../src/app');
const db = require('../helpers/db');
const { registerUser, isoDay, fields } = require('../helpers/api');

const app = createApp();
beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

// ---------------------------------------------------------------------------
describe('snippets', () => {
  async function seed(client) {
    const mk = (b) => client.post('/api/snippets', b);
    await mk({ title: 'Kill port', content: 'npx kill-port 5000', kind: 'command', tags: ['node', 'Windows'] });
    await mk({ title: 'useDebounce hook', content: 'export function useDebounce() {}', language: 'JavaScript', tags: ['react', 'hooks'] });
    await mk({ title: 'Git undo last commit', content: 'git reset --soft HEAD~1', kind: 'command', tags: ['git'], pinned: true });
    await mk({ title: 'Viva notes', content: 'ACID = atomicity...', kind: 'note', tags: ['dbms'] });
  }

  it('creates with normalised tags and lowercase language', async () => {
    const { client } = await registerUser(app);
    const res = await client.post('/api/snippets', { title: 'x', content: 'y', language: 'TypeScript', tags: ['React', 'react', 'Hooks'] });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ language: 'typescript', tags: ['react', 'hooks'] });
  });

  it('lists pinned first, filters by tag/kind/language and searches content', async () => {
    const { client } = await registerUser(app);
    await seed(client);
    const titles = async (qs = '') => (await client.get(`/api/snippets${qs}`)).body.data.map((s) => s.title);

    expect((await titles())[0]).toBe('Git undo last commit');
    expect(await titles('?tag=react')).toEqual(['useDebounce hook']);
    expect(await titles('?tag=WINDOWS')).toEqual(['Kill port']);
    expect((await titles('?kind=command')).sort()).toEqual(['Git undo last commit', 'Kill port']);
    expect(await titles('?language=javascript')).toEqual(['useDebounce hook']);
    expect(await titles('?search=HEAD~1')).toEqual(['Git undo last commit']);
    expect(await titles(`?search=${encodeURIComponent('.*')}`)).toEqual([]);
  });

  it('returns tag and language counts', async () => {
    const { client } = await registerUser(app);
    await seed(client);
    const { tags, languages } = (await client.get('/api/snippets/tags')).body.data;
    expect(tags).toEqual(expect.arrayContaining([{ tag: 'git', count: 1 }, { tag: 'react', count: 1 }]));
    expect(languages).toEqual([{ language: 'javascript', count: 1 }]);
  });

  it('updates, pins and deletes; other users get 404', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    const s = (await a.client.post('/api/snippets', { title: 't', content: 'c' })).body.data;

    expect((await a.client.patch(`/api/snippets/${s._id}`, { pinned: true })).body.data.pinned).toBe(true);
    expect((await b.client.get(`/api/snippets/${s._id}`)).status).toBe(404);
    expect((await b.client.delete(`/api/snippets/${s._id}`)).status).toBe(404);
    expect((await a.client.delete(`/api/snippets/${s._id}`)).status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
describe('portfolio', () => {
  const project = (over = {}) => ({
    type: 'project',
    title: 'OT Sentinel',
    subtitle: 'Hackathon',
    description: 'Modbus TCP intrusion detector',
    bullets: ['Detects anomalous function codes', 'Real-time alerts dashboard'],
    tags: ['Python', 'Scapy'],
    repoUrl: 'https://github.com/me/ot-sentinel',
    ...over,
  });

  it('creates an empty profile on first visit and updates it', async () => {
    const { client } = await registerUser(app);
    const first = (await client.get('/api/portfolio')).body.data;
    expect(first.profile).toMatchObject({ headline: '', isPublic: false });
    expect(first.items).toEqual([]);

    const res = await client.put('/api/portfolio/profile', {
      headline: 'Full-stack developer',
      links: [{ label: 'GitHub', url: 'https://github.com/me' }],
      skills: [{ category: 'Languages', items: ['JavaScript', 'Python'] }],
    });
    expect(res.status).toBe(200);
    expect(res.body.data.skills[0].items).toEqual(['JavaScript', 'Python']);
  });

  it('validates items, including the end-before-start rule', async () => {
    const { client } = await registerUser(app);
    const bad = await client.post('/api/portfolio/items', project({ repoUrl: 'github.com/x', startDate: isoDay(0), endDate: isoDay(-30) }));
    expect(bad.status).toBe(400);
    expect(fields(bad)).toEqual(['repoUrl']);

    const dates = await client.post('/api/portfolio/items', project({ startDate: isoDay(0), endDate: isoDay(-30) }));
    expect(dates.status).toBe(400);
    expect(fields(dates)).toEqual(['endDate']);
  });

  it('public API: 404 until made public, then returns only visible items without internals', async () => {
    const { client, user } = await registerUser(app);
    await client.post('/api/portfolio/items', project({ featured: true }));
    await client.post('/api/portfolio/items', project({ title: 'Secret WIP', visible: false }));
    await client.post('/api/portfolio/items', { type: 'education', title: 'B.Tech CSE', subtitle: 'XYZ University', meta: 'CGPA 8.7' });
    const url = `/api/public/portfolio/${user.username}`;

    expect((await request(app).get(url)).status).toBe(404);

    await client.put('/api/portfolio/profile', { isPublic: true, headline: 'Security-minded developer' });
    const res = await request(app).get(url).set('Origin', 'https://my-portfolio.dev');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('*');

    const p = res.body.data;
    expect(p).toMatchObject({ name: user.name, username: user.username, headline: 'Security-minded developer' });
    expect(p.projects.map((x) => x.title)).toEqual(['OT Sentinel']);
    expect(p.education[0]).toMatchObject({ title: 'B.Tech CSE', meta: 'CGPA 8.7' });
    expect(p.projects[0]).not.toHaveProperty('user');
    expect(p.projects[0]).not.toHaveProperty('visible');
    expect(p).not.toHaveProperty('phone');

    // username lookup is case-insensitive
    expect((await request(app).get(url.toUpperCase().replace('/API/PUBLIC/PORTFOLIO', '/api/public/portfolio'))).status).toBe(200);
  });

  it("can't edit another user's items", async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    const item = (await a.client.post('/api/portfolio/items', project())).body.data;
    expect((await b.client.patch(`/api/portfolio/items/${item._id}`, { title: 'Mine now' })).status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
describe('dashboard', () => {
  it('summarises every module in one call', async () => {
    const { client } = await registerUser(app);
    await client.post('/api/study/tasks', { title: 'Overdue thing', dueDate: isoDay(-1) });
    await client.post('/api/snippets', { title: 'x', content: 'y' });
    await client.post('/api/portfolio/items', { type: 'project', title: 'P1' });
    const group = (await client.post('/api/groups', { name: 'Flat', members: ['Rahul'] })).body.data;
    const rahul = group.members.find((m) => !m.isMe)._id;
    await client.post(`/api/groups/${group._id}/expenses`, { description: 'Wifi', amount: 1000, paidBy: rahul });

    const d = (await client.get('/api/dashboard')).body.data;
    expect(d.study).toMatchObject({ overdue: 1 });
    expect(d.snippets.total).toBe(1);
    expect(d.portfolio).toMatchObject({ projects: 1, isPublic: false });
    expect(d.portfolio.completeness).toBeGreaterThanOrEqual(0);
    expect(d.money).toMatchObject({ groups: 1, owedToMe: 0, iOwe: 500 });
  });
});
