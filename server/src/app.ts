import express, { Router } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HealthResponse } from './api-types.js';
import { getPool } from './db.js';
import { errorHandler, notFound } from './errors.js';
import { registerGameRoutes } from './routes/games.js';
import { registerHostRoutes } from './routes/host.js';
import { registerRevealRoutes } from './routes/reveal.js';
import { registerTastingRoutes } from './routes/tasting.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(here, '../../client/dist');

/** All /api routes on one router (tests introspect it to ensure every route is leak-tested). */
export function createApiRouter(): Router {
  const api = Router();
  api.use(express.json({ limit: '10kb' }));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', async (_req, res) => {
    let db = false;
    try {
      await getPool().query('SELECT 1');
      db = true;
    } catch {
      db = false;
    }
    const body: HealthResponse = { ok: db, db };
    res.status(db ? 200 : 503).json(body);
  });

  registerGameRoutes(api);
  registerTastingRoutes(api);
  registerHostRoutes(api);
  registerRevealRoutes(api);

  api.use(() => {
    throw notFound();
  });
  api.use(errorHandler);
  return api;
}

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', createApiRouter());

  // Production: serve the built React app from the same origin, with SPA fallback.
  if (existsSync(CLIENT_DIST)) {
    app.use(
      '/assets',
      express.static(path.join(CLIENT_DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }),
    );
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }
  return app;
}
