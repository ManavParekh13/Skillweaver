// api/api/index.js
// Vercel serverless entry point. Vercel's project root is the repo's `api/` folder, so this file is
// served as a function and vercel.json sends every path to it. Express then routes as usual.
//
// Serverless functions are reused between requests while warm, so the MongoDB connection and the app
// are created once and cached at module level.
const mongoose = require('mongoose');
const { loadConfig } = require('../config/env');
const createApp = require('../app');

let app;
let connecting;

async function ready() {
  const config = loadConfig();
  if (mongoose.connection.readyState !== 1) {
    connecting =
      connecting ||
      mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 5 }).catch((err) => {
        connecting = undefined; // allow the next request to retry
        throw err;
      });
    await connecting;
  }
  app = app || createApp(config);
  return app;
}

module.exports = async function handler(req, res) {
  let instance;
  try {
    instance = await ready();
  } catch (err) {
    // Never log the connection string; the message does not contain it.
    console.error(`Startup failed: ${err.message}`);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ status: 'degraded', db: 'down', msg: 'Service unavailable' }));
    return;
  }
  return instance(req, res);
};
