import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: z.enum(['true', 'false']).optional(),
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

export type Config = {
  databaseUrl: string;
  databaseSsl: boolean;
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
};

let cached: Config | undefined;

/** Reads configuration from environment variables only (validated once, lazily). */
export function getConfig(): Config {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${msg}`);
  }
  const env = parsed.data;
  cached = {
    databaseUrl: env.DATABASE_URL,
    databaseSsl: env.DATABASE_SSL ? env.DATABASE_SSL === 'true' : env.NODE_ENV === 'production',
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
  };
  return cached;
}
