/**
 * Tokens live in localStorage so a refresh or a locked phone doesn't lose your place.
 * One player/host session and (separately) one pourer session per game code.
 */
export type SessionRole = 'host' | 'player';

export type Session = {
  code: string;
  token: string;
  role: SessionRole;
  playerId: string;
  nickname: string;
  savedAt: number;
};

const PREFIX = 'bbt:session:';
const POURER_PREFIX = 'bbt:pourer:';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode / storage full: the session simply won't survive a reload.
  }
}

export const normalizeCode = (code: string) => code.trim().toUpperCase();

export function getSession(code: string): Session | null {
  return read<Session>(PREFIX + normalizeCode(code));
}

export function saveSession(s: Omit<Session, 'savedAt' | 'code'> & { code: string }) {
  const code = normalizeCode(s.code);
  write(PREFIX + code, { ...s, code, savedAt: Date.now() });
}

export function clearSession(code: string) {
  localStorage.removeItem(PREFIX + normalizeCode(code));
}

export function getPourerToken(code: string): string | null {
  return read<{ token: string }>(POURER_PREFIX + normalizeCode(code))?.token ?? null;
}

export function savePourerToken(code: string, token: string) {
  write(POURER_PREFIX + normalizeCode(code), { token, savedAt: Date.now() });
}

export function clearPourerToken(code: string) {
  localStorage.removeItem(POURER_PREFIX + normalizeCode(code));
}

/** Recent games on this device, newest first (for the home screen). */
export function listSessions(): Session[] {
  const out: Session[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    const s = read<Session>(key);
    if (s) out.push(s);
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}

/**
 * Reads a token from the URL fragment (`#t=...`) and removes it from the address bar,
 * so it isn't left in history or accidentally shared in a screenshot of the URL.
 * Fragments are never sent to the server, so tokens don't end up in access logs.
 */
let lastTaken: { path: string; token: string } | null = null;

export function takeHashToken(): string | null {
  const path = window.location.pathname;
  const m = /[#&]t=([^&]+)/.exec(window.location.hash);
  if (m?.[1]) {
    lastTaken = { path, token: decodeURIComponent(m[1]) };
    history.replaceState(history.state, '', path + window.location.search);
  }
  // Idempotent per path: React StrictMode may run initializers twice.
  return lastTaken?.path === path ? lastTaken.token : null;
}

export const links = {
  join: (code: string) => `${window.location.origin}/j/${code}`,
  pourer: (code: string, token: string) => `${window.location.origin}/g/${code}/pour#t=${encodeURIComponent(token)}`,
  rejoin: (code: string, token: string) => `${window.location.origin}/g/${code}/rejoin#t=${encodeURIComponent(token)}`,
};
