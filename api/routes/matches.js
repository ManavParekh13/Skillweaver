// api/routes/matches.js
const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const { rankMatches } = require('../lib/matching');

const router = express.Router();

/**
 * GET /api/matches  (private)
 * Users who teach at least one skill you want to learn, best match first.
 * Each user carries `match: { theyTeachMe, iTeachThem, mutual, score }`.
 */
router.get('/', auth, async (req, res) => {
  const me = await User.findById(req.user.id).select('skillsToLearn skillsToTeach').lean();
  if (!me) return res.status(404).json({ msg: 'User not found' });

  if (!me.skillsToLearn || me.skillsToLearn.length === 0) return res.json([]);

  const candidates = await User.find({
    _id: { $ne: me._id },
    'skillsToTeach.skill': { $in: me.skillsToLearn },
  })
    .select('-password -email')
    .lean();

  const ranked = rankMatches(me, candidates).map(({ user, match }) => ({ ...user, match }));
  return res.json(ranked);
});

module.exports = router;
