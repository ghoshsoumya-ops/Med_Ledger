import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Menu, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageThemeControls } from '../common/LanguageThemeControls';
import { useAuth } from '../../contexts/AuthContext';

export const PublicNavbar: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dashPath = user?.role === 'doctor' ? '/doctor' : user?.role === 'admin' ? '/admin' : '/patient';
  const isHome = location.pathname === '/';

  const navItems = [
    { label: t('nav.home'), to: '/' },
    { label: t('nav.about'), to: isHome ? '#about' : '/about', isHash: isHome },
    { label: t('nav.howItWorks'), to: isHome ? '#how-it-works' : '/how-it-works', isHash: isHome },
    { label: t('nav.security'), to: isHome ? '#security' : '/security', isHash: isHome },
    { label: t('nav.benefits'), to: isHome ? '#benefits' : '/#benefits', isHash: isHome },
  ];

  return (
    <div className="sticky top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8">
      <header
        className={`mx-auto max-w-7xl rounded-2xl border transition-all duration-300 ${
          scrolled
            ? 'border-[#C8D5CB] bg-[#FAF9F5]/92 shadow-elevated backdrop-blur-md dark:border-[#1F342C] dark:bg-[#0D1A15]/92'
            : 'border-[#D6DFD8]/90 bg-[#FAF9F5]/80 shadow-soft backdrop-blur-md dark:border-[#1F342C] dark:bg-[#0D1A15]/80'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-4 sm:px-5">
          <Link to="/" className="shrink-0 transition-transform duration-200 hover:scale-[1.01]">
            <BrandLogo />
          </Link>

          <nav
            aria-label="Main Navigation"
            className="hidden items-center gap-5 text-sm font-medium text-[#2F3D36] lg:flex dark:text-[#CBE0D5]"
          >
            {navItems.map((item) =>
              item.isHash ? (
                <a
                  key={item.label}
                  href={item.to}
                  className="rounded-lg px-2 py-1 transition hover:bg-[#E5EDE5] hover:text-[#133A2A] dark:hover:bg-[#193027] dark:hover:text-white"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  className="rounded-lg px-2 py-1 transition hover:bg-[#E5EDE5] hover:text-[#133A2A] dark:hover:bg-[#193027] dark:hover:text-white"
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageThemeControls />
            <div className="hidden items-center gap-2 xl:flex">
              {user ? (
                <Link to={dashPath} className="btn-primary py-2">
                  {t('nav.dashboard')}
                </Link>
              ) : (
                <>
                  <Link
                    to="/login/patient"
                    className="rounded-xl border border-[#D6DFD8] bg-white px-3.5 py-2 text-xs font-semibold text-[#133A2A] transition hover:-translate-y-0.5 hover:bg-[#EEF3EE] dark:border-[#1F342C] dark:bg-[#152720] dark:text-[#FAF9F5]"
                  >
                    {t('nav.patientLogin')}
                  </Link>
                  <Link
                    to="/login/doctor"
                    className="rounded-xl border border-[#1F6E65]/30 bg-[#EEF3EE] px-3.5 py-2 text-xs font-semibold text-[#1F6E65] transition hover:-translate-y-0.5 hover:bg-[#E0ECE3] dark:border-[#2DD4BF]/30 dark:bg-[#132922] dark:text-[#5EEAD4]"
                  >
                    {t('nav.doctorLogin')}
                  </Link>
                  <Link
                    to="/register/patient"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#133A2A] to-[#1F6E65] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span>{t('nav.getStarted')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="rounded-xl border border-[#D6DFD8] bg-white p-2 text-[#133A2A] hover:bg-[#EEF3EE] xl:hidden dark:border-[#1F342C] dark:bg-[#152720] dark:text-[#FAF9F5]"
              aria-label="Toggle Navigation"
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="animate-ml-pop border-t border-[#D6DFD8] px-4 py-4 xl:hidden dark:border-[#1F342C]">
            <div className="flex flex-col gap-2.5 text-sm font-medium">
              {navItems.map((item) =>
                item.isHash ? (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-2 py-1.5 hover:bg-[#EEF3EE] dark:hover:bg-[#193027]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-2 py-1.5 hover:bg-[#EEF3EE] dark:hover:bg-[#193027]"
                  >
                    {item.label}
                  </Link>
                )
              )}
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {user ? (
                  <Link to={dashPath} onClick={() => setOpen(false)} className="btn-primary">
                    {t('nav.dashboard')}
                  </Link>
                ) : (
                  <>
                    <Link to="/login/patient" onClick={() => setOpen(false)} className="btn-secondary text-xs">
                      {t('nav.patientLogin')}
                    </Link>
                    <Link to="/login/doctor" onClick={() => setOpen(false)} className="btn-secondary text-xs">
                      {t('nav.doctorLogin')}
                    </Link>
                    <Link to="/register/patient" onClick={() => setOpen(false)} className="btn-primary text-xs">
                      {t('nav.getStarted')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
