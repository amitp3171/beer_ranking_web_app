/**
 * One-thumb grade input: big value display, 0–5 slider (step 0.1), big −0.1 / +0.1 buttons.
 *
 * - Works in integer tenths (0..50) internally — no float drift.
 * - `null` means "not graded yet" (different from 0!). The thumb then rests at 2.5, greyed,
 *   and nothing is reported until the user touches the slider, a ± button, or "rate 2.5".
 * - RTL: the slider follows the page direction (0 on the right, 5 on the left), and the
 *   −0.1 button sits on the right / +0.1 on the left, matching the slider's ends.
 * - Holding a ± button auto-repeats.
 * - Two callbacks: `onPreview` fires continuously while sliding / holding ± (display only);
 *   `onCommit` fires once when the gesture ends (finger lifted, key pressed). Only commits
 *   should be saved.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { he } from '../i18n/he';
import { Ltr } from './Bdi';

export const DEFAULT_TENTHS = 25;
const MAX = 50;
const clamp = (t: number) => Math.min(MAX, Math.max(0, t));

const MARKS = [0, 10, 20, 30, 40, 50].map((v) => ({ value: v, label: String(v / 10) }));

type Props = {
  tenths: number | null;
  /** Live value while the user is still interacting. Update the display only. */
  onPreview: (tenths: number) => void;
  /** Final value of a gesture. Save this. */
  onCommit: (tenths: number) => void;
  disabled?: boolean;
};

function haptic() {
  try {
    navigator.vibrate?.(6);
  } catch {
    // unsupported (iOS)
  }
}

/**
 * Press-and-hold auto-repeat for the ± buttons. `onRelease` runs once when the hold ends.
 * Release is detected on `window`: when the value hits 0 or 5 the button becomes disabled
 * mid-hold and would never receive its own pointerup.
 */
function useHoldRepeat(action: () => void, onRelease: () => void) {
  const actionRef = useRef(action);
  actionRef.current = action;
  const releaseRef = useRef(onRelease);
  releaseRef.current = onRelease;
  const active = useRef(false);
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({});

  const clearTimers = () => {
    clearTimeout(timers.current.delay);
    clearInterval(timers.current.repeat);
    timers.current = {};
  };
  const release = () => {
    if (!active.current) return;
    active.current = false;
    clearTimers();
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    releaseRef.current();
  };
  useEffect(() => release, []);

  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      release(); // finish any previous hold first
      active.current = true;
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      actionRef.current();
      timers.current.delay = setTimeout(() => {
        timers.current.repeat = setInterval(() => actionRef.current(), 90);
      }, 450);
    },
    onPointerLeave: release,
    // Keyboard activation (Enter/Space) produces a click with detail === 0; pointer clicks are handled above.
    onClick: (e: MouseEvent) => {
      if (e.detail === 0) {
        actionRef.current();
        releaseRef.current();
      }
    },
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
}

export function GradeInput({ tenths, onPreview, onCommit, disabled }: Props) {
  const graded = tenths !== null;
  const shown = tenths ?? DEFAULT_TENTHS;
  const currentRef = useRef(shown);
  currentRef.current = shown;

  const preview = (next: number) => {
    currentRef.current = next;
    onPreview(next);
  };
  const commitCurrent = () => onCommit(currentRef.current);

  const step = (delta: number) => {
    const next = clamp(currentRef.current + delta);
    if (next === currentRef.current && graded) return;
    haptic();
    preview(next);
  };

  const minus = useHoldRepeat(() => step(-1), commitCurrent);
  const plus = useHoldRepeat(() => step(+1), commitCurrent);

  const bigButton = {
    flex: 1,
    minHeight: 72,
    fontSize: '1.6rem',
    fontWeight: 800,
    touchAction: 'manipulation',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
  } as const;

  return (
    <Stack sx={{ gap: 2, alignItems: 'stretch' }}>
      {/* Big value */}
      <Box sx={{ textAlign: 'center' }} aria-live="polite">
        <Typography
          component="div"
          sx={{
            fontSize: { xs: '5.5rem', sm: '6.5rem' },
            fontWeight: 800,
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
            color: graded ? 'text.primary' : 'text.disabled',
          }}
        >
          <Ltr>{he.grade.format(shown / 10)}</Ltr>
        </Typography>
        <Typography variant="body2" sx={{ minHeight: 24, mt: 0.5, color: 'text.secondary' }}>
          {graded ? ' ' : he.grade.notGraded}
        </Typography>
      </Box>

      {/* Slider */}
      <Box sx={{ px: 2.5 }}>
        <Slider
          value={shown}
          min={0}
          max={MAX}
          step={1}
          marks={MARKS}
          disabled={disabled}
          // While dragging: display only. When the finger lifts (or a key press ends): commit once.
          onChange={(_e, v) => {
            const next = v as number;
            if (next !== currentRef.current || !graded) preview(next);
          }}
          onChangeCommitted={(_e, v) => {
            preview(v as number);
            commitCurrent();
          }}
          getAriaValueText={(v) => he.grade.format(v / 10)}
          aria-label={he.grade.sliderLabel}
          sx={{
            height: 10,
            py: '22px', // larger touch area
            '& .MuiSlider-thumb': {
              width: 34,
              height: 34,
              bgcolor: graded ? 'primary.main' : 'background.paper',
              border: '3px solid',
              borderColor: graded ? 'background.paper' : 'text.disabled',
              boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
            },
            '& .MuiSlider-track': {
              border: 'none',
              bgcolor: graded ? 'primary.main' : 'transparent',
            },
            '& .MuiSlider-rail': { opacity: 1, bgcolor: 'rgba(62, 42, 26, 0.15)' },
            '& .MuiSlider-mark': { width: 2, height: 10, bgcolor: 'rgba(62, 42, 26, 0.3)' },
            '& .MuiSlider-markLabel': { fontSize: '0.95rem', fontWeight: 600, color: 'text.secondary', top: 44 },
          }}
        />
      </Box>

      {/* ± buttons: first child sits on the right in RTL = the slider's 0 end. */}
      <Stack direction="row" sx={{ gap: 1.5, mt: 1 }} data-noswipe>
        <Button variant="outlined" disabled={disabled || (graded && shown <= 0)} aria-label={he.grade.minusLabel} sx={bigButton} {...minus}>
          <Ltr>{he.grade.minus}</Ltr>
        </Button>
        <Button variant="outlined" disabled={disabled || (graded && shown >= MAX)} aria-label={he.grade.plusLabel} sx={bigButton} {...plus}>
          <Ltr>{he.grade.plus}</Ltr>
        </Button>
      </Stack>

      {!graded && !disabled && (
        <Stack sx={{ gap: 1, alignItems: 'center' }}>
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
            {he.grade.ungradedHint}
          </Typography>
          <Button
            variant="text"
            onClick={() => {
              preview(DEFAULT_TENTHS);
              commitCurrent();
            }}
            data-noswipe
          >
            {he.grade.setDefault(DEFAULT_TENTHS / 10)}
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
