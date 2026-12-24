import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/api';

export const LanguageThemeControls: React.FC = () => {
  const { i18n, t } = useTranslation();
  const { mode, setMode } = useTheme();
  const { user } = useAuth();

  const toggleLanguage = async (nextLang: 'en' | 'bn') => {
    await i18n.changeLanguage(nextLang);
    localStorage.setItem('medledger-lang', nextLang);
    if (user) {
      try {
        await apiRequest('/auth/me/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ preferred_language: nextLang }),
        });
      } catch {
        // local preference already saved
      }
    }
  };

  const nextLang = i18n.language === 'bn' ? 'en' : 'bn';
  const nextTheme: ThemeMode = mode === 'system' ? 'light' : mode === 'light' ? 'dark' : 'system';

  const handleThemeClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMode(nextTheme, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => toggleLanguage(nextLang)}
        aria-label={t('common.language')}
        className="ml-nav-chip inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-moss-800 dark:text-ivory"
      >
        <Globe className="h-3.5 w-3.5 text-moss-600 dark:text-peach-100" />
        <span>{i18n.language === 'bn' ? 'বাংলা → EN' : 'EN → বাংলা'}</span>
      </button>

      <button
        type="button"
        onClick={handleThemeClick}
        aria-label={t('common.theme')}
        title={`${t('common.theme')}: ${t(`common.${mode}`)}`}
        className="ml-nav-chip inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-moss-800 dark:text-ivory"
      >
        {mode === 'light' && <Sun className="h-3.5 w-3.5 text-[#C27848]" />}
        {mode === 'dark' && <Moon className="h-3.5 w-3.5 text-peach-100" />}
        {mode === 'system' && <Monitor className="h-3.5 w-3.5 text-moss-600 dark:text-sage-200" />}
        <span className="hidden sm:inline">{t(`common.${mode}`)}</span>
      </button>
    </div>
  );
};
