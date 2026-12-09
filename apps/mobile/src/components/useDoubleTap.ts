import { useCallback, useRef } from 'react';

/** Single tap fires after a short delay unless a second tap arrives (then onDouble fires instead). */
export function useDoubleTap(onSingle: () => void, onDouble: () => void, delay = 180) {
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return useCallback(() => {
    const now = Date.now();
    if (now - last.current < delay) {
      if (timer.current) clearTimeout(timer.current);
      last.current = 0;
      onDouble();
    } else {
      last.current = now;
      timer.current = setTimeout(() => { last.current = 0; onSingle(); }, delay);
    }
  }, [onSingle, onDouble, delay]);
}
