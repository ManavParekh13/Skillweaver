// api/lib/matching.js
// Pure matching logic. A "match" is another user who teaches at least one skill you want to learn.
// Matches are ranked so that two-way matches (they also want something you teach) come first.

const norm = (s) => String(s).trim().toLowerCase();
const idOf = (u) => String(u._id !== undefined ? u._id : u.id);

/**
 * Score how well `other` fits `me`.
 * Returns { theyTeachMe: [skills], iTeachThem: [skills], mutual: boolean, score: number }.
 * score = 2 per skill they can teach you + 1 per skill you can teach them, +3 if mutual.
 */
function scoreMatch(me, other) {
  const iWant = new Set((me.skillsToLearn || []).map(norm));
  const iTeach = new Set((me.skillsToTeach || []).map((s) => norm(s.skill)));

  const theyTeachMe = (other.skillsToTeach || [])
    .map((s) => s.skill)
    .filter((skill) => iWant.has(norm(skill)));
  const iTeachThem = (other.skillsToLearn || []).filter((skill) => iTeach.has(norm(skill)));

  const mutual = theyTeachMe.length > 0 && iTeachThem.length > 0;
  const score = theyTeachMe.length * 2 + iTeachThem.length + (mutual ? 3 : 0);
  return { theyTeachMe, iTeachThem, mutual, score };
}

/**
 * From `candidates`, keep the users who teach something `me` wants (never `me` itself),
 * attach a `match` summary and sort best first (ties broken by username for a stable order).
 */
function rankMatches(me, candidates) {
  const myId = idOf(me);
  return candidates
    .filter((u) => idOf(u) !== myId)
    .map((u) => ({ user: u, match: scoreMatch(me, u) }))
    .filter(({ match }) => match.theyTeachMe.length > 0)
    .sort(
      (a, b) =>
        b.match.score - a.match.score || String(a.user.username).localeCompare(String(b.user.username))
    );
}

module.exports = { scoreMatch, rankMatches };
