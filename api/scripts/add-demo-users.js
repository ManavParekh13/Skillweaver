// api/scripts/add-demo-users.js
// Adds the two demo logins without touching any other data (unlike seeder.js, which wipes users).
// Safe to run repeatedly: existing demo accounts are left as they are.
//
//   npm run demo-users
//
// Password: SEED_PASSWORD if set, otherwise "password123" (public; demo accounts only).
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');

const DEMO_USERS = [
  {
    username: 'Demo Teacher',
    email: 'demo1@example.com',
    bio: 'Demo account. Teaches React and Guitar, wants to learn Spanish.',
    location: 'Mumbai',
    skillsToTeach: [
      { skill: 'React', level: 'Expert' },
      { skill: 'Guitar', level: 'Intermediate' },
    ],
    skillsToLearn: ['Spanish'],
  },
  {
    username: 'Demo Learner',
    email: 'demo2@example.com',
    bio: 'Demo account. Teaches Spanish, wants to learn React.',
    location: 'Delhi',
    skillsToTeach: [{ skill: 'Spanish', level: 'Expert' }],
    skillsToLearn: ['React'],
  },
];

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing');
  await connectDB(process.env.MONGO_URI);
  const password = await bcrypt.hash(process.env.SEED_PASSWORD || 'password123', 10);

  for (const demo of DEMO_USERS) {
    const result = await User.updateOne(
      { email: demo.email },
      { $setOnInsert: { ...demo, password } },
      { upsert: true }
    );
    console.log(`${demo.email}: ${result.upsertedCount ? 'created' : 'already exists, unchanged'}`);
  }
}

main()
  .catch((err) => {
    console.error(`Failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
