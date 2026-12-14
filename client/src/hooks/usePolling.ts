import { useCallback, useEffect, useRef, useState } from 'react';

export const POLL_MS = 2500;

export type Polled<T> = {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Fetch now (e.g. after a mutation); resolves when done. */
  refresh: () => Promise<void>;
  /** Replace data locally (e.g. with a mutation's response). */
  setData: (d: T) => void;
};

/**
 * Polls `fetcher` every `intervalMs` while the page is visible (and immediately when it
 * becomes visible again — phones suspend background tabs). Uses a timeout chain so slow
 * responses never pile up. Keeps the last good data on errors. Pass `intervalMs = null`
 * to fetch once without polling, and `enabled = false` to not fetch at all.
 * `key` restarts polling when it changes.
 */
export function usePolling<T>(
  fetcher: () => Promise<T>,
  key: string,
  intervalMs: number | null = POLL_MS,
  enabled = true,
): Polled<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const runRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inFlight: Promise<void> | null = null;
    setData(undefined);
    setError(null);
    if (!enabled) {
      setLoading(false);
      runRef.current = async () => undefined;
      return;
    }
    setLoading(true);

    const schedule = () => {
      clearTimeout(timer);
      if (cancelled || intervalMs === null || document.hidden) return;
      timer = setTimeout(run, intervalMs);
    };

    const run = (): Promise<void> => {
      if (inFlight) return inFlight;
      inFlight = (async () => {
        try {
          const d = await fetcherRef.current();
          if (!cancelled) {
            setData(d);
            setError(null);
          }
        } catch (e) {
          if (!cancelled) setError(e);
        } finally {
          if (!cancelled) setLoading(false);
          inFlight = null;
          schedule();
        }
      })();
      return inFlight;
    };
    runRef.current = run;

    const onVisibility = () => {
      if (!document.hidden) void run();
      else clearTimeout(timer);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onVisibility);
    void run();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onVisibility);
    };
  }, [key, intervalMs, enabled]);

  const refresh = useCallback(() => runRef.current(), []);
  return { data, error, loading, refresh, setData };
}
