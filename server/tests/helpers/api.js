const request = require('supertest');

let counter = 0;

/** Registers a fresh user; returns { token, user, password, client } */
async function registerUser(app, overrides = {}) {
  counter += 1;
  const stamp = `${process.pid}${counter}${Date.now() % 100000}`;
  const payload = {
    name: 'Aarav Sharma',
    username: `user${stamp}`,
    email: `user${stamp}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  if (res.status !== 201) throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  const { token, user } = res.body.data;
  return { token, user, password: payload.password, client: client(app, token) };
}

/** Small wrapper so every request carries the bearer token. */
function client(app, token) {
  const auth = (req) => req.set('Authorization', `Bearer ${token}`);
  return {
    get: (url) => auth(request(app).get(url)),
    post: (url, body) => auth(request(app).post(url)).send(body),
    put: (url, body) => auth(request(app).put(url)).send(body),
    patch: (url, body) => auth(request(app).patch(url)).send(body),
    delete: (url) => auth(request(app).delete(url)),
  };
}

/** "YYYY-MM-DD" for today + offset (UTC), the format a date input sends. */
const isoDay = (offset = 0) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

const fields = (res) => (res.body.errors || []).map((e) => e.field).sort();

module.exports = { registerUser, client, isoDay, fields };
