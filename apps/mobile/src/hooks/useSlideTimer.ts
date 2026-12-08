import { useEffect, useRef, useState } from 'react';

const TICK = 50;

/** Progress 0..1 for the current slide. Pauses on hold, resets when `slideKey` changes, calls onDone once at 1. */
export function useSlideTimer(durationMs: number, paused: boolean, slideKey: string, onDone: () => void): number {
  const [progress, setProgress] = useState(0);
  const done = useRef(onDone); done.current = onDone;
  const p = useRef(0);

  useEffect(() => { p.current = 0; setProgress(0); }, [slideKey]);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      p.current = Math.min(1, p.current + TICK / durationMs);
      setProgress(p.current);
      if (p.current >= 1) { clearInterval(id); done.current(); }
    }, TICK);
    return () => clearInterval(id);
  }, [paused, durationMs, slideKey]);
  return progress;
}
