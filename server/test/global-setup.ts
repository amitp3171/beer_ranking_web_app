/**
 * Starts a throwaway embedded Postgres for the test run (or uses TEST_DATABASE_URL if set),
 * applies migrations, and hands the URL to test workers via provide/inject.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { migrate } from '../src/migrate.js';
import { startEmbeddedPostgres } from '../scripts/pg-embedded.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
  });
}

export default async function setup(project: TestProject) {
  let url = process.env.TEST_DATABASE_URL;
  let teardown = async () => undefined as void;

  if (!url) {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'beer-test-pg-'));
    const started = await startEmbeddedPostgres({
      dir,
      port: await freePort(),
      persistent: false,
      database: 'beer_test',
      quiet: true,
    });
    url = started.url;
    teardown = async () => {
      await started.pg.stop();
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    };
  }

  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool, () => undefined);
  await pool.end();

  project.provide('databaseUrl', url);
  return teardown;
}
