import type { ReactNode } from 'react';

/**
 * Isolates user-supplied text (beer names, nicknames) that may be English, Hebrew or mixed,
 * so its direction doesn't reorder the surrounding RTL text.
 */
export function Bdi({ children }: { children: ReactNode }) {
  return <bdi dir="auto">{children}</bdi>;
}

/**
 * For codes and numbers that must always read left-to-right (e.g. "AB3K7", "−0.1").
 * Besides dir="ltr", the content is wrapped in LEFT-TO-RIGHT ISOLATE … POP DIRECTIONAL ISOLATE
 * characters: WebKit (iOS Safari) ignores `dir` on a span that is a flex item (e.g. inside an
 * MUI Button) and rendered "−0.1" as "0.1−"; the isolate characters work in every engine.
 */
export function Ltr({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: 'isolate', direction: 'ltr' }}>
      {'⁦'}
      {children}
      {'⁩'}
    </span>
  );
}
