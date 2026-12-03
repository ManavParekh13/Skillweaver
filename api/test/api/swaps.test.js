const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { startDb, stopDb, clearDb, makeApp, createUser } = require('../helpers');

const app = makeApp();

before(startDb);
after(stopDb);

let alice; // requester: wants Guitar, teaches Cooking
let bob; // provider: teaches Guitar
let carol; // outsider

beforeEach(async () => {
  await clearDb();
  alice = await createUser(app, {
    username: 'alice',
    profile: { skillsToTeach: [{ skill: 'Cooking', level: 'Expert' }], skillsToLearn: ['Guitar'] },
  });
  bob = await createUser(app, {
    username: 'bob',
    profile: { skillsToTeach: [{ skill: 'Guitar', level: 'Expert' }], skillsToLearn: ['Cooking'] },
  });
  carol = await createUser(app, { username: 'carol' });
});

const requestSwap = (from, body) => request(app).post('/api/swaps').set(from.auth).send(body);
const act = (who, id, action) => request(app).put(`/api/swaps/${id}/${action}`).set(who.auth);

async function pendingSwap() {
  const res = await requestSwap(alice, { providerId: bob.id, skillRequested: 'Guitar', skillOffered: 'Cooking' }).expect(201);
  return res.body._id;
}

describe('swap lifecycle', () => {
  it('request -> accept -> complete, visible to both sides', async () => {
    const created = await requestSwap(alice, { providerId: bob.id, skillRequested: 'Guitar', skillOffered: 'Cooking' }).expect(201);
    assert.equal(created.body.status, 'pending');
    assert.equal(created.body.requester.username, 'alice');
    assert.equal(created.body.provider.username, 'bob');
    const id = created.body._id;

    for (const who of [alice, bob]) {
      const mine = await request(app).get('/api/swaps/me').set(who.auth).expect(200);
      assert.deepEqual(mine.body.map((s) => s._id), [id]);
    }
    const carols = await request(app).get('/api/swaps/me').set(carol.auth).expect(200);
    assert.deepEqual(carols.body, []);

    const accepted = await act(bob, id, 'accept').expect(200);
    assert.equal(accepted.body.status, 'accepted');

    const completed = await act(alice, id, 'complete').expect(200);
    assert.equal(completed.body.status, 'completed');
  });

  it('provider can also complete an accepted swap', async () => {
    const id = await pendingSwap();
    await act(bob, id, 'accept').expect(200);
    const res = await act(bob, id, 'complete').expect(200);
    assert.equal(res.body.status, 'completed');
  });

  it('request -> reject ends as declined and is final', async () => {
    const id = await pendingSwap();
    const res = await act(bob, id, 'reject').expect(200);
    assert.equal(res.body.status, 'declined');

    for (const action of ['accept', 'reject', 'complete']) {
      await act(bob, id, action).expect(400);
    }
  });

  it('cannot complete a pending swap or accept twice', async () => {
    const id = await pendingSwap();
    await act(alice, id, 'complete').expect(400);
    await act(bob, id, 'accept').expect(200);
    await act(bob, id, 'accept').expect(400);
    await act(bob, id, 'reject').expect(400);
  });

  it('only one of two simultaneous accepts/rejects wins', async () => {
    const id = await pendingSwap();
    const results = await Promise.all([act(bob, id, 'accept'), act(bob, id, 'reject')]);
    const codes = results.map((r) => r.status).sort();
    assert.equal(codes.filter((c) => c === 200).length, 1, `codes were ${codes}`);
  });
});

describe('swap authorization', () => {
  it("user A cannot accept or reject user B's swap", async () => {
    const id = await pendingSwap();
    // Carol is not part of the swap; Alice is the requester, not the provider.
    for (const who of [carol, alice]) {
      for (const action of ['accept', 'reject']) {
        const res = await act(who, id, action).expect(403);
        assert.ok(res.body.msg);
      }
    }
    const still = await request(app).get('/api/swaps/me').set(bob.auth).expect(200);
    assert.equal(still.body[0].status, 'pending');
  });

  it('an outsider cannot complete an accepted swap', async () => {
    const id = await pendingSwap();
    await act(bob, id, 'accept').expect(200);
    await act(carol, id, 'complete').expect(403);
  });

  it('requires a token for every swap route', async () => {
    const id = await pendingSwap();
    await request(app).post('/api/swaps').send({}).expect(401);
    await request(app).get('/api/swaps/me').expect(401);
    for (const action of ['accept', 'reject', 'complete']) {
      await request(app).put(`/api/swaps/${id}/${action}`).expect(401);
    }
  });

  it('unknown or malformed swap ids give 404', async () => {
    await act(bob, '0123456789abcdef01234567', 'accept').expect(404);
    await act(bob, 'not-an-id', 'accept').expect(404);
  });
});

describe('swap request validation', () => {
  it('cannot swap with yourself', async () => {
    const res = await requestSwap(bob, { providerId: bob.id, skillRequested: 'Guitar', skillOffered: 'Cooking' }).expect(400);
    assert.match(res.body.msg, /yourself/);
  });

  it('provider must exist and teach the skill', async () => {
    await requestSwap(alice, { providerId: '0123456789abcdef01234567', skillRequested: 'Guitar', skillOffered: 'x' }).expect(404);
    await requestSwap(alice, { providerId: 'nope', skillRequested: 'Guitar', skillOffered: 'x' }).expect(404);
    const res = await requestSwap(alice, { providerId: bob.id, skillRequested: 'Piano', skillOffered: 'Cooking' }).expect(400);
    assert.match(res.body.msg, /does not teach/);
  });

  it('skills are required', async () => {
    await requestSwap(alice, { providerId: bob.id, skillRequested: 'Guitar' }).expect(400);
    await requestSwap(alice, { providerId: bob.id, skillOffered: 'Cooking' }).expect(400);
  });

  it('no duplicate while open, allowed again after it closes', async () => {
    const id = await pendingSwap();
    await requestSwap(alice, { providerId: bob.id, skillRequested: 'Guitar', skillOffered: 'Baking' }).expect(409);
    await act(bob, id, 'reject').expect(200);
    await requestSwap(alice, { providerId: bob.id, skillRequested: 'Guitar', skillOffered: 'Baking' }).expect(201);
  });
});
