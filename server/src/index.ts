import { createApp } from './app.js';
import { getConfig } from './config.js';
import { closePool } from './db.js';
import { migrate } from './migrate.js';

const config = getConfig();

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
