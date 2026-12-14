import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { links } from '../../api/session';
import { Bdi, Ltr } from '../../components/Bdi';
import { CopyLink } from '../../components/CopyLink';
import { QrCode } from '../../components/QrCode';
import { ShareButton } from '../../components/ShareButton';
import { he } from '../../i18n/he';

const isLocalhost = () => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

/** Join code (big), the literal join link with a copy button, QR toggle. */
export function GameCodeCard({ code }: { code: string }) {
  const [qr, setQr] = useState(false);
  const url = links.join(code);
  return (
    <Paper sx={{ p: 2 }}>
      <Stack sx={{ gap: 1.5, alignItems: 'stretch' }}>
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          {he.hostLobby.codeTitle}
        </Typography>
        <Typography sx={{ textAlign: 'center', fontSize: '2.6rem', fontWeight: 800, letterSpacing: '0.25em', lineHeight: 1.1 }}>
          <Ltr>{code}</Ltr>
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {he.hostLobby.joinLinkTitle}
        </Typography>
        <CopyLink url={url} label={he.hostLobby.copyJoinLink} />
        {isLocalhost() && <Alert severity="warning">{he.hostLobby.localhostWarning}</Alert>}
        <Button variant="text" onClick={() => setQr((v) => !v)}>
          {qr ? he.hostLobby.hideQr : he.hostLobby.showQr}
        </Button>
        <Collapse in={qr} unmountOnExit>
          <QrCode value={url} alt={he.hostLobby.qrAlt} />
        </Collapse>
      </Stack>
    </Paper>
  );
}

/** Blind mode: the pourer link the host hands to a non-playing helper. */
export function PourerLinkCard({ code, pourerToken }: { code: string; pourerToken: string }) {
  return (
    <Paper sx={{ p: 2, borderColor: 'warning.main' }}>
      <Stack sx={{ gap: 1.5 }}>
        <Typography variant="h4" component="h2">
          {he.hostLobby.pourerTitle}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {he.hostLobby.pourerHelp}
        </Typography>
        <ShareButton url={links.pourer(code, pourerToken)} text={he.hostLobby.sharePourerText} label={he.hostLobby.sharePourer} />
      </Stack>
    </Paper>
  );
}

/** Number → name list, big enough to read while pouring. */
export function PourList({ beers }: { beers: { number: number; name: string }[] }) {
  return (
    <List disablePadding>
      {beers.map((b) => (
        <ListItem key={b.number} disableGutters divider sx={{ gap: 2, py: 1.25 }}>
          <Box
            sx={{
              minWidth: 52,
              height: 52,
              borderRadius: '12px',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
              fontSize: '1.5rem',
              fontWeight: 800,
            }}
          >
            <Ltr>{b.number}</Ltr>
          </Box>
          <Typography sx={{ fontSize: '1.25rem', fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
            <Bdi>{b.name}</Bdi>
          </Typography>
        </ListItem>
      ))}
    </List>
  );
}
