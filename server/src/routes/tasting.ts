import type { Router } from 'express';
import type { DoneResponse, GradeResponse } from '../api-types.js';
import { authed, lockGame, PARTICIPATES_SQL, requireParticipant } from '../auth.js';
import { getPool, tx } from '../db.js';
import { conflict, notFound } from '../errors.js';
import { beerNumberParam, gradeSchema } from '../validation.js';
import { buildTasting, tenthsToScore } from '../views.js';

/**
 * Player-facing tasting endpoints. NONE of these may ever select beers.name or expose beer ids:
 * beers are addressed by number only.
 */
export function registerTastingRoutes(router: Router): void {
  router.get(
    '/games/:code/tasting',
    authed(['host', 'player'], async (_req, res, ctx) => {
      const player = requireParticipant(ctx);
      if (ctx.game.status === 'lobby') throw conflict('NOT_TASTING');
      res.json(await buildTasting(getPool(), ctx.game, player.id));
    }),
  );

  router.put(
    '/games/:code/grades/:number',
    authed(['host', 'player'], async (req, res, ctx) => {
      const player = requireParticipant(ctx);
      const parsedNumber = beerNumberParam.safeParse(req.params.number);
      if (!parsedNumber.success) throw notFound('BEER_NOT_FOUND');
      const number = parsedNumber.data;
      const { score: tenths } = gradeSchema.parse(req.body);

      await tx(async (c) => {
        // SHARE lock: concurrent grading is fine, but reveal/done (FOR UPDATE) serialize against it.
        const game = await lockGame(c, ctx.game.id, 'SHARE');
        if (game.status !== 'tasting') throw conflict('NOT_TASTING');
        const { rows: me } = await c.query<{ done: boolean }>(
          'SELECT done_at IS NOT NULL AS done FROM players WHERE id = $1 FOR UPDATE',
          [player.id],
        );
        if (me[0]?.done) throw conflict('ALREADY_DONE');
        const { rows: beer } = await c.query<{ id: string }>(
          'SELECT id FROM beers WHERE game_id = $1 AND number = $2',
          [game.id, number],
        );
        if (!beer[0]) throw notFound('BEER_NOT_FOUND');
        await c.query(
          `INSERT INTO grades (player_id, beer_id, score_tenths) VALUES ($1, $2, $3)
           ON CONFLICT (player_id, beer_id)
           DO UPDATE SET score_tenths = EXCLUDED.score_tenths, updated_at = now()`,
          [player.id, beer[0].id, tenths],
        );
      });
      const response: GradeResponse = { number, score: tenthsToScore(tenths) };
      res.json(response);
    }),
  );

  /** "I'm done": requires every beer graded; auto-reveals when all participants are done. */
  router.post(
    '/games/:code/done',
    authed(['host', 'player'], async (_req, res, ctx) => {
      const player = requireParticipant(ctx);
      const status = await tx(async (c) => {
        const game = await lockGame(c, ctx.game.id, 'UPDATE');
        if (game.status !== 'tasting') throw conflict('NOT_TASTING');
        const { rows: me } = await c.query<{ done: boolean }>(
          'SELECT done_at IS NOT NULL AS done FROM players WHERE id = $1 FOR UPDATE',
          [player.id],
        );
        if (me[0]?.done) throw conflict('ALREADY_DONE');
        const { rows: counts } = await c.query<{ beers: number; graded: number }>(
          `SELECT (SELECT count(*)::int FROM beers WHERE game_id = $1) AS beers,
                  (SELECT count(*)::int FROM grades gr JOIN beers b ON b.id = gr.beer_id
                    WHERE b.game_id = $1 AND gr.player_id = $2) AS graded`,
          [game.id, player.id],
        );
        if (counts[0]!.graded < counts[0]!.beers) throw conflict('NOT_ALL_GRADED');
        await c.query('UPDATE players SET done_at = now() WHERE id = $1', [player.id]);

        const { rows: pending } = await c.query<{ n: number }>(
          `SELECT count(*)::int AS n
             FROM players p JOIN games g ON g.id = p.game_id
            WHERE p.game_id = $1 AND ${PARTICIPATES_SQL} AND p.done_at IS NULL`,
          [game.id],
        );
        if (pending[0]!.n === 0) {
          await c.query(`UPDATE games SET status = 'revealed', revealed_at = now() WHERE id = $1`, [game.id]);
          return 'revealed' as const;
        }
        return game.status;
      });
      const response: DoneResponse = { done: true, status };
      res.json(response);
    }),
  );
}
