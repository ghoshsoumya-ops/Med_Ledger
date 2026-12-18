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

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => toggleLanguage(nextLang)}
        aria-label={t('common.language')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Globe className="h-3.5 w-3.5 text-[#0D9488]" />
        <span>{i18n.language === 'bn' ? 'বাংলা → EN' : 'EN → বাংলা'}</span>
      </button>

      <button
        type="button"
        onClick={() => setMode(nextTheme)}
        aria-label={t('common.theme')}
        title={`${t('common.theme')}: ${t(`common.${mode}`)}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        {mode === 'light' && <Sun className="h-3.5 w-3.5 text-amber-500" />}
        {mode === 'dark' && <Moon className="h-3.5 w-3.5 text-blue-400" />}
        {mode === 'system' && <Monitor className="h-3.5 w-3.5 text-[#0D9488]" />}
        <span className="hidden sm:inline">{t(`common.${mode}`)}</span>
      </button>
    </div>
  );
};
