import { describe, expect, it } from 'vitest';
import { scoreToTenths } from '../src/views.js';
import { api, auth, done, grade, gradeOk, setupGame, start, tasting } from './helpers.js';

describe('scoreToTenths', () => {
  it.each([
    [0, 0],
    [0.1, 1],
    [3.7, 37],
    [5, 50],
    [0.1 + 0.2, 3], // float noise is tolerated
    [2.9999999999, 30],
  ])('%s -> %s', (input, expected) => expect(scoreToTenths(input)).toBe(expected));

  it.each([3.75, 0.05, -0.1, 5.1, 4.99])('rejects %s', (input) => expect(scoreToTenths(input)).toBeNull());
});

describe('grading API', () => {
  async function started(beers = 3) {
    const g = await setupGame({ beers, players: ['A', 'B'] });
    await start(g);
    return g;
  }

  it('accepts valid values and returns them as decimals', async () => {
    const g = await started();
    const t = g.players[0]!.token;
    for (const s of [0, 0.1, 3.7, 5]) {
      const res = await grade(g.code, t, 1, s);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ number: 1, score: s });
    }
  });

  it.each([
    ['not a multiple of 0.1', 3.75],
    ['above 5', 5.1],
    ['negative', -0.1],
    ['string', '3.5'],
    ['null', null],
    ['NaN-ish', 'NaN'],
    ['huge', 1e309],
  ])('rejects %s', async (_label, score) => {
    const g = await started();
    const res = await grade(g.code, g.players[0]!.token, 1, score);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('rejects missing body / wrong field', async () => {
    const g = await started();
    const res = await api().put(`/api/games/${g.code}/grades/1`).set(auth(g.players[0]!.token)).send({ grade: 3 });
    expect(res.status).toBe(400);
  });

  it('rejects unknown beer numbers', async () => {
    const g = await started(3);
    for (const n of ['4', '0', 'abc', '1.5', '-1']) {
      const res = await api().put(`/api/games/${g.code}/grades/${n}`).set(auth(g.players[0]!.token)).send({ score: 3 });
      expect(res.status, n).toBe(404);
      expect(res.body.error.code).toBe('BEER_NOT_FOUND');
    }
  });

  it('0 is a real grade, distinct from "not graded"', async () => {
    const g = await started(2);
    const t = g.players[0]!.token;
    await gradeOk(g.code, t, 1, 0);
    const view = await tasting(g.code, t);
    expect(view.beers).toEqual([
      { number: 1, myScore: 0 },
      { number: 2, myScore: null },
    ]);
    expect(view.graded).toBe(1);
    expect(view.total).toBe(2);
  });

  it('upserts: changing a grade replaces it', async () => {
    const g = await started(2);
    const t = g.players[0]!.token;
    await gradeOk(g.code, t, 1, 2.2);
    await gradeOk(g.code, t, 1, 4.4);
    const view = await tasting(g.code, t);
    expect(view.beers[0]).toEqual({ number: 1, myScore: 4.4 });
    expect(view.graded).toBe(1);
  });

  it('grades can be given in any order', async () => {
    const g = await started(3);
    const t = g.players[0]!.token;
    await gradeOk(g.code, t, 3, 1);
    await gradeOk(g.code, t, 1, 2);
    await gradeOk(g.code, t, 2, 3);
    expect((await tasting(g.code, t)).graded).toBe(3);
  });

  it('done is refused until every beer is graded, then grading is locked', async () => {
    const g = await started(2);
    const t = g.players[0]!.token;
    await gradeOk(g.code, t, 1, 3);
    const early = await done(g.code, t);
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('NOT_ALL_GRADED');

    await gradeOk(g.code, t, 2, 0);
    const ok = await done(g.code, t);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ done: true, status: 'tasting' }); // B not done yet

    const after = await grade(g.code, t, 1, 5);
    expect(after.status).toBe(409);
    expect(after.body.error.code).toBe('ALREADY_DONE');
    const again = await done(g.code, t);
    expect(again.body.error.code).toBe('ALREADY_DONE');
    expect((await tasting(g.code, t)).done).toBe(true);
  });

  it('cannot grade in the lobby or after reveal', async () => {
    const g = await setupGame({ beers: 2 });
    const t = g.players[0]!.token;
    expect((await grade(g.code, t, 1, 3)).body.error.code).toBe('NOT_TASTING');
    expect((await api().get(`/api/games/${g.code}/tasting`).set(auth(t))).body.error.code).toBe('NOT_TASTING');
    await start(g);
    await api().post(`/api/games/${g.code}/reveal`).set(auth(g.hostToken));
    expect((await grade(g.code, t, 1, 3)).body.error.code).toBe('NOT_TASTING');
  });
});
