import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Page } from '../../components/Page';
import { PlayerList } from '../../components/PlayerList';
import { OfflineBanner } from '../../components/Status';
import { he } from '../../i18n/he';
import { paths } from '../../router';
import { CodeBadge, type GameProps } from '../shared';

export function PlayerLobby({ code, s, state }: GameProps) {
  return (
    <Page backTo={paths.home()} headerEnd={<CodeBadge code={code} />}>
      <OfflineBanner show={!!state.error} />
      <Stack sx={{ gap: 2 }}>
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <Stack sx={{ alignItems: 'center', gap: 2 }}>
            <CircularProgress size={32} />
            <Typography variant="h3" component="p">
              {he.playerLobby.waiting}
            </Typography>
            {s.me.nickname && <Typography color="text.secondary">{he.playerLobby.youAre(s.me.nickname)}</Typography>}
            {s.beerCount > 0 && <Typography color="text.secondary">{he.playerLobby.beerCount(s.beerCount)}</Typography>}
          </Stack>
        </Paper>
        <Paper sx={{ p: 2 }}>
          <Typography variant="h4" component="h2">
            {he.hostLobby.playersTitle(s.players.length)}
          </Typography>
          <PlayerList players={s.players} meId={s.me.playerId} />
        </Paper>
      </Stack>
    </Page>
  );
}
