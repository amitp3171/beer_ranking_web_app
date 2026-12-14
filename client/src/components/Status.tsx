import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { errorCode } from '../api/client';
import { he } from '../i18n/he';

export function errorText(err: unknown): string {
  return he.errors[errorCode(err)] ?? he.errors.UNKNOWN;
}

/** Spinner; after a few seconds explains that the free server may be waking up. */
export function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <Stack sx={{ alignItems: 'center', py: 8, gap: 2 }} role="status" aria-live="polite">
      <CircularProgress />
      <Typography color="text.secondary">{he.common.loading}</Typography>
      {slow && (
        <Typography color="text.secondary" variant="body2" sx={{ textAlign: 'center', maxWidth: 280 }}>
          {he.common.slowServer}
        </Typography>
      )}
    </Stack>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Box sx={{ py: 4 }}>
      <Alert
        severity="error"
        action={
          onRetry && (
            <Button color="inherit" size="small" onClick={onRetry}>
              {he.common.retry}
            </Button>
          )
        }
      >
        {errorText(error)}
      </Alert>
    </Box>
  );
}

/** Small banner shown while polling fails but we still have (stale) data on screen. */
export function OfflineBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }} role="status">
      {he.common.offline}
    </Alert>
  );
}
