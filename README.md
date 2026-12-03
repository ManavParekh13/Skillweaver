# SkillWeaver

A peer-to-peer skill exchange platform: people list the skills they can teach and the skills they want to
learn, get matched with others whose skills line up, and propose swaps.

Built with the MERN stack (MongoDB, Express, React, Node.js).

## Features

- **Accounts**: register and log in with a hashed password (bcrypt) and a JWT session (30-day expiry).
- **Profiles**: bio, location, skills you can teach (each with a level) and skills you want to learn.
- **Matching**: `GET /api/matches` returns other users who teach at least one skill you want to learn.
- **Swap requests**: send a request, then the other person can accept or reject it, and either side can mark it
  complete. A swap moves through `pending`, `accepted` or `declined`, then `completed`.
- **Browse**: a public user directory with filters for skill, location and level.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, React Router 7, Axios |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB (Atlas) |
| Auth | JWT, bcryptjs, an auth middleware on protected routes |

## API

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | no | Create an account |
| POST | `/api/auth/login` | no | Log in and receive a token |
| GET | `/api/profile/me` | yes | Get your profile |
| PUT | `/api/profile/me` | yes | Update your profile and skills |
| GET | `/api/matches` | yes | Users who can teach what you want to learn |
| GET | `/api/public/users` | no | Browse users |
| POST | `/api/swaps` | yes | Propose a swap |
| GET | `/api/swaps/me` | yes | Your swaps |
| PUT | `/api/swaps/:id/accept` | yes | Accept a swap |
| PUT | `/api/swaps/:id/reject` | yes | Reject a swap |
| PUT | `/api/swaps/:id/complete` | yes | Mark a swap complete |

## Run it locally

You need Node.js 18+ and a MongoDB connection string (a free Atlas cluster works).

```bash
# API
cd api
cp .env.example .env        # then fill in MONGO_URI and JWT_SECRET
npm install
npm run seed                # optional: fills the database with fake users
npm start                   # http://localhost:5000

# Frontend, in a second terminal
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

The frontend reads the API address from `VITE_API_URL` (default `/api`). Set it in `frontend/.env` when
the API runs on another host.

## Known limitations

- Tests cover the API (unit + supertest against an in-memory MongoDB) and parts of the frontend; there are no end-to-end browser tests.
- The JWT is kept in `localStorage`, which is simple but exposed to any XSS bug; an httpOnly cookie would be safer.
- Matching is one-directional: it looks only at what you want to learn, not at whether you can teach what the other person wants.
- There is no in-app messaging, so users cannot talk after a swap is accepted.

## What I would build next

Two-way matching score, in-app chat, email notifications, and API tests for the swap state machine.
