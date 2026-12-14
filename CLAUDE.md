# CLAUDE.md

## Project
Blind Beer Tasting — a mobile-first web app (Hebrew UI, RTL) for friends doing a blind beer tasting.
A host creates a game and enters beers; players see beers only as numbers (#1..#N), grade each
0.0–5.0 (step 0.1), and after everyone is done the app reveals names and averages, ranked.
Host modes: `knows` (host sees the pour sheet; optional host grading, flagged "not blind") and
`blind` (server crypto-shuffles numbers at start; pour sheet only via a separate pourer link).

## Stack & layout
- `server/` — Node 22 + Express 5 + TypeScript (ESM, NodeNext), zod 4, plain `pg`, SQL migrations
  in `server/migrations/*.sql` applied by a tiny runner (`src/migrate.ts`) on every boot.
- `client/` — React + TypeScript + Vite + MUI (added in build step 2).
- Postgres: Neon in production; **no Docker** — local dev and tests use `embedded-postgres`
  (real PG 17 binaries from npm).
- Deployment: one Render free web service (Express serves `/api` + built client) + Neon Postgres.
- npm workspaces at the root.

## Commands (from repo root)
- `npm run db` — start local Postgres on port 5434 (data in `server/.pgdata`, git-ignored).
- `npm run dev` — server with watch (reads `.env` at repo root; copy `.env.example`).
- `npm test` — API tests (vitest + supertest). Spins up its own throwaway embedded Postgres;
  set `TEST_DATABASE_URL` to use an existing DB instead.
- `npm run typecheck`, `npm run build`, `npm start`.
- Note: this machine has other Postgres services on 5432/5433 — don't use those ports.

## Key rules (do not break)
1. **No beer names to players before reveal.** Player-path SQL (`buildState`, `buildTasting`,
   grading, done) must never SELECT `beers.name` or expose beer ids; players address beers by
   number only. Names only via: host view in `knows` mode, blind-host view in the lobby
   (names WITHOUT numbers), pour sheet (knows host / pourer), results (after reveal).
2. **Blind host never gets number→name.** After start the blind host view has `beers: null`;
   `pour-sheet` is 403 for the blind host.
3. **No averages or other players' grades before reveal.** `results` is 409 until `revealed`.
4. All response shaping lives in `server/src/views.ts`; error bodies are fixed codes only.
5. **Grades are integer tenths** (`score_tenths` 0..50) in the DB; the API speaks decimals (3.7)
   and rejects non-multiples of 0.1. Averages are computed in SQL. `null` = not graded, 0 is a grade.
6. New API routes must be added to the probe in `server/test/leaks.test.ts` (a coverage test
   fails otherwise).
7. **Hebrew-only UI strings live in `client/src/i18n/he.ts`** — no hard-coded text in components.
   Code, identifiers and comments stay in English. Render names/nicknames with `<bdi>`/`dir="auto"`.
8. Tokens: only SHA-256 hashes of player/host tokens are stored; the pourer token is stored plain
   (host must re-display it). Tokens travel in URL fragments (`#t=...`), never query strings.
9. Config comes only from env vars (`.env.example`). Never commit `.env`.

## Workflow
- Commit at the end of each build step; don't push without asking.
- Keep this file updated when structure, commands or rules change.
