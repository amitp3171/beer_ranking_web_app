/**
 * /g/:code — polls /state and shows the right screen for this device's role and the game status.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { lazy, Suspense, useEffect, useState } from 'react';
import { api, errorCode } from '../api/client';
import { clearSession, getSession, type Session } from '../api/session';
import { Page } from '../components/Page';
import { ErrorState, Loading } from '../components/Status';
import { usePolling } from '../hooks/usePolling';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';
import { PlayerLobby } from './player/PlayerLobby';
import { PlayerTasting } from './player/PlayerTasting';
import { Waiting } from './player/Waiting';
import { Results } from './Results';
import { CodeBadge, type GameProps } from './shared';

// Host-only screens are split out: most phones in a game are players and never need them.
const HostLobby = lazy(() => import('./host/HostLobby').then((m) => ({ default: m.HostLobby })));
const HostTasting = lazy(() => import('./host/HostTasting').then((m) => ({ default: m.HostTasting })));

export function Game({ code }: { code: string }) {
  const [session, setSession] = useState(() => getSession(code));
  if (!session) return <NotInGame code={code} />;
  return <GameWithSession code={code} session={session} onLostSession={() => setSession(null)} />;
}

function GameWithSession({ code, session, onLostSession }: { code: string; session: Session; onLostSession: () => void }) {
  const state = usePolling(() => api.state(code, session.token), `state:${code}:${session.token}`);
  const unauthorized = !!state.error && errorCode(state.error) === 'UNAUTHORIZED';

  useEffect(() => {
    if (unauthorized) {
      // Token rotated by a rejoin link opened elsewhere: this device is no longer in the game.
      clearSession(code);
      onLostSession();
    }
  }, [unauthorized, code, onLostSession]);

  if (unauthorized) return <Loading />;
  if (!state.data) {
    return (
      <Page headerEnd={<CodeBadge code={code} />}>
        {state.loading ? <Loading /> : <ErrorState error={state.error} onRetry={state.refresh} />}
      </Page>
    );
  }

  const s = state.data;
  const props: GameProps = { code, session, state, s };

  if (s.status === 'revealed') return <Results code={code} token={session.token} />;
  if (s.me.role === 'host') {
    return (
      <Suspense fallback={<Loading />}>
        {s.status === 'lobby' ? <HostLobby {...props} /> : <HostTasting {...props} />}
      </Suspense>
    );
  }
  if (s.status === 'lobby') return <PlayerLobby {...props} />;
  if (s.me.done) return <Waiting {...props} />;
  return <PlayerTasting {...props} />;
}

function NotInGame({ code }: { code: string }) {
  const info = usePolling(() => api.info(code), `info:${code}`, null);
  return (
    <Page title={he.notInGame.title} backTo={paths.home()} headerEnd={<CodeBadge code={code} />}>
      {info.loading ? (
        <Loading />
      ) : !info.data ? (
        <ErrorState error={info.error} onRetry={info.refresh} />
      ) : (
        <Stack sx={{ gap: 2 }}>
          <Alert severity="info">
            {info.data.status === 'lobby'
              ? he.notInGame.lobbyBody
              : info.data.status === 'tasting'
                ? he.notInGame.startedBody
                : he.notInGame.revealedBody}
          </Alert>
          {info.data.canJoin && (
            <Button variant="contained" size="large" onClick={() => navigate(paths.join(code))}>
              {he.notInGame.join}
            </Button>
          )}
          <Button onClick={() => navigate(paths.home())}>{he.common.home}</Button>
        </Stack>
      )}
    </Page>
  );
}
