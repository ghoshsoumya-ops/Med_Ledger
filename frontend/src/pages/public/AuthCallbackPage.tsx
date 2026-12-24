import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { apiRequest } from '../../services/api';

/**
 * Handles Supabase Google OAuth redirects cleanly, exchanging the verified
 * Supabase access token for a role-enforced MedLedger JWT on the backend.
 */
export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const handledRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [isRecovery, setIsRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState<string | null>(null);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const handleCallback = async () => {
      if (!supabase) {
        setError('Supabase browser client is not configured (missing VITE_SUPABASE_URL or publishable key).');
        return;
      }

      // Detect Supabase password recovery link hash
      if (window.location.hash.includes('type=recovery')) {
        setIsRecovery(true);
        return;
      }

      const { data, error: sbErr } = await supabase.auth.getSession();
      if (sbErr || !data.session?.access_token) {
        setError(sbErr?.message || 'Google authentication session could not be verified. Please try again.');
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
        setError(err?.message || 'Unable to complete Google sign-in.');
      }
    };

    void handleCallback();
  }, [loginWithToken, navigate]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setRecoveryMsg(null);
    const { error: uErr } = await supabase.auth.updateUser({ password: newPassword });
    if (uErr) setRecoveryMsg(uErr.message);
    else setRecoveryMsg('Password updated successfully. You can now sign in with your new password.');
  };

  return (
    <AuthShell
      headline="Completing secure authentication."
      subtext="Verifying your identity and role permissions with MedLedger."
    >
      {isRecovery ? (
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <h1 className="text-xl font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">Set Your New Password</h1>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 characters)"
            className="input-field"
          />
          <button type="submit" className="ml-btn-moss w-full py-2.5 text-sm">
            Update Password
          </button>
          {recoveryMsg && (
            <div className="rounded-xl bg-[#EBF1EA] p-3 text-xs text-[#2F4F3E]">{recoveryMsg}</div>
          )}
          <Link to="/login/patient" className="block text-center text-xs font-semibold text-[#2F4F3E] hover:underline">
            Return to Login
          </Link>
        </form>
      ) : error ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-700">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1F2D25] dark:text-white">Sign-In Could Not Be Completed</h1>
          <p className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link to="/login/patient" className="ml-btn-moss px-5 py-2.5 text-xs">Patient Login</Link>
            <Link to="/login/doctor" className="ml-btn-cream px-5 py-2.5 text-xs">Doctor Login</Link>
          </div>
        </div>
      ) : (
        <MedLedgerHeartbeatLoader variant="card" message="Verifying your account..." />
      )}
    </AuthShell>
  );
};
