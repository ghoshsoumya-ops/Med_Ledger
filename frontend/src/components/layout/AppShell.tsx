import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  Brain,
  CalendarClock,
  ClipboardList,
  FileText,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  PlusCircle,
  QrCode,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageThemeControls } from '../common/LanguageThemeControls';
import { ProfileDropdown } from '../common/ProfileDropdown';

interface NavItem {
  to: string;
  labelKey: string;
  icon: React.ReactNode;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const patientLinks: NavItem[] = [
    { to: '/patient', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/patient/add-record', labelKey: 'nav.addRecord', icon: <PlusCircle className="h-4 w-4" /> },
    { to: '/patient/journey', labelKey: 'nav.journey', icon: <Activity className="h-4 w-4" /> },
    { to: '/patient/medicines', labelKey: 'nav.medicines', icon: <Pill className="h-4 w-4" /> },
    { to: '/patient/allergies', labelKey: 'nav.allergies', icon: <AlertTriangle className="h-4 w-4" /> },
    { to: '/patient/investigations', labelKey: 'nav.investigations', icon: <FlaskConical className="h-4 w-4" /> },
    { to: '/patient/outcomes', labelKey: 'nav.outcomes', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/patient/followups', labelKey: 'nav.followups', icon: <CalendarClock className="h-4 w-4" /> },
    { to: '/patient/documents', labelKey: 'nav.documents', icon: <FileText className="h-4 w-4" /> },
    { to: '/patient/smart-share', labelKey: 'nav.smartShare', icon: <Share2 className="h-4 w-4" /> },
    { to: '/patient/consent', labelKey: 'nav.consent', icon: <ShieldCheck className="h-4 w-4" /> },
    { to: '/patient/memory', labelKey: 'nav.memoryCentre', icon: <Brain className="h-4 w-4" /> },
    { to: '/patient/passport', labelKey: 'nav.passport', icon: <QrCode className="h-4 w-4" /> },
    { to: '/patient/access-history', labelKey: 'nav.accessHistory', icon: <History className="h-4 w-4" /> },
    { to: '/patient/settings', labelKey: 'nav.settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const doctorLinks: NavItem[] = [
    { to: '/doctor', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/doctor/search', labelKey: 'nav.patientSearch', icon: <Search className="h-4 w-4" /> },
    { to: '/doctor/consent-requests', labelKey: 'nav.consentRequests', icon: <ShieldCheck className="h-4 w-4" /> },
    { to: '/doctor/access-history', labelKey: 'nav.accessHistory', icon: <History className="h-4 w-4" /> },
    { to: '/doctor/profile', labelKey: 'nav.doctorProfile', icon: <Stethoscope className="h-4 w-4" /> },
  ];

  const adminLinks: NavItem[] = [
    { to: '/admin', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/admin/doctors', labelKey: 'nav.doctorVerification', icon: <UserCheck className="h-4 w-4" /> },
    { to: '/admin/audit', labelKey: 'nav.auditOverview', icon: <ShieldCheck className="h-4 w-4" /> },
    { to: '/admin/demo', labelKey: 'nav.demoData', icon: <Users className="h-4 w-4" /> },
  ];

  const links =
    user?.role === 'doctor' ? doctorLinks : user?.role === 'admin' ? adminLinks : patientLinks;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const renderLinks = () => (
    <nav className="space-y-1 px-3 py-4">
      {links.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/patient' || item.to === '/doctor' || item.to === '/admin'}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            `group flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 ${
              isActive
                ? 'bg-gradient-to-r from-[#102A43] to-[#1D4ED8] text-white shadow-sm dark:from-[#0D9488] dark:to-[#1D4ED8]'
                : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#102A43] dark:text-slate-300 dark:hover:bg-[#13263B] dark:hover:text-white'
            }`
          }
        >
          <span className="transition-transform duration-150 group-hover:scale-105">{item.icon}</span>
          <span className="truncate">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-slate-900 dark:bg-[#07111D] dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-[#1E3248] dark:bg-[#0B1928]/95">
        <div className="flex h-16 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-xl p-2 text-[#102A43] hover:bg-[#EFF6FF] lg:hidden dark:text-white dark:hover:bg-[#13263B]"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/">
              <BrandLogo />
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? <ProfileDropdown /> : <LanguageThemeControls />}
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="hidden w-64 shrink-0 border-r border-slate-200/90 bg-white lg:block dark:border-[#1E3248] dark:bg-[#0B1928]">
          <div className="sticky top-16 flex h-[calc(100vh-4rem)] flex-col justify-between overflow-y-auto">
            {renderLinks()}
            <div className="border-t border-slate-200/80 p-4 text-xs text-slate-500 dark:border-[#1E3248] dark:text-slate-400">
              <div className="font-bold text-[#102A43] dark:text-[#5EEAD4]">MedLedger</div>
              <div className="mt-0.5">{t('brand.tagline')}</div>
            </div>
          </div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <div className="relative z-50 flex w-72 flex-col justify-between bg-white shadow-elevated dark:bg-[#0B1928]">
              <div className="overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E3248]">
                  <BrandLogo />
                  <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-[#13263B]" aria-label="Close Menu">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {renderLinks()}
              </div>
              <div className="border-t border-slate-200 p-4 dark:border-[#1E3248]">
                <button type="button" onClick={handleLogout} className="btn-secondary w-full">
                  <LogOut className="h-4 w-4" />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
};
