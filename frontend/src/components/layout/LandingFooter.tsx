import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Globe, HeartPulse, ShieldCheck } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';

/**
 * Rich, colourful yet restrained footer anchored in Forest Moss (#344B3D),
 * layered with Deep Teal (#167C78), Soft Eucalyptus (#BFDCD0), Mist Blue (#C9DAF0),
 * Soft Terracotta (#F0C5A9), Champagne Gold (#E7CF83), and crisp Warm Ivory (#F6F3EB) typography.
 */
export const LandingFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="relative overflow-hidden border-t border-[#E7CF83]/25 bg-gradient-to-br from-[#344B3D] via-[#167C78] to-[#1D3230] text-[#F6F3EB]">
      {/* Multi-layered palette horizon waves */}
      <div aria-hidden="true" className="ml-footer-waves pointer-events-none absolute inset-0 opacity-75" />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full opacity-90"
      >
        <defs>
          <linearGradient id="ml-ft-w1" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F0C5A9" stopOpacity="0.34" />
            <stop offset="50%" stopColor="#E7CF83" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#C9DAF0" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id="ml-ft-w2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1B3A38" stopOpacity="0.78" />
            <stop offset="55%" stopColor="#167C78" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#29343B" stopOpacity="0.88" />
          </linearGradient>
        </defs>
        <path
          d="M0,120 C240,42 520,170 820,104 C1090,46 1280,148 1440,86 L1440,220 L0,220 Z"
          fill="url(#ml-ft-w1)"
        />
        <path
          d="M0,164 C300,108 580,198 890,138 C1150,88 1300,158 1440,120 L1440,220 L0,220 Z"
          fill="url(#ml-ft-w2)"
        />
      </svg>

      {/* Subtle decorative floating particles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-55"
        style={{
          backgroundImage:
            'radial-gradient(2.2px 2.2px at 12% 24%, #E7CF83, transparent), radial-gradient(2px 2px at 34% 72%, #C9DAF0, transparent), radial-gradient(2.4px 2.4px at 66% 18%, #F0C5A9, transparent), radial-gradient(1.8px 1.8px at 84% 58%, #BFDCD0, transparent), radial-gradient(2px 2px at 92% 28%, #E7CF83, transparent)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <LandingBrandLogo variant="dark" />
            <p className="text-xs font-bold tracking-wide text-[#E7CF83]">
              {t('brand.tagline')}
            </p>
            <p className="text-xs leading-relaxed text-[#BFDCD0]/90">
              {t('brand.supporting')}
            </p>

            {/* Verified Powered by Geniffy link */}
            <a
              href="https://geniffy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7CF83]/40 bg-[#1B3A38]/75 px-3.5 py-1.5 text-[11px] font-semibold text-[#F6F3EB] shadow-sm backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[#E7CF83] hover:bg-[#167C78]"
            >
              <span>Powered by</span>
              <span className="font-extrabold text-[#E7CF83] underline decoration-[#E7CF83]/60 underline-offset-2">
                Geniffy
              </span>
              <ArrowUpRight className="h-3 w-3 text-[#F0C5A9]" />
            </a>

            <div className="flex items-center gap-2 pt-1">
              {[
                { label: 'Bilingual', icon: <Globe className="h-3.5 w-3.5" /> },
                { label: 'Consent First', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
                { label: 'Continuity', icon: <HeartPulse className="h-3.5 w-3.5" /> },
              ].map((b) => (
                <span
                  key={b.label}
                  title={b.label}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#C9DAF0]/25 bg-[#F6F3EB]/10 text-[#C9DAF0] backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-[#E7CF83]/25 hover:text-[#E7CF83]"
                >
                  {b.icon}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#E7CF83]">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs font-medium text-[#BFDCD0]/90">
              <li><a href="#hero-top" className="inline-block transition hover:translate-x-1 hover:text-[#F0C5A9]">{t('nav.home')}</a></li>
              <li><Link to="/about" className="inline-block transition hover:translate-x-1 hover:text-[#F0C5A9]">About Us</Link></li>
              <li><Link to="/how-it-works" className="inline-block transition hover:translate-x-1 hover:text-[#F0C5A9]">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/security" className="inline-block transition hover:translate-x-1 hover:text-[#F0C5A9]">{t('nav.security')}</Link></li>
              <li><a href="#benefits" className="inline-block transition hover:translate-x-1 hover:text-[#F0C5A9]">{t('nav.benefits')}</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#C9DAF0]">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs font-medium text-[#BFDCD0]/90">
              <li><Link to="/login/patient" className="inline-block transition hover:translate-x-1 hover:text-[#E7CF83]">{t('nav.patientLogin')}</Link></li>
              <li><Link to="/login/doctor" className="inline-block transition hover:translate-x-1 hover:text-[#E7CF83]">{t('nav.doctorLogin')}</Link></li>
              <li><Link to="/get-started" className="inline-block transition hover:translate-x-1 hover:text-[#E7CF83]">{t('nav.getStarted')}</Link></li>
              <li><Link to="/register/doctor" className="inline-block transition hover:translate-x-1 hover:text-[#E7CF83]">Doctor Registration</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#F0C5A9]">
              {t('footer.team')}
            </h3>
            <div className="mt-4 rounded-2xl border border-[#C9DAF0]/22 bg-[#F6F3EB]/10 p-5 text-xs shadow-lg backdrop-blur-md">
              <div className="font-display text-sm font-bold text-[#F6F3EB]">
                noKomments!! | Buildathon 2026
              </div>
              <p className="mt-1.5 leading-relaxed text-[#BFDCD0]/90">
                Built around patient-owned medical continuity connecting district clinics, labs, and referral hospitals.
              </p>
              <Link
                to="/security"
                className="mt-3 inline-flex items-center gap-1 font-semibold text-[#E7CF83] hover:underline"
              >
                Privacy &amp; Consent Model →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-2 border-t border-[#F6F3EB]/20 pt-6 text-center text-xs sm:flex-row sm:text-left">
          <div className="font-semibold text-[#F6F3EB]">
            © 2026 MedLedger. All Rights Reserved.
          </div>
          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="font-medium text-[#F6F3EB]">
              Created and Developed by Soumya Ghosh and Priyangsi Dutta.
            </span>
            <span className="text-[11px] font-semibold text-[#E7CF83]">
              noKomments!! | Buildathon 2026
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
