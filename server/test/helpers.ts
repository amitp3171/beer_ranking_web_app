import request from 'supertest';
import { expect } from 'vitest';
import type {
  CreateGameResponse,
  HostMode,
  HostViewResponse,
  JoinResponse,
  ResultsResponse,
  TastingResponse,
} from '../src/api-types.js';
import { createApp } from '../src/app.js';

export const app = createApp();
export const api = () => request(app);
export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

let counter = 0;
/** Unique, greppable beer names so leak checks can search raw response text. */
export function sentinelNames(n: number): string[] {
  counter++;
  return Array.from({ length: n }, (_, i) => `SENTINEL_${counter}_${i + 1}_${Math.random().toString(36).slice(2, 8)}`);
}

export type TestGame = {
  code: string;
  hostToken: string;
  hostId: string;
  players: { nickname: string; token: string; id: string }[];
  names: string[];
};

export async function createGame(opts: {
  hostMode?: HostMode;
  hostRates?: boolean;
  hostNickname?: string;
} = {}): Promise<Pick<TestGame, 'code' | 'hostToken' | 'hostId'>> {
  const res = await api()
    .post('/api/games')
    .send({ hostNickname: opts.hostNickname ?? 'Host', hostMode: opts.hostMode ?? 'knows', hostRates: opts.hostRates ?? false });
  expect(res.status).toBe(201);
  const body = res.body as CreateGameResponse;
  return { code: body.code, hostToken: body.hostToken, hostId: body.playerId };
}

export async function join(code: string, nickname: string): Promise<{ token: string; id: string }> {
  const res = await api().post(`/api/games/${code}/join`).send({ nickname });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const body = res.body as JoinResponse;
  return { token: body.playerToken, id: body.playerId };
}

export async function addBeer(code: string, hostToken: string, name: string): Promise<HostViewResponse> {
  const res = await api().post(`/api/games/${code}/beers`).set(auth(hostToken)).send({ name });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as HostViewResponse;
}

/** Creates a game with beers and players, still in the lobby. */
export async function setupGame(opts: {
  hostMode?: HostMode;
  hostRates?: boolean;
  beers?: number;
  players?: string[];
} = {}): Promise<TestGame> {
  const g = await createGame(opts);
  const names = sentinelNames(opts.beers ?? 3);
  for (const n of names) await addBeer(g.code, g.hostToken, n);
  const players = [];
  for (const nickname of opts.players ?? ['Alice', 'Bob']) {
    players.push({ nickname, ...(await join(g.code, nickname)) });
  }
  return { ...g, players, names };
}

export async function start(g: TestGame) {
  const res = await api().post(`/api/games/${g.code}/start`).set(auth(g.hostToken));
  expect(res.status, JSON.stringify(res.body)).toBe(200);
}

export async function grade(code: string, token: string, number: number, score: unknown) {
  return api().put(`/api/games/${code}/grades/${number}`).set(auth(token)).send({ score });
}

export async function gradeOk(code: string, token: string, number: number, score: number) {
  const res = await grade(code, token, number, score);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
}

export async function done(code: string, token: string) {
  return api().post(`/api/games/${code}/done`).set(auth(token));
}

export async function tasting(code: string, token: string): Promise<TastingResponse> {
  const res = await api().get(`/api/games/${code}/tasting`).set(auth(token));
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as TastingResponse;
}

export async function results(code: string, token: string): Promise<ResultsResponse> {
  const res = await api().get(`/api/games/${code}/results`).set(auth(token));
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as ResultsResponse;
}

export async function status(code: string, token: string) {
  const res = await api().get(`/api/games/${code}/state`).set(auth(token));
  return res.body.status as string;
}

/** Pour sheet as the host in 'knows' mode: number -> name. */
export async function pourSheet(code: string, token: string): Promise<Map<number, string>> {
  const res = await api().get(`/api/games/${code}/pour-sheet`).set(auth(token));
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return new Map((res.body.beers as { number: number; name: string }[]).map((b) => [b.number, b.name]));
}
