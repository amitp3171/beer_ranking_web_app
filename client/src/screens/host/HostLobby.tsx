import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRef, useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import type { HostBeer, HostViewResponse } from '../../api/types';
import { Bdi, Ltr } from '../../components/Bdi';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { HostModePicker } from '../../components/HostModePicker';
import { Page } from '../../components/Page';
import { PlayerList } from '../../components/PlayerList';
import { ErrorState, Loading, OfflineBanner, errorText } from '../../components/Status';
import { usePolling } from '../../hooks/usePolling';
import { he } from '../../i18n/he';
import { paths } from '../../router';
import { CodeBadge, type GameProps } from '../shared';
import { GameCodeCard, PourerLinkCard } from './HostCards';

const MAX_BEERS = 30;

export function HostLobby({ code, session, state, s }: GameProps) {
  const token = session.token;
  // Only the host changes this data, so fetch once and replace it with each mutation's response.
  const host = usePolling(() => api.hostView(code, token), `host:${code}:${token}`, null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const mutate = async (fn: () => Promise<HostViewResponse>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      host.setData(await fn());
      void state.refresh();
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!host.data) {
    return (
      <Page headerEnd={<CodeBadge code={code} />}>
        {host.loading ? <Loading /> : <ErrorState error={host.error} onRetry={host.refresh} />}
      </Page>
    );
  }
  const h = host.data;
  const beers = h.beers ?? [];
  const participants = s.players.filter((p) => p.participates).length;
  const startBlocker = beers.length < 2 ? he.hostLobby.needBeers : participants < 1 ? he.hostLobby.needParticipants : null;

  return (
    <Page
      backTo={paths.home()}
      headerEnd={<CodeBadge code={code} />}
      footer={
        <Stack sx={{ gap: 1 }}>
          {startBlocker && (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
              {startBlocker}
            </Typography>
          )}
          <Button variant="contained" size="large" fullWidth disabled={!!startBlocker || busy} onClick={() => setStartOpen(true)}>
            {he.hostLobby.start}
          </Button>
        </Stack>
      }
    >
      <OfflineBanner show={!!state.error} />
      <Stack sx={{ gap: 2 }}>
        <GameCodeCard code={code} />

        {/* Settings */}
        <Paper sx={{ p: 2 }}>
          <Typography variant="h4" component="h2" sx={{ mb: 1.5 }}>
            {he.hostLobby.settingsTitle}
          </Typography>
          <HostModePicker
            value={h.hostMode}
            disabled={busy}
            onChange={(hostMode) => void mutate(() => api.settings(code, token, { hostMode }))}
          />
          {h.hostMode === 'knows' ? (
            <FormControlLabel
              sx={{ mt: 2, alignItems: 'flex-start', mx: 0 }}
              control={
                <Switch
                  checked={h.hostRates}
                  disabled={busy}
                  onChange={(e) => void mutate(() => api.settings(code, token, { hostRates: e.target.checked }))}
                />
              }
              label={
                <Stack sx={{ pt: 1 }}>
                  <Typography sx={{ fontWeight: 600 }}>{he.create.hostRates}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {he.create.hostRatesHelp}
                  </Typography>
                </Stack>
              }
            />
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              {he.create.blindHostRates}
            </Typography>
          )}
        </Paper>

        {h.hostMode === 'blind' && h.pourerToken && <PourerLinkCard code={code} pourerToken={h.pourerToken} />}

        <BeerEditor
          beers={beers}
          numbered={h.hostMode === 'knows'}
          busy={busy}
          error={error}
          onAdd={(name) => mutate(() => api.addBeer(code, token, name))}
          onRename={(id, name) => mutate(() => api.renameBeer(code, token, id, name))}
          onDelete={(id) => void mutate(() => api.deleteBeer(code, token, id))}
          onShuffle={async () => {
            if (await mutate(() => api.shuffle(code, token))) setToast(he.hostLobby.shuffled);
          }}
        />

        <Paper sx={{ p: 2 }}>
          <Typography variant="h4" component="h2">
            {he.hostLobby.playersTitle(s.players.length)}
          </Typography>
          <PlayerList players={s.players} meId={s.me.playerId} />
          {s.players.length <= 1 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {he.hostLobby.noPlayers}
            </Typography>
          )}
        </Paper>
      </Stack>

      <ConfirmDialog
        open={startOpen}
        title={he.hostLobby.startConfirmTitle}
        body={he.hostLobby.startConfirmBody}
        confirmLabel={he.hostLobby.startConfirm}
        onClose={() => setStartOpen(false)}
        onConfirm={async () => {
          try {
            await api.start(code, token);
            setStartOpen(false);
            await state.refresh();
          } catch (err) {
            setStartOpen(false);
            setError(errorText(err));
          }
        }}
      />
      <Snackbar
        open={!!toast}
        autoHideDuration={1800}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      />
    </Page>
  );
}

function BeerEditor(props: {
  beers: HostBeer[];
  numbered: boolean;
  busy: boolean;
  error: string | null;
  onAdd: (name: string) => Promise<boolean>;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => void;
  onShuffle: () => void;
}) {
  const { beers, numbered, busy, error } = props;
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<HostBeer | null>(null);
  const [editName, setEditName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const full = beers.length >= MAX_BEERS;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || full) return;
    if (await props.onAdd(name)) setName('');
    inputRef.current?.focus();
  };

  return (
    <Paper sx={{ p: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="h4" component="h2">
          {he.hostLobby.beersTitle(beers.length)}
        </Typography>
        {numbered && beers.length > 1 && (
          <Button size="small" startIcon={<ShuffleIcon />} onClick={props.onShuffle} disabled={busy}>
            {he.hostLobby.shuffle}
          </Button>
        )}
      </Stack>

      {!numbered && (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          {he.hostLobby.blindNote}
        </Alert>
      )}

      {beers.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 1 }}>
          {he.hostLobby.noBeers}
        </Typography>
      ) : (
        <List disablePadding>
          {beers.map((b) => (
            <ListItem
              key={b.id}
              disableGutters
              divider
              secondaryAction={
                <Stack direction="row">
                  <IconButton
                    aria-label={he.hostLobby.edit}
                    onClick={() => {
                      setEditing(b);
                      setEditName(b.name);
                    }}
                    disabled={busy}
                  >
                    <EditOutlinedIcon />
                  </IconButton>
                  <IconButton aria-label={he.hostLobby.remove} onClick={() => props.onDelete(b.id)} disabled={busy} edge="end">
                    <DeleteOutlineIcon />
                  </IconButton>
                </Stack>
              }
              // Room for the two action buttons. Written LTR-style: the RTL stylis plugin flips
              // paddingRight to the left side, where the secondary action sits in RTL.
              sx={{ pr: 12 }}
            >
              {numbered && b.number !== undefined && (
                <Box
                  sx={{
                    minWidth: 40,
                    height: 40,
                    mr: 1.5, // flipped to the left side by the RTL plugin
                    flexShrink: 0,
                    borderRadius: '10px',
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                  }}
                >
                  <Ltr>{b.number}</Ltr>
                </Box>
              )}
              <ListItemText primary={<Bdi>{b.name}</Bdi>} slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }} />
            </ListItem>
          ))}
        </List>
      )}

      <Stack component="form" onSubmit={add} direction="row" sx={{ gap: 1, mt: 2, alignItems: 'flex-start' }}>
        <TextField
          inputRef={inputRef}
          label={he.hostLobby.addBeerLabel}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={full}
          size="medium"
          autoComplete="off"
          slotProps={{ htmlInput: { maxLength: 60, dir: 'auto', enterKeyHint: 'enter' } }}
        />
        <Button type="submit" variant="outlined" disabled={busy || full || !name.trim()} sx={{ minHeight: 56, flexShrink: 0 }}>
          {he.hostLobby.add}
        </Button>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} dir="rtl">
        <DialogTitle>{he.hostLobby.editTitle}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            sx={{ mt: 1 }}
            slotProps={{ htmlInput: { maxLength: 60, dir: 'auto' } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEditing(null)}>{he.common.cancel}</Button>
          <Button
            variant="contained"
            disabled={!editName.trim() || busy}
            onClick={async () => {
              if (editing && (await props.onRename(editing.id, editName))) setEditing(null);
            }}
          >
            {he.common.save}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
