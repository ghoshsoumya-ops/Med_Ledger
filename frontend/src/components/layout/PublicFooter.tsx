import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../common/BrandLogo';

export const PublicFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-[#1F3F31] bg-[#0C261B] text-[#E6EFE9]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand */}
          <div className="space-y-3">
            <BrandLogo variant="dark" />
            <p className="text-xs font-semibold tracking-wide text-[#5EEAD4]">{t('brand.tagline')}</p>
            <p className="text-xs leading-relaxed text-[#A7C4B5]">{t('brand.supporting')}</p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#FAF9F5]">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#BBD2C5]">
              <li><Link to="/" className="transition hover:text-white">{t('nav.home')}</Link></li>
              <li><Link to="/about" className="transition hover:text-white">{t('nav.about')}</Link></li>
              <li><Link to="/how-it-works" className="transition hover:text-white">{t('nav.howItWorks')}</Link></li>
              <li><a href="/#benefits" className="transition hover:text-white">{t('nav.benefits')}</a></li>
              <li><a href="/#features-gallery" className="transition hover:text-white">Features</a></li>
            </ul>
          </div>

          {/* Column 3: Platform */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#FAF9F5]">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#BBD2C5]">
              <li><Link to="/login/patient" className="transition hover:text-white">{t('nav.patientLogin')}</Link></li>
              <li><Link to="/login/doctor" className="transition hover:text-white">{t('nav.doctorLogin')}</Link></li>
              <li><Link to="/register/patient" className="transition hover:text-white">{t('nav.getStarted')}</Link></li>
              <li><Link to="/security" className="transition hover:text-white">{t('nav.security')}</Link></li>
            </ul>
          </div>

          {/* Column 4: Team & Contact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#FAF9F5]">
              {t('footer.team')}
            </h3>
            <div className="rounded-xl border border-[#1E4736] bg-[#133A2A]/70 p-4 text-xs">
              <div className="font-semibold text-[#FAF9F5]">{t('footer.teamName')}</div>
              <p className="mt-1.5 leading-relaxed text-[#A7C4B5]">
                Patient-centric medical memory &amp; continuity of care across hospitals.
              </p>
              <Link
                to="/about"
                className="mt-3 inline-block font-semibold text-[#E07A5F] hover:underline"
              >
                Explore Project Philosophy →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-[#1E4736] pt-6 text-xs text-[#9AB8A8] sm:flex-row">
          <div>{t('footer.copyright')}</div>
          <div>{t('footer.builtBy')}</div>
        </div>
      </div>
    </footer>
  );
};
