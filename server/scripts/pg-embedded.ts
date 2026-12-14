import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** UTF-8 cluster with Unicode-aware lower() (builtin C.UTF-8 provider, PG17+), like Neon. */
const INITDB_FLAGS = ['--encoding=UTF8', '--locale=C', '--locale-provider=builtin', '--builtin-locale=C.UTF-8'];

export type EmbeddedOptions = {
  dir: string;
  port: number;
  persistent: boolean;
  database: string;
  quiet?: boolean;
};

/** Starts a local Postgres (real binaries from npm, no Docker) and returns its connection URL. */
export async function startEmbeddedPostgres(opts: EmbeddedOptions) {
  const user = 'postgres';
  const password = 'postgres';
  const pg = new EmbeddedPostgres({
    databaseDir: opts.dir,
    port: opts.port,
    user,
    password,
    authMethod: 'scram-sha-256',
    persistent: opts.persistent,
    initdbFlags: INITDB_FLAGS,
    onLog: opts.quiet ? () => undefined : console.log,
    onError: opts.quiet ? () => undefined : console.error,
  });
  if (!existsSync(path.join(opts.dir, 'PG_VERSION'))) {
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase(opts.database);
  } catch {
    // already exists
  }
  const url = `postgres://${user}:${password}@localhost:${opts.port}/${opts.database}`;
  return { pg, url };
}
