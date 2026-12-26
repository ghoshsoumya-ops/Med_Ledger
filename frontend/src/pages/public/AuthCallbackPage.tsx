import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { apiRequest } from '../../services/api';

type CallbackErrorState =
  | { type: 'config' }
  | { type: 'session'; raw?: string }
  | { type: 'exchange'; raw?: string };

/**
 * Handles Supabase Google OAuth redirects cleanly, exchanging the verified
 * Supabase access token for a role-enforced MedLedger JWT on the backend.
 */
export const AuthCallbackPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const handledRef = useRef(false);
  const [errorState, setErrorState] = useState<CallbackErrorState | null>(null);
  const [isRecovery, setIsRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryState, setRecoveryState] = useState<{ ok: boolean; raw?: string } | null>(null);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const handleCallback = async () => {
      if (!supabase) {
        setErrorState({ type: 'config' });
        return;
      }

      // Detect Supabase password recovery link hash
      if (window.location.hash.includes('type=recovery')) {
        setIsRecovery(true);
        return;
      }

      const { data, error: sbErr } = await supabase.auth.getSession();
      if (sbErr || !data.session?.access_token) {
        setErrorState({ type: 'session', raw: sbErr?.message });
        return;
      }

      const intendedRole = sessionStorage.getItem('medledger-oauth-role') as 'patient' | 'doctor' | null;
      sessionStorage.removeItem('medledger-oauth-role');

      try {
        const res = await apiRequest('/auth/oauth/supabase/exchange', {
          method: 'POST',
          body: JSON.stringify({
            supabase_access_token: data.session.access_token,
            intended_role: intendedRole === 'doctor' ? 'doctor' : intendedRole === 'patient' ? 'patient' : null,
            preferred_language: localStorage.getItem('medledger-lang') === 'bn' ? 'bn' : 'en',
          }),
        });

        if (res.status === 'doctor_onboarding_required') {
          navigate('/register/doctor', {
            replace: true,
            state: {
              oauthOnboarding: {
                onboarding_token: res.onboarding_token,
                email: res.email,
                full_name: res.full_name,
                avatar_url: res.avatar_url,
              },
            },
          });
          return;
        }

        loginWithToken(res.access_token, res.user);
        if (res.user.role === 'doctor') {
          if (res.user.doctor_profile?.verification_status !== 'verified') {
            navigate('/doctor/pending', { replace: true });
          } else {
            navigate('/doctor', { replace: true });
          }
          return;
        }
        if (res.user.needs_profile_completion) {
          navigate('/register/patient?complete=1', { replace: true });
          return;
        }
        navigate('/patient', { replace: true });
      } catch (err: any) {
        await supabase.auth.signOut().catch(() => {});
        setErrorState({ type: 'exchange', raw: err?.message });
      }
    };

    void handleCallback();
  }, [loginWithToken, navigate]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setRecoveryState(null);
    const { error: uErr } = await supabase.auth.updateUser({ password: newPassword });
    if (uErr) setRecoveryState({ ok: false, raw: uErr.message });
    else setRecoveryState({ ok: true });
  };

  const errorMessage = errorState
    ? errorState.type === 'config'
      ? tr(
          'Supabase browser client is not configured (missing VITE_SUPABASE_URL or publishable key).',
          'Supabase ব্রাউজার ক্লায়েন্ট কনফিগার করা হয়নি (VITE_SUPABASE_URL বা publishable key অনুপস্থিত)।'
        )
      : errorState.type === 'session'
        ? errorState.raw ||
          tr(
            'Google authentication session could not be verified. Please try again.',
            'গুগল অথেনটিকেশন সেশন যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          )
        : errorState.raw ||
          tr('Unable to complete Google sign-in.', 'গুগল সাইন-ইন সম্পন্ন করা যায়নি।')
    : null;

  const recoveryMsg = recoveryState
    ? recoveryState.ok
      ? tr(
          'Password updated successfully. You can now sign in with your new password.',
          'পাসওয়ার্ড সফলভাবে আপডেট হয়েছে। এখন আপনি নতুন পাসওয়ার্ড দিয়ে সাইন ইন করতে পারেন।'
        )
      : recoveryState.raw
    : null;

  return (
    <AuthShell
      headline={tr('Completing secure authentication.', 'নিরাপদ যাচাইকরণ সম্পন্ন হচ্ছে।')}
      subtext={tr(
        'Verifying your identity and role permissions with MedLedger.',
        'MedLedger-এর মাধ্যমে আপনার পরিচয় ও ভূমিকার অনুমতি যাচাই করা হচ্ছে।'
      )}
    >
      {isRecovery ? (
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <h1 className="text-xl font-extrabold text-[#2F4A3A] dark:text-[#D8C8B4]">
            {tr('Set Your New Password', 'আপনার নতুন পাসওয়ার্ড সেট করুন')}
          </h1>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={tr('New password (min 8 characters)', 'নতুন পাসওয়ার্ড (ন্যূনতম ৮ অক্ষর)')}
            className="input-field"
          />
          <button type="submit" className="ml-btn-moss w-full py-2.5 text-sm">
            {tr('Update Password', 'পাসওয়ার্ড আপডেট করুন')}
          </button>
          {recoveryMsg && (
            <div className="rounded-xl bg-[#DCE2D6] p-3 text-xs text-[#2F4A3A]">{recoveryMsg}</div>
          )}
          <Link to="/login/patient" className="block text-center text-xs font-semibold text-[#2F4A3A] hover:underline">
            {tr('Return to Login', 'লগইনে ফিরে যান')}
          </Link>
        </form>
      ) : errorMessage ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D8C8B4] text-[#332C24]">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#2F4A3A] dark:text-white">
            {tr('Sign-In Could Not Be Completed', 'সাইন-ইন সম্পন্ন করা যায়নি')}
          </h1>
          <p className="rounded-2xl border border-[#9B8D7A] bg-[#E2D4C2] p-3.5 text-xs text-[#332C24] dark:bg-[#26211B]/40 dark:text-[#D8C8B4]">
            {errorMessage}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link to="/login/patient" className="ml-btn-moss px-5 py-2.5 text-xs">
              {tr('Patient Login', 'রোগী লগইন')}
            </Link>
            <Link to="/login/doctor" className="ml-btn-cream px-5 py-2.5 text-xs">
              {tr('Doctor Login', 'ডাক্তার লগইন')}
            </Link>
          </div>
        </div>
      ) : (
        <MedLedgerHeartbeatLoader
          variant="card"
          message={tr('Verifying your account...', 'আপনার অ্যাকাউন্ট যাচাই করা হচ্ছে...')}
        />
      )}
    </AuthShell>
  );
};
