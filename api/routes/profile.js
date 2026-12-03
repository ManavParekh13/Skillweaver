// api/routes/profile.js
const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();

const LEVELS = ['Beginner', 'Intermediate', 'Expert'];
const MAX_BIO = 1000;
const MAX_SKILLS = 30;

/** Validate and normalise a profile update. Returns { fields } or { error }. */
function parseProfileUpdate(body) {
  const fields = {};
  const { bio, location, skillsToTeach, skillsToLearn } = body || {};

  if (bio !== undefined) {
    if (typeof bio !== 'string' || bio.length > MAX_BIO) return { error: `bio must be text up to ${MAX_BIO} characters` };
    fields.bio = bio;
  }
  if (location !== undefined) {
    if (typeof location !== 'string' || location.length > 100) return { error: 'location must be text up to 100 characters' };
    fields.location = location.trim();
  }
  if (skillsToTeach !== undefined) {
    if (!Array.isArray(skillsToTeach) || skillsToTeach.length > MAX_SKILLS) {
      return { error: `skillsToTeach must be a list of at most ${MAX_SKILLS} skills` };
    }
    const seen = new Set();
    const cleaned = [];
    for (const item of skillsToTeach) {
      const skill = item && typeof item.skill === 'string' ? item.skill.trim() : '';
      const level = item && item.level !== undefined ? item.level : 'Beginner';
      if (!skill) return { error: 'Every skill to teach needs a name' };
      if (!LEVELS.includes(level)) return { error: `level must be one of ${LEVELS.join(', ')}` };
      if (seen.has(skill.toLowerCase())) continue;
      seen.add(skill.toLowerCase());
      cleaned.push({ skill, level });
    }
    fields.skillsToTeach = cleaned;
  }
  if (skillsToLearn !== undefined) {
    if (!Array.isArray(skillsToLearn) || skillsToLearn.length > MAX_SKILLS) {
      return { error: `skillsToLearn must be a list of at most ${MAX_SKILLS} skills` };
    }
    if (!skillsToLearn.every((s) => typeof s === 'string' && s.trim())) {
      return { error: 'skillsToLearn must contain skill names' };
    }
    fields.skillsToLearn = [...new Set(skillsToLearn.map((s) => s.trim()))];
  }
  return { fields };
}

/** GET /api/profile/me  (private) */
router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  if (!user) return res.status(404).json({ msg: 'User not found' });
  return res.json(user);
});

/** PUT /api/profile/me  (private). Body: any of { bio, location, skillsToTeach, skillsToLearn } */
router.put('/me', auth, async (req, res) => {
  const { fields, error } = parseProfileUpdate(req.body);
  if (error) return res.status(400).json({ msg: error });

  const user = await User.findByIdAndUpdate(req.user.id, { $set: fields }, { new: true, runValidators: true }).select(
    '-password'
  );
  if (!user) return res.status(404).json({ msg: 'User not found' });
  return res.json(user);
});

module.exports = router;
module.exports.parseProfileUpdate = parseProfileUpdate;
