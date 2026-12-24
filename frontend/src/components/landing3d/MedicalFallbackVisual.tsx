import React from 'react';

/**
 * Serene scientific fallback rendered only when WebGL is unavailable (e.g., jsdom tests
 * or legacy hardware) or when prefers-reduced-motion requests minimal movement.
 * Preserves MedLedger's ivory, sage, moss-green, and soft-peach identity.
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
        <stop offset="0%" stopColor="#C9DAF0" stopOpacity="0.82" />
        <stop offset="48%" stopColor="#BFDCD0" stopOpacity="0.45" />
        <stop offset="76%" stopColor="#F0C5A9" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#F6F3EB" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ml-fb-strand-a" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4F7191" stopOpacity="0.25" />
        <stop offset="50%" stopColor="#167C78" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#344B3D" stopOpacity="0.45" />
      </linearGradient>
      <linearGradient id="ml-fb-strand-b" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F0C5A9" stopOpacity="0.55" />
        <stop offset="50%" stopColor="#9FC2B6" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#E7CF83" stopOpacity="0.45" />
      </linearGradient>
    </defs>

    <circle cx="280" cy="280" r="240" fill="url(#ml-fb-glow)" />
    <ellipse cx="280" cy="280" rx="205" ry="72" stroke="#344B3D" strokeOpacity="0.12" strokeWidth="1.2" transform="rotate(-24 280 280)" />
    <ellipse cx="280" cy="280" rx="165" ry="52" stroke="#C88E65" strokeOpacity="0.18" strokeWidth="1.1" transform="rotate(28 280 280)" />

    {/* Connecting base-pair molecular rungs */}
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
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#344B3D" strokeOpacity="0.28" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={(x1 + x2) / 2} cy={y1} r="4.5" fill={idx % 2 === 0 ? '#E7CF83' : '#C9DAF0'} stroke="#167C78" strokeOpacity="0.32" strokeWidth="1" />
        <circle cx={x1} cy={y1} r="7" fill="#167C78" fillOpacity="0.78" />
        <circle cx={x2} cy={y2} r="7" fill="#9FC2B6" fillOpacity="0.85" />
      </g>
    ))}

    {/* Helical translucent backbones */}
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

    {/* Floating biological depth particles */}
    {[
      [112, 168, 5, '#344B3D', 0.35],
      [444, 152, 6, '#C88E65', 0.42],
      [476, 306, 4.5, '#567562', 0.38],
      [104, 372, 5.5, '#C88E65', 0.36],
      [164, 488, 3.5, '#344B3D', 0.3],
      [412, 444, 4, '#7D9B85', 0.4],
    ].map(([cx, cy, r, fill, op], i) => (
      <circle key={i} cx={Number(cx)} cy={Number(cy)} r={Number(r)} fill={String(fill)} fillOpacity={Number(op)} />
    ))}
  </svg>
);
