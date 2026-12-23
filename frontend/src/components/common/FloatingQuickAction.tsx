import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass, HelpCircle, Stethoscope, User, X } from 'lucide-react';

export const FloatingQuickAction: React.FC = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  return (
    <div ref={containerRef} className="fixed bottom-5 left-5 z-40 flex flex-col items-start gap-2.5">
      {open && (
        <div
          role="menu"
          className="animate-ml-pop w-60 rounded-2xl border border-moss-700/15 bg-ivory/95 p-2 shadow-moss-soft backdrop-blur-xl dark:border-sage-300/20 dark:bg-moss-900/95"
        >
          <div className="px-3 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-sage-600 dark:text-sage-300">
            Quick Help &amp; Access
          </div>
          <Link
            to="/how-it-works"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-moss-800 transition hover:bg-sage-100 dark:text-ivory dark:hover:bg-moss-800"
          >
            <Compass className="h-4 w-4 text-moss-600 dark:text-peach-200" />
            <span>{t('nav.howItWorks')}</span>
          </Link>
          <Link
            to="/login/patient"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-moss-800 transition hover:bg-sage-100 dark:text-ivory dark:hover:bg-moss-800"
          >
            <User className="h-4 w-4 text-moss-600 dark:text-sage-300" />
            <span>{t('nav.patientLogin')}</span>
          </Link>
          <Link
            to="/login/doctor"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-moss-800 transition hover:bg-peach-50 dark:text-ivory dark:hover:bg-moss-800"
          >
            <Stethoscope className="h-4 w-4 text-[#B45324] dark:text-peach-200" />
            <span>{t('nav.doctorLogin')}</span>
          </Link>
          <Link
            to="/about"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-moss-700 transition hover:bg-cream dark:text-sage-200 dark:hover:bg-moss-800"
          >
            <HelpCircle className="h-4 w-4" />
            <span>Support / {t('nav.about')}</span>
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Quick Help and Navigation"
        className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 bg-gradient-to-r from-moss-800 via-moss-700 to-moss-600 px-4 text-xs font-semibold text-ivory shadow-moss-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated focus:outline-none focus:ring-2 focus:ring-moss-600 focus:ring-offset-2"
      >
        {open ? <X className="h-4 w-4" /> : <HelpCircle className="h-4 w-4" />}
        <span>Quick Help</span>
      </button>
    </div>
  );
};
