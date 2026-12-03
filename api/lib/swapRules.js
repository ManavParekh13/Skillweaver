// api/lib/swapRules.js
// Pure rules for the swap lifecycle. No database, no Express: every function takes plain data
// and returns a decision, so the rules can be unit-tested on their own.
//
//   pending --accept (provider)--> accepted --complete (either party)--> completed
//   pending --decline (provider)--> declined
//
// completed and declined are final.

const STATUSES = Object.freeze(['pending', 'accepted', 'declined', 'completed']);
const OPEN_STATUSES = Object.freeze(['pending', 'accepted']);

// action -> { from: required current status, to: next status, who: which party may do it }
const TRANSITIONS = Object.freeze({
  accept: { from: 'pending', to: 'accepted', who: 'provider' },
  decline: { from: 'pending', to: 'declined', who: 'provider' },
  complete: { from: 'accepted', to: 'completed', who: 'either' },
});

const MAX_SKILL_LENGTH = 100;

const idOf = (v) => (v && typeof v === 'object' && v._id !== undefined ? String(v._id) : String(v));

function ok(value) {
  return { ok: true, ...value };
}
function fail(code, msg) {
  return { ok: false, code, msg };
}

/** 'requester' | 'provider' | null */
function roleOf(swap, userId) {
  const uid = String(userId);
  if (idOf(swap.requester) === uid) return 'requester';
  if (idOf(swap.provider) === uid) return 'provider';
  return null;
}

/**
 * Decide whether `userId` may apply `action` to `swap`.
 * Returns { ok: true, status: <next status> } or { ok: false, code, msg }
 * where code is an HTTP status: 400 bad action/state, 403 wrong user.
 */
function applyTransition(swap, action, userId) {
  const rule = Object.prototype.hasOwnProperty.call(TRANSITIONS, action) ? TRANSITIONS[action] : null;
  if (!rule) return fail(400, `Unknown action "${action}"`);

  const role = roleOf(swap, userId);
  if (!role) return fail(403, 'You are not part of this swap');
  if (rule.who === 'provider' && role !== 'provider') {
    return fail(403, `Only the person asked for the skill can ${action} this swap`);
  }

  if (swap.status !== rule.from) {
    return fail(400, `Cannot ${action} a swap that is ${swap.status}; it must be ${rule.from}`);
  }
  return ok({ status: rule.to });
}

/** The actions `userId` may take on `swap` right now (for UIs and tests). */
function allowedActions(swap, userId) {
  return Object.keys(TRANSITIONS).filter((a) => applyTransition(swap, a, userId).ok);
}

function cleanSkill(v) {
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * Validate a new swap request.
 * input: { requesterId, provider: { _id, skillsToTeach: [{ skill }] } | null,
 *          skillRequested, skillOffered, existingSwaps: [{ requester, provider, skillRequested, status }] }
 * Returns { ok: true, swap: { requester, provider, skillRequested, skillOffered, status } } or a failure.
 */
function validateSwapRequest({ requesterId, provider, skillRequested, skillOffered, existingSwaps = [] }) {
  const requested = cleanSkill(skillRequested);
  const offered = cleanSkill(skillOffered);

  if (!requested || !offered) return fail(400, 'skillRequested and skillOffered are required');
  if (requested.length > MAX_SKILL_LENGTH || offered.length > MAX_SKILL_LENGTH) {
    return fail(400, `Skill names must be at most ${MAX_SKILL_LENGTH} characters`);
  }
  if (!provider) return fail(404, 'The user you asked does not exist');

  const providerId = idOf(provider);
  if (providerId === String(requesterId)) return fail(400, 'You cannot request a swap with yourself');

  const teaches = (provider.skillsToTeach || []).some(
    (s) => s && typeof s.skill === 'string' && s.skill.toLowerCase() === requested.toLowerCase()
  );
  if (!teaches) return fail(400, `That user does not teach ${requested}`);

  const duplicate = existingSwaps.some(
    (s) =>
      idOf(s.requester) === String(requesterId) &&
      idOf(s.provider) === providerId &&
      String(s.skillRequested).toLowerCase() === requested.toLowerCase() &&
      OPEN_STATUSES.includes(s.status)
  );
  if (duplicate) return fail(409, 'You already have an open swap with this user for this skill');

  return ok({
    swap: {
      requester: String(requesterId),
      provider: providerId,
      skillRequested: requested,
      skillOffered: offered,
      status: 'pending',
    },
  });
}

module.exports = {
  STATUSES,
  OPEN_STATUSES,
  TRANSITIONS,
  MAX_SKILL_LENGTH,
  roleOf,
  applyTransition,
  allowedActions,
  validateSwapRequest,
};
