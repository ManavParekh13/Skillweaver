// api/routes/health.js
// GET /api/health (also mounted at /health).
// Runs one cheap DB command so the daily uptime check is also real database activity.
// Returns 200 when the DB answers, 503 otherwise, so `curl -f` fails when the DB is down.
const express = require('express');
const mongoose = require('mongoose');
const { version } = require('../package.json');

const router = express.Router();

router.get('/', async (req, res) => {
  let db = 'down';
  try {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.admin().command({ ping: 1 });
      db = 'ok';
    }
  } catch {
    db = 'down';
  }

  const commit = process.env.RENDER_GIT_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || null;

  res.status(db === 'ok' ? 200 : 503).json({
    status: db === 'ok' ? 'ok' : 'degraded',
    db,
    version,
    commit: commit ? commit.slice(0, 7) : null,
  });
});

module.exports = router;
