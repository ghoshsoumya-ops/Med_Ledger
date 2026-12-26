import React, { useId, useState } from 'react';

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
  hero: 'h-28 w-28',
  fab: 'h-[62px] w-[62px] sm:h-[72px] sm:w-[72px]',
};

/**
 * Dimensional 3D Liquid-Crystal Orb identity for NEXA.
 * Combines translucent water-crystal outer shell, curved Fresnel glass highlights,
 * morphing inner liquid-jelly membrane, volumetric Forest Green core illumination,
 * warm Beige reflected light, and orbiting micro-crystal particles.
 * Strictly honors MedLedger's 5 official Earthy Botanical colors.
 */
export const NexaOrb: React.FC<NexaOrbProps> = ({
  state = 'idle',
  size = 'md',
  paused = false,
  audioLevel = 0,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const [hovered, setHovered] = useState(false);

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

  const innerRingClass = isThinking || isSearching ? 'nexa-ring-fast-rev' : 'nexa-ring-rev';
  const coreClass = isSpeaking
    ? 'nexa-core-speak'
    : isListening
      ? 'nexa-halo-pulse'
      : 'nexa-core-idle';

  const haloStops = isError
    ? { a: '#EDE5D8', b: '#494035', c: '#251F19', accent: '#9B8D7A', deep: '#251F19' }
    : isListening
      ? { a: '#F7F3EC', b: '#6E7C61', c: '#1D3025', accent: '#D8C8B4', deep: '#16251C' }
      : isSearching
        ? { a: '#EDE5D8', b: '#6E7C61', c: '#1D3025', accent: '#D8C8B4', deep: '#111D16' }
        : isSpeaking
          ? { a: '#F7F3EC', b: '#9B8D7A', c: '#2F4A3A', accent: '#D8C8B4', deep: '#1D3025' }
          : { a: '#F7F3EC', b: '#6E7C61', c: '#2F4A3A', accent: '#D8C8B4', deep: '#16251C' };

  const clampedLevel = isListening ? Math.max(0, Math.min(1, audioLevel)) : 0;
  const dynamicScale = (isListening ? 1 + clampedLevel * 0.14 : 1) * (hovered ? 1.055 : 1);

  return (
    <div
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-300 ease-out ${SIZE_MAP[size]} ${
        paused ? 'nexa-paused' : ''
      } ${className}`}
      style={{
        transform: `perspective(320px) scale(${dynamicScale.toFixed(3)}) ${
          hovered ? 'rotateX(6deg) rotateY(-8deg)' : ''
        }`,
      }}
      data-nexa-state={state}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full overflow-visible drop-shadow-[0_8px_20px_rgba(22,37,28,0.42)]"
      >
        <defs>
          {/* Ambient halo illumination */}
          <radialGradient id={`nexa-atmo-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={haloStops.accent} stopOpacity={hovered || isListening || isSpeaking ? '0.78' : '0.52'} />
            <stop offset="48%" stopColor={haloStops.b} stopOpacity="0.38" />
            <stop offset="100%" stopColor={haloStops.c} stopOpacity="0" />
          </radialGradient>

          {/* Outer liquid-crystal refractive glass body */}
          <radialGradient id={`nexa-shell-${uid}`} cx="34%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#F7F3EC" stopOpacity="0.96" />
            <stop offset="22%" stopColor={haloStops.a} stopOpacity="0.72" />
            <stop offset="56%" stopColor={haloStops.b} stopOpacity="0.92" />
            <stop offset="84%" stopColor={haloStops.c} stopOpacity="0.98" />
            <stop offset="100%" stopColor={haloStops.deep} stopOpacity="1" />
          </radialGradient>

          {/* Internal volumetric Forest Green + Warm Beige caustic swirl */}
          <radialGradient id={`nexa-caustic-${uid}`} cx="64%" cy="72%" r="60%">
            <stop offset="0%" stopColor={haloStops.accent} stopOpacity="0.74" />
            <stop offset="44%" stopColor={haloStops.b} stopOpacity="0.52" />
            <stop offset="100%" stopColor={haloStops.deep} stopOpacity="0" />
          </radialGradient>

          {/* Luminous inner core light */}
          <radialGradient id={`nexa-core-${uid}`} cx="48%" cy="44%" r="50%">
            <stop offset="0%" stopColor="#F7F3EC" stopOpacity="1" />
            <stop offset="38%" stopColor={haloStops.accent} stopOpacity="0.82" />
            <stop offset="100%" stopColor={haloStops.b} stopOpacity="0" />
          </radialGradient>

          {/* Glass specular arc highlight */}
          <linearGradient id={`nexa-spec-${uid}`} x1="25" y1="22" x2="72" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
            <stop offset="55%" stopColor="#EDE5D8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#EDE5D8" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`nexa-orbit-a-${uid}`} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F7F3EC" stopOpacity="0.95" />
            <stop offset="50%" stopColor={haloStops.accent} stopOpacity="0.88" />
            <stop offset="100%" stopColor={haloStops.b} stopOpacity="0.16" />
          </linearGradient>

          <linearGradient id={`nexa-orbit-b-${uid}`} x1="120" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={haloStops.accent} stopOpacity="0.92" />
            <stop offset="55%" stopColor="#6E7C61" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#EDE5D8" stopOpacity="0.14" />
          </linearGradient>

          <clipPath id={`nexa-clip-${uid}`}>
            <circle cx="60" cy="60" r="32.5" />
          </clipPath>
        </defs>

        {/* Soft glowing outer atmosphere */}
        <circle
          cx="60"
          cy="60"
          r="58"
          fill={`url(#nexa-atmo-${uid})`}
          className={isListening || isSpeaking || isThinking ? 'nexa-halo-pulse' : ''}
        />

        {/* Tilted 3D Orbital Track 1 + Micro-Crystal Particle */}
        <g className={outerRingClass}>
          <ellipse
            cx="60"
            cy="60"
            rx="47"
            ry="20"
            transform="rotate(-24 60 60)"
            stroke={`url(#nexa-orbit-a-${uid})`}
            strokeWidth={isThinking || isSearching ? '2.8' : '2.1'}
            strokeLinecap="round"
            strokeDasharray={isSearching ? '30 16 14 18' : '96 34'}
          />
          <circle cx="103" cy="42" r="3.6" fill="#F7F3EC" opacity="0.98" />
          <circle cx="19" cy="77" r="1.8" fill={haloStops.accent} opacity="0.85" />
        </g>

        {/* Tilted 3D Orbital Track 2 + Warm Beige Particle */}
        <g className={innerRingClass}>
          <ellipse
            cx="60"
            cy="60"
            rx="45"
            ry="18"
            transform="rotate(34 60 60)"
            stroke={`url(#nexa-orbit-b-${uid})`}
            strokeWidth={isThinking ? '2.6' : '1.9'}
            strokeLinecap="round"
            strokeDasharray="78 36"
          />
          <circle cx="21" cy="46" r="3.1" fill={haloStops.accent} opacity="0.96" />
        </g>

        {/* Searching Scanner Arc */}
        {isSearching && (
          <g className="nexa-ring-fast">
            <path
              d="M 60 11 A 49 49 0 0 1 109 60"
              stroke="#D8C8B4"
              strokeWidth="2.9"
              strokeLinecap="round"
              opacity="0.94"
            />
          </g>
        )}

        {/* Base Liquid-Crystal Refractive Sphere */}
        <circle cx="60" cy="60" r="32.5" fill={`url(#nexa-shell-${uid})`} />

        {/* Clipped Internal Liquid Jelly Membrane, Caustics & Revolving Crystal Highlights */}
        <g clipPath={`url(#nexa-clip-${uid})`}>
          <circle cx="60" cy="60" r="32" fill={`url(#nexa-caustic-${uid})`} className="nexa-crystal-sheen" />

          {/* Organic morphing inner jelly lobe */}
          <path
            d="M36,56 C38,39 58,31 74,40 C88,48 87,71 72,81 C57,91 34,76 36,56 Z"
            fill={haloStops.b}
            fillOpacity="0.32"
            className="nexa-liquid-blob"
          />

          {/* Glowing core energy */}
          <circle cx="56" cy="54" r="19" fill={`url(#nexa-core-${uid})`} className={coreClass} />

          {/* Lower warm internal bounce refraction (classic Apple crystal orb look) */}
          <ellipse cx="64" cy="84" rx="22" ry="10" fill={haloStops.accent} fillOpacity="0.44" />

          {/* Crisp top curved crystal glass specular reflection */}
          <path
            d="M34,47 C38,32 54,26 70,32 C62,36 46,42 38,52 Z"
            fill={`url(#nexa-spec-${uid})`}
          />
          <ellipse
            cx="46"
            cy="42"
            rx="9"
            ry="4.2"
            transform="rotate(-28 46 42)"
            fill="#FFFFFF"
            fillOpacity={hovered ? '0.88' : '0.68'}
          />
          <circle cx="77" cy="68" r="2.2" fill="#F7F3EC" fillOpacity="0.58" />
        </g>

        {/* Outer Fresnel Crystal Rim */}
        <circle
          cx="60"
          cy="60"
          r="32"
          stroke="#F7F3EC"
          strokeOpacity={hovered ? '0.78' : '0.52'}
          strokeWidth="1.25"
        />

        {/* Listening / Speaking Live Waveform Bars */}
        {(isListening || isSpeaking) && (
          <g fill="#F7F3EC">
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
