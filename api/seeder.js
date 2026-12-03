// api/seeder.js
// Fills the database with FAKE users (faker), never real people's data.
//
//   npm run seed -- --yes            wipe users and swaps, then insert 100 fake users + 2 demo logins
//
// The --yes flag is required because this deletes every user and swap in the target database.
// Demo logins: demo1@example.com and demo2@example.com. Their password (and every fake user's) is
// SEED_PASSWORD if set, otherwise "password123", which is public, so only use it for demo data.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { faker } = require('@faker-js/faker');

const connectDB = require('./config/db');
const User = require('./models/User');
const Swap = require('./models/Swap');

const SKILLS = [
  'React', 'JavaScript', 'Node.js', 'Python', 'Guitar', 'Piano',
  'Cooking', 'Baking', 'Photography', 'Graphic Design', 'Spanish',
  'French', 'Yoga', 'Public Speaking', 'Marketing', 'SEO',
  'Project Management', 'Data Analysis',
];
const LEVELS = ['Beginner', 'Intermediate', 'Expert'];
const LOCATIONS = ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Kolkata'];
const FAKE_USER_COUNT = 100;

function someSkills(max) {
  return faker.helpers.arrayElements(SKILLS, { min: 1, max });
}

async function seed() {
  if (!process.argv.includes('--yes')) {
    console.error('This deletes ALL users and swaps in the database in MONGO_URI.');
    console.error('Run again with: npm run seed -- --yes');
    process.exit(1);
  }
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is missing. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }

  await connectDB(process.env.MONGO_URI);

  await Promise.all([User.deleteMany({}), Swap.deleteMany({})]);
  console.log('Cleared users and swaps');

  const password = await bcrypt.hash(process.env.SEED_PASSWORD || 'password123', 10);

  const usedNames = new Set();
  const users = [];
  for (let i = 0; i < FAKE_USER_COUNT; i++) {
    let username = faker.person.fullName();
    while (usedNames.has(username)) username = `${faker.person.fullName()} ${i}`;
    usedNames.add(username);

    users.push({
      username,
      email: `user${i + 1}@example.com`,
      password,
      bio: faker.lorem.sentences(2),
      location: faker.helpers.arrayElement(LOCATIONS),
      skillsToTeach: someSkills(4).map((skill) => ({ skill, level: faker.helpers.arrayElement(LEVELS) })),
      skillsToLearn: someSkills(3),
    });
  }

  users.push(
    {
      username: 'Demo Teacher',
      email: 'demo1@example.com',
      password,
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
      password,
      bio: 'Demo account. Teaches Spanish, wants to learn React.',
      location: 'Delhi',
      skillsToTeach: [{ skill: 'Spanish', level: 'Expert' }],
      skillsToLearn: ['React'],
    }
  );

  await User.insertMany(users);
  console.log(`Seeded ${users.length} fake users (including demo1@example.com and demo2@example.com)`);
}

seed()
  .catch((err) => {
    console.error(`Seeding failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
