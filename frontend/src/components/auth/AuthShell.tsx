import React, { useEffect, useRef } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { LandingNavbar } from '../layout/LandingNavbar';
import { LandingFooter } from '../layout/LandingFooter';
import { AuthHealthcareIllustration } from '../illustrations/MedIllustrations';
import { MedicalFallbackVisual } from '../landing3d/MedicalFallbackVisual';

interface AuthShellProps {
  badgeText?: string;
  headline: string;
  subtext: string;
  bullets?: string[];
  children: React.ReactNode;
}

/**
 * Shared warm ivory / sage / moss / very-light-orange glassmorphic two-column shell
 * for Get Started, Registration, Login, and OAuth Callback screens.
 * Includes subtle pointer-following ambient glow (disabled on touch devices & reduced motion).
 */
export const AuthShell: React.FC<AuthShellProps> = ({
  badgeText = 'One Patient. One Medical Memory. Every Hospital.',
  headline,
  subtext,
  bullets = [
    'Patient-isolated medical memory spaces',
    'Verified doctor onboarding with admin approval',
    'Consent-first sharing & Smart Share PDFs',
  ],
  children,
}) => {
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
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ml-ambient-orange-layer absolute -inset-16" />
        <div className="ml-ambient-sage-layer absolute -inset-12" />
        <div className="absolute -right-24 top-1/2 h-[640px] w-[640px] -translate-y-1/2 opacity-[0.22] blur-[1px]">
          <MedicalFallbackVisual />
        </div>
        <div className="ml-pointer-glow absolute inset-0" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="ml-glass-hero grid w-full overflow-hidden rounded-[2rem] lg:grid-cols-12">
            {/* Left Branding & Healthcare Visual Panel */}
            <div className="hidden flex-col justify-between bg-gradient-to-br from-[#233C2F] via-[#2F4F3E] to-[#3B624D] p-8 text-[#FAF8F3] lg:col-span-5 lg:flex xl:p-10">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-[#FBE6D4]/15 px-3 py-1 text-[11px] font-semibold text-[#FBE6D4]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{badgeText}</span>
                </div>
                <h2 className="mt-5 text-2xl font-extrabold leading-snug tracking-tight">
                  {headline}
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-[#DCE7DB]">{subtext}</p>
              </div>

              <div className="my-5 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <AuthHealthcareIllustration className="w-full" />
              </div>

              <ul className="space-y-2 text-xs text-[#EBF1EA]">
                {bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F5CCA8]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right Auth / Registration Card */}
            <div className="flex flex-col justify-center bg-[#FAF8F3]/85 p-6 sm:p-8 lg:col-span-7 xl:p-10 dark:bg-[#14221B]/85">
              {children}
            </div>
          </div>
        </main>

        <LandingFooter />
      </div>
    </div>
  );
};
