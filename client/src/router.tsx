/**
 * A tiny pushState router — the app has only a handful of routes, so no router dependency.
 */
import { useSyncExternalStore, type MouseEvent } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'join'; code: string }
  | { name: 'game'; code: string }
  | { name: 'beer'; code: string; n: number }
  | { name: 'pour'; code: string }
  | { name: 'rejoin'; code: string }
  | { name: 'notFound' };

const NAV_EVENT = 'bbt:navigate';

export function parseRoute(pathname: string): Route {
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const code = (parts[1] ?? '').toUpperCase();
  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'new' && parts.length === 1) return { name: 'new' };
  if (parts[0] === 'j' && parts.length === 2) return { name: 'join', code };
  if (parts[0] === 'g' && parts.length === 2) return { name: 'game', code };
  if (parts[0] === 'g' && parts[2] === 'pour' && parts.length === 3) return { name: 'pour', code };
  if (parts[0] === 'g' && parts[2] === 'rejoin' && parts.length === 3) return { name: 'rejoin', code };
  if (parts[0] === 'g' && parts[2] === 'beer' && parts.length === 4) {
    const n = Number(parts[3]);
    if (Number.isInteger(n) && n >= 1) return { name: 'beer', code, n };
  }
  return { name: 'notFound' };
}

export const paths = {
  home: () => '/',
  new: () => '/new',
  join: (code: string) => `/j/${code}`,
  game: (code: string) => `/g/${code}`,
  beer: (code: string, n: number) => `/g/${code}/beer/${n}`,
  pour: (code: string) => `/g/${code}/pour`,
};

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (to === window.location.pathname) return;
  if (opts.replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  window.scrollTo(0, 0);
  window.dispatchEvent(new Event(NAV_EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb);
  window.addEventListener(NAV_EVENT, cb);
  return () => {
    window.removeEventListener('popstate', cb);
    window.removeEventListener(NAV_EVENT, cb);
  };
}

export function useRoute(): Route {
  const pathname = useSyncExternalStore(subscribe, () => window.location.pathname);
  return parseRoute(pathname);
}

/** onClick handler for <a href> elements: client-side navigation, but keep cmd/ctrl-click. */
export function linkHandler(to: string) {
  return (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
}
