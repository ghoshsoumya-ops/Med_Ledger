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

// Cache /auth/providers briefly so bouncing between Patient/Doctor/Admin logins never re-fetches
let authProvidersCache: { promise: Promise<{ google_enabled?: boolean; demo_access_enabled?: boolean }>; ts: number } | null = null;
function fetchAuthProvidersCached() {
  const now = Date.now();
  if (authProvidersCache && now - authProvidersCache.ts < 300_000) {
    return authProvidersCache.promise;
  }
  const promise = apiRequest<{ google_enabled?: boolean; demo_access_enabled?: boolean }>('/auth/providers');
  authProvidersCache = { promise, ts: now };
  return promise;
}

const BN_SPECIALTIES: Record<string, string> = {
  'General Medicine': 'সাধারণ মেডিসিন',
  'General Physician': 'সাধারণ চিকিৎসক',
  Cardiology: 'হৃদরোগ বিভাগ',
  Neurology: 'স্নায়ুরোগ বিভাগ',
  Orthopaedics: 'অর্থোপেডিকস',
  Dermatology: 'চর্মরোগ বিভাগ',
  Paediatrics: 'শিশুরোগ বিভাগ',
  Gynaecology: 'স্ত্রীরোগ ও প্রসূতি',
  Oncology: 'ক্যান্সার বিভাগ',
  Ophthalmology: 'চক্ষু বিভাগ',
  ENT: 'নাক-কান-গলা (ENT)',
  Psychiatry: 'মনোরোগ বিভাগ',
  Radiology: 'রেডিওলজি',
  Pathology: 'প্যাথলজি',
  'General Surgery': 'সাধারণ সার্জারি',
  Pulmonology: 'ফুসফুস ও শ্বাসরোগ',
  Nephrology: 'কিডনি রোগ বিভাগ',
  Gastroenterology: 'গ্যাস্ট্রোএন্টেরোলজি',
  Endocrinology: 'হরমোন ও এন্ডোক্রাইনোলজি',
  'Emergency Medicine': 'জরুরি চিকিৎসা',
  Other: 'অন্যান্য',
};

const bnRole = (r: string) =>
  r === 'doctor' ? 'ডাক্তার' : r === 'admin' ? 'অ্যাডমিন' : 'রোগী';
const bnRoleLoginPage = (r: string) =>
  r === 'doctor' ? 'ডাক্তার লগইন' : r === 'admin' ? 'অ্যাডমিন লগইন' : 'রোগী লগইন';

export const LoginPage: React.FC<LoginPageProps> = ({ defaultRole = 'patient' }) => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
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
    let active = true;
    fetchAuthProvidersCached()
      .then((p) => {
        if (!active) return;
        setGoogleEnabled(Boolean(p.google_enabled));
        setDemoAllowed(Boolean(p.demo_access_enabled));
      })
      .catch(() => {
        if (!active) return;
        authProvidersCache = null;
        setGoogleEnabled(false);
      });
    return () => {
      active = false;
    };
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
          tr(
            `This account is registered as a ${res.user.role}. Please sign in through the ${res.user.role.charAt(0).toUpperCase() + res.user.role.slice(1)} Login page.`,
            `এই অ্যাকাউন্টটি ${bnRole(res.user.role)} হিসেবে নিবন্ধিত। অনুগ্রহ করে ${bnRoleLoginPage(res.user.role)} পেজ থেকে সাইন ইন করুন।`
          )
        );
        return;
      }
      loginWithToken(res.access_token, res.user);
      setAuthSucceeded(true);
      window.setTimeout(() => routeAfterAuth(res.user), 650);
    } catch (err: any) {
      setError(err?.message || tr('Invalid email or password.', 'ভুল ইমেইল বা পাসওয়ার্ড।'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    if (!supabase) {
      setError(
        tr(
          'Supabase browser authentication is not configured yet.',
          'Supabase ব্রাউজার অথেনটিকেশন এখনো কনফিগার করা হয়নি।'
        )
      );
      return;
    }
    if (googleEnabled === false) {
      setError(
        tr(
          'Google Sign-In is not enabled yet in Supabase Auth. Please enable the Google provider in your Supabase Dashboard (Authentication → Providers → Google), or sign in with email and password.',
          'Supabase Auth-এ এখনো গুগল সাইন-ইন চালু করা হয়নি। অনুগ্রহ করে আপনার Supabase ড্যাশবোর্ডে (Authentication → Providers → Google) Google প্রোভাইডারটি চালু করুন, অথবা ইমেইল ও পাসওয়ার্ড দিয়ে সাইন ইন করুন।'
        )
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
          setResetMsg(
            tr(
              'If an account exists for that email, a password recovery link has been sent via Supabase Auth.',
              'এই ইমেইলে কোনো অ্যাকাউন্ট থাকলে Supabase Auth-এর মাধ্যমে একটি পাসওয়ার্ড রিকভারি লিংক পাঠানো হয়েছে।'
            )
          );
          return;
        }
      }
      const res = await apiRequest('/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      setResetMsg(
        res.dev_reset_token
          ? tr(
              `${res.message} Token: ${res.dev_reset_token}`,
              `${res.message} টোকেন: ${res.dev_reset_token}`
            )
          : res.message
      );
      if (res.dev_reset_token) setResetToken(res.dev_reset_token);
    } catch (err: any) {
      setResetMsg(
        err?.message ||
          tr('Could not process recovery request.', 'রিকভারি অনুরোধ প্রক্রিয়া করা যায়নি।')
      );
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
      setResetMsg(
        err?.message || tr('Reset confirmation failed.', 'পাসওয়ার্ড রিসেট নিশ্চিত করা যায়নি।')
      );
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <AuthShell
      variant={isAdminPage ? 'admin' : roleTab === 'doctor' ? 'doctor' : 'patient'}
      badgeText={isAdminPage ? tr('Administration Console', 'অ্যাডমিন কনসোল') : t('brand.tagline')}
      headline={
        isAdminPage
          ? tr(
              'Authorised governance & verification access.',
              'অনুমোদিত পরিচালনা ও যাচাইকরণ অ্যাক্সেস।'
            )
          : roleTab === 'doctor'
            ? tr(
                'Verified clinician access with explicit patient consent.',
                'রোগীর স্পষ্ট অনুমতিসহ যাচাইকৃত চিকিৎসক অ্যাক্সেস।'
              )
            : tr(
                'Secure access to your persistent medical memory.',
                'আপনার স্থায়ী মেডিকেল মেমরিতে নিরাপদ প্রবেশাধিকার।'
              )
      }
      subtext={
        isAdminPage
          ? tr(
              'Restricted strictly to pre-provisioned platform administrators. No public registration or Google SSO.',
              'কেবল পূর্ব-নির্ধারিত প্ল্যাটফর্ম অ্যাডমিনদের জন্য সীমাবদ্ধ। কোনো সাধারণ নিবন্ধন বা Google SSO নেই।'
            )
          : tr(
              'Patient-controlled consent, verified doctors, Smart Share PDFs, and bilingual continuity across hospitals.',
              'রোগী-নিয়ন্ত্রিত অনুমতি, যাচাইকৃত ডাক্তার, স্মার্ট শেয়ার PDF এবং হাসপাতালজুড়ে দ্বিভাষিক চিকিৎসার ধারাবাহিকতা।'
            )
      }
    >
      {authSucceeded ? (
        <LoginSuccessFlash />
      ) : loading ? (
        <MedLedgerHeartbeatLoader
          variant="card"
          message={
            roleTab === 'doctor'
              ? tr(
                  'Verifying your clinician credentials...',
                  'আপনার চিকিৎসক পরিচয়পত্র যাচাই করা হচ্ছে...'
                )
              : tr('Connecting securely to MedLedger...', 'নিরাপদে MedLedger-এর সাথে সংযুক্ত হচ্ছে...')
          }
        />
      ) : (
        <div className="space-y-5">
          {!isAdminPage && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#DCE2D6] p-1 dark:bg-[#1D3025]">
              <Link
                to="/login/patient"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  roleTab === 'patient'
                    ? 'bg-[#2F4A3A] text-[#EDE5D8] shadow-sm'
                    : 'text-[#2F4A3A] hover:bg-white/60 dark:text-[#DCE2D6]'
                }`}
              >
                {tr('Patient Login', 'রোগী লগইন')}
              </Link>
              <Link
                to="/login/doctor"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  roleTab === 'doctor'
                    ? 'bg-[#6E7C61] text-[#EDE5D8] shadow-sm'
                    : 'text-[#625749] hover:bg-white/60 dark:text-[#DCE2D6]'
                }`}
              >
                {tr('Doctor Login', 'ডাক্তার লগইন')}
              </Link>
            </div>
          )}

          <div>
            <h1 className="text-2xl font-extrabold text-[#2F4A3A] dark:text-[#EDE5D8]">
              {isAdminPage
                ? tr('Admin Login', 'অ্যাডমিন লগইন')
                : roleTab === 'doctor'
                  ? tr('Doctor Login', 'ডাক্তার লগইন')
                  : tr('Patient Login', 'রোগী লগইন')}
            </h1>
            <p className="mt-1 text-xs text-[#625749] dark:text-[#A4B297]">
              {isAdminPage
                ? tr(
                    'Enter your administrator credentials to review doctor verifications and audit logs.',
                    'ডাক্তার যাচাইকরণ এবং অডিট লগ পর্যালোচনা করতে আপনার অ্যাডমিন তথ্য লিখুন।'
                  )
                : roleTab === 'doctor'
                  ? tr(
                      'Sign in with your verified doctor account or Google identity.',
                      'আপনার যাচাইকৃত ডাক্তার অ্যাকাউন্ট অথবা গুগল পরিচয় দিয়ে সাইন ইন করুন।'
                    )
                  : tr(
                      'Access your medical history, Nexa AI assistant, and Smart Share.',
                      'আপনার চিকিৎসা ইতিহাস, Nexa AI সহকারী এবং স্মার্ট শেয়ারে প্রবেশ করুন।'
                    )}
            </p>
          </div>

          {error && (
            <div className="rounded-2xl border border-[#9B8D7A] bg-[#E2D4C2] p-3 text-xs font-medium text-[#332C24] dark:border-[#494035] dark:bg-[#26211B]/40 dark:text-[#D8C8B4]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                {isAdminPage ? tr('Admin Email', 'অ্যাডমিন ইমেইল') : tr('Email Address', 'ইমেইল ঠিকানা')}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7D705F]" />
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
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                {isAdminPage ? tr('Admin Password', 'অ্যাডমিন পাসওয়ার্ড') : tr('Password', 'পাসওয়ার্ড')}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7D705F]" />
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
                  aria-label={
                    showPassword
                      ? tr('Hide password', 'পাসওয়ার্ড লুকান')
                      : tr('Show password', 'পাসওয়ার্ড দেখান')
                  }
                  className="absolute right-2.5 top-2.5 rounded-md p-0.5 text-[#625749] hover:text-[#2F4A3A]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="ml-btn-moss w-full py-3 text-sm">
              {tr('Login', 'লগইন')}
            </button>
          </form>

          {/* Continue with Google (Patient & Doctor ONLY — NEVER Admin!) */}
          {!isAdminPage && (
            <>
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#7D705F]">
                <span className="h-px flex-1 bg-[#2F4A3A]/10" />
                <span>{tr('OR', 'অথবা')}</span>
                <span className="h-px flex-1 bg-[#2F4A3A]/10" />
              </div>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2F4A3A]/20 bg-white py-2.5 text-sm font-semibold text-[#2F4A3A] shadow-sm transition hover:border-[#4B6756]/40 hover:bg-[#DCE2D6]/50 dark:border-[#A4B297]/20 dark:bg-[#1D3025] dark:text-[#EDE5D8]"
              >
                <GoogleMark />
                <span>{tr('Continue with Google', 'গুগল দিয়ে চালিয়ে যান')}</span>
              </button>
              {googleEnabled === false && (
                <p className="text-center text-[10px] text-[#494035] dark:text-[#D8C8B4]">
                  {tr(
                    'Google OAuth requires enabling the Google provider in Supabase Auth. Email/password sign-in is live now.',
                    'Google OAuth ব্যবহার করতে Supabase Auth-এ Google প্রোভাইডার চালু করা প্রয়োজন। ইমেইল ও পাসওয়ার্ড লগইন এখন চালু আছে।'
                  )}
                </p>
              )}
            </>
          )}

          {/* Links */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {!isAdminPage && (
              <button type="button" onClick={() => setShowReset(!showReset)} className="font-semibold text-[#2F4A3A] hover:underline dark:text-[#D8C8B4]">
                {tr('Forgot Password?', 'পাসওয়ার্ড ভুলে গেছেন?')}
              </button>
            )}
            {roleTab === 'patient' && (
              <div className="flex gap-3">
                <Link to="/register/patient" className="font-semibold text-[#2F4A3A] hover:underline dark:text-[#A4B297]">
                  {tr('Register as Patient', 'রোগী হিসেবে নিবন্ধন করুন')}
                </Link>
                <Link to="/register/doctor" className="font-semibold text-[#494035] hover:underline dark:text-[#D8C8B4]">
                  {tr('Register as Doctor', 'ডাক্তার হিসেবে নিবন্ধন করুন')}
                </Link>
              </div>
            )}
            {roleTab === 'doctor' && (
              <div className="flex gap-3">
                <Link to="/register/doctor" className="font-semibold text-[#494035] hover:underline dark:text-[#D8C8B4]">
                  {tr('Register as Doctor', 'ডাক্তার হিসেবে নিবন্ধন করুন')}
                </Link>
                <Link to="/login/patient" className="font-semibold text-[#2F4A3A] hover:underline dark:text-[#A4B297]">
                  {tr('Patient Login', 'রোগী লগইন')}
                </Link>
              </div>
            )}
          </div>

          {showReset && !isAdminPage && (
            <div className="space-y-2.5 rounded-2xl border border-[#2F4A3A]/10 bg-white p-4 text-xs dark:border-[#A4B297]/15 dark:bg-[#1D3025]">
              <div className="flex items-center gap-1.5 font-bold text-[#2F4A3A] dark:text-[#D8C8B4]">
                <ShieldCheck className="h-4 w-4" />
                <span>{tr('Password Recovery', 'পাসওয়ার্ড পুনরুদ্ধার')}</span>
              </div>
              <input
                type="email"
                placeholder={tr('Enter your registered email', 'আপনার নিবন্ধিত ইমেইল লিখুন')}
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="input-field"
              />
              {resetLoading ? (
                <MedLedgerHeartbeatLoader
                  variant="inline"
                  message={tr(
                    'Sending recovery instructions...',
                    'পাসওয়ার্ড পুনরুদ্ধারের নির্দেশনা পাঠানো হচ্ছে...'
                  )}
                />
              ) : (
                <button type="button" onClick={() => void handleRequestReset()} className="ml-btn-cream w-full py-2 text-xs">
                  {tr('Send Recovery Link / Token', 'রিকভারি লিংক / টোকেন পাঠান')}
                </button>
              )}
              {resetToken && (
                <>
                  <input
                    type="text"
                    placeholder={tr('Recovery token', 'রিকভারি টোকেন')}
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="password"
                    placeholder={tr('New password (min 8 characters)', 'নতুন পাসওয়ার্ড (ন্যূনতম ৮ অক্ষর)')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-field"
                  />
                  <button type="button" onClick={() => void handleConfirmReset()} className="ml-btn-moss w-full py-2 text-xs">
                    {tr('Confirm New Password', 'নতুন পাসওয়ার্ড নিশ্চিত করুন')}
                  </button>
                </>
              )}
              {resetMsg && <div className="rounded-lg bg-[#DCE2D6] p-2 text-[#2F4A3A]">{resetMsg}</div>}
            </div>
          )}

          {/* Subtle Separated Demo Access Trigger (NO visible demo credentials!) */}
          {demoAllowed && (
            <div className="border-t border-[#2F4A3A]/10 pt-4 text-center">
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2F4A3A]/20 bg-[#EDE5D8] px-4 py-1.5 text-[11px] font-bold text-[#625749] transition hover:border-[#2F4A3A]/40 hover:text-[#2F4A3A] dark:bg-[#1D3025] dark:text-[#DCE2D6]"
              >
                {tr('Demo Access', 'ডেমো অ্যাক্সেস')}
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
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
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
      setError(
        tr(
          'Supabase browser authentication is not configured yet.',
          'Supabase ব্রাউজার অথেনটিকেশন এখনো কনফিগার করা হয়নি।'
        )
      );
      return;
    }
    if (googleEnabled === false) {
      setError(
        tr(
          'Google OAuth is not enabled yet in Supabase Auth (Authentication → Providers → Google). Please enable it in Supabase Dashboard, or use email and password.',
          'Supabase Auth-এ এখনো Google OAuth চালু করা হয়নি (Authentication → Providers → Google)। অনুগ্রহ করে Supabase ড্যাশবোর্ডে এটি চালু করুন, অথবা ইমেইল ও পাসওয়ার্ড ব্যবহার করুন।'
        )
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
      setError(
        tr(
          'Please select both your State and District.',
          'অনুগ্রহ করে আপনার রাজ্য এবং জেলা উভয়ই নির্বাচন করুন।'
        )
      );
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
      setError(err?.message || tr('Registration failed.', 'নিবন্ধন ব্যর্থ হয়েছে।'));
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const finalSpecialty = specialty === 'Other' ? customSpecialty.trim() : specialty.trim();
    if (!stateName || !district || !finalSpecialty) {
      setError(
        tr(
          'Please complete State, District, and Medical Specialty.',
          'অনুগ্রহ করে রাজ্য, জেলা এবং চিকিৎসা বিশেষত্ব পূরণ করুন।'
        )
      );
      return;
    }
    if (evidenceFile && evidenceFile.size > 10 * 1024 * 1024) {
      setError(
        tr(
          'Verification document must be 10 MB or smaller.',
          'যাচাইকরণ নথিটি ১০ MB বা তার কম হতে হবে।'
        )
      );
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
      setError(err?.message || tr('Doctor registration failed.', 'ডাক্তার নিবন্ধন ব্যর্থ হয়েছে।'));
    } finally {
      setLoading(false);
    }
  };

  if (patientDoneCode) {
    return (
      <AuthShell
        badgeText={tr('Welcome to MedLedger', 'MedLedger-এ স্বাগতম')}
        headline={tr('Your portable medical memory is ready.', 'আপনার বহনযোগ্য মেডিকেল মেমরি প্রস্তুত।')}
        subtext={tr(
          'Add prescriptions, lab reports, or voice updates in English and Bengali anytime.',
          'যেকোনো সময় বাংলা ও ইংরেজিতে প্রেসক্রিপশন, ল্যাব রিপোর্ট বা ভয়েস আপডেট যোগ করুন।'
        )}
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
        variant="doctor"
        badgeText={tr('Doctor Onboarding', 'ডাক্তার অনবোর্ডিং')}
        headline={tr('Your Registration Is Under Review.', 'আপনার নিবন্ধন পর্যালোচনাধীন রয়েছে।')}
        subtext={tr(
          'Our administration team verifies medical credentials before activating patient-access permissions.',
          'রোগীর তথ্য দেখার অনুমতি সক্রিয় করার আগে আমাদের অ্যাডমিন টিম চিকিৎসক পরিচয়পত্র যাচাই করে।'
        )}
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
      sceneVariant={role === 'doctor' ? 'doctor' : 'patient-register'}
      badgeText={
        role === 'doctor'
          ? tr('Doctor Onboarding', 'ডাক্তার অনবোর্ডিং')
          : tr('Patient Onboarding', 'রোগী অনবোর্ডিং')
      }
      headline={
        role === 'doctor'
          ? tr(
              'Join verified clinicians delivering continuous care.',
              'ধারাবাহিক চিকিৎসাসেবা প্রদানকারী যাচাইকৃত চিকিৎসকদের সাথে যুক্ত হন।'
            )
          : tr(
              'Own one portable medical memory across every hospital.',
              'প্রতিটি হাসপাতালের জন্য আপনার একটি বহনযোগ্য মেডিকেল মেমরি রাখুন।'
            )
      }
      subtext={
        role === 'doctor'
          ? tr(
              'Stage 1 authenticates your identity. Stage 2 submits your professional credentials for admin verification.',
              'ধাপ ১ আপনার পরিচয় যাচাই করে। ধাপ ২ অ্যাডমিন যাচাইকরণের জন্য আপনার পেশাগত তথ্য জমা দেয়।'
            )
          : tr(
              'Organise prescriptions, reports, and allergies with full bilingual English & Bengali support.',
              'সম্পূর্ণ বাংলা ও ইংরেজি সহায়তায় প্রেসক্রিপশন, রিপোর্ট ও অ্যালার্জি গুছিয়ে রাখুন।'
            )
      }
    >
      {loading ? (
        <MedLedgerHeartbeatLoader
          variant="card"
          message={
            role === 'doctor'
              ? tr('Submitting your professional details...', 'আপনার পেশাগত তথ্য জমা দেওয়া হচ্ছে...')
              : tr('Creating your medical memory...', 'আপনার মেডিকেল মেমরি তৈরি হচ্ছে...')
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Role Tabs */}
          {!isCompletingGooglePatient && !oauthDoctor && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#DCE2D6] p-1 dark:bg-[#1D3025]">
              <Link
                to="/register/patient"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  role === 'patient' ? 'bg-[#2F4A3A] text-[#EDE5D8] shadow-sm' : 'text-[#2F4A3A] dark:text-[#DCE2D6]'
                }`}
              >
                {tr('Patient Registration', 'রোগী নিবন্ধন')}
              </Link>
              <Link
                to="/register/doctor"
                className={`rounded-xl py-2 text-center text-xs font-bold transition ${
                  role === 'doctor' ? 'bg-[#6E7C61] text-[#EDE5D8] shadow-sm' : 'text-[#625749] dark:text-[#DCE2D6]'
                }`}
              >
                {tr('Doctor Registration', 'ডাক্তার নিবন্ধন')}
              </Link>
            </div>
          )}

          <div>
            <h1 className="text-2xl font-extrabold text-[#2F4A3A] dark:text-[#EDE5D8]">
              {isCompletingGooglePatient
                ? tr('Complete Your Patient Profile', 'আপনার রোগী প্রোফাইল সম্পূর্ণ করুন')
                : oauthDoctor
                  ? tr('Professional Details & Verification', 'পেশাগত তথ্য ও যাচাইকরণ')
                  : role === 'doctor'
                    ? tr('Join as a Healthcare Professional', 'স্বাস্থ্যসেবা পেশাদার হিসেবে যুক্ত হন')
                    : tr('Create Your Medical Memory', 'আপনার মেডিকেল মেমরি তৈরি করুন')}
            </h1>
            <p className="mt-1 text-xs text-[#625749] dark:text-[#A4B297]">
              {isCompletingGooglePatient
                ? tr(
                    'Google provided your name and email. Please add your phone number, state, and district.',
                    'গুগল থেকে আপনার নাম ও ইমেইল পাওয়া গেছে। অনুগ্রহ করে আপনার ফোন নম্বর, রাজ্য ও জেলা যোগ করুন।'
                  )
                : oauthDoctor
                  ? tr(
                      'Your Google identity is verified. Complete your hospital and medical registration details below.',
                      'আপনার গুগল পরিচয় যাচাই হয়েছে। নিচে আপনার হাসপাতাল ও মেডিকেল নিবন্ধন তথ্য পূরণ করুন।'
                    )
                  : role === 'doctor'
                    ? tr(
                        'All doctor accounts require admin verification before accessing patient records.',
                        'রোগীর রেকর্ড দেখার আগে সকল ডাক্তার অ্যাকাউন্টের অ্যাডমিন যাচাইকরণ প্রয়োজন।'
                      )
                    : tr(
                        'Register securely in under a minute with email or Google.',
                        'ইমেইল বা গুগল দিয়ে এক মিনিটেরও কম সময়ে নিরাপদে নিবন্ধন করুন।'
                      )}
            </p>
          </div>

          {error && (
            <div className="rounded-2xl border border-[#9B8D7A] bg-[#E2D4C2] p-3 text-xs font-medium text-[#332C24] dark:border-[#494035] dark:bg-[#26211B]/40 dark:text-[#D8C8B4]">
              {error}
            </div>
          )}

          {/* ── PATIENT FORM ── */}
          {role === 'patient' && (
            <form onSubmit={handlePatientSubmit} className="space-y-4">
              {!isCompletingGooglePatient && (
                <>
                  <div>
                    <label htmlFor="p-name" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                      {tr('Full Name', 'সম্পূর্ণ নাম')} <span className="text-[#332C24]">*</span>
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7D705F]" />
                      <input id="p-name" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field pl-10" placeholder={tr('Enter your full name', 'আপনার সম্পূর্ণ নাম লিখুন')} />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="p-email" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        {tr('Email Address', 'ইমেইল ঠিকানা')} <span className="text-[#332C24]">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7D705F]" />
                        <input id="p-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field pl-10" placeholder="you@example.com" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="p-pass" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        {tr('Password', 'পাসওয়ার্ড')} <span className="text-[#332C24]">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7D705F]" />
                        <input
                          id="p-pass"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="input-field pl-10 pr-10"
                          placeholder={tr('Min 8 characters', 'ন্যূনতম ৮ অক্ষর')}
                        />
                        <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? tr('Hide password', 'পাসওয়ার্ড লুকান') : tr('Show password', 'পাসওয়ার্ড দেখান')} className="absolute right-2.5 top-2.5 text-[#625749]">
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="p-phone" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                  {tr('Phone Number', 'ফোন নম্বর')} <span className="text-[#332C24]">*</span>
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7D705F]" />
                  <input id="p-phone" type="tel" required minLength={7} value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field pl-10" placeholder="+91 98XXXXXXXX" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <SearchableSelect
                  id="p-state"
                  label={tr('State', 'রাজ্য')}
                  options={INDIAN_STATES}
                  value={stateName}
                  onChange={handleStateChange}
                  required
                  placeholder={tr('Search state...', 'রাজ্য খুঁজুন...')}
                />
                <SearchableSelect
                  id="p-district"
                  label={tr('District', 'জেলা')}
                  options={districtOptions}
                  value={district}
                  onChange={setDistrict}
                  required
                  disabled={!stateName}
                  placeholder={
                    stateName
                      ? tr('Search district...', 'জেলা খুঁজুন...')
                      : tr('Select state first', 'আগে রাজ্য নির্বাচন করুন')
                  }
                />
              </div>

              <button type="submit" className="ml-btn-moss w-full py-3 text-sm">
                {isCompletingGooglePatient
                  ? tr('Save & Continue to Dashboard', 'সংরক্ষণ করুন ও ড্যাশবোর্ডে যান')
                  : tr('Create Patient Account', 'রোগী অ্যাকাউন্ট তৈরি করুন')}
              </button>

              {!isCompletingGooglePatient && (
                <>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-[#7D705F]">
                    <span className="h-px flex-1 bg-[#2F4A3A]/10" />
                    <span>{tr('OR', 'অথবা')}</span>
                    <span className="h-px flex-1 bg-[#2F4A3A]/10" />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGoogleStart('patient')}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2F4A3A]/20 bg-white py-2.5 text-sm font-semibold text-[#2F4A3A] shadow-sm transition hover:bg-[#DCE2D6]/50 dark:bg-[#1D3025] dark:text-[#EDE5D8]"
                  >
                    <GoogleMark />
                    <span>{tr('Continue with Google', 'গুগল দিয়ে চালিয়ে যান')}</span>
                  </button>
                  {googleEnabled === false && (
                    <p className="text-center text-[10px] text-[#494035] dark:text-[#D8C8B4]">
                      {tr(
                        'Enable Google in Supabase Auth to activate Google OAuth sign-up. Email registration is ready now.',
                        'Google OAuth সাইন-আপ চালু করতে Supabase Auth-এ Google সক্রিয় করুন। ইমেইল নিবন্ধন এখন চালু আছে।'
                      )}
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
                <div className="space-y-3 rounded-2xl border border-[#9B8D7A]/60 bg-[#EDE5D8]/70 p-4 dark:bg-[#26211B]/60">
                  <div className="text-xs font-bold text-[#494035] dark:text-[#D8C8B4]">
                    {tr('Stage 1 — Verify Your Identity', 'ধাপ ১ — আপনার পরিচয় যাচাই করুন')}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGoogleStart('doctor')}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2F4A3A]/20 bg-white py-2.5 text-sm font-semibold text-[#2F4A3A] shadow-sm transition hover:bg-[#DCE2D6]/50"
                  >
                    <GoogleMark />
                    <span>{tr('Continue with Google', 'গুগল দিয়ে চালিয়ে যান')}</span>
                  </button>
                  {googleEnabled === false && (
                    <p className="text-[10px] text-[#494035] dark:text-[#D8C8B4]">
                      {tr(
                        'Google provider is awaiting setup in Supabase Auth. You can also use email/password below.',
                        'Supabase Auth-এ Google প্রোভাইডার সেটআপ বাকি আছে। আপনি নিচে ইমেইল ও পাসওয়ার্ড দিয়েও নিবন্ধন করতে পারেন।'
                      )}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowDoctorEmailForm((v) => !v)}
                    className="text-xs font-semibold text-[#2F4A3A] hover:underline dark:text-[#DCE2D6]"
                  >
                    {showDoctorEmailForm
                      ? tr('Hide email/password form', 'ইমেইল/পাসওয়ার্ড ফর্ম লুকান')
                      : tr('Or register with email and password', 'অথবা ইমেইল ও পাসওয়ার্ড দিয়ে নিবন্ধন করুন')}
                  </button>
                </div>
              )}

              {(oauthDoctor || showDoctorEmailForm) && (
                <form onSubmit={handleDoctorSubmit} className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-name" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        {tr('Full Name', 'সম্পূর্ণ নাম')} <span className="text-[#332C24]">*</span>
                      </label>
                      <input
                        id="d-name"
                        required
                        readOnly={Boolean(oauthDoctor)}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="input-field read-only:bg-[#DCE2D6]/60"
                      />
                    </div>
                    <div>
                      <label htmlFor="d-email" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        {tr('Email Address', 'ইমেইল ঠিকানা')} <span className="text-[#332C24]">*</span>
                      </label>
                      <input
                        id="d-email"
                        type="email"
                        required
                        readOnly={Boolean(oauthDoctor)}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="input-field read-only:bg-[#DCE2D6]/60"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-phone" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        {tr('Phone Number', 'ফোন নম্বর')}
                      </label>
                      <input id="d-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" placeholder="+91 98XXXXXXXX" />
                    </div>
                    {!oauthDoctor && (
                      <div>
                        <label htmlFor="d-pass" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                          {tr('Password', 'পাসওয়ার্ড')} <span className="text-[#332C24]">*</span>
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
                          <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? tr('Hide password', 'পাসওয়ার্ড লুকান') : tr('Show password', 'পাসওয়ার্ড দেখান')} className="absolute right-2.5 top-2.5 text-[#625749]">
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="d-hosp" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                      {tr('Hospital or Clinic Affiliation', 'হাসপাতাল বা ক্লিনিকের নাম')} <span className="text-[#332C24]">*</span>
                    </label>
                    <input
                      id="d-hosp"
                      required
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      className="input-field"
                      placeholder={tr('Enter your hospital or clinic name', 'আপনার হাসপাতাল বা ক্লিনিকের নাম লিখুন')}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <SearchableSelect
                      id="d-state"
                      label={tr('State', 'রাজ্য')}
                      options={INDIAN_STATES}
                      value={stateName}
                      onChange={handleStateChange}
                      required
                    />
                    <SearchableSelect
                      id="d-district"
                      label={tr('District', 'জেলা')}
                      options={districtOptions}
                      value={district}
                      onChange={setDistrict}
                      required
                      disabled={!stateName}
                      placeholder={
                        stateName
                          ? tr('Search district...', 'জেলা খুঁজুন...')
                          : tr('Select state first', 'আগে রাজ্য নির্বাচন করুন')
                      }
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-reg" className="mb-1 block text-xs font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        {tr('Medical Registration Number', 'মেডিকেল নিবন্ধন নম্বর')} <span className="text-[#332C24]">*</span>
                      </label>
                      <input
                        id="d-reg"
                        required
                        minLength={3}
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        className="input-field"
                        placeholder={tr(
                          'Enter your medical council registration number',
                          'আপনার মেডিকেল কাউন্সিল নিবন্ধন নম্বর লিখুন'
                        )}
                      />
                      <p className="mt-1 text-[10px] text-[#625749]">
                        {tr(
                          'Enter the registration number issued by your recognised medical registration authority.',
                          'আপনার স্বীকৃত মেডিকেল নিবন্ধন কর্তৃপক্ষ কর্তৃক প্রদত্ত নিবন্ধন নম্বরটি লিখুন।'
                        )}
                      </p>
                    </div>
                    <SearchableSelect
                      id="d-spec"
                      label={tr('Medical Specialty', 'চিকিৎসা বিশেষত্ব')}
                      options={MEDICAL_SPECIALTIES}
                      value={specialty}
                      onChange={setSpecialty}
                      required
                      placeholder={tr('Search specialty...', 'বিশেষত্ব খুঁজুন...')}
                      getOptionLabel={(s) => (isBn ? BN_SPECIALTIES[s] || s : s)}
                    />
                  </div>

                  {specialty === 'Other' && (
                    <input
                      required
                      value={customSpecialty}
                      onChange={(e) => setCustomSpecialty(e.target.value)}
                      placeholder={tr('Enter your medical specialty', 'আপনার চিকিৎসা বিশেষত্ব লিখুন')}
                      className="input-field"
                    />
                  )}

                  {oauthDoctor && (
                    <div className="rounded-2xl border border-dashed border-[#2F4A3A]/25 bg-white p-3.5 text-xs dark:bg-[#1D3025]">
                      <label htmlFor="d-evidence" className="flex cursor-pointer items-center gap-2 font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">
                        <Upload className="h-4 w-4 text-[#6E7C61]" />
                        <span>
                          {tr(
                            'Upload Professional Verification Document (Optional)',
                            'পেশাগত যাচাইকরণ নথি আপলোড করুন (ঐচ্ছিক)'
                          )}
                        </span>
                      </label>
                      <p className="mt-1 text-[10px] text-[#625749]">
                        {tr(
                          'You may upload a medical registration certificate or other relevant professional document to support verification (PDF, JPG, JPEG, PNG — max 10 MB).',
                          'যাচাইকরণে সহায়তার জন্য আপনি মেডিকেল নিবন্ধন সনদ বা প্রাসঙ্গিক পেশাগত নথি আপলোড করতে পারেন (PDF, JPG, JPEG, PNG — সর্বোচ্চ ১০ MB)।'
                        )}
                      </p>
                      <input
                        id="d-evidence"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                        className="mt-2 block w-full text-[11px]"
                      />
                      {evidenceFile && (
                        <div className="mt-1 text-[11px] font-semibold text-[#2F4A3A]">
                          {tr('Selected:', 'নির্বাচিত:')} {evidenceFile.name}
                        </div>
                      )}
                    </div>
                  )}

                  <button type="submit" className="ml-btn-moss w-full py-3 text-sm">
                    {tr('Submit for Verification', 'যাচাইকরণের জন্য জমা দিন')}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="text-center text-xs text-[#625749]">
            {tr('Already have an account?', 'ইতিমধ্যে অ্যাকাউন্ট আছে?')}{' '}
            <Link to={role === 'doctor' ? '/login/doctor' : '/login/patient'} className="font-bold text-[#2F4A3A] hover:underline dark:text-[#D8C8B4]">
              {tr('Sign in here', 'এখানে সাইন ইন করুন')}
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
};
