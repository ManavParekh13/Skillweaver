const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig, parseOrigins } = require('../../config/env');

const SECRET = 'x'.repeat(32);
const valid = { MONGO_URI: 'mongodb://localhost:27017/sw', JWT_SECRET: SECRET };

describe('loadConfig', () => {
  it('returns config with defaults for a valid env', () => {
    assert.deepEqual(loadConfig(valid), {
      mongoUri: valid.MONGO_URI,
      jwtSecret: SECRET,
      port: 5000,
      corsOrigins: ['http://localhost:5173'],
    });
  });

  it('lists every problem at once', () => {
    assert.throws(
      () => loadConfig({ JWT_SECRET: 'short', PORT: 'abc' }),
      (err) => {
        assert.equal(err.problems.length, 3);
        assert.match(err.message, /MONGO_URI is missing/);
        assert.match(err.message, /at least 32 characters/);
        assert.match(err.message, /PORT must be an integer/);
        return true;
      }
    );
  });

  it('rejects a MONGO_URI with the wrong scheme', () => {
    assert.throws(() => loadConfig({ ...valid, MONGO_URI: 'http://example.com' }), /must start with mongodb/);
  });

  it('accepts mongodb+srv and a custom port', () => {
    const c = loadConfig({ ...valid, MONGO_URI: 'mongodb+srv://u:p@c.example.net/db', PORT: '8080' });
    assert.equal(c.port, 8080);
  });

  it('never includes secret values in the error message', () => {
    try {
      loadConfig({ MONGO_URI: 'http://user:hunter2@host', JWT_SECRET: 'tooshort-secret' });
      assert.fail('should throw');
    } catch (err) {
      assert.doesNotMatch(err.message, /hunter2|tooshort-secret/);
    }
  });
});

describe('parseOrigins', () => {
  it('splits, trims and drops trailing slashes', () => {
    assert.deepEqual(parseOrigins(' https://a.example.com/, http://localhost:5173 ,,'), [
      'https://a.example.com',
      'http://localhost:5173',
    ]);
  });

  it('falls back to the local dev origin when empty', () => {
    assert.deepEqual(parseOrigins(''), ['http://localhost:5173']);
    assert.deepEqual(parseOrigins(undefined), ['http://localhost:5173']);
  });
});
