import React, { useEffect, useRef } from 'react';

/**
 * Scroll-responsive progress line linking the 4 Medical Journey cards.
 *   - Desktop (md+): horizontal line spanning behind cards with glowing travelling dot.
 *   - Mobile (< md): vertical line running down the left edge.
 * Uses direct GPU transform updates via requestAnimationFrame (zero React re-renders per scroll frame).
 * Fully reversible on scroll-up.
 */
export const JourneyProgressLine: React.FC = () => {
  const hFillRef = useRef<HTMLDivElement>(null);
  const hDotRef = useRef<HTMLDivElement>(null);
  const vFillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const section = document.getElementById('medical-journey');
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = Math.max(1, rect.height * 0.72);
      const raw = (vh * 0.78 - rect.top) / total;
      const pct = Math.max(0, Math.min(1, raw));

      if (hFillRef.current) {
        hFillRef.current.style.transform = `scaleX(${pct.toFixed(4)})`;
      }
      if (hDotRef.current) {
        hDotRef.current.style.left = `${(pct * 100).toFixed(2)}%`;
        hDotRef.current.style.opacity = pct > 0.02 && pct < 0.99 ? '1' : '0';
      }
      if (vFillRef.current) {
        vFillRef.current.style.transform = `scaleY(${pct.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <>
      {/* Desktop Horizontal Progress Track */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-8 right-8 top-1/2 hidden h-[3px] -translate-y-1/2 rounded-full bg-[#9B8D7A]/28 md:block dark:bg-[#9B8D7A]/22"
      >
        <div
          ref={hFillRef}
          className="h-full origin-left rounded-full bg-gradient-to-r from-[#D8C8B4] via-[#6E7C61] to-[#2F4A3A] dark:from-[#6E7C61] dark:via-[#D8C8B4] dark:to-[#EDE5D8]"
          style={{ transform: 'scaleX(0)' }}
        />
        <div
          ref={hDotRef}
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#EDE5D8] bg-[#2F4A3A] shadow-[0_0_14px_rgba(47,74,58,0.75)] transition-opacity duration-200 dark:bg-[#D8C8B4]"
          style={{ left: '0%', opacity: 0 }}
        />
      </div>

      {/* Mobile Vertical Progress Track */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-2.5 top-6 w-[3px] rounded-full bg-[#9B8D7A]/28 md:hidden dark:bg-[#9B8D7A]/22"
      >
        <div
          ref={vFillRef}
          className="h-full w-full origin-top rounded-full bg-gradient-to-b from-[#D8C8B4] via-[#6E7C61] to-[#2F4A3A] dark:from-[#6E7C61] dark:to-[#D8C8B4]"
          style={{ transform: 'scaleY(0)' }}
        />
      </div>
    </>
  );
};
