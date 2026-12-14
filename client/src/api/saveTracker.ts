/**
 * Tracks in-flight grade saves so a screen that reads grades (the tasting list) can wait for
 * them. Without this, tapping "all beers" right after changing a grade races the save
 * (fired on leaving the grade screen) against the list's fetch, and the list may show the
 * beer as ungraded.
 */
let inflight: Promise<unknown> = Promise.resolve();

export function trackSave<T>(p: Promise<T>): Promise<T> {
  inflight = Promise.allSettled([inflight, p]);
  return p;
}

/** Resolves when tracked saves settle — or after `maxMs`, so a dead network can't block reads. */
export function waitForSaves(maxMs = 5000): Promise<unknown> {
  return Promise.race([inflight, new Promise((resolve) => setTimeout(resolve, maxMs))]);
}
