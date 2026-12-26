import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { NexaProvider } from './contexts/NexaContext';
import { NexaWidget } from './components/nexa/NexaWidget';
import { GlobalCursorLight } from './components/ui/GlobalCursorLight';
import { GlobalFluidSystem } from './components/ui/GlobalFluidSystem';
import { AmbientGlow } from './components/ui/FluidPrimitives';
import { LandingPage } from './pages/public/LandingPage';
import { MedLedgerHeartbeatLoader } from './components/common/MedLedgerHeartbeatLoader';
import {
  loadAddMedicalRecordPage,
  loadAdminPages,
  loadAuthCallbackPage,
  loadAuthPages,
  loadDoctorPages,
  loadDoctorPatientWorkspacePage,
  loadDoctorPendingPage,
  loadGetStartedPage,
  loadInfoPages,
  loadPatientClinicalPages,
  loadPatientControlPages,
  loadPatientDashboard,
  loadPatientJourneyPage,
  loadSmartSharePage,
} from './routes/preload';

// Route-level code splitting: keeps initial JS lean & prevents Three.js from blocking navigation
const GetStartedPage = lazy(loadGetStartedPage);
const LoginPage = lazy(() => loadAuthPages().then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => loadAuthPages().then((m) => ({ default: m.RegisterPage })));
const AuthCallbackPage = lazy(loadAuthCallbackPage);
const DoctorPendingPage = lazy(loadDoctorPendingPage);

const AboutPage = lazy(() => loadInfoPages().then((m) => ({ default: m.AboutPage })));
const HowItWorksPage = lazy(() => loadInfoPages().then((m) => ({ default: m.HowItWorksPage })));
const SecurityPrivacyPage = lazy(() => loadInfoPages().then((m) => ({ default: m.SecurityPrivacyPage })));
const EmergencyPassportPublicPage = lazy(() => loadInfoPages().then((m) => ({ default: m.EmergencyPassportPublicPage })));

const PatientDashboard = lazy(loadPatientDashboard);
const AddMedicalRecordPage = lazy(loadAddMedicalRecordPage);
const PatientJourneyPage = lazy(loadPatientJourneyPage);
const MedicinesPage = lazy(() => loadPatientClinicalPages().then((m) => ({ default: m.MedicinesPage })));
const AllergiesPage = lazy(() => loadPatientClinicalPages().then((m) => ({ default: m.AllergiesPage })));
const InvestigationsPage = lazy(() => loadPatientClinicalPages().then((m) => ({ default: m.InvestigationsPage })));
const TreatmentOutcomesPage = lazy(() => loadPatientClinicalPages().then((m) => ({ default: m.TreatmentOutcomesPage })));
const FollowupsPage = lazy(() => loadPatientClinicalPages().then((m) => ({ default: m.FollowupsPage })));
const DocumentsPage = lazy(() => loadPatientClinicalPages().then((m) => ({ default: m.DocumentsPage })));
const SmartSharePage = lazy(loadSmartSharePage);
const ConsentManagementPage = lazy(() => loadPatientControlPages().then((m) => ({ default: m.ConsentManagementPage })));
const MemoryCentrePage = lazy(() => loadPatientControlPages().then((m) => ({ default: m.MemoryCentrePage })));
const EmergencyPassportPage = lazy(() => loadPatientControlPages().then((m) => ({ default: m.EmergencyPassportPage })));
const AccessHistoryPage = lazy(() => loadPatientControlPages().then((m) => ({ default: m.AccessHistoryPage })));
const SettingsForgetMePage = lazy(() => loadPatientControlPages().then((m) => ({ default: m.SettingsForgetMePage })));

const DoctorDashboard = lazy(() => loadDoctorPages().then((m) => ({ default: m.DoctorDashboard })));
const DoctorSearchConsentPage = lazy(() => loadDoctorPages().then((m) => ({ default: m.DoctorSearchConsentPage })));
const DoctorAccessHistoryPage = lazy(() => loadDoctorPages().then((m) => ({ default: m.DoctorAccessHistoryPage })));
const DoctorProfilePage = lazy(() => loadDoctorPages().then((m) => ({ default: m.DoctorProfilePage })));
const DoctorPatientWorkspacePage = lazy(loadDoctorPatientWorkspacePage);

const AdminDashboardPage = lazy(() => loadAdminPages().then((m) => ({ default: m.AdminDashboardPage })));
const AdminDoctorsPage = lazy(() => loadAdminPages().then((m) => ({ default: m.AdminDoctorsPage })));
const AdminAuditPage = lazy(() => loadAdminPages().then((m) => ({ default: m.AdminAuditPage })));
const AdminDemoHealthPage = lazy(() => loadAdminPages().then((m) => ({ default: m.AdminDemoHealthPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const RouteShellFallback: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="ml-landing-shell flex min-h-screen items-center justify-center px-6">
      <MedLedgerHeartbeatLoader variant="inline" message={t('authExtra.loadingPage')} />
    </div>
  );
};

const ProtectedRoute: React.FC<{
  role: 'patient' | 'doctor' | 'admin';
  allowUnverifiedDoctor?: boolean;
  children: React.ReactNode;
}> = ({ role, allowUnverifiedDoctor = false, children }) => {
  const { user, loading } = useAuth();
  const { t } = useTranslation();
  if (loading) return <MedLedgerHeartbeatLoader variant="fullscreen" message={t('authExtra.connecting')} />;
  if (!user) return <Navigate to={`/login/${role === 'admin' ? 'admin' : role}`} replace />;
  if (user.role !== role) {
    const fallback = user.role === 'doctor' ? '/doctor' : user.role === 'admin' ? '/admin' : '/patient';
    return <Navigate to={fallback} replace />;
  }
  if (
    role === 'doctor' &&
    !allowUnverifiedDoctor &&
    user.doctor_profile &&
    user.doctor_profile.verification_status !== 'verified'
  ) {
    return <Navigate to="/doctor/pending" replace />;
  }
  return <>{children}</>;
};

export const AppRoutes: React.FC = () => (
  <Suspense fallback={<RouteShellFallback />}>
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/security" element={<SecurityPrivacyPage />} />
      <Route path="/emergency/:token" element={<EmergencyPassportPublicPage />} />
      <Route path="/login/patient" element={<LoginPage defaultRole="patient" />} />
      <Route path="/login/doctor" element={<LoginPage defaultRole="doctor" />} />
      <Route path="/login/admin" element={<LoginPage defaultRole="admin" />} />
      <Route path="/get-started" element={<GetStartedPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/register/patient" element={<RegisterPage role="patient" />} />
      <Route path="/register/doctor" element={<RegisterPage role="doctor" />} />

      {/* Patient Portal */}
      <Route path="/patient" element={<ProtectedRoute role="patient"><PatientDashboard /></ProtectedRoute>} />
      <Route path="/patient/add-record" element={<ProtectedRoute role="patient"><AddMedicalRecordPage initialMode="text" /></ProtectedRoute>} />
      <Route path="/patient/add-record/photo" element={<ProtectedRoute role="patient"><AddMedicalRecordPage initialMode="photo" /></ProtectedRoute>} />
      <Route path="/patient/add-record/audio" element={<ProtectedRoute role="patient"><AddMedicalRecordPage initialMode="audio" /></ProtectedRoute>} />
      <Route path="/patient/history" element={<ProtectedRoute role="patient"><PatientJourneyPage /></ProtectedRoute>} />
      <Route path="/patient/journey" element={<ProtectedRoute role="patient"><PatientJourneyPage /></ProtectedRoute>} />
      <Route path="/patient/medicines" element={<ProtectedRoute role="patient"><MedicinesPage /></ProtectedRoute>} />
      <Route path="/patient/allergies" element={<ProtectedRoute role="patient"><AllergiesPage /></ProtectedRoute>} />
      <Route path="/patient/investigations" element={<ProtectedRoute role="patient"><InvestigationsPage /></ProtectedRoute>} />
      <Route path="/patient/outcomes" element={<ProtectedRoute role="patient"><TreatmentOutcomesPage /></ProtectedRoute>} />
      <Route path="/patient/followups" element={<ProtectedRoute role="patient"><FollowupsPage /></ProtectedRoute>} />
      <Route path="/patient/documents" element={<ProtectedRoute role="patient"><DocumentsPage /></ProtectedRoute>} />
      <Route path="/patient/smart-share" element={<ProtectedRoute role="patient"><SmartSharePage /></ProtectedRoute>} />
      <Route path="/patient/consent" element={<ProtectedRoute role="patient"><ConsentManagementPage /></ProtectedRoute>} />
      <Route path="/patient/memory" element={<ProtectedRoute role="patient"><MemoryCentrePage /></ProtectedRoute>} />
      <Route path="/patient/passport" element={<ProtectedRoute role="patient"><EmergencyPassportPage /></ProtectedRoute>} />
      <Route path="/patient/access-history" element={<ProtectedRoute role="patient"><AccessHistoryPage /></ProtectedRoute>} />
      <Route path="/patient/settings" element={<ProtectedRoute role="patient"><SettingsForgetMePage /></ProtectedRoute>} />

      {/* Doctor Portal */}
      <Route path="/doctor/pending" element={<ProtectedRoute role="doctor" allowUnverifiedDoctor><DoctorPendingPage /></ProtectedRoute>} />
      <Route path="/doctor" element={<ProtectedRoute role="doctor"><DoctorDashboard /></ProtectedRoute>} />
      <Route path="/doctor/search" element={<ProtectedRoute role="doctor"><DoctorSearchConsentPage /></ProtectedRoute>} />
      <Route path="/doctor/consent-requests" element={<ProtectedRoute role="doctor"><DoctorSearchConsentPage /></ProtectedRoute>} />
      <Route path="/doctor/patients/:patientId" element={<ProtectedRoute role="doctor"><DoctorPatientWorkspacePage /></ProtectedRoute>} />
      <Route path="/doctor/access-history" element={<ProtectedRoute role="doctor"><DoctorAccessHistoryPage /></ProtectedRoute>} />
      <Route path="/doctor/profile" element={<ProtectedRoute role="doctor"><DoctorProfilePage /></ProtectedRoute>} />

      {/* Admin Portal */}
      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboardPage /></ProtectedRoute>} />
      <Route path="/admin/doctors" element={<ProtectedRoute role="admin"><AdminDoctorsPage /></ProtectedRoute>} />
      <Route path="/admin/audit" element={<ProtectedRoute role="admin"><AdminAuditPage /></ProtectedRoute>} />
      <Route path="/admin/demo" element={<ProtectedRoute role="admin"><AdminDemoHealthPage /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <NexaProvider>
              <AmbientGlow restrained />
              <GlobalCursorLight />
              <GlobalFluidSystem />
              <AppRoutes />
              <NexaWidget />
            </NexaProvider>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
