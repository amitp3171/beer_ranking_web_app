import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorCode } from './api-types.js';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
  ) {
    super(code);
  }
}

export const badRequest = (code: ApiErrorCode = 'VALIDATION') => new HttpError(400, code);
export const notFound = (code: ApiErrorCode = 'NOT_FOUND') => new HttpError(404, code);
export const forbidden = (code: ApiErrorCode = 'FORBIDDEN') => new HttpError(403, code);
export const conflict = (code: ApiErrorCode) => new HttpError(409, code);

type PgError = { code?: string; constraint?: string };

/** Maps Postgres unique violations on known constraints to API error codes. */
const UNIQUE_CONSTRAINT_CODES: Record<string, ApiErrorCode> = {
  players_game_nickname_uq: 'NICKNAME_TAKEN',
  beers_game_name_uq: 'DUPLICATE_BEER',
};

/**
 * Error responses contain only a fixed code (plus field paths for validation),
 * never user-supplied values, so they can't leak beer names.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code } });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION',
        fields: err.issues.map((i) => i.path.join('.')),
      },
    });
    return;
  }
  const pgErr = err as PgError;
  if (pgErr?.code === '23505' && pgErr.constraint && UNIQUE_CONSTRAINT_CODES[pgErr.constraint]) {
    res.status(409).json({ error: { code: UNIQUE_CONSTRAINT_CODES[pgErr.constraint] } });
    return;
  }
  // body-parser errors (malformed JSON, payload too large)
  const status = (err as { status?: number }).status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: { code: 'BAD_REQUEST' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL' } });
};
