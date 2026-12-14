import { describe, expect, it } from 'vitest';
import { api, auth, createGame, done, gradeOk, join, setupGame, start, tasting } from './helpers.js';

describe('identity & roles', () => {
  it('nicknames are unique per game, case-insensitive (and trimmed)', async () => {
    const g = await createGame({ hostNickname: 'Host' });
    await join(g.code, 'Dana');
    for (const nickname of ['dana', ' DANA ', 'host']) {
      const res = await api().post(`/api/games/${g.code}/join`).send({ nickname });
      expect(res.status, nickname).toBe(409);
      expect(res.body.error.code).toBe('NICKNAME_TAKEN');
    }
    // Same nickname in another game is fine.
    const g2 = await createGame();
    await join(g2.code, 'Dana');
  });

  it('Hebrew and mixed nicknames work', async () => {
    const g = await createGame();
    await join(g.code, 'דנה');
    await join(g.code, 'Dan 2 דן');
    const res = await api().post(`/api/games/${g.code}/join`).send({ nickname: 'דנה' });
    expect(res.body.error.code).toBe('NICKNAME_TAKEN');
  });

  it('nickname validation', async () => {
    const g = await createGame();
    for (const nickname of ['', '   ', 'x'.repeat(25), 42]) {
      const res = await api().post(`/api/games/${g.code}/join`).send({ nickname });
      expect(res.status, String(nickname)).toBe(400);
    }
  });

  it('every mutating call needs a valid token for THIS game', async () => {
    const g = await setupGame({ beers: 2 });
    const other = await setupGame({ beers: 2 });
    const calls = (headers: Record<string, string>) => [
      api().post(`/api/games/${g.code}/beers`).set(headers).send({ name: 'x' }),
      api().patch(`/api/games/${g.code}/settings`).set(headers).send({ hostRates: true }),
      api().post(`/api/games/${g.code}/beers/shuffle`).set(headers),
      api().post(`/api/games/${g.code}/start`).set(headers),
      api().post(`/api/games/${g.code}/reveal`).set(headers),
      api().put(`/api/games/${g.code}/grades/1`).set(headers).send({ score: 1 }),
      api().post(`/api/games/${g.code}/done`).set(headers),
      api().get(`/api/games/${g.code}/state`).set(headers),
    ];
    for (const headers of [{}, auth('bogus'), auth(other.hostToken), auth(other.players[0]!.token), { Authorization: 'Basic abc' }]) {
      for (const res of await Promise.all(calls(headers))) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    }
  });

  it('unknown game code -> 404 regardless of token', async () => {
    const res = await api().get('/api/games/QQQQQ/state').set(auth('whatever'));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('GAME_NOT_FOUND');
  });

  it('rejoin link: rotates the token, keeps the grades, host-only', async () => {
    const g = await setupGame({ beers: 2, players: ['A', 'B'] });
    await start(g);
    const a = g.players[0]!;
    await gradeOk(g.code, a.token, 1, 4.2);

    expect((await api().post(`/api/games/${g.code}/players/${a.id}/rejoin`).set(auth(g.players[1]!.token))).status).toBe(403);
    const res = await api().post(`/api/games/${g.code}/players/${a.id}/rejoin`).set(auth(g.hostToken));
    expect(res.status).toBe(200);
    expect(res.body.playerId).toBe(a.id);
    const newToken = res.body.token as string;

    expect((await api().get(`/api/games/${g.code}/tasting`).set(auth(a.token))).status).toBe(401);
    const view = await tasting(g.code, newToken);
    expect(view.beers[0]).toEqual({ number: 1, myScore: 4.2 });
    await gradeOk(g.code, newToken, 2, 1);
    expect((await done(g.code, newToken)).status).toBe(200);
  });

  it('rejoin for a player of another game is 404', async () => {
    const g = await setupGame({ beers: 2 });
    const other = await setupGame({ beers: 2 });
    const res = await api().post(`/api/games/${g.code}/players/${other.players[0]!.id}/rejoin`).set(auth(g.hostToken));
    expect(res.status).toBe(404);
  });

  it('create game validates input', async () => {
    for (const body of [{}, { hostNickname: '' }, { hostNickname: 'H', hostMode: 'other' }, { hostNickname: 'H', hostRates: 'yes' }]) {
      const res = await api().post('/api/games').send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
  });

  it('malformed JSON is a 400, not a 500', async () => {
    const res = await api().post('/api/games').set('Content-Type', 'application/json').send('{"hostNickname":');
    expect(res.status).toBe(400);
  });

  it('health endpoint', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: true });
  });

  it('unknown api route is a JSON 404', async () => {
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
