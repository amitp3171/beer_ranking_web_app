import type { Request, RequestHandler, Response } from 'express';
import type { GameStatus, HostMode, Role } from './api-types.js';
import { hashToken, normalizeJoinCode } from './crypto.js';
import { getPool, type Db } from './db.js';
import { forbidden, HttpError, notFound } from './errors.js';

export type GameRow = {
  id: string;
  join_code: string;
  status: GameStatus;
  host_mode: HostMode;
  host_rates: boolean;
  pourer_token: string | null;
};

export type PlayerRow = {
  id: string;
  nickname: string;
  is_host: boolean;
  done_at: Date | null;
};

export type AuthCtx = { game: GameRow; role: Role; player: PlayerRow | null };

const GAME_COLUMNS = 'id, join_code, status, host_mode, host_rates, pourer_token';

export async function findGameByCode(db: Db, rawCode: string): Promise<GameRow> {
  const code = normalizeJoinCode(rawCode);
  const { rows } = await db.query<GameRow>(`SELECT ${GAME_COLUMNS} FROM games WHERE join_code = $1`, [code]);
  if (!rows[0]) throw notFound('GAME_NOT_FOUND');
  return rows[0];
}

/** Re-reads and row-locks the game inside a transaction (status may have changed since auth). */
export async function lockGame(db: Db, id: string, mode: 'UPDATE' | 'SHARE'): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`SELECT ${GAME_COLUMNS} FROM games WHERE id = $1 FOR ${mode}`, [id]);
  if (!rows[0]) throw notFound('GAME_NOT_FOUND');
  return rows[0];
}

/** Whether a player grades and counts toward auto-reveal. */
export function participates(game: Pick<GameRow, 'host_mode' | 'host_rates'>, player: { is_host: boolean }): boolean {
  return !player.is_host || game.host_mode === 'blind' || game.host_rates;
}

/** SQL boolean expression for participates(); `p` = players alias, `g` = games alias. */
export const PARTICIPATES_SQL = `(NOT p.is_host OR g.host_mode = 'blind' OR g.host_rates)`;

function bearer(req: Request): string | null {
  const h = req.get('authorization');
  if (!h) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m?.[1] ?? null;
}

async function resolveAuth(req: Request): Promise<AuthCtx> {
  const pool = getPool();
  const game = await findGameByCode(pool, String(req.params.code ?? ''));
  const token = bearer(req);
  if (!token) throw new HttpError(401, 'UNAUTHORIZED');

  if (game.pourer_token && token === game.pourer_token) {
    return { game, role: 'pourer', player: null };
  }
  const { rows } = await pool.query<PlayerRow>(
    'SELECT id, nickname, is_host, done_at FROM players WHERE game_id = $1 AND token_hash = $2',
    [game.id, hashToken(token)],
  );
  const player = rows[0];
  if (!player) throw new HttpError(401, 'UNAUTHORIZED');
  return { game, role: player.is_host ? 'host' : 'player', player };
}

type AuthedHandler = (req: Request, res: Response, ctx: AuthCtx) => Promise<void>;

/**
 * Wraps a handler for /games/:code/... routes: resolves the game and the bearer token's role,
 * and rejects roles not in `roles`.
 */
export function authed(roles: readonly Role[] | 'any', handler: AuthedHandler): RequestHandler {
  return async (req, res) => {
    const ctx = await resolveAuth(req);
    if (roles !== 'any' && !roles.includes(ctx.role)) throw forbidden();
    await handler(req, res, ctx);
  };
}

/** Narrows ctx to a player row that participates in grading. */
export function requireParticipant(ctx: AuthCtx): PlayerRow {
  if (!ctx.player || !participates(ctx.game, ctx.player)) throw forbidden('NOT_PARTICIPANT');
  return ctx.player;
}
