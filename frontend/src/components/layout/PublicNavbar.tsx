import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Menu, X } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';
import { LanguageThemeControls } from '../common/LanguageThemeControls';
import { useAuth } from '../../contexts/AuthContext';

export const PublicNavbar: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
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
    { label: t('nav.home'), to: '/', active: isHome },
    { label: t('nav.about'), to: isHome ? '#about' : '/about', isHash: isHome, active: location.pathname === '/about' },
    { label: t('nav.howItWorks'), to: isHome ? '#how-it-works' : '/how-it-works', isHash: isHome, active: location.pathname === '/how-it-works' },
    { label: t('nav.security'), to: isHome ? '#security' : '/security', isHash: isHome, active: location.pathname === '/security' },
  ];

  return (
    <div className="sticky top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8">
      <header
        className={`ml-glass-nav mx-auto max-w-7xl rounded-2xl transition-all duration-300 ${
          scrolled ? 'shadow-elevated' : ''
        }`}
      >
        <div className={`flex items-center justify-between px-4 transition-all duration-300 sm:px-5 ${scrolled ? 'h-14' : 'h-16'}`}>
          <Link to="/" className="shrink-0 transition-transform duration-200 hover:scale-[1.01]">
            <LandingBrandLogo />
          </Link>

          <nav
            aria-label={isBn ? 'মূল নেভিগেশন' : 'Main Navigation'}
            className="hidden items-center gap-1.5 text-sm font-medium text-[#2F4A3A] lg:flex dark:text-[#EDE5D8]"
          >
            {navItems.map((item) => {
              const cls = `rounded-xl px-3.5 py-1.5 transition ${
                item.active
                  ? 'bg-[#2F4A3A] font-semibold text-[#EDE5D8] dark:bg-[#6E7C61] dark:text-[#F7F3EC]'
                  : 'ml-nav-chip hover:text-[#2F4A3A] dark:hover:text-[#EDE5D8]'
              }`;
              return item.isHash ? (
                <a key={item.label} href={item.to} className={cls}>
                  {item.label}
                </a>
              ) : (
                <Link key={item.label} to={item.to} className={cls}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageThemeControls />
            <div className="hidden items-center gap-2 xl:flex">
              {user ? (
                <Link to={dashPath} className="btn-primary py-2 text-xs">
                  {t('nav.dashboard')}
                </Link>
              ) : (
                <>
                  <Link to="/login/patient" className="btn-secondary py-2 text-xs">
                    {t('nav.patientLogin')}
                  </Link>
                  <Link to="/login/doctor" className="btn-accent py-2 text-xs">
                    {t('nav.doctorLogin')}
                  </Link>
                  <Link to="/get-started" className="btn-primary py-2 text-xs">
                    <span>{t('nav.getStarted')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="ml-nav-chip rounded-xl p-2 text-[#2F4A3A] xl:hidden dark:text-[#EDE5D8]"
              aria-label={t('navExtra.toggleMenu')}
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="animate-ml-pop border-t border-[#9B8D7A]/25 px-4 py-4 xl:hidden dark:border-[#9B8D7A]/20">
            <div className="flex flex-col gap-2 text-sm font-medium text-[#2F4A3A] dark:text-[#EDE5D8]">
              {navItems.map((item) =>
                item.isHash ? (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-2 hover:bg-[#DCE2D6]/70 dark:hover:bg-[#1D3025]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-2 hover:bg-[#DCE2D6]/70 dark:hover:bg-[#1D3025]"
                  >
                    {item.label}
                  </Link>
                )
              )}
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {user ? (
                  <Link to={dashPath} onClick={() => setOpen(false)} className="btn-primary text-xs">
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
                    <Link to="/get-started" onClick={() => setOpen(false)} className="btn-primary text-xs">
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
