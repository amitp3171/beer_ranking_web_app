import { describe, expect, it } from 'vitest';
import type { HostViewResponse } from '../src/api-types.js';
import {
  addBeer,
  api,
  auth,
  createGame,
  done,
  gradeOk,
  pourSheet,
  sentinelNames,
  setupGame,
  start,
  status,
} from './helpers.js';

describe('lobby: beer management', () => {
  it('knows mode numbers beers 1..N; delete renumbers; rename keeps number', async () => {
    const g = await createGame();
    let v: HostViewResponse | undefined;
    for (const n of ['A', 'B', 'C', 'D']) v = await addBeer(g.code, g.hostToken, n);
    expect(v!.beers!.map((b) => [b.number, b.name])).toEqual([
      [1, 'A'],
      [2, 'B'],
      [3, 'C'],
      [4, 'D'],
    ]);
    const bId = v!.beers![1]!.id;
    const del = await api().delete(`/api/games/${g.code}/beers/${bId}`).set(auth(g.hostToken));
    expect(del.body.beers.map((b: { number: number; name: string }) => [b.number, b.name])).toEqual([
      [1, 'A'],
      [2, 'C'],
      [3, 'D'],
    ]);
    const cId = del.body.beers[1].id;
    const ren = await api().patch(`/api/games/${g.code}/beers/${cId}`).set(auth(g.hostToken)).send({ name: '  גולדסטאר  ' });
    expect(ren.body.beers[1]).toEqual({ id: cId, name: 'גולדסטאר', number: 2 });
  });

  it('shuffle keeps the same names and a permutation of 1..N', async () => {
    const g = await setupGame({ beers: 8 });
    const res = await api().post(`/api/games/${g.code}/beers/shuffle`).set(auth(g.hostToken));
    expect(res.status).toBe(200);
    const beers = res.body.beers as { name: string; number: number }[];
    expect(beers.map((b) => b.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(beers.map((b) => b.name))).toEqual(new Set(g.names));
  });

  it('duplicate beer names (case-insensitive) are rejected', async () => {
    const g = await createGame();
    await addBeer(g.code, g.hostToken, 'Goldstar');
    const res = await api().post(`/api/games/${g.code}/beers`).set(auth(g.hostToken)).send({ name: 'GOLDSTAR' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_BEER');
  });

  it('beer names are validated (1..60 chars after trimming)', async () => {
    const g = await createGame();
    for (const name of ['', '   ', 'x'.repeat(61)]) {
      const res = await api().post(`/api/games/${g.code}/beers`).set(auth(g.hostToken)).send({ name });
      expect(res.status, JSON.stringify(name)).toBe(400);
    }
  });

  it('at most 30 beers', async () => {
    const g = await createGame();
    for (const n of sentinelNames(30)) await addBeer(g.code, g.hostToken, n);
    const res = await api().post(`/api/games/${g.code}/beers`).set(auth(g.hostToken)).send({ name: 'one too many' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TOO_MANY_BEERS');
  });

  it('only the host can manage beers', async () => {
    const g = await setupGame({ beers: 2 });
    const t = auth(g.players[0]!.token);
    expect((await api().post(`/api/games/${g.code}/beers`).set(t).send({ name: 'x' })).status).toBe(403);
    expect((await api().post(`/api/games/${g.code}/beers/shuffle`).set(t)).status).toBe(403);
    expect((await api().patch(`/api/games/${g.code}/settings`).set(t).send({ hostRates: true })).status).toBe(403);
  });

  it('cannot touch a beer from another game', async () => {
    const g1 = await setupGame({ beers: 2 });
    const g2 = await setupGame({ beers: 2 });
    const g2BeerId = (await api().get(`/api/games/${g2.code}/host`).set(auth(g2.hostToken))).body.beers[0].id;
    const res = await api().delete(`/api/games/${g1.code}/beers/${g2BeerId}`).set(auth(g1.hostToken));
    expect(res.status).toBe(404);
  });
});

describe('start', () => {
  it('requires at least 2 beers', async () => {
    const g = await setupGame({ beers: 1 });
    const res = await api().post(`/api/games/${g.code}/start`).set(auth(g.hostToken));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_ENOUGH_BEERS');
  });

  it('requires at least one grading participant', async () => {
    const g = await setupGame({ hostMode: 'knows', hostRates: false, beers: 2, players: [] });
    const res = await api().post(`/api/games/${g.code}/start`).set(auth(g.hostToken));
    expect(res.body.error.code).toBe('NO_PARTICIPANTS');
    // A grading host alone is enough.
    await api().patch(`/api/games/${g.code}/settings`).set(auth(g.hostToken)).send({ hostRates: true });
    expect((await api().post(`/api/games/${g.code}/start`).set(auth(g.hostToken))).status).toBe(200);
  });

  it('only the host can start; starting twice fails', async () => {
    const g = await setupGame({ beers: 2 });
    expect((await api().post(`/api/games/${g.code}/start`).set(auth(g.players[0]!.token))).status).toBe(403);
    await start(g);
    const again = await api().post(`/api/games/${g.code}/start`).set(auth(g.hostToken));
    expect(again.body.error.code).toBe('NOT_LOBBY');
  });

  it('locks the beer list, the numbers and the settings', async () => {
    const g = await setupGame({ beers: 3 });
    const before = await pourSheet(g.code, g.hostToken);
    await start(g);
    const h = auth(g.hostToken);
    const id = (await api().get(`/api/games/${g.code}/host`).set(h)).body.beers[0].id;
    const attempts = [
      api().post(`/api/games/${g.code}/beers`).set(h).send({ name: 'late' }),
      api().patch(`/api/games/${g.code}/beers/${id}`).set(h).send({ name: 'renamed' }),
      api().delete(`/api/games/${g.code}/beers/${id}`).set(h),
      api().post(`/api/games/${g.code}/beers/shuffle`).set(h),
      api().patch(`/api/games/${g.code}/settings`).set(h).send({ hostMode: 'blind' }),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('NOT_LOBBY');
    }
    expect(await pourSheet(g.code, g.hostToken)).toEqual(before);
  });

  it('knows mode keeps the host-visible numbering at start', async () => {
    const g = await setupGame({ beers: 5 });
    await api().post(`/api/games/${g.code}/beers/shuffle`).set(auth(g.hostToken));
    const before = await pourSheet(g.code, g.hostToken);
    await start(g);
    expect(await pourSheet(g.code, g.hostToken)).toEqual(before);
  });

  it('blind mode assigns a random permutation at start (not entry order every time)', async () => {
    // With 6 beers the chance that 8 games all keep entry order is (1/720)^8.
    let sawNonIdentity = false;
    for (let i = 0; i < 8 && !sawNonIdentity; i++) {
      const g = await setupGame({ hostMode: 'blind', beers: 6, players: ['A'] });
      await start(g);
      const pourer = (await api().get(`/api/games/${g.code}/host`).set(auth(g.hostToken))).body.pourerToken;
      const sheet = (await api().get(`/api/games/${g.code}/pour-sheet`).set(auth(pourer))).body.beers as {
        number: number;
        name: string;
      }[];
      expect(sheet.map((b) => b.number)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(new Set(sheet.map((b) => b.name))).toEqual(new Set(g.names));
      if (sheet.some((b, idx) => b.name !== g.names[idx])) sawNonIdentity = true;
    }
    expect(sawNonIdentity).toBe(true);
  });
});

describe('join', () => {
  it('is closed after start', async () => {
    const g = await setupGame({ beers: 2 });
    await start(g);
    const res = await api().post(`/api/games/${g.code}/join`).send({ nickname: 'Late' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('GAME_STARTED');
    const info = await api().get(`/api/games/${g.code}/info`);
    expect(info.body).toEqual({ code: g.code, status: 'tasting', canJoin: false });
  });

  it('codes are case-insensitive and 5 unambiguous characters', async () => {
    const g = await createGame();
    expect(g.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
    const res = await api().get(`/api/games/${g.code.toLowerCase()}/info`);
    expect(res.status).toBe(200);
    expect((await api().get('/api/games/ZZZZZ0/info')).status).toBe(404);
  });
});

describe('reveal', () => {
  it('happens automatically when every participant is done', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B'] });
    await start(g);
    for (const p of g.players) {
      await gradeOk(g.code, p.token, 1, 3);
      await gradeOk(g.code, p.token, 2, 4);
    }
    expect((await done(g.code, g.players[0]!.token)).body.status).toBe('tasting');
    expect((await done(g.code, g.players[1]!.token)).body.status).toBe('revealed');
    expect(await status(g.code, g.hostToken)).toBe('revealed');
  });

  it('waits for a grading host too', async () => {
    const g = await setupGame({ hostRates: true, beers: 2, players: ['A'] });
    await start(g);
    for (const t of [g.players[0]!.token, g.hostToken]) {
      await gradeOk(g.code, t, 1, 1);
      await gradeOk(g.code, t, 2, 1);
    }
    expect((await done(g.code, g.players[0]!.token)).body.status).toBe('tasting');
    expect((await done(g.code, g.hostToken)).body.status).toBe('revealed');
  });

  it('a non-grading host cannot grade and is not waited for', async () => {
    const g = await setupGame({ hostRates: false, beers: 2, players: ['A'] });
    await start(g);
    const hostGrade = await api().put(`/api/games/${g.code}/grades/1`).set(auth(g.hostToken)).send({ score: 3 });
    expect(hostGrade.status).toBe(403);
    expect(hostGrade.body.error.code).toBe('NOT_PARTICIPANT');
    await gradeOk(g.code, g.players[0]!.token, 1, 1);
    await gradeOk(g.code, g.players[0]!.token, 2, 1);
    expect((await done(g.code, g.players[0]!.token)).body.status).toBe('revealed');
  });

  it('"Reveal now" is host-only and only during tasting', async () => {
    const g = await setupGame({ beers: 2 });
    const h = auth(g.hostToken);
    expect((await api().post(`/api/games/${g.code}/reveal`).set(h)).body.error.code).toBe('NOT_TASTING');
    await start(g);
    expect((await api().post(`/api/games/${g.code}/reveal`).set(auth(g.players[0]!.token))).status).toBe(403);
    expect((await api().post(`/api/games/${g.code}/reveal`).set(h)).body).toEqual({ status: 'revealed' });
    expect((await api().post(`/api/games/${g.code}/reveal`).set(h)).body.error.code).toBe('NOT_TASTING');
    expect((await done(g.code, g.players[0]!.token)).body.error.code).toBe('NOT_TASTING');
  });

  it('concurrent "done" calls reveal exactly once', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B', 'C', 'D'] });
    await start(g);
    for (const p of g.players) {
      await gradeOk(g.code, p.token, 1, 2);
      await gradeOk(g.code, p.token, 2, 2);
    }
    const responses = await Promise.all(g.players.map((p) => done(g.code, p.token)));
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(responses.filter((r) => r.body.status === 'revealed')).toHaveLength(1);
    expect(await status(g.code, g.hostToken)).toBe('revealed');
  });
});

describe('state endpoint', () => {
  it('shows who is done (not their grades) and the caller’s own role', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B'] });
    await start(g);
    await gradeOk(g.code, g.players[0]!.token, 1, 2);
    await gradeOk(g.code, g.players[0]!.token, 2, 2);
    await done(g.code, g.players[0]!.token);
    const res = await api().get(`/api/games/${g.code}/state`).set(auth(g.hostToken));
    expect(res.body.me).toMatchObject({ role: 'host', participates: false, done: false });
    expect(res.body.players.map((p: { nickname: string; done: boolean }) => [p.nickname, p.done])).toEqual([
      ['Host', false],
      ['A', true],
      ['B', false],
    ]);
    expect(res.body.beerCount).toBe(2);
  });
});
