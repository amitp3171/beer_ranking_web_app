import type {
  ApiErrorCode,
  CreateGameRequest,
  CreateGameResponse,
  DoneResponse,
  GameInfoResponse,
  GradeResponse,
  HostMode,
  HostViewResponse,
  JoinResponse,
  PourSheetResponse,
  RejoinResponse,
  ResultsResponse,
  StateResponse,
  StatusResponse,
  TastingResponse,
} from './types';

export type ClientErrorCode = ApiErrorCode | 'NETWORK' | 'UNKNOWN';

export class ApiError extends Error {
  constructor(
    readonly code: ClientErrorCode,
    readonly status: number,
  ) {
    super(code);
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Generous because a sleeping free-tier Render service takes about a minute to wake (Vercel's
 * proxy waits up to 120 s); short enough that a request stuck on a flaky mobile connection is
 * abandoned and retried.
 */
const TIMEOUT_MS = 90_000;

/**
 * Fire-and-forget request on app load: starts waking a sleeping server while the user is
 * still reading/typing, so their first real action doesn't wait the full cold start.
 */
export function warmUpServer() {
  fetch('/api/health', { cache: 'no-store' }).catch(() => undefined);
}

async function request<T>(
  method: Method,
  path: string,
  opts: { token?: string; body?: unknown; keepalive?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: 'no-store',
      signal: controller.signal,
      // Lets a save started while the page is closing (tab switch, lock screen) still complete.
      keepalive: opts.keepalive,
    });
  } catch {
    throw new ApiError('NETWORK', 0);
  } finally {
    clearTimeout(timer);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON (e.g. a proxy error page)
  }
  if (!res.ok) {
    const code = (data as { error?: { code?: ApiErrorCode } } | null)?.error?.code;
    throw new ApiError(code ?? (res.status >= 500 ? 'INTERNAL' : 'UNKNOWN'), res.status);
  }
  return data as T;
}

const g = (code: string) => `/games/${encodeURIComponent(code)}`;

export const api = {
  createGame: (body: CreateGameRequest) => request<CreateGameResponse>('POST', '/games', { body }),
  info: (code: string) => request<GameInfoResponse>('GET', `${g(code)}/info`),
  join: (code: string, nickname: string) => request<JoinResponse>('POST', `${g(code)}/join`, { body: { nickname } }),
  state: (code: string, token: string) => request<StateResponse>('GET', `${g(code)}/state`, { token }),

  tasting: (code: string, token: string) => request<TastingResponse>('GET', `${g(code)}/tasting`, { token }),
  grade: (code: string, token: string, number: number, score: number) =>
    request<GradeResponse>('PUT', `${g(code)}/grades/${number}`, { token, body: { score }, keepalive: true }),
  done: (code: string, token: string) => request<DoneResponse>('POST', `${g(code)}/done`, { token }),

  hostView: (code: string, token: string) => request<HostViewResponse>('GET', `${g(code)}/host`, { token }),
  settings: (code: string, token: string, body: { hostMode?: HostMode; hostRates?: boolean }) =>
    request<HostViewResponse>('PATCH', `${g(code)}/settings`, { token, body }),
  addBeer: (code: string, token: string, name: string) =>
    request<HostViewResponse>('POST', `${g(code)}/beers`, { token, body: { name } }),
  renameBeer: (code: string, token: string, id: string, name: string) =>
    request<HostViewResponse>('PATCH', `${g(code)}/beers/${id}`, { token, body: { name } }),
  deleteBeer: (code: string, token: string, id: string) =>
    request<HostViewResponse>('DELETE', `${g(code)}/beers/${id}`, { token }),
  shuffle: (code: string, token: string) => request<HostViewResponse>('POST', `${g(code)}/beers/shuffle`, { token }),
  start: (code: string, token: string) => request<StatusResponse>('POST', `${g(code)}/start`, { token }),
  reveal: (code: string, token: string) => request<StatusResponse>('POST', `${g(code)}/reveal`, { token }),
  rejoinLink: (code: string, token: string, playerId: string) =>
    request<RejoinResponse>('POST', `${g(code)}/players/${playerId}/rejoin`, { token }),

  pourSheet: (code: string, token: string) => request<PourSheetResponse>('GET', `${g(code)}/pour-sheet`, { token }),
  results: (code: string, token: string) => request<ResultsResponse>('GET', `${g(code)}/results`, { token }),
};

export function errorCode(err: unknown): ClientErrorCode {
  return err instanceof ApiError ? err.code : 'UNKNOWN';
}
