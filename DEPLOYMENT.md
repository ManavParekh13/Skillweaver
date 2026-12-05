# Deploying SkillWeaver

Everything runs on free plans:

| Part | Where | URL |
|---|---|---|
| Frontend | Vercel Hobby, project `skillweaver` (root `frontend/`) | <https://skillweaver.vercel.app> |
| API | Vercel Hobby, project `skillweaver-api` (root `api/`), one serverless function | <https://skillweaver-api.vercel.app/api/health> |
| Database | MongoDB Atlas M0, project **Skillweaver**, `Cluster0`, database `skillweaver` | |

Never put real values for `MONGO_URI` or `JWT_SECRET` in a file in this repo. They live only in Vercel
(marked Sensitive) and in your own gitignored `api/.env`.

## How the API runs on Vercel

- `api/api/index.js` is the function. It validates env, connects to MongoDB on the first request, caches
  the connection while the function is warm, and hands each request to the Express app from `app.js`.
- `api/vercel.json` sends every path to that function and sets `"framework": null`. Without that,
  Vercel auto-detects `app.js` as an Express entry point and calls it directly, which crashes.
- `server.js` is still the entry point for local development (`npm run dev` / `npm start`).

## Environment variables

| Project | Variable | Value |
|---|---|---|
| `skillweaver-api` | `MONGO_URI` | Atlas string for the user `skillweaver_app` (only `readWrite` on `skillweaver`), ending in `/skillweaver?...` |
| `skillweaver-api` | `JWT_SECRET` | 48 random bytes, base64url. Changing it logs everyone out. |
| `skillweaver-api` | `CORS_ORIGIN` | `https://skillweaver.vercel.app` (comma-separate more origins) |
| `skillweaver` | `VITE_API_URL` | `https://skillweaver-api.vercel.app/api` |

`VITE_API_URL` is baked in at build time, so redeploy the frontend after changing it.

## Redeploy

The projects are deployed from this machine with the Vercel CLI (they are not connected to GitHub yet):

```bash
cd api && vercel deploy --prod        # API
cd frontend && vercel deploy --prod   # website
```

To deploy on every push instead: Vercel dashboard > project > **Settings > Git > Connect Git
Repository** > `ManavParekh13/Skillweaver`, and set **Root Directory** to `api` or `frontend`.

After a deploy, `/api/health` shows the deployed Git commit in `"commit"`; compare it with
`git rev-parse --short HEAD`. CLI deploys upload your working folder, so commit first.

## Rotating secrets

- **Database password:** Atlas > Skillweaver > **Database Access** > `skillweaver_app` > **Edit >
  Edit Password > Autogenerate**. Put the new string in Vercel (`skillweaver-api` > Settings >
  Environment Variables > `MONGO_URI` > Edit), then redeploy the API. A password change makes Atlas
  run a short cluster update, so expect `db: down` for up to a minute.
- **JWT secret:** `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`,
  then update `JWT_SECRET` in Vercel and redeploy.

The connection string committed in this repo's early history belonged to `manav13p_db_user`. Its
password was changed on 5 Dec 2026, so the leaked value no longer works.

## Data

- `npm run demo-users` adds the two demo logins (`demo1@example.com`, `demo2@example.com`, password
  `password123` or `SEED_PASSWORD`) and changes nothing else.
- `npm run seed -- --yes` **deletes all users and swaps** and inserts 100 faker users plus the demo logins.

Both read `MONGO_URI` from `api/.env`.

## Smoke test

```bash
cd api
npm run smoke -- https://skillweaver-api.vercel.app
```

This checks health, registers two throwaway users, lists a skill, checks matches, requests a swap,
checks that the requester cannot accept it (403), accepts as the provider, and completes it.

## Uptime

`.github/workflows/uptime.yml` checks the website and `/api/health` once a day until `CHECK_UNTIL`
(2027-01-09, 35 days after going live) and fails, which makes GitHub email you, if either is down.
To point it at other URLs without editing the file:

```bash
gh variable set FRONTEND_URL --body "<frontend-url>"
gh variable set API_HEALTH_URL --body "<api-url>/api/health"
```

Atlas pauses an M0 cluster after 60 days without connections. If the site shows `db: down` for a long
time, check Atlas and click **Resume**.

## Old Render services

The previous Render services (`skillweaver.onrender.com`, `skillweaver-api.onrender.com`) ran an old
build and can no longer reach the database. They are not used. Delete them in the Render dashboard
(**Settings > Delete Web Service / Static Site**) so they stop showing a broken copy of the site.
