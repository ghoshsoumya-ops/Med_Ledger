import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Check,
  ChevronDown,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ThemeMode, useTheme } from '../../contexts/ThemeContext';
import { apiRequest } from '../../services/api';

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const ProfileDropdown: React.FC = () => {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const { mode, setMode } = useTheme();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  if (!user) return null;

  const profileRoute =
    user.role === 'doctor' ? '/doctor/profile' : user.role === 'admin' ? '/admin/demo' : '/patient/settings';
  const settingsRoute =
    user.role === 'doctor' ? '/doctor/profile' : user.role === 'admin' ? '/admin/demo' : '/patient/settings';

  const handleLanguage = async (nextLang: 'en' | 'bn') => {
    await i18n.changeLanguage(nextLang);
    localStorage.setItem('medledger-lang', nextLang);
    try {
      await apiRequest('/auth/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ preferred_language: nextLang }),
      });
    } catch {
      // local preference saved
    }
  };

  const handleSignOut = () => {
    setOpen(false);
    logout();
    navigate('/');
  };

  const roleLabel =
    user.role === 'doctor'
      ? tr('doctor', 'ডাক্তার')
      : user.role === 'admin'
        ? tr('admin', 'অ্যাডমিন')
        : tr('patient', 'রোগী');

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tr('Account menu', 'অ্যাকাউন্ট মেনু')}
        className="inline-flex items-center gap-2.5 rounded-xl border border-[#D2C7B8] bg-white px-2.5 py-1.5 text-left transition hover:border-[#C3CCB8] hover:bg-[#EEF1EA] focus:outline-none focus:ring-2 focus:ring-[#2F4A3A] dark:border-[#364439] dark:bg-[#1E3226] dark:hover:bg-[#243A2C]"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2F4A3A] via-[#2F4A3A] to-[#6E7C61] text-xs font-bold text-white shadow-sm">
          {getInitials(user.full_name)}
        </div>
        <div className="hidden min-w-0 sm:block">
          <div className="max-w-[130px] truncate text-xs font-bold text-[#2F4A3A] dark:text-white">
            {user.full_name}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7C61] dark:text-[#A4B297]">
            {roleLabel}
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-[#625749] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-ml-pop absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-[#D2C7B8] bg-white p-2 shadow-elevated dark:border-[#364439] dark:bg-[#1B2D22]"
        >
          <div className="border-b border-moss-700/10 px-3 py-2.5 dark:border-sage-200/10">
            <div className="truncate font-display text-sm font-bold text-moss-900 dark:text-white">
              {user.full_name}
            </div>
            <div className="truncate text-xs text-moss-700/75 dark:text-sage-300">{user.email}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-block rounded-full bg-sage-200/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-moss-800 dark:bg-moss-800 dark:text-peach-100">
                {roleLabel}
              </span>
              {user.patient_profile?.medledger_patient_code && (
                <span className="rounded-full bg-peach-100/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#494035] dark:bg-[#332C24] dark:text-peach-100">
                  {user.patient_profile.medledger_patient_code}
                </span>
              )}
              {user.doctor_profile?.medical_registration_number && (
                <span className="rounded-full bg-peach-100/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#494035] dark:bg-[#332C24] dark:text-peach-100">
                  {user.doctor_profile.medical_registration_number}
                </span>
              )}
            </div>
          </div>

          <div className="py-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(profileRoute);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#494035] transition hover:bg-[#EEF1EA] dark:text-[#D8C8B4] dark:hover:bg-[#243A2C]"
            >
              <User className="h-4 w-4 text-[#2F4A3A]" />
              <span>{t('profileMenu.profile')}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(settingsRoute);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#494035] transition hover:bg-[#EEF1EA] dark:text-[#D8C8B4] dark:hover:bg-[#243A2C]"
            >
              <Settings className="h-4 w-4 text-[#6E7C61]" />
              <span>{t('profileMenu.settings')}</span>
            </button>
          </div>

          <div className="border-t border-[#D2C7B8] px-3 py-2 dark:border-[#364439]">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#625749] dark:text-[#9B8D7A]">
              <Globe className="h-3.5 w-3.5 text-[#6E7C61]" />
              <span>{t('profileMenu.language')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ['en', 'English'],
                ['bn', 'বাংলা'],
              ] as const).map(([code, label]) => {
                const active = i18n.language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLanguage(code)}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#2F4A3A] text-white dark:bg-[#6E7C61]'
                        : 'bg-[#F7F3EC] text-[#494035] hover:bg-[#EEF1EA] dark:bg-[#1E3226] dark:text-[#D8C8B4]'
                    }`}
                  >
                    <span>{label}</span>
                    {active && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#D2C7B8] px-3 py-2 dark:border-[#364439]">
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#625749] dark:text-[#9B8D7A]">
              {t('profileMenu.theme')}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['light', t('common.light'), <Sun className="h-3.5 w-3.5" />],
                ['dark', t('common.dark'), <Moon className="h-3.5 w-3.5" />],
                ['system', t('common.system'), <Monitor className="h-3.5 w-3.5" />],
              ] as [ThemeMode, string, React.ReactNode][]).map(([val, label, icon]) => {
                const active = mode === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setMode(val, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                    }}
                    className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-moss-700 text-ivory dark:bg-peach-100 dark:text-moss-900'
                        : 'bg-sage-50 text-moss-800 hover:bg-sage-100 dark:bg-moss-800/60 dark:text-sage-200'
                    }`}
                  >
                    {icon}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#D2C7B8] pt-1.5 dark:border-[#364439]">
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#332C24] transition hover:bg-[#E2D4C2] dark:text-[#D8C8B4] dark:hover:bg-[#26211B]/40"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('profileMenu.signOut')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
