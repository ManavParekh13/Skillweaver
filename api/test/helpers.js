// Shared setup for API tests: an in-memory MongoDB and the real Express app.
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../app');

const TEST_SECRET = 'test-secret-that-is-long-enough-1234567890';
const ORIGIN = 'http://allowed.example.com';

let mongod;

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  // Build unique indexes now so duplicate-key behaviour matches production.
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

async function stopDb() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

function makeApp() {
  return createApp({ jwtSecret: TEST_SECRET, corsOrigins: [ORIGIN] });
}

let counter = 0;
/** Register and log in a user; returns { id, token, auth, username, email }. */
async function createUser(app, overrides = {}) {
  counter += 1;
  const username = overrides.username || `user${counter}`;
  const email = overrides.email || `user${counter}@example.com`;
  const password = 'secret123';

  await request(app).post('/api/auth/register').send({ username, email, password }).expect(201);
  const { body } = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  const auth = { Authorization: `Bearer ${body.token}` };

  if (overrides.profile) {
    await request(app).put('/api/profile/me').set(auth).send(overrides.profile).expect(200);
  }
  const me = await request(app).get('/api/profile/me').set(auth).expect(200);
  return { id: me.body._id, token: body.token, auth, username, email, password };
}

module.exports = { startDb, stopDb, clearDb, makeApp, createUser, TEST_SECRET, ORIGIN };
