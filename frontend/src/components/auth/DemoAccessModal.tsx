import React, { useState } from 'react';
import { AlertTriangle, Shield, Stethoscope, User, X } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { MedLedgerHeartbeatLoader } from '../common/MedLedgerHeartbeatLoader';

interface DemoAccessModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (role: 'patient' | 'doctor' | 'admin') => void;
}

/**
 * Isolated Demo Access modal for Buildathon judges & authorized demonstrations.
 * Never embeds or exposes passwords/emails in public JS bundles — delegates strictly
 * to the gated server-side `/api/v1/auth/demo-login` endpoint.
 */
export const DemoAccessModal: React.FC<DemoAccessModalProps> = ({ open, onClose, onSuccess }) => {
  const { loginWithToken } = useAuth();
  const [loadingRole, setLoadingRole] = useState<'patient' | 'doctor' | 'admin' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const startDemo = async (demoRole: 'patient' | 'doctor' | 'admin') => {
    setError(null);
    setLoadingRole(demoRole);
    try {
      const res = await apiRequest('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ demo_role: demoRole }),
      });
      loginWithToken(res.access_token, res.user);
      onClose();
      onSuccess(res.user.role);
    } catch (err: any) {
      setError(err?.message || 'Demo access is currently unavailable.');
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Demo Access"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14221B]/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#2F4F3E]/18 bg-[#FAF8F3] shadow-elevated dark:border-[#C6D8C5]/20 dark:bg-[#14221B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#2F4F3E] px-5 py-3.5 text-[#FAF8F3]">
          <h2 className="text-sm font-extrabold tracking-wide">Demo Access</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Demo Access"
            className="rounded-lg p-1 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-2xl border border-[#E6B88F] bg-[#FDF5EE] p-3.5 text-xs text-[#6B4229] dark:bg-[#2F2117] dark:text-[#F5CCA8]">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Demo access is intended exclusively for Buildathon judges and authorised demonstration purposes. Do not use synthetic demo accounts for real medical information.
              </span>
            </div>
            <p className="mt-1.5 text-[11px] opacity-90">
              These accounts contain synthetic demonstration data.
            </p>
          </div>

          {loadingRole ? (
            <MedLedgerHeartbeatLoader
              variant="card"
              message={`Starting synthetic ${loadingRole} demo session...`}
            />
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void startDemo('patient')}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#2F4F3E]/15 bg-white p-3.5 text-left transition hover:border-[#3B624D]/45 hover:bg-[#EBF1EA] dark:border-[#C6D8C5]/15 dark:bg-[#1C3327]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1EA] text-[#2F4F3E]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#1F2D25] dark:text-white">Patient Demo</div>
                  <div className="text-[11px] text-[#5F7365] dark:text-[#A6BFA7]">
                    Synthetic multi-hospital records, Smart Share &amp; Nexa
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void startDemo('doctor')}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#2F4F3E]/15 bg-white p-3.5 text-left transition hover:border-[#3B624D]/45 hover:bg-[#EBF1EA] dark:border-[#C6D8C5]/15 dark:bg-[#1C3327]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF5EE] text-[#8E4B23]">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#1F2D25] dark:text-white">Doctor Demo</div>
                  <div className="text-[11px] text-[#5F7365] dark:text-[#A6BFA7]">
                    Approved synthetic clinician workspace &amp; consent briefing
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void startDemo('admin')}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#2F4F3E]/15 bg-white p-3.5 text-left transition hover:border-[#3B624D]/45 hover:bg-[#EBF1EA] dark:border-[#C6D8C5]/15 dark:bg-[#1C3327]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2F4F3E] text-[#FBE6D4]">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#1F2D25] dark:text-white">Admin Demo</div>
                  <div className="text-[11px] text-[#5F7365] dark:text-[#A6BFA7]">
                    Doctor verification queue &amp; access audit overview
                  </div>
                </div>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
