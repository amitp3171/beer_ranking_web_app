import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { getSession, saveSession } from '../api/session';
import { Page } from '../components/Page';
import { ErrorState, Loading, errorText } from '../components/Status';
import { usePolling } from '../hooks/usePolling';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';

export function Join({ code }: { code: string }) {
  const info = usePolling(() => api.info(code), `info:${code}`, null);
  const existing = getSession(code);
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.join(code, nickname);
      saveSession({ code, token: res.playerToken, role: 'player', playerId: res.playerId, nickname: nickname.trim() });
      navigate(paths.game(code), { replace: true });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  let body;
  if (existing) {
    body = (
      <Stack sx={{ gap: 2 }}>
        <Alert severity="info">{he.join.alreadyIn(existing.nickname)}</Alert>
        <Button variant="contained" size="large" onClick={() => navigate(paths.game(code), { replace: true })}>
          {he.join.continueAs}
        </Button>
      </Stack>
    );
  } else if (info.loading) {
    body = <Loading />;
  } else if (info.error || !info.data) {
    body = <ErrorState error={info.error} onRetry={info.refresh} />;
  } else if (!info.data.canJoin) {
    body = <Alert severity="warning">{he.join.started}</Alert>;
  } else {
    body = (
      <Stack component="form" onSubmit={onSubmit} sx={{ gap: 2.5 }}>
        <TextField
          label={he.join.nicknameLabel}
          helperText={he.join.nicknameHelp}
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            setError(null);
          }}
          required
          autoFocus
          autoComplete="nickname"
          slotProps={{ htmlInput: { maxLength: 24, dir: 'auto', enterKeyHint: 'go' } }}
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={busy || !nickname.trim()}>
          {he.join.submit}
        </Button>
      </Stack>
    );
  }

  return (
    <Page title={he.join.title} backTo={paths.home()}>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {he.join.gameCode(code)}
      </Typography>
      {body}
    </Page>
  );
}
