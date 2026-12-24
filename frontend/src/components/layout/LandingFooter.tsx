import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';

/**
 * Editorial multi-layer footer inspired by warm grainy horizon landscapes,
 * strictly styled in MedLedger's deep moss, sage, ivory, and soft-peach palette.
 * Includes verified hyperlink to official Geniffy site (https://geniffy.com) and
 * preserves creator/team attribution.
 */
export const LandingFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="relative overflow-hidden border-t border-moss-700/20 bg-gradient-to-b from-[#F5F1E8] via-[#E9EFE7] to-[#1A2E23] text-moss-900 dark:border-sage-200/15 dark:from-[#122019] dark:via-[#17281F] dark:to-[#0D1812] dark:text-ivory">
      {/* Layered Organic Horizon Waves (Reference 5 adapted to MedLedger palette) */}
      <div aria-hidden="true" className="ml-footer-waves pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-90" />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full"
      >
        <defs>
          <linearGradient id="ml-wave-1" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#EBC9AC" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#DCE8DC" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#567562" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="ml-wave-2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3D5C4A" stopOpacity="0.72" />
            <stop offset="55%" stopColor="#344B3D" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#25382D" stopOpacity="0.96" />
          </linearGradient>
        </defs>
        <path
          d="M0,130 C240,55 480,175 760,115 C1040,55 1260,150 1440,95 L1440,240 L0,240 Z"
          fill="url(#ml-wave-1)"
        />
        <path
          d="M0,172 C290,115 560,205 860,145 C1130,90 1290,165 1440,128 L1440,240 L0,240 Z"
          fill="url(#ml-wave-2)"
        />
      </svg>

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3.5">
            <LandingBrandLogo />
            <p className="text-xs font-bold tracking-wide text-moss-700 dark:text-peach-100">
              {t('brand.tagline')}
            </p>
            <p className="text-xs leading-relaxed text-moss-800/80 dark:text-sage-200/85">
              {t('brand.supporting')}
            </p>
            <a
              href="https://geniffy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-moss-700/18 bg-white/75 px-3.5 py-1.5 text-[11px] font-semibold text-moss-800 shadow-sm backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-moss-700/40 hover:bg-white dark:border-sage-200/20 dark:bg-moss-900/70 dark:text-ivory"
            >
              <span>Powered by</span>
              <span className="font-extrabold text-moss-700 underline decoration-moss-600/50 underline-offset-2 dark:text-peach-100">
                Geniffy
              </span>
              <ArrowUpRight className="h-3 w-3 opacity-75" />
            </a>
          </div>

          <div>
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.18em] text-moss-900 dark:text-ivory">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs font-medium text-moss-800/85 dark:text-sage-200/85">
              <li><a href="#hero-top" className="transition hover:translate-x-0.5 hover:text-moss-900 dark:hover:text-peach-100 inline-block">{t('nav.home')}</a></li>
              <li><Link to="/about" className="transition hover:translate-x-0.5 hover:text-moss-900 dark:hover:text-peach-100 inline-block">About Us</Link></li>
              <li><Link to="/how-it-works" className="transition hover:translate-x-0.5 hover:text-moss-900 dark:hover:text-peach-100 inline-block">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/security" className="transition hover:translate-x-0.5 hover:text-moss-900 dark:hover:text-peach-100 inline-block">{t('nav.security')}</Link></li>
              <li><a href="#benefits" className="transition hover:translate-x-0.5 hover:text-moss-900 dark:hover:text-peach-100 inline-block">{t('nav.benefits')}</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.18em] text-moss-900 dark:text-ivory">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs font-medium text-moss-800/85 dark:text-sage-200/85">
              <li><Link to="/login/patient" className="transition hover:text-moss-900 dark:hover:text-peach-100">{t('nav.patientLogin')}</Link></li>
              <li><Link to="/login/doctor" className="transition hover:text-moss-900 dark:hover:text-peach-100">{t('nav.doctorLogin')}</Link></li>
              <li><Link to="/get-started" className="transition hover:text-moss-900 dark:hover:text-peach-100">{t('nav.getStarted')}</Link></li>
              <li><Link to="/register/doctor" className="transition hover:text-moss-900 dark:hover:text-peach-100">Doctor Registration</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.18em] text-moss-900 dark:text-ivory">
              {t('footer.team')}
            </h3>
            <div className="ml-editorial-glass mt-4 rounded-2xl p-4 text-xs">
              <div className="font-display font-bold text-moss-900 dark:text-ivory">
                noKomments!! | Buildathon 2026
              </div>
              <p className="mt-1.5 leading-relaxed text-moss-800/80 dark:text-sage-200/85">
                Designed around patient-owned medical continuity across rural clinics and referral hospitals.
              </p>
              <Link
                to="/security"
                className="mt-3 inline-block font-semibold text-moss-700 hover:underline dark:text-peach-100"
              >
                Privacy &amp; Consent Model →
              </Link>
            </div>
          </div>
        </div>

        {/* Deep Moss Attribution Bar over the layered horizon */}
        <div className="mt-16 flex flex-col items-center justify-between gap-2 border-t border-ivory/25 pt-6 text-center text-xs text-ivory sm:flex-row sm:text-left">
          <div className="font-semibold text-ivory drop-shadow-sm">
            © 2026 MedLedger. All Rights Reserved.
          </div>
          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="font-medium text-ivory drop-shadow-sm">
              Created and Developed by Soumya Ghosh and Priyangsi Dutta.
            </span>
            <span className="text-[11px] font-semibold text-peach-100 drop-shadow-sm">
              noKomments!! | Buildathon 2026
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
