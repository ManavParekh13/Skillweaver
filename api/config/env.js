// api/config/env.js
// Reads and validates environment variables once, at startup.
// loadConfig() throws a single error listing every problem, so a bad deploy fails fast and clearly.

const DEFAULT_CORS_ORIGINS = ['http://localhost:5173'];
const MIN_JWT_SECRET_LENGTH = 32;

function parseOrigins(value) {
  if (!value || !value.trim()) return DEFAULT_CORS_ORIGINS;
  return value
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function loadConfig(env = process.env) {
  const problems = [];

  if (!env.MONGO_URI || !env.MONGO_URI.trim()) {
    problems.push('MONGO_URI is missing (a MongoDB connection string, e.g. from Atlas).');
  } else if (!/^mongodb(\+srv)?:\/\//.test(env.MONGO_URI.trim())) {
    problems.push('MONGO_URI must start with mongodb:// or mongodb+srv://.');
  }

  if (!env.JWT_SECRET) {
    problems.push('JWT_SECRET is missing.');
  } else if (env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
    problems.push(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`);
  }

  let port = 5000;
  if (env.PORT !== undefined && env.PORT !== '') {
    port = Number(env.PORT);
    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
      problems.push('PORT must be an integer between 1 and 65535.');
    }
  }

  if (problems.length) {
    const err = new Error(
      'Invalid environment configuration:\n  - ' +
        problems.join('\n  - ') +
        '\nCopy api/.env.example to api/.env and fill it in (or set these in your hosting dashboard).'
    );
    err.problems = problems;
    throw err;
  }

  return {
    mongoUri: env.MONGO_URI.trim(),
    jwtSecret: env.JWT_SECRET,
    port,
    corsOrigins: parseOrigins(env.CORS_ORIGIN),
  };
}

module.exports = { loadConfig, parseOrigins, MIN_JWT_SECRET_LENGTH };
