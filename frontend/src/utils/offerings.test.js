import { describe, it, expect } from 'vitest';
import { flattenOfferings, filterOfferings, findExistingRequest } from './offerings.js';

const users = [
  {
    _id: 'u1',
    username: 'Asha Rao',
    bio: 'hi',
    location: 'Mumbai',
    skillsToLearn: ['Spanish'],
    skillsToTeach: [
      { skill: 'React', level: 'Expert' },
      { skill: 'Guitar', level: 'Beginner' },
    ],
  },
  { _id: 'u2', username: 'Ben', location: 'Delhi', skillsToTeach: [{ skill: 'React', level: 'Beginner' }] },
  { _id: 'u3', username: 'NoSkills' },
];

describe('flattenOfferings', () => {
  it('makes one offering per user and skill', () => {
    const o = flattenOfferings(users);
    expect(o.map((x) => x._id)).toEqual(['u1_React', 'u1_Guitar', 'u2_React']);
    expect(o[2].user.skillsToLearn).toEqual([]);
  });
});

describe('filterOfferings', () => {
  const all = flattenOfferings(users);

  it('returns everything with no filters', () => {
    expect(filterOfferings(all)).toHaveLength(3);
  });

  it('combines skill, location, level and a case-insensitive name search', () => {
    expect(filterOfferings(all, { skill: 'React' })).toHaveLength(2);
    expect(filterOfferings(all, { skill: 'React', location: 'Delhi' }).map((o) => o.user.username)).toEqual(['Ben']);
    expect(filterOfferings(all, { level: 'Expert' }).map((o) => o._id)).toEqual(['u1_React']);
    expect(filterOfferings(all, { user: '  asha ' })).toHaveLength(2);
    expect(filterOfferings(all, { user: 'zzz' })).toHaveLength(0);
  });
});

describe('findExistingRequest', () => {
  const offering = flattenOfferings(users)[0]; // u1 React

  it('matches when provider is populated (as GET /swaps/me returns it)', () => {
    const swaps = [{ provider: { _id: 'u1', username: 'Asha Rao' }, skillRequested: 'React', status: 'pending' }];
    expect(findExistingRequest(swaps, offering)).toBe(swaps[0]);
  });

  it('matches when provider is a plain id', () => {
    const swaps = [{ provider: 'u1', skillRequested: 'React', status: 'accepted' }];
    expect(findExistingRequest(swaps, offering)?.status).toBe('accepted');
  });

  it('does not match another skill or provider', () => {
    const swaps = [
      { provider: { _id: 'u1' }, skillRequested: 'Guitar', status: 'pending' },
      { provider: { _id: 'u2' }, skillRequested: 'React', status: 'pending' },
    ];
    expect(findExistingRequest(swaps, offering)).toBeUndefined();
  });
});
