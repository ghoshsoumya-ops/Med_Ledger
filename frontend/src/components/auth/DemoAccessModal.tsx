import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const { loginWithToken } = useAuth();
  const [loadingRole, setLoadingRole] = useState<'patient' | 'doctor' | 'admin' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const bnRoleName = (r: 'patient' | 'doctor' | 'admin') =>
    r === 'patient' ? 'রোগী' : r === 'doctor' ? 'ডাক্তার' : 'অ্যাডমিন';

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
      setError(err?.message || tr('Demo access is currently unavailable.', 'ডেমো অ্যাক্সেস বর্তমানে উপলব্ধ নয়।'));
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Demo Access', 'ডেমো অ্যাক্সেস')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111D16]/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#2F4A3A]/20 bg-[#EDE5D8] shadow-elevated dark:border-[#A4B297]/20 dark:bg-[#111D16]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#2F4A3A] px-5 py-3.5 text-[#EDE5D8]">
          <h2 className="text-sm font-extrabold tracking-wide">{tr('Demo Access', 'ডেমো অ্যাক্সেস')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close Demo Access', 'ডেমো অ্যাক্সেস বন্ধ করুন')}
            className="rounded-lg p-1 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-2xl border border-[#9B8D7A] bg-[#EDE5D8] p-3.5 text-xs text-[#494035] dark:bg-[#26211B] dark:text-[#D8C8B4]">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {tr(
                  'Demo access is intended exclusively for Buildathon judges and authorised demonstration purposes. Do not use synthetic demo accounts for real medical information.',
                  'ডেমো অ্যাক্সেস কেবল Buildathon বিচারক ও অনুমোদিত প্রদর্শনের উদ্দেশ্যে তৈরি। প্রকৃত চিকিৎসা তথ্যের জন্য সিন্থেটিক ডেমো অ্যাকাউন্ট ব্যবহার করবেন না।'
                )}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] opacity-90">
              {tr(
                'These accounts contain synthetic demonstration data.',
                'এই অ্যাকাউন্টগুলোতে সিন্থেটিক প্রদর্শনী ডেটা রয়েছে।'
              )}
            </p>
          </div>

          {loadingRole ? (
            <MedLedgerHeartbeatLoader
              variant="card"
              message={tr(
                `Starting synthetic ${loadingRole} demo session...`,
                `সিন্থেটিক ${bnRoleName(loadingRole)} ডেমো সেশন শুরু হচ্ছে...`
              )}
            />
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void startDemo('patient')}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#2F4A3A]/15 bg-white p-3.5 text-left transition hover:border-[#4B6756]/45 hover:bg-[#DCE2D6] dark:border-[#A4B297]/15 dark:bg-[#1D3025]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCE2D6] text-[#2F4A3A]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#2F4A3A] dark:text-white">
                    {tr('Patient Demo', 'রোগী ডেমো')}
                  </div>
                  <div className="text-[11px] text-[#625749] dark:text-[#A4B297]">
                    {tr(
                      'Synthetic multi-hospital records, Smart Share & Nexa',
                      'সিন্থেটিক বহু-হাসপাতাল রেকর্ড, স্মার্ট শেয়ার ও Nexa'
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void startDemo('doctor')}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#2F4A3A]/15 bg-white p-3.5 text-left transition hover:border-[#4B6756]/45 hover:bg-[#DCE2D6] dark:border-[#A4B297]/15 dark:bg-[#1D3025]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDE5D8] text-[#494035]">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#2F4A3A] dark:text-white">
                    {tr('Doctor Demo', 'ডাক্তার ডেমো')}
                  </div>
                  <div className="text-[11px] text-[#625749] dark:text-[#A4B297]">
                    {tr(
                      'Approved synthetic clinician workspace & consent briefing',
                      'অনুমোদিত সিন্থেটিক চিকিৎসক ওয়ার্কস্পেস ও অনুমতি ব্রিফিং'
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void startDemo('admin')}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#2F4A3A]/15 bg-white p-3.5 text-left transition hover:border-[#4B6756]/45 hover:bg-[#DCE2D6] dark:border-[#A4B297]/15 dark:bg-[#1D3025]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2F4A3A] text-[#D8C8B4]">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#2F4A3A] dark:text-white">
                    {tr('Admin Demo', 'অ্যাডমিন ডেমো')}
                  </div>
                  <div className="text-[11px] text-[#625749] dark:text-[#A4B297]">
                    {tr(
                      'Doctor verification queue & access audit overview',
                      'ডাক্তার যাচাইকরণ তালিকা ও অ্যাক্সেস অডিট সারসংক্ষেপ'
                    )}
                  </div>
                </div>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#9B8D7A] bg-[#E2D4C2] p-3 text-xs text-[#332C24] dark:bg-[#26211B]/40 dark:text-[#D8C8B4]">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
