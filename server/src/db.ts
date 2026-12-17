import pg from 'pg';
import { getConfig } from './config.js';

let pool: pg.Pool | undefined;

export function getPool(): pg.Pool {
  if (!pool) {
    const cfg = getConfig();
    pool = new pg.Pool({
      connectionString: cfg.databaseUrl,
      // sslmode in the connection string (e.g. Neon's ?sslmode=require) takes precedence.
      ssl: cfg.databaseSsl ? { rejectUnauthorized: true } : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
    pool.on('error', (err) => console.error('pg pool error', err));
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    const p = pool;
    pool = undefined;
    await p.end();
  }
}

export type Db = pg.Pool | pg.PoolClient;

/** Errors that mean "the database isn't reachable (yet)", as opposed to e.g. bad credentials. */
const NOT_REACHABLE = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', '57P03']);

export function isUnreachable(err: unknown): boolean {
  return NOT_REACHABLE.has((err as { code?: string })?.code ?? '');
}

/**
 * Waits until the database accepts connections. Retries only "unreachable" errors (not running
 * yet, still starting, waking up); anything else (wrong password, missing DB) fails immediately.
 * `onWaiting` is called once, on the first failed attempt.
 */
export async function waitForDatabase(opts: {
  maxAttempts: number;
  delayMs: number;
  onWaiting: (err: unknown) => void;
}): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await getPool().query('SELECT 1');
      return;
    } catch (err) {
      if (!isUnreachable(err) || attempt >= opts.maxAttempts) throw err;
      if (attempt === 1) opts.onWaiting(err);
      await new Promise((r) => setTimeout(r, opts.delayMs));
    }
  }
}

/** host:port of DATABASE_URL, without credentials, for log messages. */
export function databaseHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return 'DATABASE_URL';
  }
}

/** Runs fn inside a transaction; rolls back on any thrown error. */
export async function tx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
