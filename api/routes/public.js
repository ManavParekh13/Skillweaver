// api/routes/public.js
const express = require('express');
const User = require('../models/User');

const router = express.Router();

/**
 * GET /api/public/users  (public)
 * Users who teach at least one skill. Email and password are never included.
 */
router.get('/users', async (req, res) => {
  const users = await User.find({ skillsToTeach: { $exists: true, $not: { $size: 0 } } })
    .select('username bio location skillsToTeach skillsToLearn createdAt')
    .lean();
  return res.json(users);
});

module.exports = router;
