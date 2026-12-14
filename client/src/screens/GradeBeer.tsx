/**
 * /g/:code/beer/:n — grade one beer. Saves automatically (debounced) and flushes pending
 * saves when leaving the screen or backgrounding the tab. Prev/next replace history so the
 * back button returns to the beer list.
 */
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlineOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorCode } from '../api/client';
import { trackSave } from '../api/saveTracker';
import { getSession } from '../api/session';
import { Ltr } from '../components/Bdi';
import { GradeInput } from '../components/GradeInput';
import { Page } from '../components/Page';
import { ErrorState, Loading } from '../components/Status';
import { usePolling } from '../hooks/usePolling';
import { useSwipe } from '../hooks/useSwipe';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
const DEBOUNCE_MS = 350;
const RETRY_MS = 2000;

export function GradeBeer({ code, n }: { code: string; n: number }) {
  const session = getSession(code);
  useEffect(() => {
    if (!session) navigate(paths.game(code), { replace: true });
  }, [session, code]);
  if (!session) return null;
  return <GradeBeerInner code={code} n={n} token={session.token} />;
}

function GradeBeerInner({ code, n, token }: { code: string; n: number; token: string }) {
  const tasting = usePolling(() => api.tasting(code, token), `tasting:${code}:${token}`, null);
  /** Local scores (tenths), seeded from the server, updated optimistically. */
  const [scores, setScores] = useState<Map<number, number | null>>();
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const pending = useRef(new Map<number, number>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const loop = useRef<Promise<void> | null>(null);
  /** Last value saved or queued per beer (to skip no-op saves). */
  const committed = useRef(new Map<number, number | null>());

  useEffect(() => {
    if (tasting.data && !scores) {
      const seeded = new Map(tasting.data.beers.map((b) => [b.number, b.myScore === null ? null : Math.round(b.myScore * 10)]));
      committed.current = new Map(seeded);
      setScores(seeded);
    }
  }, [tasting.data, scores]);

  /**
   * Sends pending grades one at a time. If a send loop is already running it picks up new
   * entries itself, so callers get (and the save tracker waits on) that same loop.
   */
  const flush = useCallback((): Promise<void> => {
    clearTimeout(timer.current);
    if (loop.current) return loop.current;
    if (pending.current.size === 0) return Promise.resolve();

    const sendPending = async () => {
      while (pending.current.size > 0) {
        const [number, tenths] = pending.current.entries().next().value as [number, number];
        pending.current.delete(number);
        setSaveState('saving');
        try {
          await api.grade(code, token, number, tenths / 10);
          if (pending.current.size === 0) setSaveState('saved');
        } catch (err) {
          const c = errorCode(err);
          if (c === 'NOT_TASTING' || c === 'ALREADY_DONE' || c === 'UNAUTHORIZED') {
            // The game moved on (revealed / done elsewhere): go back to the game screen.
            pending.current.clear();
            navigate(paths.game(code), { replace: true });
            return;
          }
          // Transient (network / server waking up): keep the newest value and retry.
          if (!pending.current.has(number)) pending.current.set(number, tenths);
          setSaveState('error');
          timer.current = setTimeout(() => void flush(), RETRY_MS);
          return;
        }
      }
    };

    const run = sendPending().finally(() => {
      loop.current = null;
    });
    loop.current = run;
    return trackSave(run);
  }, [code, token]);

  // Flush when leaving the screen or when the phone backgrounds the tab.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      void flush();
    };
  }, [flush]);

  const go = (to: number) => {
    void flush();
    navigate(paths.beer(code, to), { replace: true });
  };
  const beerCount = scores?.size ?? 0;
  const swipe = useSwipe({
    onNext: n < beerCount ? () => go(n + 1) : undefined,
    onPrev: n > 1 ? () => go(n - 1) : undefined,
  });

  // Out-of-range beer number in the URL: back to the list.
  useEffect(() => {
    if (scores && n > scores.size) navigate(paths.game(code), { replace: true });
  }, [scores, n, code]);

  /** While sliding / holding ±: update the display only — nothing is queued or sent. */
  const previewGrade = (tenths: number) => {
    setScores((prev) => new Map(prev).set(n, tenths));
  };

  /**
   * Gesture finished: queue a save (debounced, so quick separate taps on ± coalesce into one
   * request). Skipped if the value equals what was last saved/queued for this beer.
   */
  const commitGrade = (tenths: number) => {
    setScores((prev) => new Map(prev).set(n, tenths));
    if (committed.current.get(n) === tenths) return;
    committed.current.set(n, tenths);
    pending.current.set(n, tenths);
    // The indicator turns to "saving" only when the request is actually sent.
    setSaveState('idle');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
  };

  if (!scores) {
    return (
      <Page title={he.grade.title(n)} backTo={paths.game(code)}>
        {tasting.loading ? <Loading /> : <ErrorState error={tasting.error} onRetry={tasting.refresh} />}
      </Page>
    );
  }

  const total = scores.size;
  const locked = tasting.data?.done ?? false;
  if (n > total) return null;
  const graded = [...scores.values()].filter((v) => v !== null).length;

  return (
    <Page
      title={he.grade.title(n)}
      backTo={paths.game(code)}
      headerEnd={
        <Typography color="text.secondary" variant="body2">
          <Ltr>
            {graded}/{total}
          </Ltr>
        </Typography>
      }
      footer={
        // In RTL the first child sits on the right: "previous" (→) on the right, "next" (←) on the left.
        <Stack direction="row" sx={{ gap: 1, '& .MuiButton-root': { whiteSpace: 'nowrap', px: 1, minWidth: 0 } }}>
          <Button variant="outlined" disabled={n <= 1} onClick={() => go(n - 1)} startIcon={<ChevronRightIcon />} sx={{ flex: 1 }}>
            {he.grade.prev}
          </Button>
          <Button variant="text" onClick={() => navigate(paths.game(code))} sx={{ flex: '0 0 auto' }}>
            {he.grade.toList}
          </Button>
          <Button
            variant={scores.get(n) !== null && n < total ? 'contained' : 'outlined'}
            disabled={n >= total}
            onClick={() => go(n + 1)}
            endIcon={<ChevronLeftIcon />}
            sx={{ flex: 1 }}
          >
            {he.grade.next}
          </Button>
        </Stack>
      }
    >
      {locked && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {he.grade.locked}
        </Alert>
      )}
      {/* Swipe area: pan-y keeps vertical scrolling native while we handle horizontal swipes. */}
      <Box
        {...swipe.handlers}
        sx={{ touchAction: 'pan-y', minHeight: '55dvh', userSelect: 'none', WebkitUserSelect: 'none' }}
        // Inline style (not sx) so the RTL stylis plugin doesn't touch the transform.
        style={{ transform: `translateX(${swipe.offset}px)`, transition: swipe.offset ? 'none' : 'transform 150ms ease-out' }}
      >
        <GradeInput tenths={scores.get(n) ?? null} onPreview={previewGrade} onCommit={commitGrade} disabled={locked} />
        <SaveIndicator state={saveState} />
      </Box>
    </Page>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'center', alignItems: 'center', gap: 1, minHeight: 32, mt: 2 }} aria-live="polite">
      {state === 'saving' && (
        <>
          <CircularProgress size={16} />
          <Typography variant="body2" color="text.secondary">
            {he.grade.saving}
          </Typography>
        </>
      )}
      {state === 'saved' && (
        <>
          <CloudDoneIcon fontSize="small" color="success" />
          <Typography variant="body2" color="text.secondary">
            {he.grade.saved}
          </Typography>
        </>
      )}
      {state === 'error' && (
        <>
          <ErrorOutlineIcon fontSize="small" color="warning" />
          <Typography variant="body2" color="warning.main">
            {he.grade.saveFailed}
          </Typography>
        </>
      )}
    </Stack>
  );
}
