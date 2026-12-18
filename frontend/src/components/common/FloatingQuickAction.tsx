import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Info, Plus, Stethoscope, User, X } from 'lucide-react';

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
    <div ref={containerRef} className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
      {open && (
        <div
          role="menu"
          className="animate-ml-pop w-56 rounded-2xl border border-[#D6DFD8] bg-white p-2 shadow-elevated dark:border-[#1F342C] dark:bg-[#111F1A]"
        >
          <Link
            to="/login/patient"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1C2420] transition hover:bg-[#EEF3EE] dark:text-[#F1F5F2] dark:hover:bg-[#193027]"
          >
            <User className="h-4 w-4 text-[#1F6E65]" />
            <span>{t('nav.patientLogin')}</span>
          </Link>
          <Link
            to="/login/doctor"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1C2420] transition hover:bg-[#EEF3EE] dark:text-[#F1F5F2] dark:hover:bg-[#193027]"
          >
            <Stethoscope className="h-4 w-4 text-[#C86D44]" />
            <span>{t('nav.doctorLogin')}</span>
          </Link>
          <Link
            to="/register/patient"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#133A2A] transition hover:bg-[#EEF3EE] dark:text-[#5EEAD4] dark:hover:bg-[#193027]"
          >
            <ArrowUpRight className="h-4 w-4 text-[#133A2A] dark:text-[#5EEAD4]" />
            <span>{t('nav.getStarted')}</span>
          </Link>
          <Link
            to="/about"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#526059] transition hover:bg-[#EEF3EE] dark:text-[#9EB0A6] dark:hover:bg-[#193027]"
          >
            <Info className="h-4 w-4" />
            <span>{t('nav.about')} MedLedger</span>
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Quick Actions"
        className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#133A2A] to-[#1F6E65] px-4 text-xs font-semibold text-white shadow-elevated transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#C86D44] focus:ring-offset-2"
      >
        {open ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        <span>{t('nav.getStarted')}</span>
      </button>
    </div>
  );
};
