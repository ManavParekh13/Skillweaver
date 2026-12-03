// frontend/src/utils/offerings.js
// Pure helpers for the Browse Skills page.

const idOf = (v) => (v && typeof v === 'object' ? v._id : v);

/** Turn users (each with skillsToTeach) into one card per (user, skill). */
export function flattenOfferings(users) {
  const offerings = [];
  for (const user of users) {
    for (const { skill, level } of user.skillsToTeach || []) {
      offerings.push({
        _id: `${user._id}_${skill}`,
        skill,
        level,
        user: {
          _id: user._id,
          username: user.username,
          bio: user.bio,
          skillsToLearn: user.skillsToLearn || [],
          location: user.location,
        },
      });
    }
  }
  return offerings;
}

/** Filter offerings by exact skill/location/level and a case-insensitive username substring. */
export function filterOfferings(offerings, { skill = '', location = '', level = '', user = '' } = {}) {
  const term = user.trim().toLowerCase();
  return offerings.filter(
    (o) =>
      (!skill || o.skill === skill) &&
      (!location || o.user.location === location) &&
      (!level || o.level === level) &&
      (!term || String(o.user.username).toLowerCase().includes(term))
  );
}

/**
 * The newest swap I already sent for this offering, or undefined.
 * `provider` may be an id or a populated { _id, username } object (GET /swaps/me populates it).
 */
export function findExistingRequest(mySwaps, offering) {
  return mySwaps.find(
    (s) => String(idOf(s.provider)) === String(offering.user._id) && s.skillRequested === offering.skill
  );
}
