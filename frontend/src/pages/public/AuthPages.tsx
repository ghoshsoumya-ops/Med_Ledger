import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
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
        res.dev_reset_token
          ? `${res.message} Token: ${res.dev_reset_token}`
          : res.message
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
    <div className="min-h-screen bg-[#FAF9F5] dark:bg-[#091310]">
      <PublicNavbar />
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="card-surface p-6 sm:p-8">
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-[#EEF3EE] p-1 dark:bg-[#152720]">
            {(['patient', 'doctor', 'admin'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleTab(r)}
                className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition ${
                  roleTab === r
                    ? 'bg-white text-[#133A2A] shadow-sm dark:bg-[#0D9488] dark:text-white'
                    : 'text-[#526059] dark:text-[#9EB0A6]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <h1 className="text-xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">
            {roleTab === 'doctor'
              ? t('auth.doctorLoginTitle')
              : roleTab === 'admin'
              ? t('auth.adminLoginTitle')
              : t('auth.patientLoginTitle')}
          </h1>

          {/* Synthetic Demo Quick-Fill */}
          <div className="mt-4 rounded-lg border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-900 dark:bg-teal-950/30">
            <div className="text-xs font-semibold text-[#0D9488]">{t('auth.demoQuickFill')}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => fillDemo('patient')} className="rounded bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                Patient (Ramesh)
              </button>
              <button type="button" onClick={() => fillDemo('doctorA')} className="rounded bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                Doctor A (Hospital A)
              </button>
              <button type="button" onClick={() => fillDemo('doctorB')} className="rounded bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                Doctor B (Hospital B)
              </button>
              <button type="button" onClick={() => fillDemo('admin')} className="rounded bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                Admin
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">{t('auth.email')}</label>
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
              <label className="mb-1 block text-xs font-medium">{t('auth.password')}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? t('common.loading') : t('common.submit')}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <button type="button" onClick={() => setShowReset(!showReset)} className="text-[#2563EB] hover:underline">
              {t('auth.forgotPassword')}
            </button>
            {roleTab === 'doctor' ? (
              <Link to="/register/doctor" className="text-[#0D9488] hover:underline">
                {t('auth.doctorRegTitle')}
              </Link>
            ) : (
              <Link to="/register/patient" className="text-[#0D9488] hover:underline">
                {t('auth.patientRegTitle')}
              </Link>
            )}
          </div>

          {showReset && (
            <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
              <div className="font-semibold">{t('auth.resetPassword')}</div>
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
              {resetMsg && <div className="rounded bg-slate-100 p-2 dark:bg-slate-800">{resetMsg}</div>}
            </div>
          )}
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
    <div className="min-h-screen bg-[#FAF9F5] dark:bg-[#091310]">
      <PublicNavbar />
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="card-surface p-6 sm:p-8">
          <div className="mb-4 flex gap-2 text-xs">
            <Link to="/register/patient" className={`rounded-xl px-3 py-1.5 font-semibold ${role === 'patient' ? 'bg-[#133A2A] text-white' : 'bg-[#EEF3EE] text-[#526059] dark:bg-[#152720] dark:text-[#9EB0A6]'}`}>
              Patient Registration
            </Link>
            <Link to="/register/doctor" className={`rounded-xl px-3 py-1.5 font-semibold ${role === 'doctor' ? 'bg-[#133A2A] text-white' : 'bg-[#EEF3EE] text-[#526059] dark:bg-[#152720] dark:text-[#9EB0A6]'}`}>
              Doctor Registration
            </Link>
          </div>

          <h1 className="text-xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">
            {role === 'doctor' ? t('auth.doctorRegTitle') : t('auth.patientRegTitle')}
          </h1>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">{t('auth.fullName')}</label>
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">{t('auth.email')}</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t('auth.phone')}</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{t('auth.password')}</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" />
            </div>

            {role === 'patient' ? (
              <div>
                <label className="mb-1 block text-xs font-medium">{t('auth.district')}</label>
                <input value={district} onChange={(e) => setDistrict(e.target.value)} className="input-field" />
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium">{t('auth.hospitalName')}</label>
                  <input required value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} className="input-field" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">{t('auth.speciality')}</label>
                    <input required value={speciality} onChange={(e) => setSpeciality(e.target.value)} className="input-field" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">{t('auth.regNumber')}</label>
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
      <PublicFooter />
    </div>
  );
};
