import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../common/BrandLogo';

export const PublicFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-slate-800/80 bg-[#0B1F33] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand */}
          <div className="space-y-3">
            <BrandLogo variant="dark" />
            <p className="text-xs font-semibold tracking-wide text-[#5EEAD4]">{t('brand.tagline')}</p>
            <p className="text-xs leading-relaxed text-slate-400">{t('brand.supporting')}</p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
              <li><Link to="/" className="transition hover:text-[#5EEAD4]">{t('nav.home')}</Link></li>
              <li><Link to="/about" className="transition hover:text-[#5EEAD4]">About Us</Link></li>
              <li><Link to="/how-it-works" className="transition hover:text-[#5EEAD4]">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/security" className="transition hover:text-[#5EEAD4]">{t('nav.security')}</Link></li>
            </ul>
          </div>

          {/* Column 3: Platform */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
              <li><Link to="/login/patient" className="transition hover:text-[#5EEAD4]">{t('nav.patientLogin')}</Link></li>
              <li><Link to="/login/doctor" className="transition hover:text-[#5EEAD4]">{t('nav.doctorLogin')}</Link></li>
              <li><Link to="/register/patient" className="transition hover:text-[#5EEAD4]">{t('nav.getStarted')}</Link></li>
              <li><Link to="/register/doctor" className="transition hover:text-[#5EEAD4]">Doctor Registration</Link></li>
            </ul>
          </div>

          {/* Column 4: Team */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t('footer.team')}
            </h3>
            <div className="rounded-2xl border border-slate-700/70 bg-[#102A43]/80 p-4 text-xs">
              <div className="font-bold text-white">noKomments!! | Buildathon 2026</div>
              <p className="mt-1.5 leading-relaxed text-slate-300">
                Patient-controlled medical memory &amp; continuity of care across hospitals.
              </p>
              <Link
                to="/about"
                className="mt-3 inline-block font-semibold text-[#5EEAD4] hover:underline"
              >
                About MedLedger →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-slate-800 pt-6 text-center text-xs text-slate-400 sm:flex-row sm:text-left">
          <div className="font-medium text-slate-300">© 2026 MedLedger. All Rights Reserved.</div>
          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="font-medium text-slate-200">
              Created and Developed by Soumya Ghosh and Priyangsi Dutta.
            </span>
            <span className="text-[11px] text-[#5EEAD4]">noKomments!! | Buildathon 2026</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
