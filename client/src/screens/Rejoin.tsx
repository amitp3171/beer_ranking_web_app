/**
 * /g/:code/rejoin#t=TOKEN — a host-generated link that re-attaches this device to a player.
 * Validates the token via /state, stores the session, then opens the game.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { saveSession, takeHashToken } from '../api/session';
import { Page } from '../components/Page';
import { Loading } from '../components/Status';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';

export function Rejoin({ code }: { code: string }) {
  const [token] = useState(() => takeHashToken());
  const [failed, setFailed] = useState(!token);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .state(code, token)
      .then((s) => {
        if (cancelled) return;
        if (s.me.role === 'pourer' || !s.me.playerId) throw new Error('not a player token');
        saveSession({
          code,
          token,
          role: s.me.role === 'host' ? 'host' : 'player',
          playerId: s.me.playerId,
          nickname: s.me.nickname ?? '',
        });
        navigate(paths.game(code), { replace: true });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [code, token]);

  return (
    <Page>
      {failed ? (
        <Stack sx={{ gap: 2 }}>
          <Alert severity="error">{he.rejoin.invalid}</Alert>
          <Button onClick={() => navigate(paths.home())}>{he.common.home}</Button>
        </Stack>
      ) : (
        <Loading />
      )}
    </Page>
  );
}
