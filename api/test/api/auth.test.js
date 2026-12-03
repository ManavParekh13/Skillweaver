const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { startDb, stopDb, clearDb, makeApp, createUser, TEST_SECRET, ORIGIN } = require('../helpers');

const app = makeApp();

before(startDb);
after(stopDb);
beforeEach(clearDb);

describe('POST /api/auth/register', () => {
  it('creates a user and never stores the plain password', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'asha', email: 'Asha@Example.com', password: 'secret123' })
      .expect(201);

    const User = require('../../models/User');
    const saved = await User.findOne({ email: 'asha@example.com' }).lean();
    assert.ok(saved, 'email is stored lowercase');
    assert.notEqual(saved.password, 'secret123');
    assert.match(saved.password, /^\$2[aby]\$/);
  });

  it('rejects a duplicate email (any case) and a duplicate username with 400', async () => {
    await createUser(app, { username: 'asha', email: 'asha@example.com' });

    const dupEmail = await request(app)
      .post('/api/auth/register')
      .send({ username: 'other', email: 'ASHA@example.com', password: 'secret123' })
      .expect(400);
    assert.match(dupEmail.body.msg, /email already exists/);

    const dupName = await request(app)
      .post('/api/auth/register')
      .send({ username: 'asha', email: 'new@example.com', password: 'secret123' })
      .expect(400);
    assert.match(dupName.body.msg, /username already exists/);
  });

  it('validates input', async () => {
    const cases = [
      [{}, /required/],
      [{ username: 'a', email: 'a@example.com' }, /required/],
      [{ username: 'a', email: 'not-an-email', password: 'secret123' }, /not valid/],
      [{ username: 'a', email: 'a@example.com', password: '123' }, /at least 6/],
      [{ username: { $gt: '' }, email: 'a@example.com', password: 'secret123' }, /required/],
    ];
    for (const [body, msg] of cases) {
      const res = await request(app).post('/api/auth/register').send(body).expect(400);
      assert.match(res.body.msg, msg, JSON.stringify(body));
    }
  });

  it('returns 400 for malformed JSON instead of a 500', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"username":')
      .expect(400);
    assert.match(res.body.msg, /not valid JSON/);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a JWT for the right password', async () => {
    const u = await createUser(app);
    const res = await request(app).post('/api/auth/login').send({ email: u.email, password: u.password }).expect(200);
    const decoded = jwt.verify(res.body.token, TEST_SECRET);
    assert.equal(decoded.user.id, u.id);
  });

  it('gives the same answer for an unknown email and a wrong password', async () => {
    const u = await createUser(app);
    const wrong = await request(app).post('/api/auth/login').send({ email: u.email, password: 'nope-nope' }).expect(400);
    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'x' }).expect(400);
    assert.equal(wrong.body.msg, 'Invalid credentials');
    assert.deepEqual(unknown.body, wrong.body);
  });

  it('rejects NoSQL-injection style objects', async () => {
    await createUser(app);
    await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
  });
});

describe('auth middleware', () => {
  it('rejects missing, malformed, forged and expired tokens', async () => {
    const u = await createUser(app);
    const forged = jwt.sign({ user: { id: u.id } }, 'some-other-secret-0000000000000000');
    const expired = jwt.sign({ user: { id: u.id } }, TEST_SECRET, { expiresIn: -10 });
    const noUser = jwt.sign({ foo: 'bar' }, TEST_SECRET);

    await request(app).get('/api/profile/me').expect(401);
    await request(app).get('/api/profile/me').set('Authorization', u.token).expect(401); // no "Bearer"
    for (const t of [forged, expired, noUser, 'garbage']) {
      await request(app).get('/api/profile/me').set('Authorization', `Bearer ${t}`).expect(401);
    }
    await request(app).get('/api/profile/me').set(u.auth).expect(200);
  });
});

describe('health, CORS and 404', () => {
  it('GET /api/health and /health report the DB as ok', async () => {
    for (const path of ['/api/health', '/health']) {
      const res = await request(app).get(path).expect(200);
      assert.equal(res.body.status, 'ok');
      assert.equal(res.body.db, 'ok');
      assert.match(res.body.version, /^\d+\.\d+\.\d+/);
    }
  });

  it('sends CORS headers only to allowed origins', async () => {
    const ok = await request(app).get('/api/health').set('Origin', ORIGIN).expect(200);
    assert.equal(ok.headers['access-control-allow-origin'], ORIGIN);

    const blocked = await request(app).get('/api/health').set('Origin', 'https://evil.example.com').expect(200);
    assert.equal(blocked.headers['access-control-allow-origin'], undefined);
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    assert.equal(res.body.msg, 'Not found');
  });
});
