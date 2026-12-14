import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { StateResponse } from '../../api/types';
import { Page } from '../../components/Page';
import { PlayerList } from '../../components/PlayerList';
import { OfflineBanner } from '../../components/Status';
import { he } from '../../i18n/he';
import { paths } from '../../router';
import { CodeBadge, type GameProps } from '../shared';

/** Shown after "I'm done" until the reveal (Game switches to Results automatically). */
export function Waiting({ code, s, state }: GameProps) {
  return (
    <Page backTo={paths.home()} headerEnd={<CodeBadge code={code} />}>
      <OfflineBanner show={!!state.error} />
      <WaitingContent s={s} />
    </Page>
  );
}

export function WaitingContent({ s }: { s: StateResponse }) {
  const stillGrading = s.players.filter((p) => p.participates && !p.done);
  return (
    <Stack sx={{ gap: 2 }}>
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Stack sx={{ alignItems: 'center', gap: 1.5 }}>
          <CheckCircleIcon color="success" sx={{ fontSize: 64 }} />
          <Typography variant="h2" component="p">
            {he.waiting.title}
          </Typography>
          <Typography color="text.secondary">{he.waiting.body}</Typography>
        </Stack>
      </Paper>
      {stillGrading.length > 0 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h4" component="h2">
            {he.waiting.stillGrading}
          </Typography>
          <PlayerList players={stillGrading} />
        </Paper>
      )}
    </Stack>
  );
}
