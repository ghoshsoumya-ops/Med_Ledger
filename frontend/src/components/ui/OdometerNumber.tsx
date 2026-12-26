import React, { useEffect, useRef, useState } from 'react';

interface OdometerNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Smooth odometer count-up number triggered once visible via IntersectionObserver.
 * Respects prefers-reduced-motion (renders final number immediately without flicker).
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = ({
  value,
  suffix = '',
  prefix = '',
  durationMs = 1100,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState<number>(() => {
    if (typeof window === 'undefined') return value;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? value : 0;
  });
  const startedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const run = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setDisplay(value);
        return;
      }
      const start = performance.now();
      let raf = 0;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(Math.round(eased * value));
        if (t < 1) raf = window.requestAnimationFrame(tick);
      };
      raf = window.requestAnimationFrame(tick);
    };

    if (typeof IntersectionObserver === 'undefined') {
      run();
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          run();
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value, durationMs]);

  useEffect(() => {
    if (startedRef.current) setDisplay(value);
  }, [value]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
};
