import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LandingBrandLogo } from '../common/LandingBrandLogo';

/**
 * Deep moss-green footer with warm ivory typography, subtle light-peach accent,
 * and verified creator/team attribution for the MedLedger landing page.
 */
export const LandingFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="relative overflow-hidden border-t border-moss-700/60 bg-gradient-to-b from-[#1E3126] to-[#16251C] text-ivory">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(2px 2px at 14% 26%, rgba(244,220,199,0.55), transparent), radial-gradient(2px 2px at 42% 68%, rgba(220,232,220,0.45), transparent), radial-gradient(2px 2px at 78% 22%, rgba(244,220,199,0.42), transparent), radial-gradient(1.5px 1.5px at 88% 74%, rgba(220,232,220,0.5), transparent)',
        }}
      />
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <LandingBrandLogo variant="dark" />
            <p className="text-xs font-semibold tracking-wide text-peach-200">{t('brand.tagline')}</p>
            <p className="text-xs leading-relaxed text-sage-200/80">{t('brand.supporting')}</p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-ivory">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-sage-200/85">
              <li>
                <a href="#hero-top" className="transition hover:text-peach-200">
                  {t('nav.home')}
                </a>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-peach-200">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="transition hover:text-peach-200">
                  {t('nav.howItWorks')}
                </Link>
              </li>
              <li>
                <Link to="/security" className="transition hover:text-peach-200">
                  {t('nav.security')}
                </Link>
              </li>
              <li>
                <a href="#benefits" className="transition hover:text-peach-200">
                  {t('nav.benefits')}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-ivory">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-sage-200/85">
              <li>
                <Link to="/login/patient" className="transition hover:text-peach-200">
                  {t('nav.patientLogin')}
                </Link>
              </li>
              <li>
                <Link to="/login/doctor" className="transition hover:text-peach-200">
                  {t('nav.doctorLogin')}
                </Link>
              </li>
              <li>
                <Link to="/register/patient" className="transition hover:text-peach-200">
                  {t('nav.getStarted')}
                </Link>
              </li>
              <li>
                <Link to="/register/doctor" className="transition hover:text-peach-200">
                  Doctor Registration
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-ivory">
              {t('footer.team')}
            </h3>
            <div className="mt-4 rounded-2xl border border-sage-300/20 bg-moss-800/80 p-4 text-xs">
              <div className="font-bold text-ivory">noKomments!! | Buildathon 2026</div>
              <p className="mt-1.5 leading-relaxed text-sage-200/85">
                Designed around patient-owned medical continuity across rural clinics and referral hospitals.
              </p>
              <Link
                to="/security"
                className="mt-3 inline-block font-semibold text-peach-200 hover:underline"
              >
                Privacy &amp; Consent Model →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-moss-700/70 pt-6 text-center text-xs text-sage-200/80 sm:flex-row sm:text-left">
          <div className="font-medium text-ivory">© 2026 MedLedger. All Rights Reserved.</div>
          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="font-medium text-ivory-50">
              Created and Developed by Soumya Ghosh and Priyangsi Dutta.
            </span>
            <span className="text-[11px] font-medium text-peach-200">
              noKomments!! | Buildathon 2026
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
