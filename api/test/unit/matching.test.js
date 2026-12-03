const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { scoreMatch, rankMatches } = require('../../lib/matching');

const teach = (...skills) => skills.map((skill) => ({ skill, level: 'Beginner' }));

const me = { _id: 'me', username: 'Me', skillsToTeach: teach('Guitar', 'Cooking'), skillsToLearn: ['React', 'Spanish'] };

describe('scoreMatch', () => {
  it('finds skills they teach me and skills I teach them', () => {
    const other = { _id: 'o', skillsToTeach: teach('React', 'Yoga'), skillsToLearn: ['Guitar'] };
    assert.deepEqual(scoreMatch(me, other), {
      theyTeachMe: ['React'],
      iTeachThem: ['Guitar'],
      mutual: true,
      score: 2 + 1 + 3,
    });
  });

  it('is one-way when they want nothing I teach', () => {
    const other = { _id: 'o', skillsToTeach: teach('React', 'Spanish'), skillsToLearn: ['Piano'] };
    const m = scoreMatch(me, other);
    assert.equal(m.mutual, false);
    assert.deepEqual(m.theyTeachMe, ['React', 'Spanish']);
    assert.equal(m.score, 4);
  });

  it('ignores case and surrounding spaces', () => {
    const other = { _id: 'o', skillsToTeach: teach(' react '), skillsToLearn: ['GUITAR'] };
    const m = scoreMatch(me, other);
    assert.deepEqual(m.theyTeachMe, [' react ']);
    assert.deepEqual(m.iTeachThem, ['GUITAR']);
    assert.equal(m.mutual, true);
  });

  it('handles users with missing skill lists', () => {
    assert.deepEqual(scoreMatch({ _id: 'x' }, { _id: 'y' }), { theyTeachMe: [], iTeachThem: [], mutual: false, score: 0 });
  });
});

describe('rankMatches', () => {
  const oneWay = { _id: 'a', username: 'Alice', skillsToTeach: teach('React'), skillsToLearn: [] };
  const mutual = { _id: 'b', username: 'Bob', skillsToTeach: teach('Spanish'), skillsToLearn: ['Cooking'] };
  const noMatch = { _id: 'c', username: 'Cara', skillsToTeach: teach('Yoga'), skillsToLearn: ['Guitar'] };
  const twoSkills = { _id: 'd', username: 'Dev', skillsToTeach: teach('React', 'Spanish'), skillsToLearn: [] };

  it('drops users who teach nothing I want, even if they want what I teach', () => {
    const ids = rankMatches(me, [noMatch, oneWay]).map((r) => r.user._id);
    assert.deepEqual(ids, ['a']);
  });

  it('never matches me with myself', () => {
    const selfCopy = { ...me, skillsToTeach: teach('React') };
    assert.deepEqual(rankMatches(me, [selfCopy]), []);
  });

  it('puts mutual matches first, then by score, then by username', () => {
    const tieA = { ...oneWay, _id: 'z', username: 'Zed' };
    const ranked = rankMatches(me, [tieA, oneWay, twoSkills, mutual]).map((r) => r.user.username);
    // Bob: 2 + 1 + 3 = 6, Dev: 4, Alice and Zed: 2 (alphabetical)
    assert.deepEqual(ranked, ['Bob', 'Dev', 'Alice', 'Zed']);
  });

  it('accepts ids given as `id` instead of `_id`', () => {
    const meById = { id: 'me', skillsToLearn: ['React'], skillsToTeach: [] };
    const ranked = rankMatches(meById, [{ id: 'me', skillsToTeach: teach('React') }, { id: 'x', username: 'X', skillsToTeach: teach('React') }]);
    assert.deepEqual(ranked.map((r) => r.user.id), ['x']);
  });
});
