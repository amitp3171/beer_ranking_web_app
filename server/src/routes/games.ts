import type { Router } from 'express';
import type { CreateGameResponse, GameInfoResponse, JoinResponse } from '../api-types.js';
import { authed, findGameByCode, lockGame } from '../auth.js';
import { generateJoinCode, generateToken, hashToken } from '../crypto.js';
import { getPool, tx } from '../db.js';
import { conflict } from '../errors.js';
import { createGameSchema, joinSchema } from '../validation.js';
import { buildState } from '../views.js';

const MAX_PLAYERS = 50;

export function registerGameRoutes(router: Router): void {
  /** Create a game. Returns the host token (shown once; stored in the host's localStorage). */
  router.post('/games', async (req, res) => {
    const body = createGameSchema.parse(req.body);
    const hostToken = generateToken();
    const result = await tx(async (c) => {
      let gameId: string | undefined;
      let code = '';
      for (let attempt = 0; attempt < 10 && !gameId; attempt++) {
        code = generateJoinCode();
        const { rows } = await c.query<{ id: string }>(
          `INSERT INTO games (join_code, host_mode, host_rates, pourer_token)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (join_code) DO NOTHING
           RETURNING id`,
          [code, body.hostMode, body.hostRates, body.hostMode === 'blind' ? generateToken() : null],
        );
        gameId = rows[0]?.id;
      }
      if (!gameId) throw new Error('Could not allocate a unique join code');
      const { rows } = await c.query<{ id: string }>(
        'INSERT INTO players (game_id, nickname, token_hash, is_host) VALUES ($1, $2, $3, true) RETURNING id',
        [gameId, body.hostNickname, hashToken(hostToken)],
      );
      return { code, playerId: rows[0]!.id };
    });
    const response: CreateGameResponse = { code: result.code, hostToken, playerId: result.playerId };
    res.status(201).json(response);
  });

  /** Public: does this code exist and can I still join? */
  router.get('/games/:code/info', async (req, res) => {
    const game = await findGameByCode(getPool(), String(req.params.code));
    const response: GameInfoResponse = {
      code: game.join_code,
      status: game.status,
      canJoin: game.status === 'lobby',
    };
    res.json(response);
  });

  /** Join as a player (lobby only). Nicknames are unique per game, case-insensitive. */
  router.post('/games/:code/join', async (req, res) => {
    const found = await findGameByCode(getPool(), String(req.params.code));
    const body = joinSchema.parse(req.body);
    const playerToken = generateToken();
    const playerId = await tx(async (c) => {
      const game = await lockGame(c, found.id, 'SHARE');
      if (game.status !== 'lobby') throw conflict('GAME_STARTED');
      const { rows: cnt } = await c.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM players WHERE game_id = $1',
        [game.id],
      );
      if ((cnt[0]?.n ?? 0) >= MAX_PLAYERS) throw conflict('TOO_MANY_PLAYERS');
      const { rows } = await c.query<{ id: string }>(
        'INSERT INTO players (game_id, nickname, token_hash) VALUES ($1, $2, $3) RETURNING id',
        [game.id, body.nickname, hashToken(playerToken)],
      );
      return rows[0]!.id;
    });
    const response: JoinResponse = { playerToken, playerId };
    res.status(201).json(response);
  });

  /** Polled by every role: status, players and who is done. No beer names, no scores. */
  router.get(
    '/games/:code/state',
    authed('any', async (_req, res, ctx) => {
      res.json(await buildState(getPool(), ctx));
    }),
  );
}
