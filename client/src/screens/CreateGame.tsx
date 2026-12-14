import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { saveSession } from '../api/session';
import type { HostMode } from '../api/types';
import { HostModePicker } from '../components/HostModePicker';
import { Page } from '../components/Page';
import { errorText } from '../components/Status';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';

export function CreateGame() {
  const [nickname, setNickname] = useState('');
  const [hostMode, setHostMode] = useState<HostMode>('knows');
  const [hostRates, setHostRates] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.createGame({ hostNickname: nickname, hostMode, hostRates });
      saveSession({ code: res.code, token: res.hostToken, role: 'host', playerId: res.playerId, nickname: nickname.trim() });
      navigate(paths.game(res.code), { replace: true });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Page title={he.create.title} backTo={paths.home()}>
      <Stack component="form" onSubmit={onSubmit} sx={{ gap: 3 }}>
        <TextField
          label={he.create.nicknameLabel}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          required
          autoFocus
          autoComplete="nickname"
          slotProps={{ htmlInput: { maxLength: 24, dir: 'auto' } }}
        />

        <Paper sx={{ p: 2 }}>
          <Typography variant="h4" component="h2" sx={{ mb: 1.5 }}>
            {he.create.modeLabel}
          </Typography>
          <HostModePicker value={hostMode} onChange={setHostMode} />
          {hostMode === 'knows' ? (
            <FormControlLabel
              sx={{ mt: 2, alignItems: 'flex-start', mx: 0 }}
              control={<Switch checked={hostRates} onChange={(e) => setHostRates(e.target.checked)} />}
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

        {error && <Alert severity="error">{error}</Alert>}

        <Button type="submit" variant="contained" size="large" disabled={busy || !nickname.trim()}>
          {he.create.submit}
        </Button>
      </Stack>
    </Page>
  );
}
