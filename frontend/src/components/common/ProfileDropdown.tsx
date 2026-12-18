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

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="inline-flex items-center gap-2.5 rounded-xl border border-[#D6DFD8] bg-white px-2.5 py-1.5 text-left transition hover:bg-[#EEF3EE] focus:outline-none focus:ring-2 focus:ring-[#1F6E65] dark:border-[#1F342C] dark:bg-[#152720] dark:hover:bg-[#1C332A]"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#133A2A] text-xs font-bold text-[#FAF9F5] dark:bg-[#0D9488]">
          {getInitials(user.full_name)}
        </div>
        <div className="hidden min-w-0 sm:block">
          <div className="max-w-[130px] truncate text-xs font-bold text-[#1C2420] dark:text-[#FAF9F5]">
            {user.full_name}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1F6E65] dark:text-[#5EEAD4]">
            {user.role}
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-[#526059] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-ml-pop absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-[#D6DFD8] bg-white p-2 shadow-elevated dark:border-[#1F342C] dark:bg-[#111F1A]"
        >
          {/* User Identity Header */}
          <div className="border-b border-[#D6DFD8] px-3 py-2.5 dark:border-[#1F342C]">
            <div className="truncate text-sm font-bold text-[#133A2A] dark:text-[#FAF9F5]">
              {user.full_name}
            </div>
            <div className="truncate text-xs text-[#526059] dark:text-[#9EB0A6]">{user.email}</div>
            <span className="mt-1.5 inline-block rounded-full bg-[#EEF3EE] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1F6E65] dark:bg-[#183028] dark:text-[#5EEAD4]">
              {user.role}
            </span>
          </div>

          {/* Profile & Settings Navigation */}
          <div className="py-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(profileRoute);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1C2420] transition hover:bg-[#EEF3EE] dark:text-[#F1F5F2] dark:hover:bg-[#193027]"
            >
              <User className="h-4 w-4 text-[#1F6E65]" />
              <span>{t('profileMenu.profile')}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(settingsRoute);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1C2420] transition hover:bg-[#EEF3EE] dark:text-[#F1F5F2] dark:hover:bg-[#193027]"
            >
              <Settings className="h-4 w-4 text-[#C86D44]" />
              <span>{t('profileMenu.settings')}</span>
            </button>
          </div>

          {/* Language Selection */}
          <div className="border-t border-[#D6DFD8] px-3 py-2 dark:border-[#1F342C]">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#526059] dark:text-[#9EB0A6]">
              <Globe className="h-3.5 w-3.5 text-[#1F6E65]" />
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
                        ? 'bg-[#133A2A] text-white dark:bg-[#0D9488]'
                        : 'bg-[#FAF9F5] text-[#1C2420] hover:bg-[#EEF3EE] dark:bg-[#152720] dark:text-[#F1F5F2]'
                    }`}
                  >
                    <span>{label}</span>
                    {active && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Selection */}
          <div className="border-t border-[#D6DFD8] px-3 py-2 dark:border-[#1F342C]">
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#526059] dark:text-[#9EB0A6]">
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
                    onClick={() => setMode(val)}
                    className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[#133A2A] text-white dark:bg-[#0D9488]'
                        : 'bg-[#FAF9F5] text-[#1C2420] hover:bg-[#EEF3EE] dark:bg-[#152720] dark:text-[#F1F5F2]'
                    }`}
                  >
                    {icon}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sign Out */}
          <div className="border-t border-[#D6DFD8] pt-1.5 dark:border-[#1F342C]">
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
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
