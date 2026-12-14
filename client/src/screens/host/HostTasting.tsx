import LinkIcon from '@mui/icons-material/Link';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FocusEvent } from 'react';
import { api } from '../../api/client';
import { links } from '../../api/session';
import type { PlayerSummary } from '../../api/types';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Page } from '../../components/Page';
import { PlayerList } from '../../components/PlayerList';
import { ShareButton } from '../../components/ShareButton';
import { ErrorState, Loading, OfflineBanner, errorText } from '../../components/Status';
import { useWakeLock } from '../../hooks/useMobile';
import { usePolling } from '../../hooks/usePolling';
import { he } from '../../i18n/he';
import { paths } from '../../router';
import { CodeBadge, type GameProps } from '../shared';
import { WaitingContent } from '../player/Waiting';
import { DoneButton, TastingGrid, useTasting } from '../tasting/TastingPanel';
import { PourList, PourerLinkCard } from './HostCards';

type TabKey = 'manage' | 'mine';
const TAB_KEY = (code: string) => `bbt:hosttab:${code}`;

export function HostTasting(props: GameProps) {
  const { code, session, state, s } = props;
  const [tab, setTabState] = useState<TabKey>(() => (sessionStorage.getItem(TAB_KEY(code)) as TabKey) || 'manage');
  const setTab = (t: TabKey) => {
    sessionStorage.setItem(TAB_KEY(code), t);
    setTabState(t);
  };
  // The host watches this screen (and the pour sheet) throughout the tasting.
  useWakeLock();
  const [revealOpen, setRevealOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const grading = s.me.participates;
  const activeTab: TabKey = grading ? tab : 'manage';
  // A non-grading host has no tasting sheet (the API would answer 403).
  const tasting = useTasting(code, session.token, grading);

  const footer =
    activeTab === 'manage' ? (
      <Button variant="outlined" color="error" size="large" fullWidth onClick={() => setRevealOpen(true)}>
        {he.hostTasting.revealNow}
      </Button>
    ) : s.me.done ? undefined : (
      <DoneButton code={code} token={session.token} tasting={tasting} onDone={() => void state.refresh()} />
    );

  return (
    <Page backTo={paths.home()} headerEnd={<CodeBadge code={code} />} footer={footer}>
      <OfflineBanner show={!!state.error} />
      {grading && <HostTabs value={activeTab} onChange={setTab} />}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {activeTab === 'manage' ? (
        <ManagePanel {...props} />
      ) : s.me.done ? (
        <WaitingContent s={s} />
      ) : (
        <TastingGrid code={code} tasting={tasting} />
      )}

      <ConfirmDialog
        open={revealOpen}
        danger
        title={he.hostTasting.revealConfirmTitle}
        body={he.hostTasting.revealConfirmBody}
        confirmLabel={he.hostTasting.revealConfirm}
        onClose={() => setRevealOpen(false)}
        onConfirm={async () => {
          try {
            await api.reveal(code, session.token);
            setRevealOpen(false);
            await state.refresh();
          } catch (err) {
            setRevealOpen(false);
            setError(errorText(err));
          }
        }}
      />
    </Page>
  );
}

function HostTabs({ value, onChange }: { value: TabKey; onChange: (t: TabKey) => void }) {
  return (
    <Tabs value={value} onChange={(_e, v: TabKey) => onChange(v)} variant="fullWidth" sx={{ mb: 2 }}>
      <Tab value="manage" label={he.hostTasting.tabManage} />
      <Tab value="mine" label={he.hostTasting.tabMine} />
    </Tabs>
  );
}

function ManagePanel({ code, session, s }: GameProps) {
  const token = session.token;
  const isBlind = s.hostMode === 'blind';
  // Pour sheet (knows) or pourer link (blind): static during tasting, fetch once.
  const pour = usePolling(
    () => (isBlind ? Promise.resolve(null) : api.pourSheet(code, token)),
    `pour:${code}:${token}:${s.hostMode}`,
    null,
  );
  const hostView = usePolling(
    () => (isBlind ? api.hostView(code, token) : Promise.resolve(null)),
    `hostview:${code}:${token}:${s.hostMode}`,
    null,
  );
  const [rejoinFor, setRejoinFor] = useState<PlayerSummary | null>(null);
  const [rejoinLink, setRejoinLink] = useState<{ player: PlayerSummary; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const participants = s.players.filter((p) => p.participates);
  const doneCount = participants.filter((p) => p.done).length;
  // Graders only (a non-grading host has no "done" state), not-done first.
  const ordered = [...participants].sort((a, b) => Number(a.done) - Number(b.done));

  return (
    <Stack sx={{ gap: 2 }}>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
          {he.hostTasting.statusTitle(doneCount, participants.length)}
        </Typography>
        <LinearProgress
          variant="determinate"
          value={participants.length ? (doneCount / participants.length) * 100 : 0}
          color="success"
          sx={{ height: 8, borderRadius: 4, mb: 1, bgcolor: 'rgba(62, 42, 26, 0.12)' }}
        />
        <PlayerList
          players={ordered}
          showDone
          meId={s.me.playerId}
          action={(p) =>
            p.isHost ? null : (
              <Button size="small" startIcon={<LinkIcon />} onClick={() => setRejoinFor(p)}>
                {he.hostTasting.rejoin}
              </Button>
            )
          }
        />
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
      </Paper>

      {isBlind ? (
        hostView.data?.pourerToken && <PourerLinkCard code={code} pourerToken={hostView.data.pourerToken} />
      ) : (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
            {he.hostTasting.pourSheetTitle}
          </Typography>
          {pour.data ? (
            <PourList beers={pour.data.beers} />
          ) : pour.loading ? (
            <Loading />
          ) : (
            <ErrorState error={pour.error} onRetry={pour.refresh} />
          )}
        </Paper>
      )}

      <ConfirmDialog
        open={!!rejoinFor}
        title={rejoinFor ? he.hostTasting.rejoinConfirmTitle(rejoinFor.nickname) : ''}
        body={he.hostTasting.rejoinConfirmBody}
        confirmLabel={he.hostTasting.rejoinConfirm}
        onClose={() => setRejoinFor(null)}
        onConfirm={async () => {
          if (!rejoinFor) return;
          try {
            const res = await api.rejoinLink(code, token, rejoinFor.id);
            setRejoinLink({ player: rejoinFor, url: links.rejoin(code, res.token) });
          } catch (err) {
            setError(errorText(err));
          }
          setRejoinFor(null);
        }}
      />

      <Dialog open={!!rejoinLink} onClose={() => setRejoinLink(null)} dir="rtl">
        <DialogTitle>{rejoinLink ? he.hostTasting.rejoinLinkTitle(rejoinLink.player.nickname) : ''}</DialogTitle>
        <DialogContent>
          <Stack sx={{ gap: 2, pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {he.hostTasting.rejoinLinkHelp}
            </Typography>
            <TextField
              value={rejoinLink?.url ?? ''}
              slotProps={{
                htmlInput: { readOnly: true, dir: 'ltr', onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select() },
              }}
              size="small"
            />
            {rejoinLink && <ShareButton url={rejoinLink.url} text={he.hostTasting.rejoinShareText} label={he.common.share} variant="contained" />}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRejoinLink(null)}>{he.common.close}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
