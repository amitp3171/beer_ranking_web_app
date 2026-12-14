import type { Session } from '../api/session';
import type { StateResponse } from '../api/types';
import { Ltr } from '../components/Bdi';
import type { Polled } from '../hooks/usePolling';

/** Props every in-game screen receives from the Game dispatcher. */
export type GameProps = { code: string; session: Session; state: Polled<StateResponse>; s: StateResponse };

/** The game code shown at the end of the header. */
export const CodeBadge = ({ code }: { code: string }) => (
  <Ltr>
    <span style={{ fontWeight: 800, letterSpacing: '0.15em', fontSize: '1rem', opacity: 0.7 }}>{code}</span>
  </Ltr>
);
