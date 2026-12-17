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
- `client/` — React 19 + TypeScript + Vite 8 + MUI 9 (RTL: `@mui/stylis-plugin-rtl` emotion
  cache + `createTheme({ direction: 'rtl' })` in `src/theme/`). Font: `@fontsource-variable/heebo`.
  - Tiny pushState router in `src/router.tsx` (no router dependency). Routes: `/`, `/new`,
    `/j/:code` (join), `/g/:code` (role/status-driven game screen), `/g/:code/beer/:n`,
    `/g/:code/pour#t=` (pourer), `/g/:code/rejoin#t=`.
  - API types are imported type-only from `server/src/api-types.ts` via `src/api/types.ts`.
  - Tokens in localStorage (`src/api/session.ts`); polling every 2.5 s via `src/hooks/usePolling.ts`
    (paused while the tab is hidden).
  - `src/components/GradeInput.tsx`: big value, slider 0–5 step 0.1 (integer tenths inside),
    ±0.1 buttons with hold-to-repeat. Ungraded = thumb parked at 2.5, nothing saved until touched.
    Slider follows RTL (0 on the right); verified in Edge and WebKit.
  - GradeInput reports `onPreview` (while sliding/holding ±: display only) and `onCommit` (once,
    when the gesture ends). Only commits are saved — never save from slider `onChange`.
  - Grade screen: debounced autosave of commits (`keepalive` fetch); every save loop is registered in
    `src/api/saveTracker.ts` and the tasting list waits for it before fetching (prevents a stale
    list right after leaving the grade screen). Swipe between beers is RTL-mirrored
    (finger left→right = next); swipes starting on the slider/± buttons are ignored.
  - Mobile: sticky footer hides while the on-screen keyboard is up (`useKeyboardOpen`); wake lock
    on the pour sheet and host tasting screen; host screens, pourer screen and the QR library are
    lazy-loaded chunks.
- Postgres: **no Docker** — local dev and tests use `embedded-postgres` (real PG 17 binaries).
- Deployment (user's choice, 2026-12-17): **frontend on Vercel, API + Postgres on Render**.
  - `vercel.json` (repo root): builds `client`, proxies `/api/*` to the Render service (same
    origin for the browser → no CORS), SPA fallback. The Render URL is hard-coded there.
  - `render.yaml`: free Node web service (builds only `server`, starts with migrations on boot,
    health check `/api/health`) + free Render Postgres wired via `fromDatabase` (internal URL,
    `DATABASE_SSL=false`). Don't set NODE_ENV in render.yaml (it would skip devDeps at build).
  - Render free Postgres expires after 30 days; switching to Neon = change `DATABASE_URL` +
    `DATABASE_SSL=true` (README "Using Neon instead").
  - Free Render service sleeps after 15 min (~1 min cold start): client timeout 90 s, warm-up
    ping on app load; server waits for the DB on boot (`waitForDatabase`).
  - Express still serves `client/dist` if it exists (local `npm start`), not on Render.
- npm workspaces at the root.

## Commands (from repo root)
- `npm run db` — start local Postgres on port 5434 (data in `server/.pgdata`, git-ignored).
- `npm run dev` — API (watch, :3000) + Vite (:5173, proxies `/api`). Reads `.env` at the repo root
  (copy `.env.example`).
- `npm test` — API tests (vitest + supertest). Spins up its own throwaway embedded Postgres;
  set `TEST_DATABASE_URL` to use an existing DB instead.
- `npm run typecheck` (server + client), `npm run build` (client then server), `npm start`
  (serves API + built client on :3000).
- No client unit tests; UI was verified with throwaway Playwright scripts driving Edge at 375px
  (not committed, no browser deps in the repo).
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
   Code, identifiers and comments stay in English. Render names/nicknames with `<Bdi>`
   (`<bdi dir="auto">`); inside he.ts sentences wrap them with `iso()` (Unicode isolates).
   Codes/scores that must read LTR use `<Ltr>` (it adds Unicode LRI/PDI marks because WebKit
   ignores `dir` on flex items: "−0.1" rendered as "0.1−" on iOS). Use gender-neutral (plural)
   Hebrew phrasing. Only exceptions to "strings in he.ts": the static `<title>` in index.html and
   the name in `public/manifest.webmanifest` (both needed before JS runs).
   RTL gotchas: sx `pl/pr/ml/mr` are written LTR-style and flipped by the stylis RTL plugin;
   put transforms in inline `style` (not sx) so the plugin doesn't touch them.
8. Tokens: only SHA-256 hashes of player/host tokens are stored; the pourer token is stored plain
   (host must re-display it). Tokens travel in URL fragments (`#t=...`), never query strings.
9. Config comes only from env vars (`.env.example`). Never commit `.env`.

## Workflow
- Commit at the end of each build step; don't push without asking.
- Keep this file updated when structure, commands or rules change.
