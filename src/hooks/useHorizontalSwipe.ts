import { useRef, useState } from 'react';
import type React from 'react';

interface SwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
  edgeGuardPx?: number;
  trackOffset?: boolean;
}

/**
 * Edge-safe horizontal swipe gesture hook for Android & Web.
 * - Ignores touches starting within `edgeGuardPx` (default 28px) of either side edge
 *   so Android's system Back edge gesture never conflicts.
 * - Requires clear horizontal intent over vertical scrolling.
 */
export function useHorizontalSwipe({
  onSwipeLeft,
  onSwipeRight,
  threshold = 60,
  edgeGuardPx = 28,
  trackOffset = false,
}: SwipeOptions) {
  const startRef = useRef<{ x: number; y: number; active: boolean; locked: 'x' | 'y' | null }>({
    x: 0,
    y: 0,
    active: false,
    locked: null,
  });
  const [dragX, setDragX] = useState(0);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
    // Respect Android system Back gesture zones on both edges
    if (t.clientX < edgeGuardPx || t.clientX > vw - edgeGuardPx) {
      startRef.current = { x: 0, y: 0, active: false, locked: null };
      return;
    }
    startRef.current = { x: t.clientX, y: t.clientY, active: true, locked: null };
    if (trackOffset) setDragX(0);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const st = startRef.current;
    if (!st.active) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - st.x;
    const dy = t.clientY - st.y;

    if (!st.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.35) {
        st.locked = 'x';
      } else {
        st.locked = 'y';
        st.active = false;
        if (trackOffset) setDragX(0);
        return;
      }
    }
    if (st.locked === 'x' && trackOffset) {
      setDragX(Math.max(-96, Math.min(96, dx * 0.72)));
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const st = startRef.current;
    if (!st.active) return;
    const t = e.changedTouches[0];
    if (t && st.locked === 'x') {
      const dx = t.clientX - st.x;
      if (dx <= -threshold) onSwipeLeft?.();
      else if (dx >= threshold) onSwipeRight?.();
    }
    startRef.current = { x: 0, y: 0, active: false, locked: null };
    if (trackOffset) setDragX(0);
  };

  const onTouchCancel = () => {
    startRef.current = { x: 0, y: 0, active: false, locked: null };
    if (trackOffset) setDragX(0);
  };

  return {
    dragX,
    handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel },
  };
}
