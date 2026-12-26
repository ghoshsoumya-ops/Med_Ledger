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
          className="animate-ml-pop w-64 rounded-2xl border border-[#D6B878]/45 bg-gradient-to-br from-[#F5EFE4]/97 via-[#EDE5D8]/95 to-[#E3D7C5]/95 p-2 shadow-[0_22px_50px_-14px_rgba(29,48,37,0.42),0_0_24px_-10px_rgba(214,184,120,0.4)] backdrop-blur-xl dark:border-[#D6B878]/35 dark:from-[#1D3025]/96 dark:via-[#16251C]/96 dark:to-[#111D16]/97"
        >
          <div className="px-3 pb-1.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-[#566A42] dark:text-[#D6B878]">
            {t('quickAccess.menuTitle')}
          </div>
          <Link
            to="/how-it-works"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2F4A3A] transition hover:bg-[#DCE2D6] dark:text-[#EDE5D8] dark:hover:bg-[#2F4A3A]/70"
          >
            <Compass className="h-4 w-4 text-[#566A42] dark:text-[#D6B878]" />
            <span>{t('nav.howItWorks')}</span>
          </Link>
          <Link
            to="/login/patient"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2F4A3A] transition hover:bg-[#DCE2D6] dark:text-[#EDE5D8] dark:hover:bg-[#2F4A3A]/70"
          >
            <User className="h-4 w-4 text-[#2F4A3A] dark:text-[#D6B878]" />
            <span>{t('nav.patientLogin')}</span>
          </Link>
          <Link
            to="/login/doctor"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2F4A3A] transition hover:bg-[#F3E8CE]/80 dark:text-[#EDE5D8] dark:hover:bg-[#414D2F]/80"
          >
            <Stethoscope className="h-4 w-4 text-[#8F7045] dark:text-[#E7D3A3]" />
            <span>{t('nav.doctorLogin')}</span>
          </Link>
          <Link
            to="/about"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#414D2F] transition hover:bg-[#E7D3A3]/45 dark:text-[#D8C8B4] dark:hover:bg-[#2F4A3A]/70"
          >
            <HelpCircle className="h-4 w-4 text-[#B87962] dark:text-[#D6B878]" />
            <span>{t('quickAccess.supportAndAbout')}</span>
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t('quickAccess.ariaLabel')}
        className="ml-quick-help-dark ml-quick-help-float inline-flex h-12 items-center gap-2 rounded-full px-5 text-xs font-bold tracking-wide text-[#F5EFE4] focus:outline-none focus:ring-2 focus:ring-[#D6B878] focus:ring-offset-2"
      >
        {open ? <X className="h-4 w-4 text-[#E7D3A3]" /> : <HelpCircle className="h-4 w-4 text-[#D6B878]" />}
        <span>{t('quickAccess.label')}</span>
      </button>
    </div>
  );
};
