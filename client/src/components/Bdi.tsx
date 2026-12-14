import type { ReactNode } from 'react';

/**
 * Isolates user-supplied text (beer names, nicknames) that may be English, Hebrew or mixed,
 * so its direction doesn't reorder the surrounding RTL text.
 */
export function Bdi({ children }: { children: ReactNode }) {
  return <bdi dir="auto">{children}</bdi>;
}

/** For codes and numbers that must always read left-to-right (e.g. "AB3K7", "−0.1"). */
export function Ltr({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
      {children}
    </span>
  );
}
