# CLAUDE.md — Skillweaver

You are helping Manav Parekh finish this repo so it is **tested, working, complete, deployed and live**. It's a portfolio project for full-stack / backend roles.

**What this is:** a skill-swap platform. `api/` is Express 5 + Mongoose + JWT with routes, models, middleware and a faker `seeder.js`. `frontend/` is Vite + React with an `AuthContext`, a dashboard and user pages.

**Known state (1 Dec 2026):**
- 🚨 **Security:** `api/.env` (Atlas connection string with DB password, and the JWT secret) is in this **public** repo's git history. Rotating is the fix; deleting the file doesn't help, because the history stays public.
- `api` `npm start` runs `nodemon` (dev tool) instead of `node`. `npm test` is the placeholder that exits 1. There is no CI.
- Frontend builds, but `npm run lint` fails with 3 errors: unused `useNavigate` in `DashboardPage.jsx`, unused `useAuth` in `UserDashboard.jsx`, and a react-refresh "only export components" error in `AuthContext.jsx`. There is also 1 warning (missing `token` dependency in a `useEffect`).
- `npm audit` in `api`: 2 critical, 7 high.
- A Render deployment may exist; its state is unknown.

## Sprints

**Sprint 0 — Security first (blocking).** Confirm `api/.env` is now gitignored and not tracked. Run `gitleaks detect` (or `git log -p -- api/.env` if gitleaks isn't installed) and list **what kinds** of secrets are exposed. Never print their values. Then give me click-by-click steps to: (1) change the Atlas DB user's password (or delete that user and create a new one with readWrite on this DB only); (2) generate a new long random `JWT_SECRET`, which logs out all existing users; (3) put both only in my local `.env` and the hosting dashboard. **Do not move to deployment until I confirm both are rotated.** Don't rewrite history unless I ask; after rotation the old values are useless.

**Sprint 1 — Baseline and fixes.** Install, build and lint both apps and report. Then:
- `start: node server.js`, `dev: nodemon server.js`
- fix the lint errors properly (move the hook and helpers out of `AuthContext.jsx` into their own file), and fix the `useEffect` dependency correctly, not by disabling the rule
- `npm audit fix` without `--force`; report what's left and whether it's reachable
- validate env vars at startup and fail fast with a clear message
- configurable CORS origin, `/api/health`, and a `.env.example`

**Sprint 2 — Tests and CI.** Move the swap-matching and swap-state logic (request → accept/decline → complete, who can do what) into pure functions and unit-test them thoroughly, including invalid transitions and swapping with yourself. API tests with `supertest` + `mongodb-memory-server` for auth, profile and the swap lifecycle, plus authorization (user A can't act on user B's swap). A few frontend tests with Vitest. Add `.github/workflows/ci.yml` with lint, test and build for both apps.

**Sprint 3 — Deploy and make it live.** I'll give you the existing Render URL, if any; check whether it's up and on the latest commit. Recommend a target: API on Render Free or Vercel serverless (consider cold starts and Render's 750 free hours shared with my other projects), frontend on Vercel, DB on Atlas M0. Write `DEPLOYMENT.md` with my click steps. Seed demo data with the faker seeder (no real people's data). Smoke test the live site: register, list a skill, request and accept a swap.

**Sprint 4 — Uptime and polish.** `uptime.yml`; README with live link, screenshots, architecture, status table and CI badge.

---

## Working rules (apply to every sprint)

1. **Sprints.** Work one sprint at a time. For each sprint: write a short plan (goal, files you'll touch, tests you'll add, commands you'll run) → **stop and wait for my approval** → implement → run tests → update the README status table → report → stop. Do not start the next sprint until I say so.
2. **Verify for real.** Run the actual install, build, lint and tests and paste the real output (trim long logs to the relevant part). Never say "should work". If something is blocked (network, credentials, permissions, a tool not installed), say so plainly and tell me what I need to do.
3. **Tests.** Never weaken, skip or delete a test assertion to make CI green. Find the root cause and explain it. New features get tests in the same sprint.
4. **Honesty in README.** The README must say clearly what is real and what is simulated, mocked, in-memory or limited. Never claim features that don't exist. Keep a "Status" table (Feature | Status: ✅ real / 🟡 partial / 🧪 simulated / ❌ not built | Notes).
5. **Secrets.** Never ask me for, print, or write passwords, tokens, API keys or connection strings into any file or command output. I enter credentials myself in dashboards (Atlas, Supabase, Neon, Vercel, Render, Google AI Studio) and in my local `.env`. Only commit `.env.example` with placeholders. Make sure `.env*` (except `.env.example`) is in `.gitignore`. If you find a secret in the code or git history, stop and tell me.
6. **Git.** Small commits with clear conventional messages (`feat:`, `fix:`, `test:`, `docs:`, `ci:`, `chore:`). Show me the diff summary and proposed message; commit when I say "commit". Push to `main` only after tests pass locally and I say "push". Don't rewrite public history unless a secret requires it, and ask me first.
7. **Free tier only.** Use free plans (Vercel Hobby, Render Free, MongoDB Atlas M0, Neon Free, Supabase Free, Hugging Face Spaces, Google AI Studio free tier). Ask before anything that needs a card or costs money.
8. **CI.** After each push, check the GitHub Actions run with `gh run list` / `gh run view --log-failed` and fix it at the root cause until it's green.

## Staying live for 35 days without me (scheduled health check)

Add **one** workflow per repo (not per file): `.github/workflows/uptime.yml`.
- Triggers: `schedule` once a day at an off-peak minute (e.g. `cron: '23 2 * * *'`) plus `workflow_dispatch`.
- `env: CHECK_UNTIL: 'YYYY-MM-DD'` set to **the deploy date + 35 days**. First step: if today is after `CHECK_UNTIL`, print "uptime window ended" and exit 0. That way it stops by itself.
- Then `curl -fsS --retry 3 --retry-delay 30 --max-time 120` each live URL: the frontend, and the backend `/health` (or `/api/health`) endpoint. If any check fails, the job fails and GitHub emails me.
- Every deployed backend gets a `/health` endpoint that returns `{ status: "ok", db: "ok" | "down", version }` and does one cheap DB query, so the daily check also counts as real database activity.
- **Do not** build a keep-awake pinger that hits a free Render service every few minutes. Render treats that as abusing the free tier, and running several free services 24/7 would use up the 750 free hours a month and get them all suspended. Free Render services sleep after 15 minutes idle and take about a minute to wake. Say that in the README ("first request may take ~1 minute") instead.
- Add the live URL to the README top and give me the exact `gh repo edit --homepage <url>` command to run.

## How to report after each sprint

Keep it short:
- **Changed:** files and what changed
- **Tests/CI:** real command output (pass/fail counts) and the CI run link/status
- **Live:** URLs and whether the smoke test passed
- **Needs Manav:** dashboard steps, credentials to enter, decisions to make
- **Next sprint plan** (waiting for approval)
