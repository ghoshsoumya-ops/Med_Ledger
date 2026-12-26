import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';

export const PublicFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="relative overflow-hidden border-t border-[#9B8D7A]/30 bg-gradient-to-br from-[#2F4A3A] via-[#263C2F] to-[#16251C] text-[#EDE5D8]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(50% 60% at 15% 15%, rgba(110, 124, 97, 0.35) 0%, transparent 72%), radial-gradient(46% 52% at 88% 84%, rgba(216, 200, 180, 0.14) 0%, transparent 72%)',
        }}
      />
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <LandingBrandLogo variant="dark" />
            <p className="text-xs font-semibold tracking-wide text-[#D8C8B4]">{t('brand.tagline')}</p>
            <p className="text-xs leading-relaxed text-[#EDE5D8]/80">{t('brand.supporting')}</p>
            <a
              href="https://geniffy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D8C8B4]/30 bg-[#EDE5D8]/10 px-3.5 py-1.5 text-[11px] font-semibold text-[#EDE5D8] backdrop-blur-md transition hover:bg-[#6E7C61]/45"
            >
              <span>Powered by</span>
              <span className="font-extrabold text-[#D8C8B4] underline underline-offset-2">Geniffy</span>
              <ArrowUpRight className="h-3 w-3 opacity-80" />
            </a>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D8C8B4]">
              {t('footer.quickLinks')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#EDE5D8]/80">
              <li><Link to="/" className="transition hover:text-[#D8C8B4]">{t('nav.home')}</Link></li>
              <li><Link to="/about" className="transition hover:text-[#D8C8B4]">About Us</Link></li>
              <li><Link to="/how-it-works" className="transition hover:text-[#D8C8B4]">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/security" className="transition hover:text-[#D8C8B4]">{t('nav.security')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D8C8B4]">
              {t('footer.platform')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#EDE5D8]/80">
              <li><Link to="/login/patient" className="transition hover:text-[#D8C8B4]">{t('nav.patientLogin')}</Link></li>
              <li><Link to="/login/doctor" className="transition hover:text-[#D8C8B4]">{t('nav.doctorLogin')}</Link></li>
              <li><Link to="/register/patient" className="transition hover:text-[#D8C8B4]">{t('nav.getStarted')}</Link></li>
              <li><Link to="/register/doctor" className="transition hover:text-[#D8C8B4]">Doctor Registration</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D8C8B4]">
              {t('footer.team')}
            </h3>
            <div className="rounded-2xl border border-[#D8C8B4]/25 bg-[#EDE5D8]/10 p-4 text-xs backdrop-blur-md">
              <div className="font-bold text-[#F7F3EC]">noKomments!! | Buildathon 2026</div>
              <p className="mt-1.5 leading-relaxed text-[#EDE5D8]/80">
                Patient-controlled medical memory &amp; continuity of care across hospitals.
              </p>
              <Link to="/about" className="mt-3 inline-block font-semibold text-[#D8C8B4] hover:underline">
                About MedLedger →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-[#D8C8B4]/25 pt-6 text-center text-xs text-[#EDE5D8]/80 sm:flex-row sm:text-left">
          <div className="font-medium text-[#EDE5D8]">© 2026 MedLedger. All Rights Reserved.</div>
          <div className="flex flex-col gap-0.5 sm:items-end">
            <span className="font-medium text-[#EDE5D8]">
              Created and Developed by Soumya Ghosh and Priyangsi Dutta.
            </span>
            <span className="text-[11px] font-semibold text-[#D8C8B4]">noKomments!! | Buildathon 2026</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
