const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  applyTransition,
  allowedActions,
  roleOf,
  validateSwapRequest,
  STATUSES,
  TRANSITIONS,
  MAX_SKILL_LENGTH,
} = require('../../lib/swapRules');

const REQUESTER = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const PROVIDER = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const STRANGER = 'cccccccccccccccccccccccc';

const swap = (status, extra = {}) => ({ requester: REQUESTER, provider: PROVIDER, status, ...extra });

describe('roleOf', () => {
  it('identifies requester, provider and outsiders', () => {
    assert.equal(roleOf(swap('pending'), REQUESTER), 'requester');
    assert.equal(roleOf(swap('pending'), PROVIDER), 'provider');
    assert.equal(roleOf(swap('pending'), STRANGER), null);
  });

  it('works with populated documents and ObjectId-like values', () => {
    const populated = swap('pending', {
      requester: { _id: { toString: () => REQUESTER }, username: 'r' },
      provider: { _id: PROVIDER, username: 'p' },
    });
    assert.equal(roleOf(populated, REQUESTER), 'requester');
    assert.equal(roleOf(populated, { toString: () => PROVIDER }), 'provider');
  });
});

describe('applyTransition: allowed moves', () => {
  it('provider accepts a pending swap', () => {
    assert.deepEqual(applyTransition(swap('pending'), 'accept', PROVIDER), { ok: true, status: 'accepted' });
  });

  it('provider declines a pending swap', () => {
    assert.deepEqual(applyTransition(swap('pending'), 'decline', PROVIDER), { ok: true, status: 'declined' });
  });

  it('either party completes an accepted swap', () => {
    assert.deepEqual(applyTransition(swap('accepted'), 'complete', PROVIDER), { ok: true, status: 'completed' });
    assert.deepEqual(applyTransition(swap('accepted'), 'complete', REQUESTER), { ok: true, status: 'completed' });
  });
});

describe('applyTransition: who may act', () => {
  for (const action of ['accept', 'decline']) {
    it(`requester cannot ${action} their own request (403)`, () => {
      const r = applyTransition(swap('pending'), action, REQUESTER);
      assert.equal(r.ok, false);
      assert.equal(r.code, 403);
    });
  }

  for (const action of Object.keys(TRANSITIONS)) {
    it(`a user outside the swap cannot ${action} it (403)`, () => {
      const status = TRANSITIONS[action].from;
      const r = applyTransition(swap(status), action, STRANGER);
      assert.equal(r.ok, false);
      assert.equal(r.code, 403);
    });
  }

  it('authorization is checked before state, so outsiders learn nothing about the state', () => {
    const r = applyTransition(swap('completed'), 'accept', STRANGER);
    assert.equal(r.code, 403);
  });
});

describe('applyTransition: invalid transitions (full matrix)', () => {
  // For every action and every status other than the one it starts from, the move must fail with 400,
  // even when the right person asks.
  for (const [action, rule] of Object.entries(TRANSITIONS)) {
    const actor = rule.who === 'provider' ? PROVIDER : REQUESTER;
    for (const status of STATUSES.filter((s) => s !== rule.from)) {
      it(`${action} from ${status} is rejected`, () => {
        const r = applyTransition(swap(status), action, actor);
        assert.equal(r.ok, false);
        assert.equal(r.code, 400);
        assert.match(r.msg, new RegExp(status));
      });
    }
  }

  it('completed and declined are final for both parties', () => {
    for (const status of ['completed', 'declined']) {
      assert.deepEqual(allowedActions(swap(status), PROVIDER), []);
      assert.deepEqual(allowedActions(swap(status), REQUESTER), []);
    }
  });

  it('unknown actions are rejected, including prototype keys', () => {
    for (const action of ['cancel', 'toString', '__proto__', '']) {
      const r = applyTransition(swap('pending'), action, PROVIDER);
      assert.equal(r.ok, false);
      assert.equal(r.code, 400);
    }
  });
});

describe('allowedActions', () => {
  it('lists what each party may do in each state', () => {
    assert.deepEqual(allowedActions(swap('pending'), PROVIDER), ['accept', 'decline']);
    assert.deepEqual(allowedActions(swap('pending'), REQUESTER), []);
    assert.deepEqual(allowedActions(swap('accepted'), PROVIDER), ['complete']);
    assert.deepEqual(allowedActions(swap('accepted'), REQUESTER), ['complete']);
    assert.deepEqual(allowedActions(swap('accepted'), STRANGER), []);
  });
});

describe('validateSwapRequest', () => {
  const provider = { _id: PROVIDER, skillsToTeach: [{ skill: 'Guitar', level: 'Expert' }] };
  const base = { requesterId: REQUESTER, provider, skillRequested: 'Guitar', skillOffered: 'Cooking' };

  it('accepts a valid request and returns a pending swap with trimmed skills', () => {
    const r = validateSwapRequest({ ...base, skillRequested: '  Guitar ', skillOffered: ' Cooking ' });
    assert.deepEqual(r, {
      ok: true,
      swap: { requester: REQUESTER, provider: PROVIDER, skillRequested: 'Guitar', skillOffered: 'Cooking', status: 'pending' },
    });
  });

  it('rejects swapping with yourself', () => {
    const r = validateSwapRequest({ ...base, requesterId: PROVIDER });
    assert.equal(r.ok, false);
    assert.equal(r.code, 400);
    assert.match(r.msg, /yourself/);
  });

  it('rejects a missing provider with 404', () => {
    const r = validateSwapRequest({ ...base, provider: null });
    assert.equal(r.code, 404);
  });

  it('rejects a skill the provider does not teach', () => {
    const r = validateSwapRequest({ ...base, skillRequested: 'Piano' });
    assert.equal(r.code, 400);
    assert.match(r.msg, /does not teach Piano/);
  });

  it('matches the taught skill case-insensitively', () => {
    assert.equal(validateSwapRequest({ ...base, skillRequested: 'guitar' }).ok, true);
  });

  it('rejects missing, blank or non-string skills', () => {
    for (const bad of [undefined, null, '', '   ', 42, {}, ['Guitar']]) {
      assert.equal(validateSwapRequest({ ...base, skillRequested: bad }).code, 400, `skillRequested=${JSON.stringify(bad)}`);
      assert.equal(validateSwapRequest({ ...base, skillOffered: bad }).code, 400, `skillOffered=${JSON.stringify(bad)}`);
    }
  });

  it('rejects overly long skill names', () => {
    const long = 'x'.repeat(MAX_SKILL_LENGTH + 1);
    assert.equal(validateSwapRequest({ ...base, skillOffered: long }).code, 400);
  });

  it('rejects a duplicate while an earlier request is still open', () => {
    for (const status of ['pending', 'accepted']) {
      const existingSwaps = [{ requester: REQUESTER, provider: PROVIDER, skillRequested: 'guitar', status }];
      const r = validateSwapRequest({ ...base, existingSwaps });
      assert.equal(r.code, 409, status);
    }
  });

  it('allows asking again once the earlier request is closed', () => {
    for (const status of ['declined', 'completed']) {
      const existingSwaps = [{ requester: REQUESTER, provider: PROVIDER, skillRequested: 'Guitar', status }];
      assert.equal(validateSwapRequest({ ...base, existingSwaps }).ok, true, status);
    }
  });

  it('does not treat the reverse direction as a duplicate', () => {
    const existingSwaps = [{ requester: PROVIDER, provider: REQUESTER, skillRequested: 'Guitar', status: 'pending' }];
    assert.equal(validateSwapRequest({ ...base, existingSwaps }).ok, true);
  });
});
