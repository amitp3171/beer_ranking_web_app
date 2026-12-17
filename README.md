# beer_ranking_web_app

**Blind Beer Tasting** is a small mobile web app (Hebrew UI) for friends doing a blind beer
tasting. Each player uses their own phone. The host enters the beers. Players see only
"Beer #1..#N" and grade each one from 0.0 to 5.0. When everyone is done, the app reveals the
names and average grades, ranked from best to worst.

> Status: steps 1–3 of 4 are done (API with tests, client screens, RTL and mobile polish).
> Deployment config comes next.

**Tips for players:**
- Grades save automatically. You can swipe between beers on the grading screen.
- To come back to the game quickly, use "Add to Home Screen" in Safari or Chrome.

## Repo layout

```
server/   Express + TypeScript API, SQL migrations, API tests
client/   React + Vite + MUI app (Hebrew, RTL, mobile-first)
scripts/  dev.mjs: runs the API and the Vite dev server together
```

## Local setup

You need Node.js 22. Docker is not needed: local Postgres runs through the
[`embedded-postgres`](https://www.npmjs.com/package/embedded-postgres) npm package.

```bash
npm install                 # installs all workspaces
cp .env.example .env        # local config (DATABASE_URL points at the local DB below)

npm run db                  # terminal 1: local Postgres on port 5434 (Ctrl+C to stop)
npm run dev                 # terminal 2: API on :3000 + app on http://localhost:5173
```

Open http://localhost:5173. Vite forwards `/api` requests to the API, which runs migrations
when it starts. To check the API alone, open http://localhost:5173/api/health. It should
return `{"ok":true,"db":true}`.

**Trying it with real phones on your Wi-Fi:** Vite also prints a `Network:` address, such as
`http://192.168.1.20:5173`. Open that address on each phone. Each phone, or each private
browser window, counts as a separate player. Over plain http on a local network, the share
buttons copy the link instead of opening the phone's share sheet.

**Running the production build locally** (one server for both the API and the app):

```bash
npm run build && npm start     # serves everything on http://localhost:3000
```

If port 5434 is taken, run `DEV_DB_PORT=5544 npm run db` and change `DATABASE_URL` in `.env`
to match.

### Troubleshooting

- **The server logs `Can't reach Postgres at localhost:5434 … Waiting for it...`:** the local
  database isn't running. Run `npm run db` in another terminal. The server connects as soon as
  the database is up, so you don't need to restart it.
- **"Port 5434 is already in use":** run `DEV_DB_PORT=5544 npm run db` (in PowerShell:
  `$env:DEV_DB_PORT=5544; npm run db`) and change the port in `DATABASE_URL` in `.env` to match.
- **To wipe all local games:** stop `npm run db`, then delete the `server/.pgdata` folder.

## Tests

```bash
npm test
```

The tests start their own temporary Postgres, so you don't need to run `npm run db` first.
To run them against an existing database instead, set `TEST_DATABASE_URL`.

The suite covers:
- **No leaks before the reveal:**
  - Every API route is called by every role that should stay blind, in every phase of the game.
  - The raw responses, including error responses, are checked for beer names, beer ids,
    averages and other players' grades.
  - A coverage test fails if a new route isn't included in this check.
- **Grading:** grade validation, 0 versus "not graded", updating a grade, the "done" rules.
- **Results:** averages to 2 decimals, shared ranks, "Reveal now", most generous / harshest grader.
- **State changes:** lobby → tasting → revealed, both host modes, the crypto shuffle, auto-reveal
  (including when several players finish at the same moment).
- **Identity:** tokens, roles, unique nicknames, rejoin links.

## API overview

Every route is under `/api` and authenticates with `Authorization: Bearer <token>`.

| Route | Who | Returns beer names? |
|---|---|---|
| `GET /health` | anyone | no |
| `POST /games` | anyone | no |
| `GET /games/:code/info` | anyone | no |
| `POST /games/:code/join` | anyone (lobby only) | no |
| `GET /games/:code/state` | any token | no |
| `GET /games/:code/tasting` | grading player | **never** |
| `PUT /games/:code/grades/:number` | grading player | **never** |
| `POST /games/:code/done` | grading player | **never** |
| `GET /games/:code/host`, `PATCH …/settings`, `POST/PATCH/DELETE …/beers…` | host | knows mode: yes. Blind mode: in the lobby only, without numbers |
| `POST /games/:code/start`, `POST …/reveal`, `POST …/players/:id/rejoin` | host | no |
| `GET /games/:code/pour-sheet` | host in knows mode / pourer in blind mode | yes |
| `GET /games/:code/results` | any token, after the reveal only | yes (after the reveal) |

The response shapes are in [server/src/api-types.ts](server/src/api-types.ts).

## Deployment

The app is meant to run on a free Render web service with a free Neon Postgres database.
Step-by-step instructions will be added in step 4.
