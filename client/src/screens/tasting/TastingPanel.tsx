/**
 * The participant's numbered beer grid + progress, and the "I'm done" button.
 * Used by players and by a grading host ("my grading" tab).
 * Never shows beer names — the API doesn't send them before reveal.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { api } from '../../api/client';
import { waitForSaves } from '../../api/saveTracker';
import type { TastingResponse } from '../../api/types';
import { Ltr } from '../../components/Bdi';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState, Loading, errorText } from '../../components/Status';
import type { Polled } from '../../hooks/usePolling';
import { usePolling } from '../../hooks/usePolling';
import { he } from '../../i18n/he';
import { navigate, paths } from '../../router';

export function useTasting(code: string, token: string, enabled = true) {
  // Fetched on mount only: a participant's own grades change only from this device.
  // Waits for grade saves still in flight from the grade screen we just left.
  return usePolling(() => waitForSaves().then(() => api.tasting(code, token)), `tasting:${code}:${token}`, null, enabled);
}

export function TastingGrid({ code, tasting }: { code: string; tasting: Polled<TastingResponse> }) {
  if (tasting.loading && !tasting.data) return <Loading />;
  if (!tasting.data) return <ErrorState error={tasting.error} onRetry={tasting.refresh} />;
  const t = tasting.data;
  const pct = t.total ? (t.graded / t.total) * 100 : 0;

  return (
    <Stack sx={{ gap: 2 }}>
      <Box>
        <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
          <Typography sx={{ fontWeight: 700 }}>{he.tasting.progress(t.graded, t.total)}</Typography>
        </Stack>
        <LinearProgress variant="determinate" value={pct} sx={{ height: 10, borderRadius: 5 }} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 1.5 }}>
        {t.beers.map((b) => {
          const graded = b.myScore !== null;
          return (
            <ButtonBase
              key={b.number}
              onClick={() => navigate(paths.beer(code, b.number))}
              aria-label={`${he.tasting.beer(b.number)}: ${graded ? he.grade.format(b.myScore!) : he.tasting.notGraded}`}
              sx={{
                borderRadius: '16px',
                border: '2px solid',
                borderColor: graded ? 'primary.main' : 'rgba(62, 42, 26, 0.2)',
                bgcolor: graded ? 'rgba(232, 163, 23, 0.12)' : 'background.paper',
                minHeight: 96,
                flexDirection: 'column',
                gap: 0.5,
              }}
            >
              <Typography sx={{ fontSize: '1.9rem', fontWeight: 800, lineHeight: 1 }}>
                <Ltr>#{b.number}</Ltr>
              </Typography>
              <Typography
                sx={{
                  fontWeight: graded ? 700 : 400,
                  color: graded ? 'primary.dark' : 'text.secondary',
                  fontSize: graded ? '1.1rem' : '0.85rem',
                }}
              >
                {graded ? <Ltr>{he.grade.format(b.myScore!)}</Ltr> : he.tasting.notGraded}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Stack>
  );
}

/** Sticky-footer "I'm done" button with confirmation; disabled until every beer is graded. */
export function DoneButton({
  code,
  token,
  tasting,
  onDone,
}: {
  code: string;
  token: string;
  tasting: Polled<TastingResponse>;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = tasting.data;
  const allGraded = !!t && t.total > 0 && t.graded === t.total;

  return (
    <Stack sx={{ gap: 1 }}>
      {error && <Alert severity="error">{error}</Alert>}
      {!allGraded && t && (
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          {he.tasting.doneHint}
        </Typography>
      )}
      <Button variant="contained" size="large" fullWidth disabled={!allGraded} onClick={() => setOpen(true)}>
        {he.tasting.done}
      </Button>
      <ConfirmDialog
        open={open}
        title={he.tasting.doneConfirmTitle}
        body={he.tasting.doneConfirmBody}
        confirmLabel={he.tasting.doneConfirm}
        onClose={() => setOpen(false)}
        onConfirm={async () => {
          try {
            await api.done(code, token);
            setOpen(false);
            onDone();
          } catch (err) {
            setError(errorText(err));
            setOpen(false);
          }
        }}
      />
    </Stack>
  );
}
