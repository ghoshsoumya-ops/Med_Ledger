import React, { useId } from 'react';

export type NexaOrbState = 'idle' | 'listening' | 'thinking' | 'searching' | 'speaking' | 'error';

interface NexaOrbProps {
  state?: NexaOrbState;
  size?: 'sm' | 'md' | 'lg' | 'hero' | 'fab';
  paused?: boolean;
  /** Live normalized microphone amplitude (0..1) while listening. Strictly 0 when inactive. */
  audioLevel?: number;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<NexaOrbProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-20 w-20',
  hero: 'h-24 w-24',
  fab: 'h-14 w-14',
};

/**
 * Dynamic luminous AI Orb identity for NEXA (MedLedger 2.0 — Round 2).
 * Harmonized with MedLedger's ivory, sage, moss green & soft warm-orange palette.
 * Supports real microphone amplitude pulsing via audioLevel (0..1).
 */
export const NexaOrb: React.FC<NexaOrbProps> = ({
  state = 'idle',
  size = 'md',
  paused = false,
  audioLevel = 0,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const isError = state === 'error';
  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSearching = state === 'searching';
  const isSpeaking = state === 'speaking';

  const outerRingClass = isThinking
    ? 'nexa-ring-fast'
    : isSearching
      ? 'nexa-ring-search'
      : isListening
        ? 'nexa-ring-fast'
        : 'nexa-ring-slow';

  const innerRingClass =
    isThinking || isSearching ? 'nexa-ring-fast-rev' : 'nexa-ring-rev';

  const coreClass = isSpeaking
    ? 'nexa-core-speak'
    : isListening
      ? 'nexa-halo-pulse'
      : 'nexa-core-idle';

  // Official MedLedger palette: Deep Teal core, Mist Blue glow, Champagne Gold highlights, Soft Eucalyptus & Forest Moss
  const haloStops = isError
    ? { a: '#F0C5A9', b: '#C4684B', c: '#6E2D1D', accent: '#E7CF83' }
    : isListening
      ? { a: '#C9DAF0', b: '#167C78', c: '#192920', accent: '#E7CF83' }
      : isSearching
        ? { a: '#BFDCD0', b: '#4F7191', c: '#167C78', accent: '#E7CF83' }
        : isSpeaking
          ? { a: '#F0C5A9', b: '#167C78', c: '#344B3D', accent: '#E7CF83' }
          : { a: '#C9DAF0', b: '#167C78', c: '#344B3D', accent: '#E7CF83' };

  const clampedLevel = isListening ? Math.max(0, Math.min(1, audioLevel)) : 0;
  const dynamicScale = isListening ? 1 + clampedLevel * 0.14 : 1;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-100 ${SIZE_MAP[size]} ${
        paused ? 'nexa-paused' : ''
      } ${className}`}
      style={{ transform: dynamicScale !== 1 ? `scale(${dynamicScale.toFixed(3)})` : undefined }}
      data-nexa-state={state}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full overflow-visible"
      >
        <defs>
          <radialGradient id={`nexa-atmo-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={haloStops.accent} stopOpacity={isListening || isSpeaking ? '0.68' : '0.48'} />
            <stop offset="52%" stopColor={haloStops.b} stopOpacity="0.34" />
            <stop offset="100%" stopColor={haloStops.c} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`nexa-sphere-${uid}`} cx="36%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="22%" stopColor={haloStops.a} stopOpacity="0.96" />
            <stop offset="56%" stopColor={haloStops.b} stopOpacity="0.94" />
            <stop offset="100%" stopColor={haloStops.c} stopOpacity="0.98" />
          </radialGradient>

          <linearGradient id={`nexa-orbit-a-${uid}`} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FAF8F3" stopOpacity="0.96" />
            <stop offset="50%" stopColor={haloStops.accent} stopOpacity="0.82" />
            <stop offset="100%" stopColor={haloStops.b} stopOpacity="0.08" />
          </linearGradient>

          <linearGradient id={`nexa-orbit-b-${uid}`} x1="120" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={haloStops.accent} stopOpacity="0.92" />
            <stop offset="55%" stopColor="#DCE7DB" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
          </linearGradient>

          <radialGradient id={`nexa-core-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="46%" stopColor={haloStops.accent} stopOpacity="0.72" />
            <stop offset="100%" stopColor={haloStops.b} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer luminous atmosphere */}
        <circle
          cx="60"
          cy="60"
          r="57"
          fill={`url(#nexa-atmo-${uid})`}
          className={isListening || isSpeaking || isThinking ? 'nexa-halo-pulse' : ''}
        />

        {/* Orbital Ring 1 + Travelling Light Particle */}
        <g className={outerRingClass}>
          <ellipse
            cx="60"
            cy="60"
            rx="47"
            ry="20"
            transform="rotate(-24 60 60)"
            stroke={`url(#nexa-orbit-a-${uid})`}
            strokeWidth={isThinking || isSearching ? '2.9' : '2.1'}
            strokeLinecap="round"
            strokeDasharray={isSearching ? '30 16 14 18' : '94 34'}
          />
          <circle cx="103" cy="42" r="3.4" fill="#FAF8F3" opacity="0.96" />
        </g>

        {/* Orbital Ring 2 + Soft Peach Particle */}
        <g className={innerRingClass}>
          <ellipse
            cx="60"
            cy="60"
            rx="45"
            ry="18"
            transform="rotate(34 60 60)"
            stroke={`url(#nexa-orbit-b-${uid})`}
            strokeWidth={isThinking ? '2.5' : '1.9'}
            strokeLinecap="round"
            strokeDasharray="76 38"
          />
          <circle cx="21" cy="46" r="2.9" fill={haloStops.accent} opacity="0.95" />
        </g>

        {/* Searching Scanner Arc */}
        {isSearching && (
          <g className="nexa-ring-fast">
            <path
              d="M 60 11 A 49 49 0 0 1 109 60"
              stroke="#FBE6D4"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.9"
            />
          </g>
        )}

        {/* Spherical Luminous Body */}
        <circle cx="60" cy="60" r="31.5" fill={`url(#nexa-sphere-${uid})`} />

        {/* Subtle Inner Light Rim */}
        <circle cx="60" cy="60" r="31" stroke="#FAF8F3" strokeOpacity="0.5" strokeWidth="1.2" />

        {/* Luminous Central Light Spot */}
        <circle cx="58" cy="56" r="18.5" fill={`url(#nexa-core-${uid})`} className={coreClass} />

        {/* Subtle Specular Glint */}
        <ellipse cx="47.5" cy="43.5" rx="8.5" ry="4.5" transform="rotate(-28 47.5 43.5)" fill="#FFFFFF" fillOpacity="0.62" />

        {/* Listening / Speaking Waveform Bars */}
        {(isListening || isSpeaking) && (
          <g fill="#FFFFFF">
            <rect x="46.5" y="53" width="3.3" height="14" rx="1.65" className="nexa-wave-1" />
            <rect x="54" y="49" width="3.3" height="22" rx="1.65" className="nexa-wave-2" />
            <rect x="61.5" y="51" width="3.3" height="18" rx="1.65" className="nexa-wave-3" />
            <rect x="69" y="54" width="3.3" height="12" rx="1.65" className="nexa-wave-4" />
          </g>
        )}
      </svg>
    </div>
  );
};
