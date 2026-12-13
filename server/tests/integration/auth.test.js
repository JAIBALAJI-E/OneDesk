const request = require('supertest');
const createApp = require('../../src/app');
const User = require('../../src/modules/auth/User.model');
const db = require('../helpers/db');
const { registerUser, fields } = require('../helpers/api');

const app = createApp();
beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const valid = { name: 'Aarav', username: 'Aarav_Dev', email: 'Aarav@Example.com', password: 'password123' };

describe('auth', () => {
  it('registers, lowercases username/email, hashes the password and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: 'Aarav', username: 'aarav_dev', email: 'aarav@example.com' });
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toEqual(expect.any(String));

    const stored = await User.findOne({ username: 'aarav_dev' }).select('+password');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  it('reports which field is taken (email or username) with 409', async () => {
    await request(app).post('/api/auth/register').send(valid);

    const sameEmail = await request(app).post('/api/auth/register').send({ ...valid, username: 'someone_else' });
    expect(sameEmail.status).toBe(409);
    expect(fields(sameEmail)).toEqual(['email']);

    const sameUsername = await request(app).post('/api/auth/register').send({ ...valid, email: 'other@example.com', username: 'AARAV_DEV' });
    expect(sameUsername.status).toBe(409);
    expect(fields(sameUsername)).toEqual(['username']);
  });

  it('logs in, and uses one message for wrong password and unknown email', async () => {
    const { user, password } = await registerUser(app);
    const good = await request(app).post('/api/auth/login').send({ email: user.email, password });
    expect(good.status).toBe(200);

    const wrong = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrongpass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'password1' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('GET /me works with a token and rejects garbage or deleted users', async () => {
    const { token, user, client } = await registerUser(app);
    expect((await client.get('/api/auth/me')).body.data.user._id).toBe(user._id);

    const garbage = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');
    expect(garbage.status).toBe(401);

    await User.findByIdAndDelete(user._id);
    const gone = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(gone.status).toBe(401);
  });

  it('health reports a connected database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body.data).toEqual({ status: 'ok', database: 'connected' });
  });
});
