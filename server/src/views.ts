/**
 * Response builders, one per audience.
 *
 * BLINDNESS RULES (enforced here and verified by test/leaks.test.ts):
 * - Builders used for players (state, tasting) never SELECT beers.name or beers.id.
 * - Host view returns names+numbers only in 'knows' mode; in 'blind' mode names only in the
 *   lobby (no numbers exist yet) and nothing about beers after start.
 * - Pour sheet: only the 'knows' host or the pourer (blind) may call it (checked in routes).
 * - Results: only after reveal (checked in routes).
 */
import type {
  GraderStat,
  HostViewResponse,
  PourSheetResponse,
  PlayerSummary,
  ResultBeer,
  ResultsResponse,
  StateResponse,
  TastingResponse,
} from './api-types.js';
import { PARTICIPATES_SQL, participates, type AuthCtx, type GameRow } from './auth.js';
import type { Db } from './db.js';

export const tenthsToScore = (t: number): number => t / 10;

/** Accepts numbers within float noise of a multiple of 0.1 (e.g. 0.1 + 0.2). */
export function scoreToTenths(score: number): number | null {
  const scaled = score * 10;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) > 1e-6) return null;
  if (rounded < 0 || rounded > 50) return null;
  return rounded;
}

async function countBeers(db: Db, gameId: string): Promise<number> {
  const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM beers WHERE game_id = $1', [gameId]);
  return rows[0]?.n ?? 0;
}

export async function buildState(db: Db, ctx: AuthCtx): Promise<StateResponse> {
  const { game, player } = ctx;
  const { rows } = await db.query<{
    id: string;
    nickname: string;
    is_host: boolean;
    participates: boolean;
    done: boolean;
  }>(
    `SELECT p.id, p.nickname, p.is_host, ${PARTICIPATES_SQL} AS participates, p.done_at IS NOT NULL AS done
       FROM players p JOIN games g ON g.id = p.game_id
      WHERE p.game_id = $1
      ORDER BY p.is_host DESC, p.created_at`,
    [game.id],
  );
  const players: PlayerSummary[] = rows.map((r) => ({
    id: r.id,
    nickname: r.nickname,
    isHost: r.is_host,
    participates: r.participates,
    done: r.done,
  }));
  return {
    code: game.join_code,
    status: game.status,
    hostMode: game.host_mode,
    hostRates: game.host_rates,
    beerCount: await countBeers(db, game.id),
    me: {
      role: ctx.role,
      playerId: player?.id ?? null,
      nickname: player?.nickname ?? null,
      participates: player ? participates(game, player) : false,
      done: player?.done_at != null,
    },
    players,
  };
}

/** Own grades only; beers identified by number only. No names, no beer ids. */
export async function buildTasting(db: Db, game: GameRow, playerId: string): Promise<TastingResponse> {
  const { rows } = await db.query<{ number: number; score_tenths: number | null }>(
    `SELECT b.number, gr.score_tenths
       FROM beers b
       LEFT JOIN grades gr ON gr.beer_id = b.id AND gr.player_id = $2
      WHERE b.game_id = $1 AND b.number IS NOT NULL
      ORDER BY b.number`,
    [game.id, playerId],
  );
  const { rows: me } = await db.query<{ done: boolean }>(
    'SELECT done_at IS NOT NULL AS done FROM players WHERE id = $1',
    [playerId],
  );
  const beers = rows.map((r) => ({
    number: r.number,
    myScore: r.score_tenths === null ? null : tenthsToScore(r.score_tenths),
  }));  return {
    status: game.status,
    beers,
    graded: beers.filter((b) => b.myScore !== null).length,
    total: beers.length,
    done: me[0]?.done ?? false,
  };
}

/** Host's view. Reads the game fresh (settings may have just changed). */
export async function buildHostView(db: Db, gameId: string): Promise<HostViewResponse> {
  const { rows: g } = await db.query<GameRow>(
    'SELECT id, join_code, status, host_mode, host_rates, pourer_token FROM games WHERE id = $1',
    [gameId],
  );
  const game = g[0]!;
  const beerCount = await countBeers(db, game.id);
  let beers: HostViewResponse['beers'] = null;

  if (game.host_mode === 'knows') {
    const { rows } = await db.query<{ id: string; name: string; number: number }>(
      'SELECT id, name, number FROM beers WHERE game_id = $1 ORDER BY number',
      [game.id],
    );
    beers = rows.map((r) => ({ id: r.id, name: r.name, number: r.number }));
  } else if (game.status === 'lobby') {
    // Blind lobby: names in entry order, deliberately WITHOUT the number column
    // (numbers are only assigned, by crypto shuffle, at start).
    const { rows } = await db.query<{ id: string; name: string }>(
      'SELECT id, name FROM beers WHERE game_id = $1 ORDER BY created_at',
      [game.id],
    );
    beers = rows.map((r) => ({ id: r.id, name: r.name }));
  }
  // Blind host after start: beers stays null.

  return {
    status: game.status,
    hostMode: game.host_mode,
    hostRates: game.host_rates,
    beerCount,
    beers,
    pourerToken: game.host_mode === 'blind' ? game.pourer_token : null,
  };
}

export async function buildPourSheet(db: Db, game: GameRow): Promise<PourSheetResponse> {
  const { rows } = await db.query<{ number: number; name: string }>(
    'SELECT number, name FROM beers WHERE game_id = $1 AND number IS NOT NULL ORDER BY number',
    [game.id],
  );
  return {
    status: game.status,
    hostMode: game.host_mode,
    beerCount: await countBeers(db, game.id),
    beers: rows,
  };
}

/** Full results. Callers must check game.status === 'revealed' first. */
export async function buildResults(db: Db, game: GameRow): Promise<ResultsResponse> {
  const { rows: beerRows } = await db.query<{
    id: string;
    number: number;
    name: string;
    rating_count: number;
    average: number | null;
    rank: number;
  }>(
    `WITH agg AS (
       SELECT b.id, b.number, b.name,
              count(gr.score_tenths)::int AS rating_count,
              round(avg(gr.score_tenths) / 10.0, 2) AS average
         FROM beers b
         LEFT JOIN grades gr ON gr.beer_id = b.id
        WHERE b.game_id = $1
        GROUP BY b.id
     )
     SELECT id, number, name, rating_count, average::float8 AS average,
            (rank() OVER (ORDER BY average DESC NULLS LAST))::int AS rank
       FROM agg
      ORDER BY rank, number`,
    [game.id],
  );

  const { rows: gradeRows } = await db.query<{
    beer_id: string;
    player_id: string;
    nickname: string;
    score_tenths: number;
  }>(
    `SELECT gr.beer_id, p.id AS player_id, p.nickname, gr.score_tenths
       FROM grades gr JOIN players p ON p.id = gr.player_id
      WHERE p.game_id = $1
      ORDER BY gr.score_tenths DESC, lower(p.nickname)`,
    [game.id],
  );
  const gradesByBeer = new Map<string, ResultBeer['grades']>();
  for (const r of gradeRows) {
    const list = gradesByBeer.get(r.beer_id) ?? [];
    list.push({ playerId: r.player_id, nickname: r.nickname, score: tenthsToScore(r.score_tenths) });
    gradesByBeer.set(r.beer_id, list);
  }

  const { rows: playerRows } = await db.query<{ id: string; nickname: string; is_host: boolean }>(
    `SELECT p.id, p.nickname, p.is_host
       FROM players p JOIN games g ON g.id = p.game_id
      WHERE p.game_id = $1 AND ${PARTICIPATES_SQL}
      ORDER BY p.is_host DESC, p.created_at`,
    [game.id],
  );

  const { rows: graderRows } = await db.query<{ id: string; nickname: string; average: number }>(
    `SELECT p.id, p.nickname, round(avg(gr.score_tenths) / 10.0, 2)::float8 AS average
       FROM players p JOIN grades gr ON gr.player_id = p.id
      WHERE p.game_id = $1
      GROUP BY p.id
      ORDER BY average DESC, lower(p.nickname)`,
    [game.id],
  );
  let mostGenerous: GraderStat | null = null;
  let harshest: GraderStat | null = null;
  const top = graderRows[0];
  const bottom = graderRows[graderRows.length - 1];
  if (graderRows.length >= 2 && top && bottom && top.average > bottom.average) {
    mostGenerous = { playerId: top.id, nickname: top.nickname, average: top.average };
    harshest = { playerId: bottom.id, nickname: bottom.nickname, average: bottom.average };
  }

  return {
    status: 'revealed',
    beers: beerRows.map((r) => ({
      rank: r.rank,
      number: r.number,
      name: r.name,
      average: r.average,
      ratingCount: r.rating_count,
      grades: gradesByBeer.get(r.id) ?? [],
    })),
    players: playerRows.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      isHost: p.is_host,
      // A grading host in 'knows' mode saw the pour sheet.
      notBlind: p.is_host && game.host_mode === 'knows',
    })),
    mostGenerous,
    harshest,
  };
}
