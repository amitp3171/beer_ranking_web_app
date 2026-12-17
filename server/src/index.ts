import { createApp } from './app.js';
import { getConfig } from './config.js';
import { closePool, databaseHost, waitForDatabase } from './db.js';
import { migrate } from './migrate.js';

const config = getConfig();
const dev = config.nodeEnv !== 'production';

// Don't crash if the database isn't up yet: locally `npm run db` may be started after the
// server; in production the database may be waking up. Dev waits forever, production ~1 min.
await waitForDatabase({
  maxAttempts: dev ? Number.POSITIVE_INFINITY : 30,
  delayMs: 2000,
  onWaiting: () => {
    const where = databaseHost(config.databaseUrl);
    console.warn(
      dev
        ? `Can't reach Postgres at ${where}. Is the local database running? Start it with "npm run db" in another terminal. Waiting for it...`
        : `Can't reach Postgres at ${where} yet. Retrying for up to a minute...`,
    );
  },
});
console.log('database connected');

// Migrations run on every boot (Render free tier has no pre-deploy hook); they are idempotent.
await migrate();

const server = createApp().listen(config.port, () => {
  console.log(`server listening on http://localhost:${config.port} (${config.nodeEnv})`);
});

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    closePool().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
