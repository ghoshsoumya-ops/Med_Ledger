import React, { useId } from 'react';

export type NexaOrbState = 'idle' | 'listening' | 'thinking' | 'searching' | 'speaking' | 'error';

interface NexaOrbProps {
  state?: NexaOrbState;
  size?: 'sm' | 'md' | 'lg' | 'fab';
  paused?: boolean;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<NexaOrbProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-20 w-20',
  fab: 'h-14 w-14',
};

/**
 * Dynamic luminous AI Orb identity for NEXA (MedLedger 2.0).
 * Built with lightweight layered SVG gradients and GPU-composited CSS animations.
 * Distinct states: idle, listening, thinking, searching, speaking, error.
 */
export const NexaOrb: React.FC<NexaOrbProps> = ({
  state = 'idle',
  size = 'md',
  paused = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const isError = state === 'error';
  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSearching = state === 'searching';
  const isSpeaking = state === 'speaking';

  const outerRingClass =
    isThinking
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

  const haloStops = isError
    ? { a: '#FDBA74', b: '#FB7185', c: '#9F1239' }
    : isListening
      ? { a: '#99F6E4', b: '#0EA5E9', c: '#0D9488' }
      : isSearching
        ? { a: '#A7F3D0', b: '#38BDF8', c: '#1D4ED8' }
        : isSpeaking
          ? { a: '#FDE68A', b: '#2DD4BF', c: '#0F766E' }
          : { a: '#99F6E4', b: '#0D9488', c: '#1E40AF' };

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${SIZE_MAP[size]} ${
        paused ? 'nexa-paused' : ''
      } ${className}`}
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
            <stop offset="0%" stopColor={haloStops.a} stopOpacity={isListening || isSpeaking ? '0.68' : '0.45'} />
            <stop offset="55%" stopColor={haloStops.b} stopOpacity="0.28" />
            <stop offset="100%" stopColor={haloStops.c} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`nexa-sphere-${uid}`} cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="22%" stopColor={haloStops.a} stopOpacity="0.95" />
            <stop offset="58%" stopColor={haloStops.b} stopOpacity="0.92" />
            <stop offset="100%" stopColor={haloStops.c} stopOpacity="0.98" />
          </radialGradient>

          <linearGradient id={`nexa-orbit-a-${uid}`} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="50%" stopColor={haloStops.a} stopOpacity="0.7" />
            <stop offset="100%" stopColor={haloStops.b} stopOpacity="0.05" />
          </linearGradient>

          <linearGradient id={`nexa-orbit-b-${uid}`} x1="120" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isError ? '#FED7AA' : '#FDE68A'} stopOpacity="0.88" />
            <stop offset="55%" stopColor={haloStops.b} stopOpacity="0.6" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.08" />
          </linearGradient>

          <radialGradient id={`nexa-core-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="45%" stopColor={haloStops.a} stopOpacity="0.85" />
            <stop offset="100%" stopColor={haloStops.b} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer glowing atmosphere */}
        <circle
          cx="60"
          cy="60"
          r="56"
          fill={`url(#nexa-atmo-${uid})`}
          className={isListening || isSpeaking || isThinking ? 'nexa-halo-pulse' : ''}
        />

        {/* Orbital Ring 1 + Travelling Light Particle */}
        <g className={outerRingClass}>
          <ellipse
            cx="60"
            cy="60"
            rx="46"
            ry="20"
            transform="rotate(-24 60 60)"
            stroke={`url(#nexa-orbit-a-${uid})`}
            strokeWidth={isThinking || isSearching ? '2.8' : '2.1'}
            strokeLinecap="round"
            strokeDasharray={isSearching ? '32 16 14 18' : '90 36'}
          />
          <circle cx="102" cy="42" r="3.4" fill="#FFFFFF" opacity="0.95" />
        </g>

        {/* Orbital Ring 2 + Particle */}
        <g className={innerRingClass}>
          <ellipse
            cx="60"
            cy="60"
            rx="44"
            ry="18"
            transform="rotate(34 60 60)"
            stroke={`url(#nexa-orbit-b-${uid})`}
            strokeWidth={isThinking ? '2.5' : '1.8'}
            strokeLinecap="round"
            strokeDasharray="72 40"
          />
          <circle cx="22" cy="46" r="2.7" fill={isError ? '#FED7AA' : '#FEF08A'} opacity="0.92" />
        </g>

        {/* Searching Scanner Arc */}
        {isSearching && (
          <g className="nexa-ring-fast">
            <path
              d="M 60 12 A 48 48 0 0 1 108 60"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.85"
            />
          </g>
        )}

        {/* Spherical Luminous Body */}
        <circle cx="60" cy="60" r="31" fill={`url(#nexa-sphere-${uid})`} />

        {/* Subtle Inner Light Rim */}
        <circle
          cx="60"
          cy="60"
          r="30.5"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />

        {/* Luminous Central Light Spot */}
        <circle cx="58" cy="56" r="18" fill={`url(#nexa-core-${uid})`} className={coreClass} />

        {/* Subtle Specular Glint */}
        <ellipse cx="48" cy="44" rx="8.5" ry="4.5" transform="rotate(-28 48 44)" fill="#FFFFFF" fillOpacity="0.58" />

        {/* Listening / Speaking Waveform Bars */}
        {(isListening || isSpeaking) && (
          <g fill="#FFFFFF">
            <rect x="47" y="53" width="3.2" height="14" rx="1.6" className="nexa-wave-1" />
            <rect x="54.2" y="49" width="3.2" height="22" rx="1.6" className="nexa-wave-2" />
            <rect x="61.4" y="51" width="3.2" height="18" rx="1.6" className="nexa-wave-3" />
            <rect x="68.6" y="54" width="3.2" height="12" rx="1.6" className="nexa-wave-4" />
          </g>
        )}
      </svg>
    </div>
  );
};
