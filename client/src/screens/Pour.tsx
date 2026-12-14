/**
 * /g/:code/pour#t=TOKEN — the pourer's view in blind mode (number → name).
 * The token from the link is stored per game and stripped from the address bar.
 */
import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import { useState } from 'react';
import { api, errorCode } from '../api/client';
import { getPourerToken, savePourerToken, takeHashToken } from '../api/session';
import { Page } from '../components/Page';
import { ErrorState, Loading, OfflineBanner } from '../components/Status';
import { useWakeLock } from '../hooks/useMobile';
import { usePolling } from '../hooks/usePolling';
import { he } from '../i18n/he';
import { CodeBadge } from './shared';
import { PourList } from './host/HostCards';

export function Pour({ code }: { code: string }) {
  const [token] = useState(() => {
    const fromLink = takeHashToken();
    if (fromLink) savePourerToken(code, fromLink);
    return fromLink ?? getPourerToken(code);
  });
  if (!token) {
    return (
      <Page title={he.pour.title} headerEnd={<CodeBadge code={code} />}>
        <Alert severity="error">{he.pour.invalid}</Alert>
      </Page>
    );
  }
  return <PourInner code={code} token={token} />;
}

function PourInner({ code, token }: { code: string; token: string }) {
  // The pourer keeps this open on the counter for the whole tasting.
  useWakeLock();
  // Polls so the sheet appears by itself when the host starts the game.
  const sheet = usePolling(() => api.pourSheet(code, token), `poursheet:${code}:${token}`);
  const authFailed = sheet.error && ['UNAUTHORIZED', 'FORBIDDEN'].includes(errorCode(sheet.error));

  let body;
  if (authFailed) body = <Alert severity="error">{he.pour.invalid}</Alert>;
  else if (!sheet.data) body = sheet.loading ? <Loading /> : <ErrorState error={sheet.error} onRetry={sheet.refresh} />;
  else
    body = (
      <Stack sx={{ gap: 2 }}>
        <OfflineBanner show={!!sheet.error} />
        <Alert severity="warning">{he.pour.note}</Alert>
        {sheet.data.status === 'revealed' && <Alert severity="success">{he.pour.revealed}</Alert>}
        {sheet.data.beers.length === 0 ? (
          <Alert severity="info">{he.pour.notStarted}</Alert>
        ) : (
          <Paper sx={{ p: 2 }}>
            <PourList beers={sheet.data.beers} />
          </Paper>
        )}
      </Stack>
    );

  return (
    <Page title={he.pour.title} headerEnd={<CodeBadge code={code} />}>
      {body}
    </Page>
  );
}
