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
    { label: t('nav.home'), to: '/', active: isHome },
    { label: t('nav.about'), to: isHome ? '#about' : '/about', isHash: isHome, active: location.pathname === '/about' },
    { label: t('nav.howItWorks'), to: isHome ? '#how-it-works' : '/how-it-works', isHash: isHome, active: location.pathname === '/how-it-works' },
    { label: t('nav.security'), to: isHome ? '#security' : '/security', isHash: isHome, active: location.pathname === '/security' },
  ];

  return (
    <div className="sticky top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8">
      <header
        className={`mx-auto max-w-7xl rounded-2xl border transition-all duration-300 ${
          scrolled
            ? 'border-slate-200/95 bg-white/92 shadow-elevated backdrop-blur-md dark:border-[#2C433F] dark:bg-[#152220]/92'
            : 'border-slate-200/75 bg-white/80 shadow-soft backdrop-blur-md dark:border-[#2C433F]/80 dark:bg-[#152220]/80'
        }`}
      >
        <div className={`flex items-center justify-between px-4 transition-all duration-300 sm:px-5 ${scrolled ? 'h-14' : 'h-16'}`}>
          <Link to="/" className="shrink-0 transition-transform duration-200 hover:scale-[1.01]">
            <BrandLogo />
          </Link>

          <nav
            aria-label="Main Navigation"
            className="hidden items-center gap-1.5 text-sm font-medium text-slate-600 lg:flex dark:text-slate-300"
          >
            {navItems.map((item) => {
              const cls = `rounded-xl px-3 py-1.5 transition ${
                item.active
                  ? 'bg-[#C9DAF0] font-semibold text-[#167C78] dark:bg-[#1D302D] dark:text-[#C9DAF0]'
                  : 'hover:bg-slate-100 hover:text-[#344B3D] dark:hover:bg-[#1D302D] dark:hover:text-white'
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
                  <Link
                    to="/login/patient"
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#344B3D] transition hover:-translate-y-0.5 hover:border-[#A8C5E8] hover:bg-[#C9DAF0] dark:border-[#2C433F] dark:bg-[#1D302D] dark:text-slate-100"
                  >
                    {t('nav.patientLogin')}
                  </Link>
                  <Link
                    to="/login/doctor"
                    className="rounded-xl border border-[#167C78]/30 bg-[#BFDCD0] px-3.5 py-2 text-xs font-semibold text-[#105E5B] transition hover:-translate-y-0.5 hover:bg-[#CCFBF1]/70 dark:border-[#E7CF83]/30 dark:bg-[#0D2627] dark:text-[#E7CF83]"
                  >
                    {t('nav.doctorLogin')}
                  </Link>
                  <Link to="/register/patient" className="btn-primary py-2 text-xs">
                    <span>{t('nav.getStarted')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="rounded-xl border border-slate-200 bg-white p-2 text-[#344B3D] hover:bg-[#C9DAF0] xl:hidden dark:border-[#2C433F] dark:bg-[#1D302D] dark:text-white"
              aria-label="Toggle Navigation"
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="animate-ml-pop border-t border-slate-200 px-4 py-4 xl:hidden dark:border-[#2C433F]">
            <div className="flex flex-col gap-2 text-sm font-medium">
              {navItems.map((item) =>
                item.isHash ? (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-2 hover:bg-[#C9DAF0] dark:hover:bg-[#1D302D]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-2 hover:bg-[#C9DAF0] dark:hover:bg-[#1D302D]"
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
