import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { AuthHealthcareIllustration } from '../../components/illustrations/MedIllustrations';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/api';

interface LoginPageProps {
  defaultRole?: 'patient' | 'doctor' | 'admin';
}

export const LoginPage: React.FC<LoginPageProps> = ({ defaultRole = 'patient' }) => {
  const { t } = useTranslation();
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [roleTab, setRoleTab] = useState<'patient' | 'doctor' | 'admin'>(defaultRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const fillDemo = (preset: 'patient' | 'doctorA' | 'doctorB' | 'admin') => {
    if (preset === 'patient') {
      setRoleTab('patient');
      setEmail('ramesh.patient@medledger.demo');
      setPassword('PatientDemo#2026');
    } else if (preset === 'doctorA') {
      setRoleTab('doctor');
      setEmail('dr.sen@medledger.demo');
      setPassword('DoctorDemo#2026');
    } else if (preset === 'doctorB') {
      setRoleTab('doctor');
      setEmail('dr.chatterjee@medledger.demo');
      setPassword('DoctorDemo#2026');
    } else {
      setRoleTab('admin');
      setEmail('admin@medledger.demo');
      setPassword('MedLedgerAdmin#2026');
    }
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
      loginWithToken(res.access_token, res.user);
      if (res.user.role === 'doctor') navigate('/doctor');
      else if (res.user.role === 'admin') navigate('/admin');
      else navigate('/patient');
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async () => {
    setResetMsg(null);
    try {
      const res = await apiRequest('/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      setResetMsg(
        res.dev_reset_token ? `${res.message} Token: ${res.dev_reset_token}` : res.message
      );
      if (res.dev_reset_token) setResetToken(res.dev_reset_token);
    } catch (err: any) {
      setResetMsg(err.message);
    }
  };

  const handleConfirmReset = async () => {
    try {
      const res = await apiRequest('/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, new_password: newPassword }),
      });
      setResetMsg(res.message);
    } catch (err: any) {
      setResetMsg(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#EFF6FF] to-[#F0FDFA] dark:from-[#07111D] dark:via-[#0B1B2D] dark:to-[#092022]">
      <PublicNavbar />
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-elevated lg:grid-cols-12 dark:border-[#1E3248] dark:bg-[#0F1E2E]">
          {/* Left Visual Panel */}
          <div className="hidden flex-col justify-between bg-gradient-to-br from-[#102A43] via-[#173E66] to-[#0D9488] p-8 text-white lg:col-span-6 lg:flex">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#5EEAD4]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t('brand.tagline')}</span>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold leading-snug">
                Secure access to your persistent medical memory.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-blue-100">
                Patient-controlled consent, verified doctor access, and bilingual continuity across hospitals.
              </p>
            </div>
            <AuthHealthcareIllustration className="my-4 w-full" />
            <div className="space-y-2 text-xs text-blue-100">
              <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#5EEAD4]" /> Isolated patient memory spaces</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#5EEAD4]" /> Revocable time-bound doctor consent</div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-6 sm:p-8 lg:col-span-6">
            <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0A1624]">
              {(['patient', 'doctor', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleTab(r)}
                  className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition ${
                    roleTab === r
                      ? 'bg-white text-[#102A43] shadow-sm dark:bg-[#1D4ED8] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <h1 className="text-xl font-extrabold text-[#102A43] dark:text-white">
              {roleTab === 'doctor'
                ? t('auth.doctorLoginTitle')
                : roleTab === 'admin'
                ? t('auth.adminLoginTitle')
                : t('auth.patientLoginTitle')}
            </h1>

            {/* Synthetic Demo Quick-Fill */}
            <div className="mt-4 rounded-xl border border-teal-200 bg-[#F0FDFA] p-3 dark:border-teal-900/60 dark:bg-teal-950/30">
              <div className="text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">{t('auth.demoQuickFill')}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => fillDemo('patient')} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#102A43] ring-1 ring-slate-200 transition hover:bg-[#EFF6FF] dark:bg-[#13263B] dark:text-slate-200 dark:ring-[#1E3248]">
                  Patient (Ramesh)
                </button>
                <button type="button" onClick={() => fillDemo('doctorA')} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#102A43] ring-1 ring-slate-200 transition hover:bg-[#EFF6FF] dark:bg-[#13263B] dark:text-slate-200 dark:ring-[#1E3248]">
                  Doctor A (Hospital A)
                </button>
                <button type="button" onClick={() => fillDemo('doctorB')} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#102A43] ring-1 ring-slate-200 transition hover:bg-[#EFF6FF] dark:bg-[#13263B] dark:text-slate-200 dark:ring-[#1E3248]">
                  Doctor B (Hospital B)
                </button>
                <button type="button" onClick={() => fillDemo('admin')} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#102A43] ring-1 ring-slate-200 transition hover:bg-[#EFF6FF] dark:bg-[#13263B] dark:text-slate-200 dark:ring-[#1E3248]">
                  Admin
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.email')}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.password')}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 rounded-md p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? t('common.loading') : t('common.submit')}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between text-xs">
              <button type="button" onClick={() => setShowReset(!showReset)} className="font-semibold text-[#2563EB] hover:underline">
                {t('auth.forgotPassword')}
              </button>
              {roleTab === 'doctor' ? (
                <Link to="/register/doctor" className="font-semibold text-[#0D9488] hover:underline">
                  {t('auth.doctorRegTitle')}
                </Link>
              ) : (
                <Link to="/register/patient" className="font-semibold text-[#0D9488] hover:underline">
                  {t('auth.patientRegTitle')}
                </Link>
              )}
            </div>

            {showReset && (
              <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-[#1E3248]">
                <div className="flex items-center gap-1.5 font-bold text-[#102A43] dark:text-white">
                  <Lock className="h-3.5 w-3.5 text-[#0D9488]" />
                  <span>{t('auth.resetPassword')}</span>
                </div>
                <input
                  type="email"
                  placeholder={t('auth.email')}
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="input-field"
                />
                <button type="button" onClick={handleRequestReset} className="btn-secondary w-full">
                  Request Reset Token
                </button>
                {resetToken && (
                  <>
                    <input
                      type="text"
                      placeholder="Reset token"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="input-field"
                    />
                    <input
                      type="password"
                      placeholder="New password (min 8 chars)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="input-field"
                    />
                    <button type="button" onClick={handleConfirmReset} className="btn-primary w-full">
                      Confirm New Password
                    </button>
                  </>
                )}
                {resetMsg && <div className="rounded-lg bg-slate-100 p-2 dark:bg-[#13263B]">{resetMsg}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

interface RegisterPageProps {
  role: 'patient' | 'doctor';
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ role }) => {
  const { t, i18n } = useTranslation();
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [district, setDistrict] = useState('South 24 Parganas');
  const [hospitalName, setHospitalName] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = role === 'doctor' ? '/auth/doctor/register' : '/auth/patient/register';
      const body =
        role === 'doctor'
          ? {
              full_name: fullName,
              email,
              phone,
              password,
              preferred_language: i18n.language === 'bn' ? 'bn' : 'en',
              hospital_name: hospitalName,
              speciality,
              medical_registration_number: regNumber,
            }
          : {
              full_name: fullName,
              email,
              phone,
              password,
              district,
              preferred_language: i18n.language === 'bn' ? 'bn' : 'en',
            };
      const res = await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(body) });
      loginWithToken(res.access_token, res.user);
      navigate(role === 'doctor' ? '/doctor' : '/patient');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#EFF6FF] to-[#F0FDFA] dark:from-[#07111D] dark:via-[#0B1B2D] dark:to-[#092022]">
      <PublicNavbar />
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-elevated lg:grid-cols-12 dark:border-[#1E3248] dark:bg-[#0F1E2E]">
          <div className="hidden flex-col justify-between bg-gradient-to-br from-[#102A43] via-[#1D4ED8] to-[#0D9488] p-8 text-white lg:col-span-5 lg:flex">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#5EEAD4]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{role === 'doctor' ? 'Doctor Onboarding' : 'Patient Onboarding'}</span>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold leading-snug">
                {role === 'doctor'
                  ? 'Join verified clinicians delivering continuous care.'
                  : 'Own one portable medical memory across every hospital.'}
              </h2>
            </div>
            <AuthHealthcareIllustration className="my-4 w-full" />
            <p className="text-xs text-blue-100">{t('brand.tagline')}</p>
          </div>

          <div className="p-6 sm:p-8 lg:col-span-7">
            <div className="mb-4 flex gap-2 text-xs">
              <Link
                to="/register/patient"
                className={`rounded-xl px-3.5 py-1.5 font-semibold transition ${
                  role === 'patient'
                    ? 'bg-[#102A43] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-[#EFF6FF] dark:bg-[#13263B] dark:text-slate-300'
                }`}
              >
                Patient Registration
              </Link>
              <Link
                to="/register/doctor"
                className={`rounded-xl px-3.5 py-1.5 font-semibold transition ${
                  role === 'doctor'
                    ? 'bg-[#102A43] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-[#EFF6FF] dark:bg-[#13263B] dark:text-slate-300'
                }`}
              >
                Doctor Registration
              </Link>
            </div>

            <h1 className="text-xl font-extrabold text-[#102A43] dark:text-white">
              {role === 'doctor' ? t('auth.doctorRegTitle') : t('auth.patientRegTitle')}
            </h1>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.fullName')}</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.email')}</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.phone')}</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.password')}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 rounded-md p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {role === 'patient' ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.district')}</label>
                  <input value={district} onChange={(e) => setDistrict(e.target.value)} className="input-field" />
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.hospitalName')}</label>
                    <input required value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} className="input-field" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.speciality')}</label>
                      <input required value={speciality} onChange={(e) => setSpeciality(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">{t('auth.regNumber')}</label>
                      <input required value={regNumber} onChange={(e) => setRegNumber(e.target.value)} className="input-field" />
                    </div>
                  </div>
                </>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? t('common.loading') : t('common.submit')}
              </button>
            </form>
          </div>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};
