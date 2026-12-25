import { useEffect, useRef } from 'react';

interface Opts {
  onLeft?: () => void;
  onRight?: () => void;
  threshold?: number;
}

/**
 * Horizontal swipe detection on a container. Ignores swipes when vertical
 * movement dominates, so page/list scroll still works.
 * Swipe left  → user moved finger →← (revealing next content)  → onLeft
 * Swipe right → user moved finger ←→ (revealing previous)      → onRight
 */
export function useHorizontalSwipe<T extends HTMLElement>({
  onLeft,
  onRight,
  threshold = 60,
}: Opts) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let active = false;

    const onStart = (e: TouchEvent) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      active = true;
    };
    const onMove = (e: TouchEvent) => {
      if (!active) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (Math.abs(dy) > Math.abs(dx)) active = false;
    };
    const onEnd = (e: TouchEvent) => {
      if (!active) return;
      active = false;
      const t = e.changedTouches[0];
      const dx = (t?.clientX ?? startX) - startX;
      const dy = (t?.clientY ?? startY) - startY;
      if (Math.abs(dx) < threshold) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) onLeft?.();
      else onRight?.();
    };
    const onCancel = () => { active = false; };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onCancel);
    };
  }, [onLeft, onRight, threshold]);

  return ref;
}
