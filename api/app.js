// api/app.js
// Builds the Express app without connecting to a database or listening on a port,
// so tests can drive it with supertest.
const express = require('express');
const cors = require('cors');

function createApp({ jwtSecret, corsOrigins = [] }) {
  if (!jwtSecret) throw new Error('createApp needs a jwtSecret');

  const app = express();
  app.locals.jwtSecret = jwtSecret;
  app.disable('x-powered-by');

  // Render and Vercel sit behind one proxy hop.
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, callback) {
        // No Origin header: curl, server-to-server, health checks.
        if (!origin) return callback(null, true);
        // Unknown origins get no CORS headers, so the browser blocks the response.
        return callback(null, corsOrigins.includes(origin));
      },
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/', (req, res) => {
    res.send('SkillWeaver API is running!');
  });

  const health = require('./routes/health');
  app.use('/health', health);
  app.use('/api/health', health);

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/profile', require('./routes/profile'));
  app.use('/api/matches', require('./routes/matches'));
  app.use('/api/public', require('./routes/public'));
  app.use('/api/swaps', require('./routes/swaps'));

  app.use((req, res) => {
    res.status(404).json({ msg: 'Not found' });
  });

  // Express 5 forwards rejected promises from async handlers here.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ msg: 'Request body is not valid JSON' });
    }
    console.error(err);
    return res.status(500).json({ msg: 'Server Error' });
  });

  return app;
}

module.exports = createApp;
