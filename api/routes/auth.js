// api/routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * POST /api/auth/register  (public)
 * Body: { username, email, password }
 */
router.post('/register', async (req, res) => {
  const { username, email, password } = req.body || {};

  if (!isNonEmptyString(username) || !isNonEmptyString(email) || typeof password !== 'string') {
    return res.status(400).json({ msg: 'Username, email and password are required' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_RE.test(normalizedEmail)) {
    return res.status(400).json({ msg: 'Email address is not valid' });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ msg: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: username.trim() }],
  });
  if (existing) {
    const field = existing.email === normalizedEmail ? 'email' : 'username';
    return res.status(400).json({ msg: `A user with that ${field} already exists` });
  }

  const hashed = await bcrypt.hash(password, 10);
  await User.create({ username: username.trim(), email: normalizedEmail, password: hashed });

  return res.status(201).json({ msg: 'User registered successfully' });
});

/**
 * POST /api/auth/login  (public)
 * Body: { email, password } -> { token }
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!isNonEmptyString(email) || typeof password !== 'string') {
    return res.status(400).json({ msg: 'Email and password are required' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  // Same message for unknown email and wrong password, so emails cannot be probed.
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(400).json({ msg: 'Invalid credentials' });
  }

  const token = jwt.sign({ user: { id: user.id } }, req.app.locals.jwtSecret, { expiresIn: '30d' });
  return res.json({ token });
});

module.exports = router;
