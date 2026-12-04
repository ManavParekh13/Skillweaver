// The Vercel entry point: connects lazily, serves the normal routes, and fails closed with 503.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const handlerPath = require.resolve('../../api/index');
const SECRET = 'serverless-test-secret-0123456789abcdef';

describe('serverless handler', () => {
  let mongod;
  const saved = { ...process.env };

  before(async () => {
    mongod = await MongoMemoryServer.create();
  });

  after(async () => {
    process.env = saved;
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('returns 503 without leaking details when env is invalid', async () => {
    delete require.cache[handlerPath];
    process.env.MONGO_URI = '';
    process.env.JWT_SECRET = SECRET;
    const handler = require(handlerPath);
    const res = await request(handler).get('/api/health').expect(503);
    assert.deepEqual(res.body, { status: 'degraded', db: 'down', msg: 'Service unavailable' });
  });

  it('connects on first request and serves health, auth and 404s', async () => {
    delete require.cache[handlerPath];
    process.env.MONGO_URI = mongod.getUri('skillweaver');
    process.env.JWT_SECRET = SECRET;
    process.env.CORS_ORIGIN = 'https://front.example.com';
    const handler = require(handlerPath);

    const health = await request(handler).get('/api/health').expect(200);
    assert.equal(health.body.db, 'ok');

    await request(handler)
      .post('/api/auth/register')
      .send({ username: 'sv', email: 'sv@example.com', password: 'secret123' })
      .expect(201);
    const login = await request(handler).post('/api/auth/login').send({ email: 'sv@example.com', password: 'secret123' }).expect(200);
    assert.ok(login.body.token);

    const cors = await request(handler).get('/api/health').set('Origin', 'https://front.example.com').expect(200);
    assert.equal(cors.headers['access-control-allow-origin'], 'https://front.example.com');

    await request(handler).get('/api/nope').expect(404);
  });
});
