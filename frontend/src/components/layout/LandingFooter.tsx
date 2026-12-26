import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';

/**
 * Rich Forest Green & Olive Sage botanical footer with layered horizon waves,
 * Warm Beige & Linen Cream typography, glassmorphic cards, Geniffy attribution
 * hyperlink (https://geniffy.com), and exact Buildathon team credits.
 */
export const LandingFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="relative overflow-hidden border-t border-[#9B8D7A]/35 bg-gradient-to-br from-[#2F4A3A] via-[#263C2F] to-[#1A2B21] text-[#EDE5D8]">
      {/* Subtle Ambient Olive Sage & Warm Beige Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(52% 68% at 14% 12%, rgba(110, 124, 97, 0.42) 0%, transparent 72%), radial-gradient(48% 58% at 88% 82%, rgba(216, 200, 180, 0.16) 0%, transparent 72%)',
        }}
      />
      <div aria-hidden="true" className="ml-footer-waves pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-90" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-48 overflow-hidden">
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="ml-wave-drift-1 absolute bottom-0 h-44"
        >
          <defs>
            <linearGradient id="ml-wave-1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9B8D7A" stopOpacity="0.28" />
              <stop offset="45%" stopColor="#6E7C61" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#D8C8B4" stopOpacity="0.24" />
            </linearGradient>
          </defs>
          <path
            d="M0,126 C260,42 500,188 780,108 C1060,36 1280,158 1440,92 L1440,240 L0,240 Z"
            fill="url(#ml-wave-1)"
          />
        </svg>
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="ml-wave-drift-2 absolute bottom-0 h-40"
        >
          <defs>
            <linearGradient id="ml-wave-2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2F4A3A" stopOpacity="0.68" />
              <stop offset="50%" stopColor="#6E7C61" stopOpacity="0.46" />
              <stop offset="100%" stopColor="#1D3025" stopOpacity="0.88" />
            </linearGradient>
          </defs>
          <path
            d="M0,158 C310,96 580,206 880,136 C1140,78 1310,164 1440,118 L1440,240 L0,240 Z"
            fill="url(#ml-wave-2)"
          />
        </svg>
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="ml-wave-drift-3 absolute bottom-0 h-32"
        >
          <defs>
            <linearGradient id="ml-wave-3" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#16251C" stopOpacity="0.82" />
              <stop offset="52%" stopColor="#111D16" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#1D3025" stopOpacity="0.96" />
            </linearGradient>
          </defs>
          <path
            d="M0,184 C240,140 520,218 820,168 C1100,122 1280,188 1440,150 L1440,240 L0,240 Z"
            fill="url(#ml-wave-3)"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3.5">
            <LandingBrandLogo variant="dark" />
            <p className="font-serif text-base font-normal italic tracking-[0.015em] text-[#D8C8B4]">
              {t('brand.tagline')}
            </p>
            <p className="text-xs leading-relaxed text-[#EDE5D8]/80">
              {t('brand.supporting')}
            </p>
            <a
              href="https://geniffy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D8C8B4]/30 bg-[#EDE5D8]/10 px-3.5 py-1.5 text-[11px] font-semibold text-[#EDE5D8] shadow-sm backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[#D8C8B4]/60 hover:bg-[#6E7C61]/45"
            >
              <span>Powered by</span>
              <span className="font-extrabold text-[#D8C8B4] underline decoration-[#D8C8B4]/60 underline-offset-2">
                Geniffy
              </span>
              <ArrowUpRight className="h-3 w-3 opacity-80" />
            </a>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#D8C8B4]">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs font-medium text-[#EDE5D8]/80">
              <li><a href="#hero-top" className="inline-block transition hover:translate-x-0.5 hover:text-[#D8C8B4]">{t('nav.home')}</a></li>
              <li><Link to="/about" className="inline-block transition hover:translate-x-0.5 hover:text-[#D8C8B4]">About Us</Link></li>
              <li><Link to="/how-it-works" className="inline-block transition hover:translate-x-0.5 hover:text-[#D8C8B4]">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/security" className="inline-block transition hover:translate-x-0.5 hover:text-[#D8C8B4]">{t('nav.security')}</Link></li>
              <li><a href="#benefits" className="inline-block transition hover:translate-x-0.5 hover:text-[#D8C8B4]">{t('nav.benefits')}</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#D8C8B4]">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs font-medium text-[#EDE5D8]/80">
              <li><Link to="/login/patient" className="transition hover:text-[#D8C8B4]">{t('nav.patientLogin')}</Link></li>
              <li><Link to="/login/doctor" className="transition hover:text-[#D8C8B4]">{t('nav.doctorLogin')}</Link></li>
              <li><Link to="/get-started" className="transition hover:text-[#D8C8B4]">{t('nav.getStarted')}</Link></li>
              <li><Link to="/register/doctor" className="transition hover:text-[#D8C8B4]">Doctor Registration</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#D8C8B4]">
              {t('footer.team')}
            </h3>
            <div className="mt-4 rounded-2xl border border-[#D8C8B4]/25 bg-gradient-to-br from-[#EDE5D8]/10 to-[#6E7C61]/25 p-4 text-xs backdrop-blur-md">
              <div className="font-display font-bold text-[#F7F3EC]">
                noKomments!! | Buildathon 2026
              </div>
              <p className="mt-1.5 leading-relaxed text-[#EDE5D8]/80">
                Designed around patient-owned medical continuity across rural clinics and referral hospitals.
              </p>
              <Link
                to="/security"
                className="mt-3 inline-block font-semibold text-[#D8C8B4] hover:underline"
              >
                Privacy &amp; Consent Model →
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Attribution Bar */}
        <div className="mt-16 flex flex-col items-center justify-between gap-2 border-t border-[#D8C8B4]/25 pt-6 text-center text-xs text-[#EDE5D8] sm:flex-row sm:text-left">
          <div className="font-semibold text-[#EDE5D8]">
            © 2026 MedLedger. All Rights Reserved.
          </div>
          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="font-medium text-[#EDE5D8]">
              Created and Developed by Soumya Ghosh and Priyangsi Dutta.
            </span>
            <span className="text-[11px] font-semibold text-[#D8C8B4]">
              noKomments!! | Buildathon 2026
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
