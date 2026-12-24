import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, Upload, User as UserIcon } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { DemoAccessModal } from '../../components/auth/DemoAccessModal';
import {
  DoctorVerificationPending,
  LoginSuccessFlash,
  PatientRegistrationSuccess,
} from '../../components/common/AuthStatusAnimations';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { useAuth } from '../../contexts/AuthContext';
import { INDIAN_STATES, INDIA_STATES_DISTRICTS, MEDICAL_SPECIALTIES } from '../../data/indiaLocations';
import { supabase } from '../../lib/supabase';
import { apiRequest } from '../../services/api';

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.57.38-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z" />
  </svg>
);

interface LoginPageProps {
  defaultRole?: 'patient' | 'doctor' | 'admin';
}

export const LoginPage: React.FC<LoginPageProps> = ({ defaultRole = 'patient' }) => {
  const { t } = useTranslation();
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const isAdminPage = defaultRole === 'admin';
  const [roleTab, setRoleTab] = useState<'patient' | 'doctor' | 'admin'>(defaultRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [authSucceeded, setAuthSucceeded] = useState(false);

  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [demoAllowed, setDemoAllowed] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    setRoleTab(defaultRole);
  }, [defaultRole]);

  useEffect(() => {
    apiRequest('/auth/providers')
      .then((p) => {
        setGoogleEnabled(Boolean(p.google_enabled));
        setDemoAllowed(Boolean(p.demo_access_enabled));
      })
      .catch(() => {
        setGoogleEnabled(false);
      });
  }, []);

  const routeAfterAuth = (user: any) => {
    if (user.role === 'admin') {
      navigate('/admin');
      return;
    }
    if (user.role === 'doctor') {
      if (user.doctor_profile?.verification_status !== 'verified') {
        navigate('/doctor/pending');
      } else {
        navigate('/doctor');
      }
      return;
    }
    if (user.needs_profile_completion) {
      navigate('/register/patient?complete=1');
      return;
    }
    navigate('/patient');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      // Enforce role-specific login pages (never silently redirect wrong role!)
      if (res.user.role !== roleTab) {
        setError(
          `This account is registered as a ${res.user.role}. Please sign in through the ${res.user.role.charAt(0).toUpperCase() + res.user.role.slice(1)} Login page.`
        );
        return;
      }
      loginWithToken(res.access_token, res.user);
      setAuthSucceeded(true);
      window.setTimeout(() => routeAfterAuth(res.user), 650);
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    if (!supabase) {
      setError('Supabase browser authentication is not configured yet.');
      return;
    }
    if (googleEnabled === false) {
      setError(
        'Google Sign-In is not enabled yet in Supabase Auth. Please enable the Google provider in your Supabase Dashboard (Authentication → Providers → Google), or sign in with email and password.'
      );
      return;
    }
    sessionStorage.setItem('medledger-oauth-role', roleTab === 'doctor' ? 'doctor' : 'patient');
    setLoading(true);
    const { error: sbErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (sbErr) {
      setLoading(false);
      setError(sbErr.message);
    }
  };

  const handleRequestReset = async () => {
    if (!resetEmail.trim()) return;
    setResetLoading(true);
    setResetMsg(null);
    try {
      if (supabase) {
        const { error: sbErr } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
          redirectTo: `${window.location.origin}/auth/callback`,
        });
        if (!sbErr) {
          setResetMsg('If an account exists for that email, a password recovery link has been sent via Supabase Auth.');
          return;
        }
      }
      const res = await apiRequest('/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      setResetMsg(res.dev_reset_token ? `${res.message} Token: ${res.dev_reset_token}` : res.message);
      if (res.dev_reset_token) setResetToken(res.dev_reset_token);
    } catch (err: any) {
      setResetMsg(err?.message || 'Could not process recovery request.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetLoading(true);
    try {
      const res = await apiRequest('/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, new_password: newPassword }),
      });
      setResetMsg(res.message);
    } catch (err: any) {
      setResetMsg(err?.message || 'Reset confirmation failed.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <AuthShell
      variant={isAdminPage ? 'admin' : roleTab === 'doctor' ? 'doctor' : 'patient'}
      badgeText={isAdminPage ? 'Administration Console' : t('brand.tagline')}
      headline={
        isAdminPage
          ? 'Authorised governance & verification access.'
          : roleTab === 'doctor'
            ? 'Verified clinician access with explicit patient consent.'
            : 'Secure access to your persistent medical memory.'
      }
      subtext={
        isAdminPage
          ? 'Restricted strictly to pre-provisioned platform administrators. No public registration or Google SSO.'
          : 'Patient-controlled consent, verified doctors, Smart Share PDFs, and bilingual continuity across hospitals.'
      }
    >
      {authSucceeded ? (
        <LoginSuccessFlash />
      ) : loading ? (
        <MedLedgerHeartbeatLoader
          variant="card"
          message={roleTab === 'doctor' ? 'Verifying your clinician credentials...' : 'Connecting securely to MedLedger...'}
        />
      ) : (
        <div className="space-y-5">
          {!isAdminPage && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#EBF1EA] p-1 dark:bg-[#1C3327]">
              <Link
                to="/login/patient"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  roleTab === 'patient'
                    ? 'bg-[#2F4F3E] text-[#FAF8F3] shadow-sm'
                    : 'text-[#2F4F3E] hover:bg-white/60 dark:text-[#DCE7DB]'
                }`}
              >
                Patient Login
              </Link>
              <Link
                to="/login/doctor"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  roleTab === 'doctor'
                    ? 'bg-[#98644A] text-[#FAF8F3] shadow-sm'
                    : 'text-[#5F7365] hover:bg-white/60 dark:text-[#DCE7DB]'
                }`}
              >
                Doctor Login
              </Link>
            </div>
          )}

          <div>
            <h1 className="text-2xl font-extrabold text-[#1F2D25] dark:text-[#FAF8F3]">
              {isAdminPage
                ? 'Admin Login'
                : roleTab === 'doctor'
                  ? 'Doctor Login'
                  : 'Patient Login'}
            </h1>
            <p className="mt-1 text-xs text-[#5F7365] dark:text-[#A6BFA7]">
              {isAdminPage
                ? 'Enter your administrator credentials to review doctor verifications and audit logs.'
                : roleTab === 'doctor'
                  ? 'Sign in with your verified doctor account or Google identity.'
                  : 'Access your medical history, Nexa AI assistant, and Smart Share.'}
            </p>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                {isAdminPage ? 'Admin Email' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7B8B80]" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-10"
                  placeholder={isAdminPage ? 'admin@hospital.org' : 'you@example.com'}
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                {isAdminPage ? 'Admin Password' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7B8B80]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 rounded-md p-0.5 text-[#5F7365] hover:text-[#2F4F3E]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="ml-btn-moss w-full py-3 text-sm">
              Login
            </button>
          </form>

          {/* Continue with Google (Patient & Doctor ONLY — NEVER Admin!) */}
          {!isAdminPage && (
            <>
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#7B8B80]">
                <span className="h-px flex-1 bg-[#2F4F3E]/12" />
                <span>OR</span>
                <span className="h-px flex-1 bg-[#2F4F3E]/12" />
              </div>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2F4F3E]/18 bg-white py-2.5 text-sm font-semibold text-[#1F2D25] shadow-sm transition hover:border-[#3B624D]/40 hover:bg-[#EBF1EA]/50 dark:border-[#C6D8C5]/20 dark:bg-[#1C3327] dark:text-[#FAF8F3]"
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>
              {googleEnabled === false && (
                <p className="text-center text-[10px] text-[#8E4B23] dark:text-[#F5CCA8]">
                  Google OAuth requires enabling the Google provider in Supabase Auth. Email/password sign-in is live now.
                </p>
              )}
            </>
          )}

          {/* Links */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {!isAdminPage && (
              <button type="button" onClick={() => setShowReset(!showReset)} className="font-semibold text-[#2F4F3E] hover:underline dark:text-[#F5CCA8]">
                Forgot Password?
              </button>
            )}
            {roleTab === 'patient' && (
              <div className="flex gap-3">
                <Link to="/register/patient" className="font-semibold text-[#2F4F3E] hover:underline dark:text-[#98BBA5]">
                  Register as Patient
                </Link>
                <Link to="/register/doctor" className="font-semibold text-[#8E4B23] hover:underline dark:text-[#F5CCA8]">
                  Register as Doctor
                </Link>
              </div>
            )}
            {roleTab === 'doctor' && (
              <div className="flex gap-3">
                <Link to="/register/doctor" className="font-semibold text-[#8E4B23] hover:underline dark:text-[#F5CCA8]">
                  Register as Doctor
                </Link>
                <Link to="/login/patient" className="font-semibold text-[#2F4F3E] hover:underline dark:text-[#98BBA5]">
                  Patient Login
                </Link>
              </div>
            )}
          </div>

          {showReset && !isAdminPage && (
            <div className="space-y-2.5 rounded-2xl border border-[#2F4F3E]/12 bg-white p-4 text-xs dark:border-[#C6D8C5]/15 dark:bg-[#1C3327]">
              <div className="flex items-center gap-1.5 font-bold text-[#2F4F3E] dark:text-[#FBE6D4]">
                <ShieldCheck className="h-4 w-4" />
                <span>Password Recovery</span>
              </div>
              <input
                type="email"
                placeholder="Enter your registered email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="input-field"
              />
              {resetLoading ? (
                <MedLedgerHeartbeatLoader variant="inline" message="Sending recovery instructions..." />
              ) : (
                <button type="button" onClick={() => void handleRequestReset()} className="ml-btn-cream w-full py-2 text-xs">
                  Send Recovery Link / Token
                </button>
              )}
              {resetToken && (
                <>
                  <input
                    type="text"
                    placeholder="Recovery token"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="password"
                    placeholder="New password (min 8 characters)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-field"
                  />
                  <button type="button" onClick={() => void handleConfirmReset()} className="ml-btn-moss w-full py-2 text-xs">
                    Confirm New Password
                  </button>
                </>
              )}
              {resetMsg && <div className="rounded-lg bg-[#EBF1EA] p-2 text-[#2F4F3E]">{resetMsg}</div>}
            </div>
          )}

          {/* Subtle Separated Demo Access Trigger (NO visible demo credentials!) */}
          {demoAllowed && (
            <div className="border-t border-[#2F4F3E]/12 pt-4 text-center">
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2F4F3E]/18 bg-[#FAF8F3] px-4 py-1.5 text-[11px] font-bold text-[#5F7365] transition hover:border-[#2F4F3E]/40 hover:text-[#2F4F3E] dark:bg-[#1C3327] dark:text-[#DCE7DB]"
              >
                Demo Access
              </button>
            </div>
          )}
        </div>
      )}

      <DemoAccessModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        onSuccess={(role) => navigate(role === 'doctor' ? '/doctor' : role === 'admin' ? '/admin' : '/patient')}
      />
    </AuthShell>
  );
};

interface RegisterPageProps {
  role: 'patient' | 'doctor';
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ role }) => {
  const { i18n } = useTranslation();
  const { user, loginWithToken } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isCompletingGooglePatient = role === 'patient' && searchParams.get('complete') === '1' && Boolean(user);
  const oauthDoctor = (location.state as any)?.oauthOnboarding as
    | { onboarding_token: string; email: string; full_name: string; avatar_url?: string }
    | undefined;

  // Shared fields
  const [fullName, setFullName] = useState(oauthDoctor?.full_name || '');
  const [email, setEmail] = useState(oauthDoctor?.email || '');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [stateName, setStateName] = useState('West Bengal');
  const [district, setDistrict] = useState('');

  // Doctor Stage 2 fields
  const [hospitalName, setHospitalName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [customSpecialty, setCustomSpecialty] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [showDoctorEmailForm, setShowDoctorEmailForm] = useState(false);

  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [patientDoneCode, setPatientDoneCode] = useState<string | null>(null);
  const [doctorSubmitted, setDoctorSubmitted] = useState<any>(null);

  useEffect(() => {
    if (oauthDoctor) {
      setFullName(oauthDoctor.full_name);
      setEmail(oauthDoctor.email);
    }
  }, [oauthDoctor]);

  useEffect(() => {
    apiRequest('/auth/providers')
      .then((p) => setGoogleEnabled(Boolean(p.google_enabled)))
      .catch(() => setGoogleEnabled(false));
  }, []);

  const districtOptions = stateName ? INDIA_STATES_DISTRICTS[stateName] || [] : [];

  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    setDistrict(''); // Clear dependent district whenever state changes!
  };

  const handleGoogleStart = async (intendedRole: 'patient' | 'doctor') => {
    setError(null);
    if (!supabase) {
      setError('Supabase browser authentication is not configured yet.');
      return;
    }
    if (googleEnabled === false) {
      setError(
        'Google OAuth is not enabled yet in Supabase Auth (Authentication → Providers → Google). Please enable it in Supabase Dashboard, or use email and password.'
      );
      return;
    }
    sessionStorage.setItem('medledger-oauth-role', intendedRole);
    setLoading(true);
    const { error: sbErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (sbErr) {
      setLoading(false);
      setError(sbErr.message);
    }
  };

  const handlePatientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!stateName || !district) {
      setError('Please select both your State and District.');
      return;
    }
    setLoading(true);
    try {
      if (isCompletingGooglePatient) {
        const res = await apiRequest('/auth/patient/complete-onboarding', {
          method: 'POST',
          body: JSON.stringify({ phone: phone.trim(), state: stateName, district }),
        });
        const tok = localStorage.getItem('medledger-token') || '';
        loginWithToken(tok, res.user);
        setPatientDoneCode(res.user.patient_profile?.medledger_patient_code || 'OK');
        return;
      }

      const res = await apiRequest('/auth/patient/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          state: stateName,
          district,
          preferred_language: i18n.language === 'bn' ? 'bn' : 'en',
        }),
      });
      loginWithToken(res.access_token, res.user);
      setPatientDoneCode(res.user.patient_profile?.medledger_patient_code || 'OK');
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const finalSpecialty = specialty === 'Other' ? customSpecialty.trim() : specialty.trim();
    if (!stateName || !district || !finalSpecialty) {
      setError('Please complete State, District, and Medical Specialty.');
      return;
    }
    if (evidenceFile && evidenceFile.size > 10 * 1024 * 1024) {
      setError('Verification document must be 10 MB or smaller.');
      return;
    }

    setLoading(true);
    try {
      if (oauthDoctor) {
        const form = new FormData();
        form.append('onboarding_token', oauthDoctor.onboarding_token);
        form.append('hospital_name', hospitalName.trim());
        form.append('state', stateName);
        form.append('district', district);
        form.append('medical_registration_number', regNumber.trim());
        form.append('speciality', finalSpecialty);
        if (phone.trim()) form.append('phone', phone.trim());
        form.append('preferred_language', i18n.language === 'bn' ? 'bn' : 'en');
        if (evidenceFile) form.append('evidence', evidenceFile);

        const res = await apiRequest('/auth/doctor/oauth-complete', {
          method: 'POST',
          body: form,
          isFormData: true,
        });
        loginWithToken(res.access_token, res.user);
        setDoctorSubmitted(res.user.doctor_profile);
        return;
      }

      const res = await apiRequest('/auth/doctor/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          password,
          hospital_name: hospitalName.trim(),
          state: stateName,
          district,
          medical_registration_number: regNumber.trim(),
          speciality: finalSpecialty,
          preferred_language: i18n.language === 'bn' ? 'bn' : 'en',
        }),
      });
      loginWithToken(res.access_token, res.user);
      setDoctorSubmitted(res.user.doctor_profile);
    } catch (err: any) {
      setError(err?.message || 'Doctor registration failed.');
    } finally {
      setLoading(false);
    }
  };

  if (patientDoneCode) {
    return (
      <AuthShell
        badgeText="Welcome to MedLedger"
        headline="Your portable medical memory is ready."
        subtext="Add prescriptions, lab reports, or voice updates in English and Bengali anytime."
      >
        <PatientRegistrationSuccess
          patientCode={patientDoneCode !== 'OK' ? patientDoneCode : undefined}
          onContinue={() => navigate('/patient')}
        />
      </AuthShell>
    );
  }

  if (doctorSubmitted) {
    return (
      <AuthShell
        badgeText="Doctor Onboarding"
        headline="Your Registration Is Under Review."
        subtext="Our administration team verifies medical credentials before activating patient-access permissions."
      >
        <DoctorVerificationPending
          hospitalName={doctorSubmitted.hospital_name}
          speciality={doctorSubmitted.speciality}
          registrationNumber={doctorSubmitted.medical_registration_number}
          status={doctorSubmitted.verification_status}
          onCheckStatus={() => navigate('/doctor/pending')}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      variant={role === 'doctor' ? 'doctor' : 'patient'}
      badgeText={role === 'doctor' ? 'Doctor Onboarding' : 'Patient Onboarding'}
      headline={
        role === 'doctor'
          ? 'Join verified clinicians delivering continuous care.'
          : 'Own one portable medical memory across every hospital.'
      }
      subtext={
        role === 'doctor'
          ? 'Stage 1 authenticates your identity. Stage 2 submits your professional credentials for admin verification.'
          : 'Organise prescriptions, reports, and allergies with full bilingual English & Bengali support.'
      }
    >
      {loading ? (
        <MedLedgerHeartbeatLoader
          variant="card"
          message={role === 'doctor' ? 'Submitting your professional details...' : 'Creating your medical memory...'}
        />
      ) : (
        <div className="space-y-5">
          {/* Role Tabs */}
          {!isCompletingGooglePatient && !oauthDoctor && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#EBF1EA] p-1 dark:bg-[#1C3327]">
              <Link
                to="/register/patient"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  role === 'patient' ? 'bg-[#2F4F3E] text-[#FAF8F3] shadow-sm' : 'text-[#2F4F3E] dark:text-[#DCE7DB]'
                }`}
              >
                Patient Registration
              </Link>
              <Link
                to="/register/doctor"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  role === 'doctor' ? 'bg-[#98644A] text-[#FAF8F3] shadow-sm' : 'text-[#5F7365] dark:text-[#DCE7DB]'
                }`}
              >
                Doctor Registration
              </Link>
            </div>
          )}

          <div>
            <h1 className="text-2xl font-extrabold text-[#1F2D25] dark:text-[#FAF8F3]">
              {isCompletingGooglePatient
                ? 'Complete Your Patient Profile'
                : oauthDoctor
                  ? 'Professional Details & Verification'
                  : role === 'doctor'
                    ? 'Join as a Healthcare Professional'
                    : 'Create Your Medical Memory'}
            </h1>
            <p className="mt-1 text-xs text-[#5F7365] dark:text-[#A6BFA7]">
              {isCompletingGooglePatient
                ? 'Google provided your name and email. Please add your phone number, state, and district.'
                : oauthDoctor
                  ? 'Your Google identity is verified. Complete your hospital and medical registration details below.'
                  : role === 'doctor'
                    ? 'All doctor accounts require admin verification before accessing patient records.'
                    : 'Register securely in under a minute with email or Google.'}
            </p>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {/* ── PATIENT FORM ── */}
          {role === 'patient' && (
            <form onSubmit={handlePatientSubmit} className="space-y-4">
              {!isCompletingGooglePatient && (
                <>
                  <div>
                    <label htmlFor="p-name" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                      Full Name <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7B8B80]" />
                      <input id="p-name" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field pl-10" placeholder="Enter your full name" />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="p-email" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        Email Address <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7B8B80]" />
                        <input id="p-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field pl-10" placeholder="you@example.com" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="p-pass" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        Password <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7B8B80]" />
                        <input
                          id="p-pass"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="input-field pl-10 pr-10"
                          placeholder="Min 8 characters"
                        />
                        <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2.5 top-2.5 text-[#5F7365]">
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="p-phone" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                  Phone Number <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7B8B80]" />
                  <input id="p-phone" type="tel" required minLength={7} value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field pl-10" placeholder="+91 98XXXXXXXX" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <SearchableSelect
                  id="p-state"
                  label="State"
                  options={INDIAN_STATES}
                  value={stateName}
                  onChange={handleStateChange}
                  required
                  placeholder="Search state..."
                />
                <SearchableSelect
                  id="p-district"
                  label="District"
                  options={districtOptions}
                  value={district}
                  onChange={setDistrict}
                  required
                  disabled={!stateName}
                  placeholder={stateName ? 'Search district...' : 'Select state first'}
                />
              </div>

              <button type="submit" className="ml-btn-moss w-full py-3 text-sm">
                {isCompletingGooglePatient ? 'Save & Continue to Dashboard' : 'Create Patient Account'}
              </button>

              {!isCompletingGooglePatient && (
                <>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-[#7B8B80]">
                    <span className="h-px flex-1 bg-[#2F4F3E]/12" />
                    <span>OR</span>
                    <span className="h-px flex-1 bg-[#2F4F3E]/12" />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGoogleStart('patient')}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2F4F3E]/18 bg-white py-2.5 text-sm font-semibold text-[#1F2D25] shadow-sm transition hover:bg-[#EBF1EA]/50 dark:bg-[#1C3327] dark:text-[#FAF8F3]"
                  >
                    <GoogleMark />
                    <span>Continue with Google</span>
                  </button>
                  {googleEnabled === false && (
                    <p className="text-center text-[10px] text-[#8E4B23] dark:text-[#F5CCA8]">
                      Enable Google in Supabase Auth to activate Google OAuth sign-up. Email registration is ready now.
                    </p>
                  )}
                </>
              )}
            </form>
          )}

          {/* ── DOCTOR TWO-STAGE FORM ── */}
          {role === 'doctor' && (
            <div className="space-y-4">
              {!oauthDoctor && (
                <div className="space-y-3 rounded-2xl border border-[#E6B88F]/60 bg-[#FDF5EE]/70 p-4 dark:bg-[#2B2018]/60">
                  <div className="text-xs font-bold text-[#8E4B23] dark:text-[#F5CCA8]">
                    Stage 1 — Verify Your Identity
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGoogleStart('doctor')}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2F4F3E]/18 bg-white py-2.5 text-sm font-semibold text-[#1F2D25] shadow-sm transition hover:bg-[#EBF1EA]/50"
                  >
                    <GoogleMark />
                    <span>Continue with Google</span>
                  </button>
                  {googleEnabled === false && (
                    <p className="text-[10px] text-[#8E4B23] dark:text-[#F5CCA8]">
                      Google provider is awaiting setup in Supabase Auth. You can also use email/password below.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowDoctorEmailForm((v) => !v)}
                    className="text-xs font-semibold text-[#2F4F3E] hover:underline dark:text-[#DCE7DB]"
                  >
                    {showDoctorEmailForm ? 'Hide email/password form' : 'Or register with email and password'}
                  </button>
                </div>
              )}

              {(oauthDoctor || showDoctorEmailForm) && (
                <form onSubmit={handleDoctorSubmit} className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-name" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        Full Name <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="d-name"
                        required
                        readOnly={Boolean(oauthDoctor)}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="input-field read-only:bg-[#EBF1EA]/60"
                      />
                    </div>
                    <div>
                      <label htmlFor="d-email" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        Email Address <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="d-email"
                        type="email"
                        required
                        readOnly={Boolean(oauthDoctor)}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="input-field read-only:bg-[#EBF1EA]/60"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-phone" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        Phone Number
                      </label>
                      <input id="d-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" placeholder="+91 98XXXXXXXX" />
                    </div>
                    {!oauthDoctor && (
                      <div>
                        <label htmlFor="d-pass" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                          Password <span className="text-red-600">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="d-pass"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="input-field pr-10"
                          />
                          <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2.5 top-2.5 text-[#5F7365]">
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="d-hosp" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                      Hospital or Clinic Affiliation <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="d-hosp"
                      required
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      className="input-field"
                      placeholder="Enter your hospital or clinic name"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <SearchableSelect
                      id="d-state"
                      label="State"
                      options={INDIAN_STATES}
                      value={stateName}
                      onChange={handleStateChange}
                      required
                    />
                    <SearchableSelect
                      id="d-district"
                      label="District"
                      options={districtOptions}
                      value={district}
                      onChange={setDistrict}
                      required
                      disabled={!stateName}
                      placeholder={stateName ? 'Search district...' : 'Select state first'}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-reg" className="mb-1 block text-xs font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        Medical Registration Number <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="d-reg"
                        required
                        minLength={3}
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        className="input-field"
                        placeholder="Enter your medical council registration number"
                      />
                      <p className="mt-1 text-[10px] text-[#5F7365]">
                        Enter the registration number issued by your recognised medical registration authority.
                      </p>
                    </div>
                    <SearchableSelect
                      id="d-spec"
                      label="Medical Specialty"
                      options={MEDICAL_SPECIALTIES}
                      value={specialty}
                      onChange={setSpecialty}
                      required
                      placeholder="Search specialty..."
                    />
                  </div>

                  {specialty === 'Other' && (
                    <input
                      required
                      value={customSpecialty}
                      onChange={(e) => setCustomSpecialty(e.target.value)}
                      placeholder="Enter your medical specialty"
                      className="input-field"
                    />
                  )}

                  {oauthDoctor && (
                    <div className="rounded-2xl border border-dashed border-[#2F4F3E]/25 bg-white p-3.5 text-xs dark:bg-[#1C3327]">
                      <label htmlFor="d-evidence" className="flex cursor-pointer items-center gap-2 font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">
                        <Upload className="h-4 w-4 text-[#98644A]" />
                        <span>Upload Professional Verification Document (Optional)</span>
                      </label>
                      <p className="mt-1 text-[10px] text-[#5F7365]">
                        You may upload a medical registration certificate or other relevant professional document to support verification (PDF, JPG, JPEG, PNG — max 10 MB).
                      </p>
                      <input
                        id="d-evidence"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                        className="mt-2 block w-full text-[11px]"
                      />
                      {evidenceFile && (
                        <div className="mt-1 text-[11px] font-semibold text-emerald-700">
                          Selected: {evidenceFile.name}
                        </div>
                      )}
                    </div>
                  )}

                  <button type="submit" className="ml-btn-moss w-full py-3 text-sm">
                    Submit for Verification
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="text-center text-xs text-[#5F7365]">
            Already have an account?{' '}
            <Link to={role === 'doctor' ? '/login/doctor' : '/login/patient'} className="font-bold text-[#2F4F3E] hover:underline dark:text-[#F5CCA8]">
              Sign in here
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
};
