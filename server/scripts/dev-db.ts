/**
 * `npm run db` — runs a persistent local Postgres for development (no Docker needed).
 * Data lives in server/.pgdata (git-ignored). Matches DATABASE_URL in .env.example.
 * Port defaults to 5434 (5432/5433 are often taken by installed Postgres services);
 * override with DEV_DB_PORT. Stop with Ctrl+C.
 */
import { createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEmbeddedPostgres } from './pg-embedded.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, '../.pgdata');
const port = Number(process.env.DEV_DB_PORT ?? 5434);

function portFree(p: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', () => resolve(false));
    srv.listen(p, () => srv.close(() => resolve(true)));
  });
}

if (!(await portFree(port))) {
  console.error(
    `Port ${port} is already in use. Set DEV_DB_PORT to a free port ` +
      `(and update DATABASE_URL in .env to match).`,
  );
  process.exit(1);
}

let started;
try {
  started = await startEmbeddedPostgres({ dir, port, persistent: true, database: 'beer', quiet: true });
} catch (err) {
  console.error('Failed to start embedded Postgres:', err);
  console.error(`If the data dir is corrupt, delete ${dir} and try again.`);
  process.exit(1);
}
const { pg, url } = started;
console.log(`Postgres running: ${url}`);
console.log('Press Ctrl+C to stop.');

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await pg.stop();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// Keep the process alive.
setInterval(() => undefined, 1 << 30);
