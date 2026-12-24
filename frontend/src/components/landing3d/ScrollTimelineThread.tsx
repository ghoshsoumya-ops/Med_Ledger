import React, { useEffect, useState } from 'react';

const NODES = [
  { id: 'about', label: '01 · About', yPct: 5 },
  { id: 'how-it-works', label: '02 · How It Works', yPct: 18 },
  { id: 'benefits', label: '03 · Features & Benefits', yPct: 33 },
  { id: 'nexa-showcase', label: '04 · Nexa AI', yPct: 50 },
  { id: 'medical-journey', label: '05 · Journey', yPct: 65 },
  { id: 'security', label: '06 · Security', yPct: 79 },
  { id: 'experience-cards', label: '07 · Access', yPct: 91 },
];

/**
 * Continuous alternating left/right curved SVG Timeline Thread inspired by 3D roadmap curves.
 * Progressively fills with luminous moss/sage/peach stroke as you scroll down,
 * reverses smoothly when scrolling up, and adapts cleanly on mobile viewports.
 */
export const ScrollTimelineThread: React.FC = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const startEl = document.getElementById('about');
      const endEl = document.getElementById('final-cta');
      if (!startEl || !endEl) return;
      const startY = startEl.offsetTop - window.innerHeight * 0.65;
      const endY = endEl.offsetTop - window.innerHeight * 0.35;
      const span = Math.max(1, endY - startY);
      const pct = Math.max(0, Math.min(1, (window.scrollY - startY) / span));
      setProgress(pct);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Winding S-curve path connecting alternating left & right section sides
  const curvePath =
    'M 60 20 C 110 110, 10 210, 60 300 C 110 390, 10 490, 60 580 C 110 670, 10 770, 60 860 C 110 930, 60 970, 60 990';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-16 left-1/2 top-[115vh] z-[2] hidden w-28 -translate-x-1/2 xl:block"
    >
      <svg
        viewBox="0 0 120 1000"
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id="ml-thread-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#344B3D" stopOpacity="0.25" />
            <stop offset="45%" stopColor="#496E58" stopOpacity="0.72" />
            <stop offset="80%" stopColor="#C8875A" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#344B3D" stopOpacity="0.4" />
          </linearGradient>
        </defs>

        {/* Faint translucent base track */}
        <path
          d={curvePath}
          fill="none"
          stroke="#344B3D"
          strokeOpacity="0.11"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="dark:stroke-[#DCE8DC]"
        />

        {/* Progressively illuminated scroll thread */}
        <path
          d={curvePath}
          fill="none"
          stroke="url(#ml-thread-grad)"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength={1}
          style={{
            strokeDasharray: 1,
            strokeDashoffset: Math.max(0, 1 - progress),
            filter: 'drop-shadow(0 0 6px rgba(52, 75, 61, 0.28))',
            transition: 'stroke-dashoffset 0.12s linear',
          }}
        />
      </svg>

      {/* Milestone glowing nodes along the alternating thread */}
      {NODES.map((n, idx) => {
        const threshold = idx / Math.max(1, NODES.length - 1);
        const active = progress >= threshold - 0.04;
        const leftSide = idx % 2 === 0;
        return (
          <div
            key={n.id}
            style={{ top: `${n.yPct}%` }}
            className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ${
              active ? 'opacity-100 scale-110' : 'opacity-35 scale-90'
            }`}
          >
            <span
              className={`block h-3.5 w-3.5 rounded-full border-2 border-[#F5F1E8] shadow-md transition-colors dark:border-[#101C16] ${
                active
                  ? 'bg-[#344B3D] shadow-[0_0_14px_rgba(244,220,199,0.9)] dark:bg-[#F4DCC7]'
                  : 'bg-[#9AB39B]/70'
              }`}
            />
            <span
              className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-moss-700/10 bg-[#F5F1E8]/80 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-moss-800 backdrop-blur-sm dark:border-sage-200/15 dark:bg-[#192920]/80 dark:text-peach-100 ${
                leftSide ? 'right-6' : 'left-6'
              }`}
            >
              {n.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};
