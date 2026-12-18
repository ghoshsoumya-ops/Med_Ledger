import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { apiRequest } from '../../services/api';

export const AboutPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-[#FAF9F5] dark:bg-[#091310]">
      <PublicNavbar />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12">
        <h1 className="text-3xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">{t('nav.about')} — MedLedger</h1>
        <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {t('brand.supporting')} {t('brand.philosophy')}
        </p>
        <div className="card-surface space-y-3 p-6 text-sm text-slate-600 dark:text-slate-300">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Clinical Boundaries</h2>
          <p>
            MedLedger is a patient-centric continuity and medical memory layer. It is not a replacement for doctors,
            hospital electronic health records, or clinical decision-making.
          </p>
          <p>
            AI-extracted items are always marked awaiting confirmation, missing facts are shown as Not recorded or Unknown,
            and the treating doctor remains responsible for all clinical decisions.
          </p>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

export const HowItWorksPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-[#FAF9F5] dark:bg-[#091310]">
      <PublicNavbar />
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-12">
        <h1 className="text-3xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">{t('landing.howTitle')}</h1>
        <div className="grid gap-5 md:grid-cols-2">
          {[
            { title: t('landing.stepAdd'), desc: t('landing.stepAddDesc') },
            { title: t('landing.stepOrganize'), desc: t('landing.stepOrganizeDesc') },
            { title: t('landing.stepShare'), desc: t('landing.stepShareDesc') },
            { title: t('landing.stepContinue'), desc: t('landing.stepContinueDesc') },
          ].map((s) => (
            <div key={s.title} className="card-surface p-6">
              <h2 className="text-lg font-semibold text-[#0D9488]">{s.title}</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{s.desc}</p>
            </div>
          ))}
        </div>
        <div>
          <Link to="/register/patient" className="btn-primary">{t('landing.ctaPrimary')}</Link>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

export const SecurityPrivacyPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-[#FAF9F5] dark:bg-[#091310]">
      <PublicNavbar />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-[#1F6E65]" />
          <h1 className="text-3xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">{t('nav.security')}</h1>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card-surface p-5">
            <Lock className="h-5 w-5 text-[#2563EB]" />
            <h2 className="mt-2 font-semibold">Geniffy Path 1 Isolation</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Each patient receives an isolated space (`user_patient_uuid`) derived from backend-authenticated identity.
            </p>
          </div>
          <div className="card-surface p-5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-2 font-semibold">Revocable Consent &amp; Forget Me</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Every doctor read/write verifies active consent server-side. Patients can revoke grants or delete their entire memory space anytime.
            </p>
          </div>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

export const EmergencyPassportPublicPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiRequest(`/emergency/${token}`)
      .then(setData)
      .catch((e) => setError(e.message || 'Unable to load emergency passport.'));
  }, [token]);

  return (
    <div className="min-h-screen bg-[#F5F8FC] dark:bg-[#07111D]">
      <PublicNavbar />
      <div className="mx-auto max-w-2xl px-4 py-10">
        {error ? (
          <div className="card-surface border-l-4 border-l-red-600 p-6 text-red-700 dark:text-red-300">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-5 w-5" />
              <span>Emergency Passport Unavailable</span>
            </div>
            <p className="mt-2 text-sm">{error}</p>
          </div>
        ) : !data ? (
          <div className="card-surface p-6 text-sm">Loading emergency profile...</div>
        ) : (
          <div className="card-surface space-y-5 p-6">
            <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase text-red-600">Limited Emergency Health Passport</div>
              <h1 className="mt-1 text-2xl font-bold">{data.patient_name}</h1>
              <div className="text-xs text-slate-500">ID: {data.medledger_patient_code}</div>
            </div>

            {data.blood_group && (
              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">Blood Group</div>
                <div className="text-lg font-bold text-red-700 dark:text-red-300">{data.blood_group}</div>
              </div>
            )}

            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">Critical Allergies</div>
              {data.critical_allergies?.length ? (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-300">
                  {data.critical_allergies.map((a: any, i: number) => (
                    <li key={i}>
                      <strong>{a.allergen}</strong> — {a.reaction || 'Reaction unspecified'} ({a.severity})
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">None shared or recorded.</p>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">Current Medicines</div>
              {data.current_medicines?.length ? (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                  {data.current_medicines.map((m: any, i: number) => (
                    <li key={i}>{m.name} {m.dosage} {m.frequency}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">None shared or recorded.</p>
              )}
            </div>

            {data.emergency_contact?.name && (
              <div className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
                <strong>Emergency Contact:</strong> {data.emergency_contact.name} ({data.emergency_contact.phone})
              </div>
            )}

            {data.emergency_notes && (
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <strong>Notes:</strong> {data.emergency_notes}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
