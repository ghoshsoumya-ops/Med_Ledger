/**
 * Lightweight route-level dynamic import loaders shared between App.tsx and
 * GlobalFluidSystem hover/focus prefetching. Never preloads every page or 3D
 * scene up front — only fetches the next likely route on user intent.
 */

export const loadGetStartedPage = () =>
  import('../pages/public/GetStartedPage').then((m) => ({ default: m.GetStartedPage }));

export const loadAuthPages = () => import('../pages/public/AuthPages');
export const loadInfoPages = () => import('../pages/public/InfoPages');
export const loadAuthCallbackPage = () =>
  import('../pages/public/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }));
export const loadDoctorPendingPage = () =>
  import('../pages/public/DoctorPendingPage').then((m) => ({ default: m.DoctorPendingPage }));

export const loadPatientDashboard = () =>
  import('../pages/patient/PatientDashboard').then((m) => ({ default: m.PatientDashboard }));
export const loadAddMedicalRecordPage = () =>
  import('../pages/patient/AddMedicalRecordPage').then((m) => ({ default: m.AddMedicalRecordPage }));
export const loadPatientJourneyPage = () =>
  import('../pages/patient/PatientJourneyPage').then((m) => ({ default: m.PatientJourneyPage }));
export const loadPatientClinicalPages = () => import('../pages/patient/PatientClinicalPages');
export const loadPatientControlPages = () => import('../pages/patient/PatientControlPages');
export const loadSmartSharePage = () =>
  import('../pages/patient/SmartSharePage').then((m) => ({ default: m.SmartSharePage }));

export const loadDoctorPages = () => import('../pages/doctor/DoctorPages');
export const loadDoctorPatientWorkspacePage = () =>
  import('../pages/doctor/DoctorPatientWorkspacePage').then((m) => ({ default: m.DoctorPatientWorkspacePage }));
export const loadAdminPages = () => import('../pages/admin/AdminPages');

const prefetched = new Set<string>();

export function prefetchRoute(pathname: string): void {
  const key = pathname.split('?')[0].split('#')[0];
  if (prefetched.has(key)) return;
  prefetched.add(key);

  if (key === '/get-started') {
    void loadGetStartedPage();
    void import('../components/auth/GetStartedBackdrop3D');
  } else if (key.startsWith('/login/') || key.startsWith('/register/')) {
    void loadAuthPages();
    void import('../components/auth/GetStartedBackdrop3D');
  } else if (key === '/patient') {
    void loadPatientDashboard();
  } else if (key.startsWith('/patient/smart-share')) {
    void loadSmartSharePage();
  } else if (key.startsWith('/patient/journey') || key.startsWith('/patient/history')) {
    void loadPatientJourneyPage();
  } else if (key.startsWith('/patient/add-record')) {
    void loadAddMedicalRecordPage();
  } else if (key.startsWith('/doctor')) {
    void loadDoctorPages();
  } else if (key.startsWith('/admin')) {
    void loadAdminPages();
  } else if (key === '/about' || key === '/how-it-works' || key === '/security') {
    void loadInfoPages();
  }
}
