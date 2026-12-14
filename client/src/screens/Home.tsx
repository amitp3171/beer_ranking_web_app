import AddIcon from '@mui/icons-material/Add';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { listSessions } from '../api/session';
import { Bdi, Ltr } from '../components/Bdi';
import { Page } from '../components/Page';
import { errorText } from '../components/Status';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';

/** Same alphabet as the server (no 0/O, 1/I/L). */
const CODE_CHARS = /[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g;

export function Home() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const recent = listSessions().slice(0, 5);

  const onJoin = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 5) return;
    setBusy(true);
    setError(null);
    try {
      await api.info(code);
      navigate(paths.join(code));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <Stack sx={{ gap: 3 }}>
        <Stack sx={{ gap: 1, textAlign: 'center', pt: 2 }}>
          <Typography variant="h1">
            {he.app.logo} {he.app.title}
          </Typography>
          <Typography color="text.secondary">{he.app.tagline}</Typography>
        </Stack>

        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => navigate(paths.new())}>
          {he.home.create}
        </Button>

        <Paper sx={{ p: 2 }}>
          <Stack component="form" onSubmit={onJoin} sx={{ gap: 2 }}>
            <Typography variant="h4" component="h2">
              {he.home.joinTitle}
            </Typography>
            <TextField
              label={he.home.codeLabel}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().replace(CODE_CHARS, '').slice(0, 5));
                setError(null);
              }}
              error={!!error}
              helperText={error ?? he.home.codeHelper}
              autoComplete="off"
              slotProps={{
                htmlInput: {
                  dir: 'ltr',
                  inputMode: 'text',
                  autoCapitalize: 'characters',
                  autoCorrect: 'off',
                  spellCheck: false,
                  maxLength: 5,
                  style: { textAlign: 'center', letterSpacing: '0.4em', fontSize: '1.5rem', fontWeight: 700 },
                },
              }}
            />
            <Button type="submit" variant="outlined" size="large" disabled={code.length !== 5 || busy}>
              {he.home.join}
            </Button>
          </Stack>
        </Paper>

        {recent.length > 0 && (
          <Paper sx={{ p: 2 }}>
            <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
              {he.home.recentTitle}
            </Typography>
            <List disablePadding>
              {recent.map((s) => (
                <ListItemButton key={s.code} onClick={() => navigate(paths.game(s.code))} sx={{ borderRadius: 2 }}>
                  <ListItemText
                    primary={
                      <>
                        <Ltr>{s.code}</Ltr> · <Bdi>{s.nickname}</Bdi>
                      </>
                    }
                    secondary={he.home.roles[s.role]}
                  />
                  <Typography color="primary" sx={{ fontWeight: 700 }}>
                    {he.home.continue}
                  </Typography>
                </ListItemButton>
              ))}
            </List>
          </Paper>
        )}

        <Stack component="ol" sx={{ gap: 1, color: 'text.secondary', pr: 3, m: 0 }}>
          {he.home.howItWorks.map((line) => (
            <Typography component="li" key={line} variant="body2">
              {line}
            </Typography>
          ))}
        </Stack>
      </Stack>
    </Page>
  );
}
