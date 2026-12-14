import { afterAll, inject } from 'vitest';

process.env.DATABASE_URL = inject('databaseUrl');
process.env.NODE_ENV = 'test';
process.env.DATABASE_SSL = 'false';

afterAll(async () => {
  const { closePool } = await import('../src/db.js');
  await closePool();
});
