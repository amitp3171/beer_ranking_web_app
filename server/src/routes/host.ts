import type { Router } from 'express';
import type pg from 'pg';
import type { HostViewResponse, RejoinResponse, StatusResponse } from '../api-types.js';
import { authed, lockGame, PARTICIPATES_SQL, type AuthCtx, type GameRow } from '../auth.js';
import { cryptoShuffle, generateToken, hashToken } from '../crypto.js';
import { getPool, tx } from '../db.js';
import { conflict, notFound } from '../errors.js';
import { beerNameBodySchema, settingsSchema, uuidParam } from '../validation.js';
import { buildHostView } from '../views.js';

export const MIN_BEERS = 2;
export const MAX_BEERS = 30;

/** Renumbers beers 1..N, keeping current number order (unnumbered beers last, by entry order). */
async function renumber(c: pg.PoolClient, gameId: string): Promise<void> {
  await c.query(
    `UPDATE beers b SET number = r.rn
       FROM (SELECT id, row_number() OVER (ORDER BY number NULLS LAST, created_at) AS rn
               FROM beers WHERE game_id = $1) r
      WHERE b.id = r.id`,
    [gameId],
  );
}

/** Assigns numbers 1..N in a uniformly random (crypto) order. */
async function shuffleNumbers(c: pg.PoolClient, gameId: string): Promise<void> {
  const { rows } = await c.query<{ id: string }>('SELECT id FROM beers WHERE game_id = $1', [gameId]);
  const shuffled = cryptoShuffle(rows.map((r) => r.id));
  await c.query(
    `UPDATE beers b SET number = v.n
       FROM unnest($2::uuid[], $3::int[]) AS v(id, n)
      WHERE b.id = v.id AND b.game_id = $1`,
    [gameId, shuffled, shuffled.map((_, i) => i + 1)],
  );
}

/** Host-only lobby mutation: locks the game, checks status, applies fn, returns the host view. */
async function lobbyMutation(
  ctx: AuthCtx,
  fn: (c: pg.PoolClient, game: GameRow) => Promise<void>,
): Promise<HostViewResponse> {
  return tx(async (c) => {
    const game = await lockGame(c, ctx.game.id, 'UPDATE');
    if (game.status !== 'lobby') throw conflict('NOT_LOBBY');
    await fn(c, game);
    return buildHostView(c, game.id);
  });
}

function beerIdParam(raw: unknown): string {
  const parsed = uuidParam.safeParse(raw);
  if (!parsed.success) throw notFound('BEER_NOT_FOUND');
  return parsed.data;
}

export function registerHostRoutes(router: Router): void {
  const hostOnly = ['host'] as const;

  router.get(
    '/games/:code/host',
    authed(hostOnly, async (_req, res, ctx) => {
      res.json(await buildHostView(getPool(), ctx.game.id));
    }),
  );

  router.patch(
    '/games/:code/settings',
    authed(hostOnly, async (req, res, ctx) => {
      const body = settingsSchema.parse(req.body);
      res.json(
        await lobbyMutation(ctx, async (c, game) => {
          const mode = body.hostMode ?? game.host_mode;
          const rates = body.hostRates ?? game.host_rates;
          let pourerToken = game.pourer_token;
          if (mode !== game.host_mode) {
            if (mode === 'blind') {
              // Forget any numbering the host has seen; the real shuffle happens at start.
              await c.query('UPDATE beers SET number = NULL WHERE game_id = $1', [game.id]);
              pourerToken = generateToken();
            } else {
              await renumber(c, game.id);
              pourerToken = null;
            }
          }
          await c.query('UPDATE games SET host_mode = $2, host_rates = $3, pourer_token = $4 WHERE id = $1', [
            game.id,
            mode,
            rates,
            pourerToken,
          ]);
        }),
      );
    }),
  );

  router.post(
    '/games/:code/beers',
    authed(hostOnly, async (req, res, ctx) => {
      const { name } = beerNameBodySchema.parse(req.body);
      const view = await lobbyMutation(ctx, async (c, game) => {
        const { rows } = await c.query<{ n: number; max: number }>(
          'SELECT count(*)::int AS n, coalesce(max(number), 0)::int AS max FROM beers WHERE game_id = $1',
          [game.id],
        );
        if (rows[0]!.n >= MAX_BEERS) throw conflict('TOO_MANY_BEERS');
        const number = game.host_mode === 'knows' ? rows[0]!.max + 1 : null;
        await c.query('INSERT INTO beers (game_id, name, number) VALUES ($1, $2, $3)', [game.id, name, number]);
      });
      res.status(201).json(view);
    }),
  );

  router.post(
    '/games/:code/beers/shuffle',
    authed(hostOnly, async (_req, res, ctx) => {
      res.json(
        await lobbyMutation(ctx, async (c, game) => {
          if (game.host_mode !== 'knows') throw conflict('WRONG_MODE');
          await shuffleNumbers(c, game.id);
        }),
      );
    }),
  );

  router.patch(
    '/games/:code/beers/:beerId',
    authed(hostOnly, async (req, res, ctx) => {
      const beerId = beerIdParam(req.params.beerId);
      const { name } = beerNameBodySchema.parse(req.body);
      res.json(
        await lobbyMutation(ctx, async (c, game) => {
          const r = await c.query('UPDATE beers SET name = $3 WHERE id = $2 AND game_id = $1', [game.id, beerId, name]);
          if (r.rowCount === 0) throw notFound('BEER_NOT_FOUND');
        }),
      );
    }),
  );

  router.delete(
    '/games/:code/beers/:beerId',
    authed(hostOnly, async (req, res, ctx) => {
      const beerId = beerIdParam(req.params.beerId);
      res.json(
        await lobbyMutation(ctx, async (c, game) => {
          const r = await c.query('DELETE FROM beers WHERE id = $2 AND game_id = $1', [game.id, beerId]);
          if (r.rowCount === 0) throw notFound('BEER_NOT_FOUND');
          if (game.host_mode === 'knows') await renumber(c, game.id);
        }),
      );
    }),
  );

  /** Locks the beer list. In blind mode this is where numbers are assigned (crypto shuffle). */
  router.post(
    '/games/:code/start',
    authed(hostOnly, async (_req, res, ctx) => {
      await tx(async (c) => {
        const game = await lockGame(c, ctx.game.id, 'UPDATE');
        if (game.status !== 'lobby') throw conflict('NOT_LOBBY');
        const { rows } = await c.query<{ beers: number; participants: number }>(
          `SELECT (SELECT count(*)::int FROM beers WHERE game_id = $1) AS beers,
                  (SELECT count(*)::int FROM players p JOIN games g ON g.id = p.game_id
                    WHERE p.game_id = $1 AND ${PARTICIPATES_SQL}) AS participants`,
          [game.id],
        );
        const { beers, participants } = rows[0]!;
        if (beers < MIN_BEERS) throw conflict('NOT_ENOUGH_BEERS');
        if (beers > MAX_BEERS) throw conflict('TOO_MANY_BEERS');
        if (participants < 1) throw conflict('NO_PARTICIPANTS');
        if (game.host_mode === 'blind') await shuffleNumbers(c, game.id);
        else await renumber(c, game.id);
        await c.query(`UPDATE games SET status = 'tasting', started_at = now() WHERE id = $1`, [game.id]);
      });
      const response: StatusResponse = { status: 'tasting' };
      res.json(response);
    }),
  );

  /** "Reveal now": ends tasting early; results use all grades saved so far. */
  router.post(
    '/games/:code/reveal',
    authed(hostOnly, async (_req, res, ctx) => {
      await tx(async (c) => {
        const game = await lockGame(c, ctx.game.id, 'UPDATE');
        if (game.status !== 'tasting') throw conflict('NOT_TASTING');
        await c.query(`UPDATE games SET status = 'revealed', revealed_at = now() WHERE id = $1`, [game.id]);
      });
      const response: StatusResponse = { status: 'revealed' };
      res.json(response);
    }),
  );

  /** Rotates a player's token (the old one stops working) and returns the new one for a rejoin link. */
  router.post(
    '/games/:code/players/:playerId/rejoin',
    authed(hostOnly, async (req, res, ctx) => {
      const parsed = uuidParam.safeParse(req.params.playerId);
      if (!parsed.success) throw notFound('PLAYER_NOT_FOUND');
      const token = generateToken();
      const r = await getPool().query('UPDATE players SET token_hash = $3 WHERE id = $2 AND game_id = $1', [
        ctx.game.id,
        parsed.data,
        hashToken(token),
      ]);
      if (r.rowCount === 0) throw notFound('PLAYER_NOT_FOUND');
      const response: RejoinResponse = { playerId: parsed.data, token };
      res.json(response);
    }),
  );
}
