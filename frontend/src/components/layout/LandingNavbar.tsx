import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Menu, X } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';
import { LanguageThemeControls } from '../common/LanguageThemeControls';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Floating translucent glassmorphic navigation bar tailored specifically
 * to the MedLedger landing page (warm ivory, soft sage, moss green & cream accents).
 */
export const LandingNavbar: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dashPath = user?.role === 'doctor' ? '/doctor' : user?.role === 'admin' ? '/admin' : '/patient';

  const navItems = [
    { label: t('nav.home'), href: '#hero-top' },
    { label: t('nav.about'), href: '#about' },
    { label: t('nav.howItWorks'), href: '#how-it-works' },
    { label: t('nav.benefits'), href: '#benefits' },
    { label: t('nav.security'), href: '#security' },
  ];

  return (
    <div className="sticky top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8">
      <header
        className={`mx-auto max-w-7xl rounded-2xl transition-all duration-300 ml-glass-nav ${
          scrolled ? 'shadow-moss-soft' : ''
        }`}
      >
        <div
          className={`flex items-center justify-between px-4 transition-all duration-300 sm:px-5 ${
            scrolled ? 'h-14' : 'h-16'
          }`}
        >
          <Link
            to="/"
            className="flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-moss-600 focus-visible:rounded-xl"
          >
            <LandingBrandLogo />
          </Link>

          <nav
            aria-label="Landing Navigation"
            className="hidden items-center gap-1 text-sm font-medium text-moss-800/80 lg:flex dark:text-sage-200"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-xl px-3 py-1.5 transition hover:bg-sage-100/90 hover:text-moss-800 dark:hover:bg-moss-800/70 dark:hover:text-ivory"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageThemeControls />
            <div className="hidden items-center gap-2 xl:flex">
              {user ? (
                <Link to={dashPath} className="ml-btn-moss px-4 py-2 text-xs">
                  <span>{t('nav.dashboard')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login/patient"
                    className="rounded-xl border border-moss-700/15 bg-ivory-50/90 px-3.5 py-2 text-xs font-semibold text-moss-800 transition hover:-translate-y-0.5 hover:border-moss-600/35 hover:bg-sage-100 dark:border-sage-300/20 dark:bg-moss-800 dark:text-ivory"
                  >
                    {t('nav.patientLogin')}
                  </Link>
                  <Link
                    to="/login/doctor"
                    className="rounded-xl border border-peach-200/80 bg-peach-50/90 px-3.5 py-2 text-xs font-semibold text-[#8C401B] transition hover:-translate-y-0.5 hover:bg-peach-100/80 dark:border-peach-200/25 dark:bg-moss-800/90 dark:text-peach-200"
                  >
                    {t('nav.doctorLogin')}
                  </Link>
                  <Link to="/register/patient" className="ml-btn-moss px-4 py-2 text-xs">
                    <span>{t('nav.getStarted')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className="rounded-xl border border-moss-700/15 bg-ivory-50/90 p-2 text-moss-800 hover:bg-sage-100 xl:hidden dark:border-sage-300/20 dark:bg-moss-800 dark:text-ivory"
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="animate-ml-pop border-t border-moss-700/10 px-4 py-4 xl:hidden dark:border-sage-300/15">
            <div className="flex flex-col gap-1.5 text-sm font-medium text-moss-800 dark:text-ivory">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2 hover:bg-sage-100/90 dark:hover:bg-moss-800"
                >
                  {item.label}
                </a>
              ))}

              <div className="mt-2 grid grid-cols-1 gap-2 pt-2 border-t border-moss-700/10 sm:grid-cols-3 dark:border-sage-300/15">
                {user ? (
                  <Link
                    to={dashPath}
                    onClick={() => setOpen(false)}
                    className="ml-btn-moss px-4 py-2.5 text-xs sm:col-span-3"
                  >
                    {t('nav.dashboard')}
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login/patient"
                      onClick={() => setOpen(false)}
                      className="ml-btn-cream px-4 py-2.5 text-xs"
                    >
                      {t('nav.patientLogin')}
                    </Link>
                    <Link
                      to="/login/doctor"
                      onClick={() => setOpen(false)}
                      className="ml-btn-cream px-4 py-2.5 text-xs"
                    >
                      {t('nav.doctorLogin')}
                    </Link>
                    <Link
                      to="/register/patient"
                      onClick={() => setOpen(false)}
                      className="ml-btn-moss px-4 py-2.5 text-xs"
                    >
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
