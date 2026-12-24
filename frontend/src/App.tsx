import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { NexaProvider } from './contexts/NexaContext';
import { NexaWidget } from './components/nexa/NexaWidget';
import { GlobalCursorLight } from './components/ui/GlobalCursorLight';
import { LandingPage } from './pages/public/LandingPage';
import {
  AboutPage,
  EmergencyPassportPublicPage,
  HowItWorksPage,
  SecurityPrivacyPage,
} from './pages/public/InfoPages';
import { LoginPage, RegisterPage } from './pages/public/AuthPages';
import { GetStartedPage } from './pages/public/GetStartedPage';
import { AuthCallbackPage } from './pages/public/AuthCallbackPage';
import { DoctorPendingPage } from './pages/public/DoctorPendingPage';
import { MedLedgerHeartbeatLoader } from './components/common/MedLedgerHeartbeatLoader';
import { PatientDashboard } from './pages/patient/PatientDashboard';
import { AddMedicalRecordPage } from './pages/patient/AddMedicalRecordPage';
import { PatientJourneyPage } from './pages/patient/PatientJourneyPage';
import {
  AllergiesPage,
  DocumentsPage,
  FollowupsPage,
  InvestigationsPage,
  MedicinesPage,
  TreatmentOutcomesPage,
} from './pages/patient/PatientClinicalPages';
import {
  AccessHistoryPage,
  ConsentManagementPage,
  EmergencyPassportPage,
  MemoryCentrePage,
  SettingsForgetMePage,
} from './pages/patient/PatientControlPages';
import { SmartSharePage } from './pages/patient/SmartSharePage';
import {
  DoctorAccessHistoryPage,
  DoctorDashboard,
  DoctorProfilePage,
  DoctorSearchConsentPage,
} from './pages/doctor/DoctorPages';
import { DoctorPatientWorkspacePage } from './pages/doctor/DoctorPatientWorkspacePage';
import {
  AdminAuditPage,
  AdminDashboardPage,
  AdminDemoHealthPage,
  AdminDoctorsPage,
} from './pages/admin/AdminPages';

const queryClient = new QueryClient();

const ProtectedRoute: React.FC<{
  role: 'patient' | 'doctor' | 'admin';
  allowUnverifiedDoctor?: boolean;
  children: React.ReactNode;
}> = ({ role, allowUnverifiedDoctor = false, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <MedLedgerHeartbeatLoader variant="fullscreen" message="Connecting securely to MedLedger..." />;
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
);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <NexaProvider>
              <GlobalCursorLight />
              <AppRoutes />
              <NexaWidget />
            </NexaProvider>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
