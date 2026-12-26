import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FileHeart, Stethoscope, UserPlus } from 'lucide-react';
import { LandingNavbar } from '../../components/layout/LandingNavbar';
import { LandingFooter } from '../../components/layout/LandingFooter';
import { TiltGlassCard } from '../../components/ui/TiltGlassCard';

const GetStartedBackdrop3D = React.lazy(
  () => import('../../components/auth/GetStartedBackdrop3D')
);

/**
 * Clean Get Started page featuring a dedicated atmospheric 3D background composition:
 *   - Left background:  Large translucent liquid-glass 3D DNA double helix.
 *   - Right background: Large translucent jelly-like 3D medical capsule.
 * Old 2D dots, 2D chromosome/helix, orbital rings, and small floating icon-like objects removed completely.
 */
export const GetStartedPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="ml-landing-shell relative flex min-h-screen flex-col overflow-x-clip">
      {/* Rich Champagne-Gold, Ivory, Warm Beige & Olive Sage ambient depth glow behind 3D */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ml-ambient-bubble ml-ambient-bubble--sage" />
        <div className="ml-ambient-bubble ml-ambient-bubble--champagne" />
        <div className="ml-ambient-bubble ml-ambient-bubble--ivory" />
        <div className="ml-ambient-bubble ml-ambient-bubble--gold" />
        <div className="ml-ambient-bubble ml-ambient-bubble--forest" />
      </div>

      {/* Large atmospheric 3D DNA (left) + 3D Capsule (right) strictly behind foreground content */}
      <Suspense fallback={null}>
        <GetStartedBackdrop3D />
      </Suspense>

      <div aria-hidden="true" className="ml-liquid-glass-veil" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-14 sm:px-6 lg:py-20">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#9B8D7A]/45 bg-[#F7F3EC]/85 px-4 py-1.5 text-xs font-semibold text-[#2F4A3A] shadow-sm backdrop-blur-md dark:border-[#9B8D7A]/35 dark:bg-[#1D3025]/90 dark:text-[#D8C8B4]">
              <UserPlus className="h-3.5 w-3.5 text-[#6E7C61] dark:text-[#D8C8B4]" />
              <span>{t('brand.tagline')}</span>
            </span>
            <h1 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#1D3025] sm:text-5xl dark:text-[#EDE5D8]">
              {t('getStarted.prompt')}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-[#494035] dark:text-[#D8C8B4]/90">
              {t('getStarted.subtitle')}
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Link to="/register/patient" className="group block">
              <TiltGlassCard
                maxTilt={7}
                tintGradient="radial-gradient(380px circle at var(--gx,50%) var(--gy,40%), rgba(110,124,97,0.34), rgba(47,74,58,0.14) 50%, transparent 74%)"
                className="ml-cream-to-green-card ml-expand-card flex h-full flex-col justify-between rounded-[2rem] border border-[#6E7C61]/55 bg-gradient-to-br from-[#DCE2D6] via-[#C3CCB8] to-[#EDE5D8] p-8 shadow-[0_18px_42px_-20px_rgba(47,74,58,0.28)] backdrop-blur-xl dark:border-[#6E7C61]/45 dark:from-[#24392C] dark:via-[#1D3025] dark:to-[#16251C]"
              >
                <div>
                  <div className="ml-c2g-badge flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2F4A3A] text-[#D8C8B4] shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <FileHeart className="h-7 w-7" />
                  </div>
                  <div className="ml-c2g-meta mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#47513E] dark:text-[#D8C8B4]">
                    {t('getStarted.patientEyebrow')}
                  </div>
                  <h2 className="ml-c2g-title mt-1 font-display text-2xl font-extrabold text-[#1D3025] dark:text-[#EDE5D8]">
                    {t('getStarted.patientTitle')}
                  </h2>
                  <p className="ml-c2g-body mt-2.5 text-sm leading-relaxed text-[#332C24] dark:text-[#D8C8B4]/90">
                    {t('getStarted.patientDesc')}
                  </p>
                </div>
                <div className="ml-c2g-badge mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F4A3A] to-[#6E7C61] px-5 py-3 text-sm font-bold text-[#EDE5D8] shadow-sm transition group-hover:brightness-105">
                  <span>{t('getStarted.patientCta')}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </TiltGlassCard>
            </Link>

            <Link to="/register/doctor" className="group block">
              <TiltGlassCard
                maxTilt={7}
                tintGradient="radial-gradient(380px circle at var(--gx,50%) var(--gy,40%), rgba(216,200,180,0.48), rgba(155,141,122,0.22) 50%, transparent 74%)"
                className="ml-cream-to-green-card ml-expand-card flex h-full flex-col justify-between rounded-[2rem] border border-[#9B8D7A]/60 bg-gradient-to-br from-[#F7F3EC] via-[#D8C8B4] to-[#C2AE96] p-8 shadow-[0_18px_42px_-20px_rgba(98,87,73,0.3)] backdrop-blur-xl dark:border-[#9B8D7A]/45 dark:from-[#332C24] dark:via-[#26211B] dark:to-[#1D3025]"
              >
                <div>
                  <div className="ml-c2g-badge flex h-14 w-14 items-center justify-center rounded-2xl bg-[#494035] text-[#EDE5D8] shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Stethoscope className="h-7 w-7" />
                  </div>
                  <div className="ml-c2g-meta mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#494035] dark:text-[#D8C8B4]">
                    {t('getStarted.doctorEyebrow')}
                  </div>
                  <h2 className="ml-c2g-title mt-1 font-display text-2xl font-extrabold text-[#1D3025] dark:text-[#EDE5D8]">
                    {t('getStarted.doctorTitle')}
                  </h2>
                  <p className="ml-c2g-body mt-2.5 text-sm leading-relaxed text-[#332C24] dark:text-[#D8C8B4]/90">
                    {t('getStarted.doctorDesc')}
                  </p>
                </div>
                <div className="ml-c2g-badge mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-gradient-to-r from-[#625749] to-[#494035] px-5 py-3 text-sm font-bold text-[#EDE5D8] shadow-sm transition group-hover:brightness-105">
                  <span>{t('getStarted.doctorCta')}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </TiltGlassCard>
            </Link>
          </div>

          <div className="mt-10 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#494035] dark:text-[#D8C8B4]/85">
              {t('getStarted.existingPrompt')}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <Link to="/login/patient" className="ml-nav-chip rounded-xl px-5 py-2.5 text-xs font-semibold text-[#2F4A3A] dark:text-[#EDE5D8]">
                {t('nav.patientLogin')}
              </Link>
              <Link to="/login/doctor" className="ml-nav-chip rounded-xl px-5 py-2.5 text-xs font-semibold text-[#2F4A3A] dark:text-[#EDE5D8]">
                {t('nav.doctorLogin')}
              </Link>
            </div>
          </div>
        </main>

        <LandingFooter />
      </div>
    </div>
  );
};
