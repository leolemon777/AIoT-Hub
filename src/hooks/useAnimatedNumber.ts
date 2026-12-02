import { useEffect, useRef, useState } from 'react';

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

interface Options {
  /** Duration of the first count-up from 0. */
  duration?: number;
  /** Duration of later transitions when the target changes (live updates). */
  updateDuration?: number;
  /** Delay before the first count-up starts. */
  delay?: number;
}

/**
 * Tweens a number toward `target`. The first run counts up from 0, later
 * changes glide from the current value, so live updates roll instead of jump.
 */
export function useAnimatedNumber(
  target: number,
  { duration = 1100, updateDuration = 600, delay = 0 }: Options = {},
): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  const valueRef = useRef(value);
  const hasRunRef = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      valueRef.current = target;
      setValue(target);
      return;
    }

    const first = !hasRunRef.current;
    const from = valueRef.current;
    const dur = first ? duration : updateDuration;
    const wait = first ? delay : 0;
    let raf = 0;
    let start = 0;

    const tick = (now: number) => {
      if (!start) start = now + wait;
      const t = Math.min(1, Math.max(0, (now - start) / dur));
      const v = from + (target - from) * easeOutQuart(t);
      valueRef.current = v;
      setValue(v);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        hasRunRef.current = true;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, updateDuration, delay]);

  return value;
}
