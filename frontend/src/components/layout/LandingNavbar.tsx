import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Hospital, Menu, Stethoscope, X } from 'lucide-react';
import { LandingBrandLogo } from '../common/LandingBrandLogo';
import { LanguageThemeControls } from '../common/LanguageThemeControls';
import { MagneticLink } from '../ui/MagneticButton';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Floating 3D glassmorphic navbar with individual mini raised jelly nav chips,
 * Login dropdown (Patient / Doctor), magnetic Get Started CTA, and responsive mobile drawer.
 */
export const LandingNavbar: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loginRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (loginRef.current && !loginRef.current.contains(e.target as Node)) setLoginOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLoginOpen(false);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const dashPath = user?.role === 'doctor' ? '/doctor' : user?.role === 'admin' ? '/admin' : '/patient';

  const navItems = [
    { label: t('nav.home'), href: '#hero-top' },
    { label: t('navExtra.nexaAi'), href: '#nexa-showcase' },
    { label: t('navExtra.features'), href: '#features-gallery' },
    { label: t('nav.about'), href: '#about' },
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
            className="hidden items-center gap-2 text-xs font-semibold text-moss-800 lg:flex dark:text-ivory"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="ml-nav-chip rounded-xl px-3.5 py-2"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageThemeControls />
            <div className="hidden items-center gap-2 xl:flex">
              {user ? (
                <MagneticLink to={dashPath} className="ml-btn-moss rounded-xl px-4 py-2 text-xs">
                  <span>{t('nav.dashboard')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </MagneticLink>
              ) : (
                <>
                  <div ref={loginRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setLoginOpen((v) => !v)}
                      aria-haspopup="menu"
                      aria-expanded={loginOpen}
                      className="ml-nav-chip ml-nav-liquid inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-moss-800 dark:text-ivory"
                    >
                      <span>{t('navExtra.login')}</span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${loginOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {loginOpen && (
                      <div
                        role="menu"
                        className="ml-editorial-glass animate-ml-pop absolute right-0 z-50 mt-2 w-48 rounded-2xl border border-[#9B8D7A]/35 bg-[#EDE5D8]/95 p-1.5 shadow-elevated dark:border-[#9B8D7A]/25 dark:bg-[#16251C]/95"
                      >
                        <Link
                          to="/login/patient"
                          role="menuitem"
                          onClick={() => setLoginOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-moss-800 transition hover:bg-sage-100 dark:text-ivory dark:hover:bg-moss-800"
                        >
                          <Hospital className="h-3.5 w-3.5 text-moss-600 dark:text-peach-100" />
                          <span>{t('nav.patientLogin')}</span>
                        </Link>
                        <Link
                          to="/login/doctor"
                          role="menuitem"
                          onClick={() => setLoginOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-moss-800 transition hover:bg-beige-200/70 dark:text-ivory dark:hover:bg-moss-800"
                        >
                          <Stethoscope className="h-3.5 w-3.5 text-[#6E7C61] dark:text-[#D8C8B4]" />
                          <span>{t('nav.doctorLogin')}</span>
                        </Link>
                      </div>
                    )}
                  </div>
                  <MagneticLink to="/get-started" className="ml-cta-flow-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
                    <span>{t('nav.getStarted')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </MagneticLink>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className="ml-nav-chip rounded-xl p-2 text-moss-800 xl:hidden dark:text-ivory"
              aria-label={t('navExtra.toggleMenu')}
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

              <div className="mt-2 grid grid-cols-1 gap-2 border-t border-moss-700/10 pt-2 sm:grid-cols-3 dark:border-sage-300/15">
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
                      to="/get-started"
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
