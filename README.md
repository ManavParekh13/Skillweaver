# SkillWeaver

[![CI](https://github.com/ManavParekh13/Skillweaver/actions/workflows/ci.yml/badge.svg)](https://github.com/ManavParekh13/Skillweaver/actions/workflows/ci.yml)
[![Uptime](https://github.com/ManavParekh13/Skillweaver/actions/workflows/uptime.yml/badge.svg)](https://github.com/ManavParekh13/Skillweaver/actions/workflows/uptime.yml)

**Live:** <https://skillweaver.vercel.app> · API health: <https://skillweaver-api.vercel.app/api/health>

Try it with the demo logins `demo1@example.com` / `demo2@example.com` (password `password123`). Their
skills match each other, so you can request a swap with one account and accept it with the other.
Most other profiles are fake data generated with faker.

The site is a static build on Vercel's CDN and the API is a Vercel serverless function (free plan), so the
first API request after a quiet spell can take a second or two longer while the function starts.

A peer-to-peer skill exchange platform: people list the skills they can teach and the skills they want
to learn, get matched with others whose skills line up, and propose swaps.

Built with the MERN stack (MongoDB, Express, React, Node.js).

| Browse skills | Dashboard |
|---|---|
| ![Browse skills](docs/screenshots/browse.png) | ![Dashboard with a swap request](docs/screenshots/dashboard.png) |

![Home page](docs/screenshots/home.png)

Screenshots are of the app running locally on seeded fake data.

## Status

| Feature | Status | Notes |
|---|---|---|
| Register / log in (bcrypt + JWT) | ✅ real | Input validated; JWT kept in `localStorage` (see limitations). |
| Profiles (bio, location, skills with levels) | ✅ real | |
| Browse skills with filters | ✅ real | Filtering happens in the browser over the full public list. |
| Matching (`GET /api/matches`) | ✅ real | Ranked; two-way matches first. The UI does not show this list yet. |
| Swap lifecycle (request → accept/decline → complete) | ✅ real | Rules in `api/lib/swapRules.js`, fully unit-tested. |
| Health endpoint (`/api/health`) | ✅ real | Pings MongoDB; returns 503 when the DB is down. |
| CI (lint, test, build) | ✅ real | GitHub Actions on every push and PR. |
| Daily uptime check | ✅ real | `uptime.yml`, once a day until `CHECK_UNTIL`; not a keep-awake pinger. |
| Live deployment | ✅ real | Frontend and API on Vercel Hobby, database on MongoDB Atlas M0. Smoke-tested 5 Dec 2026. |
| Demo users | 🧪 simulated | Faker-generated profiles plus two demo logins (`npm run demo-users`); no real people. |
| "Your Rating" on the dashboard | ❌ not built | Always shows "Not Rated". |
| Contact form, messaging, notifications | ❌ not built | |

## Architecture

```
Browser (React 19 + Vite, React Router, Axios), served by Vercel
   │  HTTPS, Authorization: Bearer <JWT>
   ▼
Express 5 API           ── app.js: routes, CORS, errors
   │                        server.js: local/long-running entry (env check, DB connect, listen)
   │                        api/index.js: Vercel serverless entry (cached DB connection)
   │  routes/      HTTP only: load data, ask the rules, save
   │  lib/         pure rules: swapRules.js (state machine), matching.js (ranking)
   │  middleware/  JWT auth
   ▼
MongoDB Atlas M0 (Mongoose models: User, Swap), app user limited to readWrite on `skillweaver`
```

Swap states:

```
pending ──accept (provider)──▶ accepted ──complete (either side)──▶ completed
   └────decline (provider)──▶ declined
```

## API

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | no | `{ status, db, version, commit }` |
| POST | `/api/auth/register` | no | Create an account |
| POST | `/api/auth/login` | no | Log in and receive a token |
| GET | `/api/profile/me` | yes | Get your profile |
| PUT | `/api/profile/me` | yes | Update bio, location and skills |
| GET | `/api/matches` | yes | Users who can teach what you want to learn, best first |
| GET | `/api/public/users` | no | Browse users (no emails) |
| POST | `/api/swaps` | yes | Propose a swap |
| GET | `/api/swaps/me` | yes | Your swaps |
| PUT | `/api/swaps/:id/accept` | yes | Accept (provider only) |
| PUT | `/api/swaps/:id/reject` | yes | Decline (provider only) |
| PUT | `/api/swaps/:id/complete` | yes | Mark complete (either side, once accepted) |

## Run it locally

You need Node.js 22+ and a MongoDB connection string (a free Atlas cluster works).

```bash
# API
cd api
cp .env.example .env        # fill in MONGO_URI, JWT_SECRET (32+ chars) and CORS_ORIGIN
npm install
npm run seed -- --yes       # optional: WIPES users/swaps, adds 100 fake users + demo1/demo2@example.com
npm run demo-users          # or: only add the two demo logins, keep everything else
npm run dev                 # http://localhost:5000 (npm start runs it without nodemon)

# Frontend, in a second terminal
cd frontend
npm install
npm run dev                 # http://localhost:5173, proxies /api to localhost:5000
```

The frontend reads the API address from `VITE_API_URL` (default `/api`). Set it when the API runs on
another host. If a required env var is missing, the API stops at startup and lists what is wrong.

## Tests

```bash
cd api && npm test          # 82 tests: unit (node:test) + API tests (supertest, in-memory MongoDB)
cd frontend && npm test     # Vitest + Testing Library
npm run lint                # in either folder
node api/scripts/smoke.js <api-url>   # end-to-end check against a running API
```

The API tests cover auth, profile, matches and the whole swap lifecycle, including authorization
(user A cannot act on user B's swap), invalid transitions, swapping with yourself and racing updates.

## Known limitations

- The frontend tests cover auth, routing and browse filtering only; there are no end-to-end browser tests.
- The JWT is kept in `localStorage`, which is simple but exposed to any XSS bug; an httpOnly cookie would be safer.
- No rate limiting on login or registration.
- There is no in-app messaging, so users cannot talk after a swap is accepted.
- Free hosting: serverless cold starts add a second or two; an Atlas M0 cluster pauses itself after 60 days
  without connections (the daily uptime check counts as activity while it runs).

## What I would build next

Show ranked matches in the UI, in-app chat, email notifications, ratings after a completed swap, and
rate limiting on auth routes.
