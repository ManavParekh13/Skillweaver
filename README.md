# SkillWeaver

[![CI](https://github.com/ManavParekh13/Skillweaver/actions/workflows/ci.yml/badge.svg)](https://github.com/ManavParekh13/Skillweaver/actions/workflows/ci.yml)
[![Uptime](https://github.com/ManavParekh13/Skillweaver/actions/workflows/uptime.yml/badge.svg)](https://github.com/ManavParekh13/Skillweaver/actions/workflows/uptime.yml)

**Live:** <https://skillweaver.onrender.com> (frontend) · API: `https://skillweaver-api.onrender.com/api/health`

> **Deployment status (3 Dec 2026):** the frontend loads, but the API service was not responding and
> has not yet been redeployed with this code. Until it is, logging in and browsing will not work on the
> live site. See [DEPLOYMENT.md](DEPLOYMENT.md). The API runs on Render's free plan, so **the first request
> after a quiet spell may take about a minute** while the service wakes up.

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
| Live deployment | 🟡 partial | Frontend up; API needs redeploy after secret rotation. |
| Demo users | 🧪 simulated | Generated with faker (`npm run seed -- --yes`); no real people. |
| "Your Rating" on the dashboard | ❌ not built | Always shows "Not Rated". |
| Contact form, messaging, notifications | ❌ not built | |

## Architecture

```
Browser (React 19 + Vite, React Router, Axios)
   │  HTTPS, Authorization: Bearer <JWT>
   ▼
Express 5 API (Render)  ── app.js: routes, CORS, errors   server.js: env check, DB connect, listen
   │  routes/      HTTP only: load data, ask the rules, save
   │  lib/         pure rules: swapRules.js (state machine), matching.js (ranking)
   │  middleware/  JWT auth
   ▼
MongoDB Atlas (Mongoose models: User, Swap)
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
cd api && npm test          # 80 tests: unit (node:test) + API tests (supertest, in-memory MongoDB)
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
- Free hosting: the API sleeps when idle and takes about a minute to wake.

## What I would build next

Show ranked matches in the UI, in-app chat, email notifications, ratings after a completed swap, and
rate limiting on auth routes.
