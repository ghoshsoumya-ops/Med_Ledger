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
import { LandingBrandLogo } from '../common/LandingBrandLogo';
import { LanguageThemeControls } from '../common/LanguageThemeControls';
import { ProfileDropdown } from '../common/ProfileDropdown';
import { NotificationBell } from '../ui/NotificationBell';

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
                ? 'bg-gradient-to-r from-[#2F4A3A] to-[#6E7C61] text-[#EDE5D8] shadow-sm dark:from-[#6E7C61] dark:to-[#2F4A3A]'
                : 'text-[#494035] hover:bg-[#DCE2D6]/85 hover:text-[#2F4A3A] dark:text-[#D8C8B4] dark:hover:bg-[#1D3025] dark:hover:text-[#EDE5D8]'
            }`
          }
        >
          <span className="transition-transform duration-150 group-hover:scale-105">{item.icon}</span>
          <span className="truncate">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );

  const settingsPath =
    user?.role === 'doctor' ? '/doctor/profile' : user?.role === 'admin' ? '/admin/demo' : '/patient/settings';

  return (
    <div className="ml-dashboard-shell min-h-screen text-moss-900 dark:text-ivory">
      <header className="sticky top-0 z-30 border-b border-[#9B8D7A]/30 bg-[#EDE5D8]/85 backdrop-blur-xl dark:border-[#9B8D7A]/20 dark:bg-[#111D16]/90">
        <div className="flex h-16 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="ml-nav-chip rounded-xl p-2 text-moss-800 lg:hidden dark:text-ivory"
              aria-label={t('navExtra.toggleMenu')}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/">
              <LandingBrandLogo />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {user && (
              <>
                <NotificationBell />
                <Link
                  to={settingsPath}
                  aria-label={t('navExtra.settingsTitle')}
                  title={t('navExtra.settingsTitle')}
                  className="ml-nav-chip hidden h-9 w-9 items-center justify-center rounded-xl text-moss-800 sm:inline-flex dark:text-ivory"
                >
                  <Settings className="h-4 w-4" />
                </Link>
              </>
            )}
            <div className="hidden md:flex">
              <LanguageThemeControls />
            </div>
            {user && <ProfileDropdown />}
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="hidden w-64 shrink-0 border-r border-[#9B8D7A]/25 bg-[#EDE5D8]/75 backdrop-blur-md lg:block dark:border-[#9B8D7A]/20 dark:bg-[#111D16]/80">
          <div className="sticky top-16 flex h-[calc(100vh-4rem)] flex-col justify-between overflow-y-auto">
            {renderLinks()}
            <div className="border-t border-moss-700/10 p-4 text-xs text-moss-700/75 dark:border-sage-200/10 dark:text-sage-300">
              <div className="font-display font-bold text-moss-800 dark:text-peach-100">MedLedger</div>
              <div className="mt-0.5">{t('brand.tagline')}</div>
            </div>
          </div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-moss-900/55 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <div className="relative z-50 flex w-72 flex-col justify-between bg-[#EDE5D8] shadow-elevated dark:bg-[#111D16]">
              <div className="overflow-y-auto">
                <div className="flex items-center justify-between border-b border-moss-700/10 px-4 py-3 dark:border-sage-200/10">
                  <LandingBrandLogo />
                  <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-1 hover:bg-sage-100 dark:hover:bg-moss-800" aria-label={t('navExtra.closeMenu')}>
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {renderLinks()}
              </div>
              <div className="border-t border-moss-700/10 p-4 dark:border-sage-200/10">
                <button type="button" onClick={handleLogout} className="ml-btn-cream w-full py-2.5 text-xs">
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
