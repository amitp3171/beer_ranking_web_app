/**
 * Hard requirement: the game must actually be blind.
 *
 * Every API route is called by every "blind" actor (players, the blind host, anonymous callers,
 * tokens from other games) in every pre-reveal phase. The raw response text — success AND error
 * bodies — is then checked:
 *   - players / anonymous / foreign tokens: no beer names, no beer ids, no averages or others' grades
 *   - blind host: never a name next to a number; after start, no names at all; pour sheet is 403
 * A route-coverage test makes sure any newly added route gets probed here too.
 */
import { randomUUID } from 'node:crypto';
import type { Response } from 'supertest';
import { describe, expect, it } from 'vitest';
import type { HostMode, HostViewResponse } from '../src/api-types.js';
import { createApiRouter } from '../src/app.js';
import { api, auth, createGame, gradeOk, setupGame, start, type TestGame } from './helpers.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Recorded = { actor: string; phase: string; route: string; status: number; text: string; body: unknown };

/** Routes exercised by probe(); compared against the router in the coverage test. */
const probedRoutes = new Set<string>();

class Recorder {
  readonly all: Recorded[] = [];

  async call(
    actor: string,
    phase: string,
    method: Method,
    template: string,
    path: string,
    token: string | null,
    body?: unknown,
  ): Promise<Response> {
    probedRoutes.add(`${method.toUpperCase()} ${template}`);
    let req = api()[method](`/api${path}`);
    if (token) req = req.set(auth(token));
    const res = body === undefined ? await req : await req.send(body as object);
    this.all.push({ actor, phase, route: `${method.toUpperCase()} ${template}`, status: res.status, text: res.text, body: res.body });
    return res;
  }

  /**
   * Calls every route as `actor`. Mutations use variants that can't advance the game or change other
   * players' state (invalid bodies, random ids); the real transitions are recorded by the scenario.
   */
  async probe(actor: string, phase: string, code: string, token: string | null, opts: { isHost: boolean }) {
    const c = (m: Method, tpl: string, path: string, body?: unknown) => this.call(actor, phase, m, tpl, path, token, body);
    await c('get', '/health', '/health');
    await c('post', '/games', '/games', { hostNickname: '', hostMode: 'nope' }); // invalid: must not create
    await c('get', '/games/:code/info', `/games/${code}/info`);
    await c('post', '/games/:code/join', `/games/${code}/join`, { nickname: '' });
    await c('get', '/games/:code/state', `/games/${code}/state`);
    await c('get', '/games/:code/tasting', `/games/${code}/tasting`);
    await c('put', '/games/:code/grades/:number', `/games/${code}/grades/1`, { score: 2.5 });
    await c('put', '/games/:code/grades/:number', `/games/${code}/grades/2`, { score: 9 });
    await c('post', '/games/:code/done', `/games/${code}/done`); // probed actors never have all beers graded
    await c('get', '/games/:code/host', `/games/${code}/host`);
    await c('patch', '/games/:code/settings', `/games/${code}/settings`, { hostMode: 'invalid' });
    await c('post', '/games/:code/beers', `/games/${code}/beers`, { name: '' });
    await c('post', '/games/:code/beers/shuffle', `/games/${code}/beers/shuffle`);
    await c('patch', '/games/:code/beers/:beerId', `/games/${code}/beers/${randomUUID()}`, { name: 'x' });
    await c('delete', '/games/:code/beers/:beerId', `/games/${code}/beers/${randomUUID()}`);
    await c('post', '/games/:code/players/:playerId/rejoin', `/games/${code}/players/${randomUUID()}/rejoin`);
    await c('get', '/games/:code/pour-sheet', `/games/${code}/pour-sheet`);
    await c('get', '/games/:code/results', `/games/${code}/results`);
    if (!opts.isHost) {
      // Non-hosts may call these for real: they must be rejected without leaking anything.
      await c('post', '/games/:code/start', `/games/${code}/start`);
      await c('post', '/games/:code/reveal', `/games/${code}/reveal`);
    }
  }
}

const FORBIDDEN_KEYS_BEFORE_REVEAL = ['average', 'grades', 'ratingCount', 'mostGenerous', 'harshest', 'name'];

function collectKeys(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => collectKeys(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.add(k);
      collectKeys(v, out);
    }
  }
  return out;
}

function hasNameNumberPair(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasNameNumberPair);
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if ('name' in o && 'number' in o) return true;
    return Object.values(o).some(hasNameNumberPair);
  }
  return false;
}

function describeRec(r: Recorded) {
  return `[${r.phase}] ${r.actor} ${r.route} -> ${r.status} ${r.text.slice(0, 300)}`;
}

/** Player-like actors: nothing about beers beyond numbers, and nothing about other players' grades. */
function assertPlayerSafe(recs: Recorded[], names: string[], beerIds: string[]) {
  expect(recs.length).toBeGreaterThan(0);
  for (const r of recs) {
    for (const n of names) expect(r.text, describeRec(r)).not.toContain(n);
    for (const id of beerIds) expect(r.text, describeRec(r)).not.toContain(id);
    const keys = collectKeys(r.body);
    for (const k of FORBIDDEN_KEYS_BEFORE_REVEAL) expect(keys.has(k), `${k} in ${describeRec(r)}`).toBe(false);
    // No pourer token either.
    expect(keys.has('pourerToken'), describeRec(r)).toBe(false);
  }
}

async function beerIdsOf(g: TestGame): Promise<string[]> {
  const res = await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken));
  return ((res.body as HostViewResponse).beers ?? []).map((b) => b.id);
}

/**
 * Runs a whole game in the given mode, probing at each phase. Returns the recorder plus the
 * actor tokens, for mode-specific assertions.
 */
async function runScenario(hostMode: HostMode, hostRates: boolean) {
  const rec = new Recorder();
  const g = await setupGame({ hostMode, hostRates, beers: 3, players: ['Alice', 'Bob', 'Carol'] });
  const other = await setupGame({ hostMode: 'knows', beers: 2, players: ['Mallory'] });
  const beerIds = await beerIdsOf(g);
  const [alice, bob, carol] = g.players as [TestGame['players'][0], TestGame['players'][0], TestGame['players'][0]];
  const blindHost = hostMode === 'blind';

  const probeAll = async (phase: string, bobToken: string) => {
    await rec.probe('alice', phase, g.code, alice.token, { isHost: false });
    await rec.probe('bob', phase, g.code, bobToken, { isHost: false });
    await rec.probe('anonymous', phase, g.code, null, { isHost: false });
    await rec.probe('garbage-token', phase, g.code, 'not-a-real-token', { isHost: false });
    await rec.probe('other-game-player', phase, g.code, other.players[0]!.token, { isHost: false });
    await rec.probe('other-game-host', phase, g.code, other.hostToken, { isHost: false });
    if (blindHost) await rec.probe('host', phase, g.code, g.hostToken, { isHost: true });
  };

  // Phase: lobby (a late joiner's response is recorded too)
  await rec.call('dave', 'lobby', 'post', '/games/:code/join', `/games/${g.code}/join`, null, { nickname: 'Dave' });
  await probeAll('lobby', bob.token);

  // Start
  await rec.call('host', 'start', 'post', '/games/:code/start', `/games/${g.code}/start`, g.hostToken);
  await rec.call('eve', 'tasting', 'post', '/games/:code/join', `/games/${g.code}/join`, null, { nickname: 'Eve' });
  await probeAll('tasting-1', bob.token);

  // Carol grades everything (distinctive scores) and finishes; her responses are recorded.
  for (const [n, s] of [[1, 4.3], [2, 0], [3, 1.7]] as const) {
    await rec.call('carol', 'tasting', 'put', '/games/:code/grades/:number', `/games/${g.code}/grades/${n}`, carol.token, { score: s });
  }
  await rec.call('carol', 'tasting', 'get', '/games/:code/tasting', `/games/${g.code}/tasting`, carol.token);
  await rec.call('carol', 'tasting', 'post', '/games/:code/done', `/games/${g.code}/done`, carol.token);
  await probeAll('tasting-2', bob.token);
  await rec.probe('carol-done', 'tasting-2', g.code, carol.token, { isHost: false });

  // Host creates a rejoin link for Bob; Bob's new token is probed.
  const rejoin = await rec.call('host', 'tasting', 'post', '/games/:code/players/:playerId/rejoin', `/games/${g.code}/players/${bob.id}/rejoin`, g.hostToken);
  expect(rejoin.status).toBe(200);
  await probeAll('tasting-3', rejoin.body.token as string);

  // Reveal
  await rec.call('host', 'reveal', 'post', '/games/:code/reveal', `/games/${g.code}/reveal`, g.hostToken);

  return { rec, g, beerIds };
}

describe.each([
  { hostMode: 'knows' as const, hostRates: false },
  { hostMode: 'knows' as const, hostRates: true },
  { hostMode: 'blind' as const, hostRates: false },
])('no leaks before reveal — hostMode=$hostMode hostRates=$hostRates', ({ hostMode, hostRates }) => {
  it('players, anonymous callers and foreign tokens never see names, beer ids, grades or averages', async () => {
    const { rec, g, beerIds } = await runScenario(hostMode, hostRates);
    const playerLike = rec.all.filter((r) => r.actor !== 'host' && r.phase !== 'reveal');
    assertPlayerSafe(playerLike, g.names, beerIds);

    // Sanity: the sentinels really are returned once revealed (so the checks above aren't vacuous).
    const after = await api().get(`/api/games/${g.code}/results`).set(auth(g.players[0]!.token));
    expect(after.status).toBe(200);
    for (const n of g.names) expect(after.text).toContain(n);
  });

  if (hostMode === 'blind') {
    it('blind host never receives the number→name mapping', async () => {
      const { rec, g } = await runScenario(hostMode, hostRates);
      const hostRecs = rec.all.filter((r) => r.actor === 'host' && r.phase !== 'reveal');
      expect(hostRecs.length).toBeGreaterThan(0);
      for (const r of hostRecs) {
        expect(hasNameNumberPair(r.body), describeRec(r)).toBe(false);
        if (r.phase !== 'lobby') for (const n of g.names) expect(r.text, describeRec(r)).not.toContain(n);
        if (r.route === 'GET /games/:code/pour-sheet') expect(r.status, describeRec(r)).toBe(403);
        if (r.route === 'GET /games/:code/results') expect(r.status, describeRec(r)).toBe(409);
      }
    });
  }
});

describe('blind host — successful lobby mutations', () => {
  it('add / rename / delete / settings responses carry names without numbers', async () => {
    const g = await createGame({ hostMode: 'blind' });
    const views: HostViewResponse[] = [];
    for (const name of ['Alpha', 'Beta', 'Gamma']) {
      const res = await api().post(`/api/games/${g.code}/beers`).set(auth(g.hostToken)).send({ name });
      views.push(res.body);
    }
    const id = views[2]!.beers![2]!.id;
    views.push((await api().patch(`/api/games/${g.code}/beers/${id}`).set(auth(g.hostToken)).send({ name: 'Delta' })).body);
    views.push((await api().delete(`/api/games/${g.code}/beers/${id}`).set(auth(g.hostToken))).body);
    views.push((await api().patch(`/api/games/${g.code}/settings`).set(auth(g.hostToken)).send({ hostRates: true })).body);
    views.push((await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken))).body);
    for (const v of views) {
      expect(v.hostMode).toBe('blind');
      expect(v.beers).not.toBeNull();
      for (const b of v.beers!) expect(b).not.toHaveProperty('number');
    }
    // Shuffle is a knows-mode feature.
    const sh = await api().post(`/api/games/${g.code}/beers/shuffle`).set(auth(g.hostToken));
    expect(sh.status).toBe(409);
    expect(sh.body.error.code).toBe('WRONG_MODE');
  });

  it('after start the host view has no beer list at all, and pour sheet is pourer-only', async () => {
    const g = await setupGame({ hostMode: 'blind', beers: 4 });
    await start(g);
    const host = await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken));
    expect(host.status).toBe(200);
    expect(host.body.beers).toBeNull();
    expect(host.body.beerCount).toBe(4);
    for (const n of g.names) expect(host.text).not.toContain(n);

    const pourerToken = host.body.pourerToken as string;
    expect(pourerToken).toBeTruthy();
    expect((await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(g.hostToken))).status).toBe(403);
    const pour = await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(pourerToken));
    expect(pour.status).toBe(200);
    expect(pour.body.beers.map((b: { number: number }) => b.number)).toEqual([1, 2, 3, 4]);
    expect(new Set(pour.body.beers.map((b: { name: string }) => b.name))).toEqual(new Set(g.names));
  });

  it('pourer before start gets an empty sheet (no numbers exist yet)', async () => {
    const g = await setupGame({ hostMode: 'blind', beers: 3 });
    const host = await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken));
    const pour = await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(host.body.pourerToken));
    expect(pour.status).toBe(200);
    expect(pour.body.beers).toEqual([]);
  });

  it('pourer cannot grade, manage beers or act as host', async () => {
    const g = await setupGame({ hostMode: 'blind', beers: 2 });
    const pourerToken = (await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken))).body.pourerToken;
    const p = auth(pourerToken);
    expect((await api().get(`/api/games/${g.code}/host`).set(p)).status).toBe(403);
    expect((await api().post(`/api/games/${g.code}/beers`).set(p).send({ name: 'x' })).status).toBe(403);
    expect((await api().post(`/api/games/${g.code}/start`).set(p)).status).toBe(403);
    await start(g);
    expect((await api().put(`/api/games/${g.code}/grades/1`).set(p).send({ score: 3 })).status).toBe(403);
    expect((await api().get(`/api/games/${g.code}/tasting`).set(p)).status).toBe(403);
    expect((await api().post(`/api/games/${g.code}/reveal`).set(p)).status).toBe(403);
  });

  it('switching knows → blind clears numbers and the old pour sheet; blind → knows kills the pourer token', async () => {
    const g = await setupGame({ hostMode: 'knows', beers: 3 });
    const toBlind = await api().patch(`/api/games/${g.code}/settings`).set(auth(g.hostToken)).send({ hostMode: 'blind' });
    expect(toBlind.status).toBe(200);
    for (const b of toBlind.body.beers) expect(b).not.toHaveProperty('number');
    expect((await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(g.hostToken))).status).toBe(403);
    const pourer = toBlind.body.pourerToken as string;

    const toKnows = await api().patch(`/api/games/${g.code}/settings`).set(auth(g.hostToken)).send({ hostMode: 'knows' });
    expect(toKnows.body.pourerToken).toBeNull();
    expect(toKnows.body.beers.map((b: { number: number }) => b.number)).toEqual([1, 2, 3]);
    expect((await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(pourer))).status).toBe(401);
  });
});

describe('knows-mode host', () => {
  it('sees names with numbers in the host view and the pour sheet', async () => {
    const g = await setupGame({ hostMode: 'knows', beers: 3 });
    const host = await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken));
    expect(host.body.beers.map((b: { number: number }) => b.number)).toEqual([1, 2, 3]);
    expect(host.body.pourerToken).toBeNull();
    const pour = await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(g.hostToken));
    expect(pour.status).toBe(200);
    expect(pour.body.beers.map((b: { name: string }) => b.name)).toEqual(g.names);
  });

  it('players still cannot see the pour sheet or host view', async () => {
    const g = await setupGame({ hostMode: 'knows', beers: 2 });
    const t = auth(g.players[0]!.token);
    expect((await api().get(`/api/games/${g.code}/pour-sheet`).set(t)).status).toBe(403);
    expect((await api().get(`/api/games/${g.code}/host`).set(t)).status).toBe(403);
  });
});

describe('own grades only', () => {
  it('tasting returns only the caller’s own scores', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B'] });
    await start(g);
    await gradeOk(g.code, g.players[0]!.token, 1, 4.9);
    const b = await api().get(`/api/games/${g.code}/tasting`).set(auth(g.players[1]!.token));
    expect(b.body.beers).toEqual([
      { number: 1, myScore: null },
      { number: 2, myScore: null },
    ]);
    expect(b.text).not.toContain('4.9');
  });
});

describe('route coverage', () => {
  it('every API route is exercised by the leak probe', async () => {
    // Make sure the probe has run at least once in this file (describe blocks above populate it).
    if (probedRoutes.size === 0) {
      const g = await setupGame();
      await new Recorder().probe('x', 'x', g.code, null, { isHost: false });
    }
    const router = createApiRouter();
    const registered = new Set<string>();
    for (const layer of router.stack as { route?: { path: string; methods: Record<string, boolean> } }[]) {
      if (!layer.route) continue;
      for (const m of Object.keys(layer.route.methods)) registered.add(`${m.toUpperCase()} ${layer.route.path}`);
    }
    expect(registered.size).toBeGreaterThan(10);
    const missing = [...registered].filter((r) => !probedRoutes.has(r));
    expect(missing).toEqual([]);
  });
});
