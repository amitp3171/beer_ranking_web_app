import type { Router } from 'express';
import { authed } from '../auth.js';
import { getPool } from '../db.js';
import { conflict, forbidden } from '../errors.js';
import { buildPourSheet, buildResults } from '../views.js';

/** The only endpoints (besides the host view in 'knows' mode) that return beer names. */
export function registerRevealRoutes(router: Router): void {
  /** Number → name. 'knows' host, or the pourer in 'blind' mode. Never the blind host or players. */
  router.get(
    '/games/:code/pour-sheet',
    authed(['host', 'pourer'], async (_req, res, ctx) => {
      const allowed =
        (ctx.role === 'host' && ctx.game.host_mode === 'knows') ||
        (ctx.role === 'pourer' && ctx.game.host_mode === 'blind');
      if (!allowed) throw forbidden();
      res.json(await buildPourSheet(getPool(), ctx.game));
    }),
  );

  /** Everyone, but only after reveal. */
  router.get(
    '/games/:code/results',
    authed('any', async (_req, res, ctx) => {
      if (ctx.game.status !== 'revealed') throw conflict('NOT_REVEALED');
      res.json(await buildResults(getPool(), ctx.game));
    }),
  );
}
