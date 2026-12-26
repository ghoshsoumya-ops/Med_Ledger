import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { LandingNavbar } from '../layout/LandingNavbar';
import { LandingFooter } from '../layout/LandingFooter';

const GetStartedBackdrop3D = lazy(() => import('./GetStartedBackdrop3D'));
const AuthCardMini3D = lazy(() => import('./AuthCardMini3D'));

interface AuthShellProps {
  badgeText?: string;
  headline: string;
  subtext: string;
  bullets?: string[];
  variant?: 'patient' | 'doctor' | 'admin' | 'onboarding';
  sceneVariant?: string;
  children: React.ReactNode;
}

/**
 * Shared authentication shell matching the exact Get Started page atmosphere:
 *   - Left background:  Large translucent liquid-glass 3D DNA double helix.
 *   - Right background: Large translucent jelly-like 3D medical capsule.
 *   - Ambient bubbles:  Soft GPU-friendly multi-stop champagne, ivory & sage lighting.
 * Zero 2D dots, chromosomes, orbital rings, or extra competing WebGL canvases.
 */
export const AuthShell: React.FC<AuthShellProps> = ({
  badgeText,
  headline,
  subtext,
  bullets,
  variant,
  children,
}) => {
  const { t } = useTranslation();
  const resolvedBadge = badgeText ?? t('brand.tagline');
  const resolvedBullets = bullets ?? [
    t('authExtra.bulletIsolated'),
    t('authExtra.bulletVerified'),
    t('authExtra.bulletConsent'),
  ];
  const showMini3D = variant === 'patient' || variant === 'doctor';
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = shellRef.current;
    if (!el || typeof window === 'undefined') return;
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (isCoarse || reduce) return;

    let raf = 0;
    let tx = 58;
    let ty = 38;
    const handleMove = (e: MouseEvent) => {
      tx = (e.clientX / window.innerWidth) * 100;
      ty = (e.clientY / window.innerHeight) * 100;
      if (!raf) {
        raf = requestAnimationFrame(() => {
          el.style.setProperty('--ml-mx', `${tx.toFixed(1)}%`);
          el.style.setProperty('--ml-my', `${ty.toFixed(1)}%`);
          raf = 0;
        });
      }
    };
    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={shellRef} className="ml-landing-shell relative flex min-h-screen flex-col overflow-x-clip">
      {/* Same GPU-friendly champagne, ivory & sage ambient glow layer as Get Started */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ml-ambient-bubble ml-ambient-bubble--sage" />
        <div className="ml-ambient-bubble ml-ambient-bubble--champagne" />
        <div className="ml-ambient-bubble ml-ambient-bubble--ivory" />
        <div className="ml-ambient-bubble ml-ambient-bubble--gold" />
        <div className="ml-ambient-bubble ml-ambient-bubble--forest" />
        <div className="ml-pointer-glow absolute inset-0" />
      </div>

      {/* Exact shared atmospheric 3D DNA (left) + 3D Capsule (right) */}
      <Suspense fallback={null}>
        <GetStartedBackdrop3D />
      </Suspense>

      <div aria-hidden="true" className="ml-liquid-glass-veil" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="ml-glass-hero grid w-full overflow-hidden rounded-[2rem] lg:grid-cols-12">
            {/* Left Identity Panel (clean translucent Forest/Olive glass so large DNA frames the left side) */}
            <div className="hidden flex-col justify-between bg-gradient-to-br from-[#1D3025]/90 via-[#2F4A3A]/85 to-[#6E7C61]/80 p-7 text-[#EDE5D8] backdrop-blur-md lg:col-span-5 lg:flex xl:p-9">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D8C8B4]/35 bg-[#EDE5D8]/15 px-3 py-1 text-[11px] font-semibold text-[#D8C8B4]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{resolvedBadge}</span>
                </div>
                <h2 className="mt-5 font-display text-2xl font-bold leading-snug tracking-tight text-[#F7F3EC]">
                  {headline}
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-[#D8C8B4]">{subtext}</p>
              </div>

              {/* Compact 3D medical illustration strictly inside the foreground card's left column */}
              {showMini3D && (
                <Suspense fallback={<div className="my-4 h-[210px] w-full" aria-hidden="true" />}>
                  <AuthCardMini3D kind={variant} />
                </Suspense>
              )}

              <ul className="mt-4 space-y-2.5 text-xs text-[#EDE5D8]/95">
                {resolvedBullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D8C8B4]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right Auth / Registration Card (opaque-enough frosted glass for crisp legibility) */}
            <div className="flex flex-col justify-center bg-[#EDE5D8]/90 p-6 backdrop-blur-xl sm:p-8 lg:col-span-7 xl:p-10 dark:bg-[#111D16]/90">
              {children}
            </div>
          </div>
        </main>

        <LandingFooter />
      </div>
    </div>
  );
};
