import React, { useEffect, useRef, useState } from 'react';
import mossIcon from '../../assets/medledger-icon-moss.svg';

interface MedLedgerIntroLoaderProps {
  /** Signals when the public 3D scene finished compiling (or fell back cleanly). */
  sceneReady: boolean;
  /** Called once the loader finishes fading out so the DNA particle swarm can begin gracefully. */
  onComplete: () => void;
}

const SESSION_KEY = 'medledger-intro-seen';
const MIN_DURATION_MS = 7000;
const MAX_DURATION_MS = 8200;
const ECG_PATH =
  'M 4 46 L 86 46 L 106 46 L 120 36 L 134 56 L 148 16 L 164 74 L 180 40 L 194 46 L 274 46 L 296 46 L 310 34 L 324 58 L 338 14 L 354 76 L 370 40 L 386 46 L 476 46';

/**
 * Full-screen cinematic warm-ivory intro loader driven by genuine staged initialization:
 *   Stage 1 (0–25%): DOM & interface mounted
 *   Stage 2 (25–50%): Webfonts ready (document.fonts.ready)
 *   Stage 3 (50–78%): 3D WebGL scene compiled (or graceful fallback)
 *   Stage 4 (78–100%): Optional non-blocking backend /health check & smooth transition
 * Target duration: ~7–8 seconds on fresh page load (once per session), with Skip button.
 */
export const MedLedgerIntroLoader: React.FC<MedLedgerIntroLoaderProps> = ({
  sceneReady,
  onComplete,
}) => {
  const [alreadySeen] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      (sessionStorage.getItem(SESSION_KEY) === '1' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );

  const [visible, setVisible] = useState(!alreadySeen);
  const [fading, setFading] = useState(false);
  const [progress, setProgress] = useState(0.08);
  const [stageText, setStageText] = useState('Connecting your medical memory...');
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const completedRef = useRef(false);
  const startTimeRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const fontsReadyRef = useRef(false);
  const healthStatusRef = useRef<'pending' | 'ok' | 'offline'>('pending');
  const sceneReadyRef = useRef(sceneReady);

  useEffect(() => {
    sceneReadyRef.current = sceneReady;
  }, [sceneReady]);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setProgress(1);
    setFading(true);
    onComplete();
    window.setTimeout(() => setVisible(false), 580);
  };

  useEffect(() => {
    if (alreadySeen) {
      onComplete();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    // Real init check 1: webfonts
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!cancelled) fontsReadyRef.current = true;
        })
        .catch(() => {
          fontsReadyRef.current = true;
        });
    } else {
      fontsReadyRef.current = true;
    }

    // Real non-blocking backend /health check (never waits for Gemini/Geniffy/private DB queries)
    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const healthUrl = apiBase
      ? apiBase.replace(/\/api\/v1$/, '') + '/health'
      : '/health';
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const abortTimer = window.setTimeout(() => controller?.abort(), 3500);
    fetch(healthUrl, { signal: controller?.signal })
      .then((res) => {
        if (!cancelled) {
          healthStatusRef.current = res.ok ? 'ok' : 'offline';
          if (!res.ok) setHealthNote('Live API status degraded — continuing to public workspace.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          healthStatusRef.current = 'offline';
          setHealthNote('Continuing in public view — backend check will retry on sign-in.');
        }
      })
      .finally(() => window.clearTimeout(abortTimer));

    // Smooth visual progression tied directly to real initialization stages
    // Minimum visible ~7s so the ECG pulse & staged readout breathe gracefully; ceiling 8.2s.
    const tick = () => {
      if (cancelled || completedRef.current) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsed = now - startTimeRef.current;

      const stageCap =
        (fontsReadyRef.current ? 0.25 : 0.1) +
        (sceneReadyRef.current ? 0.35 : 0.12) +
        (healthStatusRef.current === 'ok' ? 0.22 : healthStatusRef.current === 'offline' ? 0.18 : 0.08) +
        0.18; // DOM base

      // Pace smoothly across MIN_DURATION_MS so it reads gracefully without lying
      const timePace = Math.min(1, elapsed / MIN_DURATION_MS);
      const rawTarget = Math.min(stageCap, timePace * (healthStatusRef.current === 'offline' ? 0.96 : 1));

      if (elapsed < 1800) {
        setStageText('Connecting your medical memory...');
      } else if (!fontsReadyRef.current || elapsed < 3600) {
        setStageText('Loading typography & visual design system...');
      } else if (!sceneReadyRef.current || elapsed < 5400) {
        setStageText('Compiling living 3D medical environment...');
      } else if (healthStatusRef.current === 'pending') {
        setStageText('Verifying platform availability...');
      } else if (healthStatusRef.current === 'offline') {
        setStageText('Ready — public experience loaded');
      } else {
        setStageText('MedLedger is ready');
      }

      setProgress((prev) => {
        const next = prev + (rawTarget - prev) * 0.075;
        return Math.min(healthStatusRef.current === 'offline' ? 0.98 : 1, Math.max(prev, next));
      });

      const allReady = fontsReadyRef.current && sceneReadyRef.current && healthStatusRef.current !== 'pending';
      if ((allReady && elapsed >= MIN_DURATION_MS) || elapsed >= MAX_DURATION_MS) {
        finishIntro();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.clearTimeout(abortTimer);
      controller?.abort();
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alreadySeen]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading MedLedger"
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-[#F5F1E8] px-6 transition-all duration-500 ease-out dark:bg-[#111E17] ${
        fading ? 'pointer-events-none scale-[1.02] opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle ambient moss + sage + warm-peach depth light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(48% 48% at 50% 42%, rgba(220, 232, 220, 0.72) 0%, rgba(244, 220, 199, 0.26) 52%, transparent 80%)',
        }}
      />

      {/* Skip control (never blocks impatient users) */}
      <button
        type="button"
        onClick={finishIntro}
        className="absolute right-6 top-6 z-10 rounded-full border border-[#344B3D]/18 bg-white/60 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#344B3D] backdrop-blur-sm transition hover:bg-white dark:border-[#DCE8DC]/20 dark:bg-[#1E3127]/70 dark:text-[#F5F1E8]"
      >
        Skip
      </button>

      <div className="relative z-10 flex max-w-md flex-col items-center text-center">
        {/* Logo surrounded by gentle orbiting biological halo particles */}
        <div className="relative flex h-28 w-28 items-center justify-center">
          <span
            aria-hidden="true"
            className="ml-intro-halo absolute inset-0 rounded-full border border-[#344B3D]/18 bg-[#DCE8DC]/35 dark:border-[#DCE8DC]/20 dark:bg-[#344B3D]/30"
          />
          <span
            aria-hidden="true"
            className="ml-intro-orbit absolute -inset-3 rounded-full border border-dashed border-[#344B3D]/22 dark:border-[#F4DCC7]/25"
          >
            <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#344B3D] shadow-[0_0_12px_rgba(52,75,61,0.6)] dark:bg-[#F4DCC7]" />
            <span className="absolute bottom-2 right-1 h-1.5 w-1.5 rounded-full bg-[#C27848]/80 shadow-[0_0_10px_rgba(244,220,199,0.9)]" />
          </span>
          <span
            aria-hidden="true"
            className="ml-intro-orbit-rev absolute -inset-6 rounded-full border border-[#344B3D]/10 dark:border-[#DCE8DC]/12"
          >
            <span className="absolute left-0 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[#567562]/80" />
          </span>
          <img
            src={mossIcon}
            alt="MedLedger Logo"
            className="relative h-16 w-16 rounded-2xl shadow-[0_14px_34px_-12px_rgba(52,75,61,0.42)]"
          />
        </div>

        {/* Minimal Editorial Title */}
        <div className="mt-7 font-display text-2xl font-extrabold tracking-[0.26em] text-[#344B3D] sm:text-3xl dark:text-[#F5F1E8]">
          MEDLEDGER
        </div>
        <p className="mt-2.5 text-sm font-medium tracking-wide text-[#4D6355] dark:text-[#DCE8DC]">
          {stageText}
        </p>

        {/* Sophisticated Traveling ECG Waveform with Integrated Percentage & Moss-Green Progress */}
        <div className="relative mt-6 w-72 sm:w-96">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold tracking-[0.16em] text-[#344B3D] dark:text-[#F4DCC7]">
            <span className="uppercase opacity-70">Initializing</span>
            <span data-testid="intro-progress-pct" className="tabular-nums">
              {Math.round(progress * 100)}%
            </span>
          </div>
          <svg
            viewBox="0 0 480 92"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-auto w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ml-intro-ecg-active" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#344B3D" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#344B3D" stopOpacity="1" />
                <stop offset="100%" stopColor="#C8875A" stopOpacity="0.95" />
              </linearGradient>
              <clipPath id="ml-intro-ecg-progress">
                <rect x="0" y="0" width={Math.max(24, progress * 480)} height="92" />
              </clipPath>
            </defs>

            {/* Translucent remaining ECG track */}
            <path
              d={ECG_PATH}
              stroke="#344B3D"
              strokeOpacity="0.14"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="dark:stroke-[#DCE8DC]"
            />

            {/* Illuminated moss-green completed portion */}
            <g clipPath="url(#ml-intro-ecg-progress)">
              <path
                d={ECG_PATH}
                stroke="url(#ml-intro-ecg-active)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: 'drop-shadow(0 0 6px rgba(52,75,61,0.34))' }}
              />
            </g>

            {/* Live traveling pulse head */}
            <path
              d={ECG_PATH}
              stroke="#344B3D"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ml-intro-ecg-travel dark:stroke-[#F4DCC7]"
            />
          </svg>

          {/* Thin progress indicator integrated beneath the ECG baseline */}
          <div className="mx-auto mt-1 h-[2px] w-full overflow-hidden rounded-full bg-[#344B3D]/12 dark:bg-[#DCE8DC]/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#344B3D] via-[#567562] to-[#D99B6B] transition-all duration-300 ease-out"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>

        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5D7264]/85 dark:text-[#C4D7C3]/80">
          One Patient. One Medical Memory. Every Hospital.
        </p>
        {healthNote && (
          <p className="mt-2 max-w-xs text-[11px] font-medium text-[#8C401B] dark:text-[#F4DCC7]">
            {healthNote}
          </p>
        )}
      </div>
    </div>
  );
};
