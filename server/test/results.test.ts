import { describe, expect, it } from 'vitest';
import { api, auth, done, gradeOk, pourSheet, results, setupGame, start } from './helpers.js';

/** Grades a matrix: scores[playerIndex][beerNumber-1] (null = skip). */
async function gradeAll(code: string, tokens: string[], scores: (number | null)[][]) {
  for (const [pi, row] of scores.entries()) {
    for (const [bi, s] of row.entries()) {
      if (s !== null) await gradeOk(code, tokens[pi]!, bi + 1, s);
    }
  }
}

describe('results', () => {
  it('averages (2 decimals), rating counts, ranking best to worst, names revealed', async () => {
    const g = await setupGame({ beers: 3, players: ['A', 'B', 'C'] });
    await start(g);
    const sheet = await pourSheet(g.code, g.hostToken);
    const tokens = g.players.map((p) => p.token);
    // beer1: 3.0,3.1,3.1 -> 3.0666 -> 3.07 ; beer2: 5,4.9,0 -> 3.3 ; beer3: 0,0,0.1 -> 0.03
    await gradeAll(g.code, tokens, [
      [3.0, 5, 0],
      [3.1, 4.9, 0],
      [3.1, 0, 0.1],
    ]);
    for (const t of tokens) await done(g.code, t);

    const r = await results(g.code, tokens[0]!);
    expect(r.beers.map((b) => [b.rank, b.number, b.average, b.ratingCount])).toEqual([
      [1, 2, 3.3, 3],
      [2, 1, 3.07, 3],
      [3, 3, 0.03, 3],
    ]);
    for (const b of r.beers) expect(b.name).toBe(sheet.get(b.number));
  });

  it('per-player grades for each beer, sorted high to low', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B'] });
    await start(g);
    const [a, b] = g.players;
    await gradeAll(g.code, [a!.token, b!.token], [
      [1.5, 2],
      [4.5, 2],
    ]);
    await done(g.code, a!.token);
    await done(g.code, b!.token);
    const r = await results(g.code, a!.token);
    const beer1 = r.beers.find((x) => x.number === 1)!;
    expect(beer1.grades).toEqual([
      { playerId: b!.id, nickname: 'B', score: 4.5 },
      { playerId: a!.id, nickname: 'A', score: 1.5 },
    ]);
  });

  it('ties share a rank (competition ranking 1,1,3)', async () => {
    const g = await setupGame({ beers: 3, players: ['A'] });
    await start(g);
    const t = g.players[0]!.token;
    await gradeAll(g.code, [t], [[4, 4, 2]]);
    await done(g.code, t);
    const r = await results(g.code, t);
    expect(r.beers.map((b) => [b.rank, b.number])).toEqual([
      [1, 1],
      [1, 2],
      [3, 3],
    ]);
  });

  it('ties are judged on the displayed (2-decimal) average', async () => {
    // Both beers: (1.0 + 1.1 + 1.0) / 3 = 1.0333… -> displayed 1.03 -> same rank.
    const g = await setupGame({ beers: 2, players: ['A', 'B', 'C'] });
    await start(g);
    const tokens = g.players.map((p) => p.token);
    await gradeAll(g.code, tokens, [
      [1.0, 1.1],
      [1.1, 1.0],
      [1.0, 1.0],
    ]);
    for (const t of tokens) await done(g.code, t);
    const r = await results(g.code, tokens[0]!);
    expect(r.beers.map((b) => b.rank)).toEqual([1, 1]);
    expect(r.beers.map((b) => b.average)).toEqual([1.03, 1.03]);
  });

  it('"Reveal now" counts only grades saved so far; ungraded beers rank last with null average', async () => {
    const g = await setupGame({ beers: 3, players: ['A', 'B'] });
    await start(g);
    const [a, b] = g.players;
    await gradeOk(g.code, a!.token, 1, 2);
    await gradeOk(g.code, b!.token, 1, 3);
    await gradeOk(g.code, a!.token, 2, 5);
    const rv = await api().post(`/api/games/${g.code}/reveal`).set(auth(g.hostToken));
    expect(rv.status).toBe(200);
    const r = await results(g.code, a!.token);
    expect(r.beers.map((x) => [x.rank, x.number, x.average, x.ratingCount])).toEqual([
      [1, 2, 5, 1],
      [2, 1, 2.5, 2],
      [3, 3, null, 0],
    ]);
  });

  it('most generous / harshest grader', async () => {
    const g = await setupGame({ beers: 2, players: ['Nice', 'Mean', 'Mid'] });
    await start(g);
    const tokens = g.players.map((p) => p.token);
    await gradeAll(g.code, tokens, [
      [5, 4.8],
      [0.5, 1],
      [3, 3],
    ]);
    for (const t of tokens) await done(g.code, t);
    const r = await results(g.code, tokens[0]!);
    expect(r.mostGenerous).toEqual({ playerId: g.players[0]!.id, nickname: 'Nice', average: 4.9 });
    expect(r.harshest).toEqual({ playerId: g.players[1]!.id, nickname: 'Mean', average: 0.75 });
  });

  it('no generous/harsh line with a single grader or when everyone averages the same', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B'] });
    await start(g);
    const tokens = g.players.map((p) => p.token);
    await gradeAll(g.code, tokens, [
      [2, 3],
      [3, 2],
    ]);
    for (const t of tokens) await done(g.code, t);
    const r = await results(g.code, tokens[0]!);
    expect(r.mostGenerous).toBeNull();
    expect(r.harshest).toBeNull();
  });

  it('host in knows mode who grades is flagged not-blind; their grades count', async () => {
    const g = await setupGame({ hostMode: 'knows', hostRates: true, beers: 2, players: ['A'] });
    await start(g);
    await gradeAll(g.code, [g.hostToken, g.players[0]!.token], [
      [5, 5],
      [3, 3],
    ]);
    await done(g.code, g.hostToken);
    await done(g.code, g.players[0]!.token);
    const r = await results(g.code, g.hostToken);
    expect(r.beers.every((b) => b.average === 4 && b.ratingCount === 2)).toBe(true);
    expect(r.players).toEqual([
      { id: g.hostId, nickname: 'Host', isHost: true, notBlind: true },
      { id: g.players[0]!.id, nickname: 'A', isHost: false, notBlind: false },
    ]);
  });

  it('blind host grades like a player and is NOT flagged', async () => {
    const g = await setupGame({ hostMode: 'blind', beers: 2, players: ['A'] });
    await start(g);
    await gradeAll(g.code, [g.hostToken, g.players[0]!.token], [
      [1, 1],
      [2, 2],
    ]);
    await done(g.code, g.hostToken);
    await done(g.code, g.players[0]!.token);
    const r = await results(g.code, g.players[0]!.token);
    expect(r.players.find((p) => p.isHost)!.notBlind).toBe(false);
    expect(r.beers.every((b) => b.average === 1.5)).toBe(true);
  });

  it('non-grading host is not listed among graders', async () => {
    const g = await setupGame({ hostMode: 'knows', hostRates: false, beers: 2, players: ['A'] });
    await start(g);
    await gradeAll(g.code, [g.players[0]!.token], [[1, 2]]);
    await done(g.code, g.players[0]!.token);
    const r = await results(g.code, g.hostToken);
    expect(r.players.map((p) => p.nickname)).toEqual(['A']);
  });

  it('results are 409 before reveal for every role, including the host', async () => {
    const g = await setupGame({ beers: 2 });
    for (const t of [g.hostToken, g.players[0]!.token]) {
      const res = await api().get(`/api/games/${g.code}/results`).set(auth(t));
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: { code: 'NOT_REVEALED' } });
    }
    await start(g);
    const res = await api().get(`/api/games/${g.code}/results`).set(auth(g.hostToken));
    expect(res.status).toBe(409);
  });
});
