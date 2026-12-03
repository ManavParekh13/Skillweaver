const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { startDb, stopDb, clearDb, makeApp, createUser } = require('../helpers');

const app = makeApp();

before(startDb);
after(stopDb);
beforeEach(clearDb);

describe('profile', () => {
  it('GET /api/profile/me returns my profile without the password', async () => {
    const u = await createUser(app);
    const res = await request(app).get('/api/profile/me').set(u.auth).expect(200);
    assert.equal(res.body.username, u.username);
    assert.equal(res.body.email, u.email);
    assert.equal(res.body.password, undefined);
  });

  it('PUT /api/profile/me saves bio, location and skills (deduped)', async () => {
    const u = await createUser(app);
    const res = await request(app)
      .put('/api/profile/me')
      .set(u.auth)
      .send({
        bio: 'Hi',
        location: ' Pune ',
        skillsToTeach: [
          { skill: 'Guitar', level: 'Expert' },
          { skill: 'guitar', level: 'Beginner' },
          { skill: 'Cooking' },
        ],
        skillsToLearn: ['React', 'React', ' Spanish '],
      })
      .expect(200);

    assert.equal(res.body.bio, 'Hi');
    assert.equal(res.body.location, 'Pune');
    assert.deepEqual(
      res.body.skillsToTeach.map(({ skill, level }) => ({ skill, level })),
      [
        { skill: 'Guitar', level: 'Expert' },
        { skill: 'Cooking', level: 'Beginner' },
      ]
    );
    assert.deepEqual(res.body.skillsToLearn, ['React', 'Spanish']);
    assert.equal(res.body.password, undefined);
  });

  it('leaves fields that are not sent unchanged', async () => {
    const u = await createUser(app, { profile: { bio: 'Keep me', skillsToLearn: ['Yoga'] } });
    const res = await request(app).put('/api/profile/me').set(u.auth).send({ location: 'Delhi' }).expect(200);
    assert.equal(res.body.bio, 'Keep me');
    assert.deepEqual(res.body.skillsToLearn, ['Yoga']);
  });

  it('rejects invalid updates with 400', async () => {
    const u = await createUser(app);
    const bad = [
      { bio: 42 },
      { bio: 'x'.repeat(1001) },
      { skillsToTeach: 'Guitar' },
      { skillsToTeach: [{ level: 'Expert' }] },
      { skillsToTeach: [{ skill: 'Guitar', level: 'Wizard' }] },
      { skillsToLearn: [1, 2] },
      { skillsToLearn: Array.from({ length: 31 }, (_, i) => `s${i}`) },
    ];
    for (const body of bad) {
      await request(app).put('/api/profile/me').set(u.auth).send(body).expect(400);
    }
  });

  it('cannot change email, username or password through the profile', async () => {
    const u = await createUser(app);
    await request(app)
      .put('/api/profile/me')
      .set(u.auth)
      .send({ email: 'hacker@example.com', username: 'root', password: 'x' })
      .expect(200);
    const me = await request(app).get('/api/profile/me').set(u.auth).expect(200);
    assert.equal(me.body.email, u.email);
    assert.equal(me.body.username, u.username);
    await request(app).post('/api/auth/login').send({ email: u.email, password: u.password }).expect(200);
  });
});

describe('public users and matches', () => {
  it('GET /api/public/users lists teachers without email or password', async () => {
    await createUser(app, { profile: { skillsToTeach: [{ skill: 'Guitar', level: 'Expert' }] } });
    await createUser(app); // teaches nothing, so not listed

    const res = await request(app).get('/api/public/users').expect(200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].email, undefined);
    assert.equal(res.body[0].password, undefined);
    assert.equal(res.body[0].skillsToTeach[0].skill, 'Guitar');
  });

  it('GET /api/matches ranks two-way matches first and excludes me', async () => {
    const me = await createUser(app, {
      profile: { skillsToTeach: [{ skill: 'Cooking', level: 'Expert' }], skillsToLearn: ['React'] },
    });
    const oneWay = await createUser(app, { profile: { skillsToTeach: [{ skill: 'React', level: 'Beginner' }] } });
    const mutual = await createUser(app, {
      profile: { skillsToTeach: [{ skill: 'React', level: 'Expert' }], skillsToLearn: ['Cooking'] },
    });
    await createUser(app, { profile: { skillsToTeach: [{ skill: 'Yoga', level: 'Expert' }] } });

    const res = await request(app).get('/api/matches').set(me.auth).expect(200);
    assert.deepEqual(
      res.body.map((u) => u._id),
      [mutual.id, oneWay.id]
    );
    assert.equal(res.body[0].match.mutual, true);
    assert.equal(res.body[0].email, undefined);
  });

  it('GET /api/matches is empty when I want to learn nothing', async () => {
    const me = await createUser(app);
    await createUser(app, { profile: { skillsToTeach: [{ skill: 'React', level: 'Beginner' }] } });
    const res = await request(app).get('/api/matches').set(me.auth).expect(200);
    assert.deepEqual(res.body, []);
  });
});
