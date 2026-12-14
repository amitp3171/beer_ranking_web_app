import { useRef, useState, type PointerEvent } from 'react';

const MIN_DISTANCE = 70; // px
const MAX_DURATION = 800; // ms
const IGNORE_SELECTOR = '.MuiSlider-root, [data-noswipe]';

/**
 * Horizontal swipe between items, mirrored for RTL: items are laid out right-to-left, so the
 * NEXT item sits to the left and you drag the content to the right to reach it (finger
 * left → right), like an RTL carousel. Swipes that start on the slider or on elements marked
 * `data-noswipe` (the ± buttons) are ignored so a swipe can never change a grade.
 *
 * Spread `handlers` on the container; `offset` is a damped drag distance for visual feedback.
 */
export function useSwipe(opts: { onNext?: () => void; onPrev?: () => void }) {
  const start = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const [offset, setOffset] = useState(0);

  const reset = () => {
    start.current = null;
    setOffset(0);
  };

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      if ((e.target as Element).closest(IGNORE_SELECTOR)) return;
      start.current = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.abs(dx) > Math.abs(dy)) setOffset(dx * 0.35);
    },
    onPointerUp: (e: PointerEvent) => {
      const s = start.current;
      reset();
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Date.now() - s.t > MAX_DURATION) return;
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return;
      if (dx > 0) opts.onNext?.();
      else opts.onPrev?.();
    },
    onPointerCancel: reset,
  };

  return { handlers, offset };
}
