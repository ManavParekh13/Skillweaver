// api/server.js
// Entry point: validate env, connect to MongoDB, then listen.
require('dotenv').config({ quiet: true });
const { loadConfig } = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');

async function main() {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  try {
    await connectDB(config.mongoUri);
  } catch (err) {
    // Print only the message: it never contains the password, unlike the URI.
    console.error(`Could not connect to MongoDB: ${err.message}`);
    process.exit(1);
  }

  const app = createApp(config);
  app.listen(config.port, () => {
    console.log(`Server started on port ${config.port}`);
    console.log(`CORS allowed origins: ${config.corsOrigins.join(', ')}`);
  });
}

main();
