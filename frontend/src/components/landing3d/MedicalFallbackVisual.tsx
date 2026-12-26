import React from 'react';

/**
 * Serene scientific fallback rendered when WebGL is unavailable or reduced-motion is requested.
 * Strictly uses MedLedger's 5 official Earthy Botanical MedTech colors:
 * Linen Cream #EDE5D8, Warm Beige #D8C8B4, Mushroom Taupe #9B8D7A,
 * Olive Sage #6E7C61, Forest Green #2F4A3A.
 */
export const MedicalFallbackVisual: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 560 560"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`h-full w-full ${className}`}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="ml-fb-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#6E7C61" stopOpacity="0.42" />
        <stop offset="55%" stopColor="#D8C8B4" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#EDE5D8" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ml-fb-strand-a" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#6E7C61" stopOpacity="0.3" />
        <stop offset="50%" stopColor="#2F4A3A" stopOpacity="0.94" />
        <stop offset="100%" stopColor="#9B8D7A" stopOpacity="0.42" />
      </linearGradient>
      <linearGradient id="ml-fb-strand-b" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D8C8B4" stopOpacity="0.6" />
        <stop offset="50%" stopColor="#6E7C61" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#2F4A3A" stopOpacity="0.32" />
      </linearGradient>
    </defs>

    <circle cx="280" cy="280" r="240" fill="url(#ml-fb-glow)" />
    <ellipse cx="280" cy="280" rx="205" ry="72" stroke="#2F4A3A" strokeOpacity="0.18" strokeWidth="1.2" transform="rotate(-24 280 280)" />
    <ellipse cx="280" cy="280" rx="165" ry="52" stroke="#9B8D7A" strokeOpacity="0.28" strokeWidth="1.1" transform="rotate(28 280 280)" />

    {[
      [215, 110, 345, 110],
      [252, 154, 308, 154],
      [296, 198, 264, 198],
      [342, 242, 218, 242],
      [348, 286, 212, 286],
      [304, 330, 256, 330],
      [254, 374, 306, 374],
      [216, 418, 344, 418],
      [226, 462, 334, 462],
    ].map(([x1, y1, x2, y2], idx) => (
      <g key={idx}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#6E7C61" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={(x1 + x2) / 2} cy={y1} r="4.5" fill={idx % 2 === 0 ? '#D8C8B4' : '#EDE5D8'} stroke="#2F4A3A" strokeOpacity="0.35" strokeWidth="1" />
        <circle cx={x1} cy={y1} r="7" fill="#2F4A3A" fillOpacity="0.82" />
        <circle cx={x2} cy={y2} r="7" fill="#6E7C61" fillOpacity="0.82" />
      </g>
    ))}

    <path
      d="M 206 72 C 190 150, 368 206, 352 286 C 336 366, 186 410, 232 496"
      stroke="url(#ml-fb-strand-a)"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M 354 72 C 370 150, 192 206, 208 286 C 224 366, 374 410, 328 496"
      stroke="url(#ml-fb-strand-b)"
      strokeWidth="9"
      strokeLinecap="round"
    />

    {[
      [112, 168, 5.5, '#2F4A3A', 0.42],
      [444, 152, 6.5, '#9B8D7A', 0.52],
      [476, 306, 4.5, '#6E7C61', 0.48],
      [104, 372, 5.5, '#D8C8B4', 0.68],
      [164, 488, 3.5, '#2F4A3A', 0.36],
      [412, 444, 4.5, '#6E7C61', 0.48],
    ].map(([cx, cy, r, fill, op], i) => (
      <circle key={i} cx={Number(cx)} cy={Number(cy)} r={Number(r)} fill={String(fill)} fillOpacity={Number(op)} />
    ))}
  </svg>
);
