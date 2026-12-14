/**
 * API response/request shapes. Imported type-only by the client
 * (`import type ... from '../../server/src/api-types'`), so keep this file free of runtime code.
 *
 * Scores cross the API as numbers with one decimal (e.g. 3.7); the DB stores integer tenths.
 */

export type GameStatus = 'lobby' | 'tasting' | 'revealed';
export type HostMode = 'knows' | 'blind';
export type Role = 'host' | 'player' | 'pourer';

export type ApiErrorCode =
  | 'VALIDATION'
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'GAME_NOT_FOUND'
  | 'BEER_NOT_FOUND'
  | 'PLAYER_NOT_FOUND'
  | 'NOT_LOBBY'
  | 'NOT_TASTING'
  | 'NOT_REVEALED'
  | 'GAME_STARTED'
  | 'NICKNAME_TAKEN'
  | 'TOO_MANY_PLAYERS'
  | 'DUPLICATE_BEER'
  | 'TOO_MANY_BEERS'
  | 'NOT_ENOUGH_BEERS'
  | 'NO_PARTICIPANTS'
  | 'NOT_PARTICIPANT'
  | 'ALREADY_DONE'
  | 'NOT_ALL_GRADED'
  | 'WRONG_MODE'
  | 'INTERNAL';

export type ApiError = { error: { code: ApiErrorCode; fields?: string[] } };

// ---- requests ----
export type CreateGameRequest = { hostNickname: string; hostMode: HostMode; hostRates: boolean };
export type JoinRequest = { nickname: string };
export type SettingsRequest = { hostMode?: HostMode; hostRates?: boolean };
export type BeerNameRequest = { name: string };
export type GradeRequest = { score: number };

// ---- responses ----
export type HealthResponse = { ok: boolean; db: boolean };

/** POST /games */
export type CreateGameResponse = { code: string; hostToken: string; playerId: string };

/** GET /games/:code/info — public, no auth. */
export type GameInfoResponse = { code: string; status: GameStatus; canJoin: boolean };

/** POST /games/:code/join */
export type JoinResponse = { playerToken: string; playerId: string };

export type PlayerSummary = {
  id: string;
  nickname: string;
  isHost: boolean;
  /** Whether this player grades (and counts toward auto-reveal). */
  participates: boolean;
  done: boolean;
};

/** GET /games/:code/state — any role. Never contains beer names or scores. */
export type StateResponse = {
  code: string;
  status: GameStatus;
  hostMode: HostMode;
  hostRates: boolean;
  beerCount: number;
  me: {
    role: Role;
    playerId: string | null;
    nickname: string | null;
    participates: boolean;
    done: boolean;
  };
  players: PlayerSummary[];
};

/** GET /games/:code/tasting — participants only. Never contains beer names or beer ids. */
export type TastingResponse = {
  status: GameStatus;
  beers: { number: number; myScore: number | null }[];
  graded: number;
  total: number;
  done: boolean;
};

/** PUT /games/:code/grades/:number */
export type GradeResponse = { number: number; score: number };

/** POST /games/:code/done */
export type DoneResponse = { done: true; status: GameStatus };

/**
 * GET /games/:code/host (and the response of every host lobby mutation).
 * - knows: beers with names AND numbers.
 * - blind, lobby: beers with names, NO numbers (numbers don't exist yet).
 * - blind, after start: beers === null (only beerCount).
 */
export type HostViewResponse = {
  status: GameStatus;
  hostMode: HostMode;
  hostRates: boolean;
  beerCount: number;
  beers: HostBeer[] | null;
  /** Only in blind mode: token for the pourer link (/g/CODE/pour#t=TOKEN). */
  pourerToken: string | null;
};
export type HostBeer = { id: string; name: string; number?: number };

/** POST /games/:code/start, POST /games/:code/reveal */
export type StatusResponse = { status: GameStatus };

/** POST /games/:code/players/:id/rejoin */
export type RejoinResponse = { playerId: string; token: string };

/** GET /games/:code/pour-sheet — host (knows mode) or pourer (blind mode). */
export type PourSheetResponse = {
  status: GameStatus;
  hostMode: HostMode;
  beerCount: number;
  /** Empty in blind mode before the game starts (numbers not assigned yet). */
  beers: { number: number; name: string }[];
};

/** GET /games/:code/results — any role, only after reveal (409 NOT_REVEALED before). */
export type ResultsResponse = {
  status: 'revealed';
  beers: ResultBeer[];
  players: { id: string; nickname: string; isHost: boolean; notBlind: boolean }[];
  mostGenerous: GraderStat | null;
  harshest: GraderStat | null;
};
export type ResultBeer = {
  /** Competition ranking (1,1,3) on the average rounded to 2 decimals. */
  rank: number;
  number: number;
  name: string;
  /** Rounded to 2 decimals; null when nobody graded this beer. */
  average: number | null;
  ratingCount: number;
  grades: { playerId: string; nickname: string; score: number }[];
};
export type GraderStat = { playerId: string; nickname: string; average: number };
