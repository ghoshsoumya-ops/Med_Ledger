import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { apiRequest } from '../../services/api';

export const AboutPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  return (
    <div className="min-h-screen bg-[#EDE5D8] dark:bg-[#111D16]">
      <PublicNavbar />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12">
        <h1 className="text-3xl font-extrabold text-[#2F4A3A] dark:text-white">{t('nav.about')} — MedLedger</h1>
        <p className="text-base leading-relaxed text-[#494035] dark:text-[#D8C8B4]">
          {t('brand.supporting')} {t('brand.philosophy')}
        </p>
        <div className="card-surface space-y-3 p-6 text-sm text-[#494035] dark:text-[#D8C8B4]">
          <h2 className="text-lg font-semibold text-[#2F4A3A] dark:text-white">
            {tr('Clinical Boundaries', 'ক্লিনিকাল সীমারেখা')}
          </h2>
          <p>
            {tr(
              'MedLedger is a patient-centric continuity and medical memory layer. It is not a replacement for doctors, hospital electronic health records, or clinical decision-making.',
              'MedLedger একটি রোগী-কেন্দ্রিক চিকিৎসার ধারাবাহিকতা ও মেডিকেল মেমরি স্তর। এটি ডাক্তার, হাসপাতালের ইলেকট্রনিক স্বাস্থ্য রেকর্ড বা ক্লিনিকাল সিদ্ধান্তের বিকল্প নয়।'
            )}
          </p>
          <p>
            {tr(
              'AI-extracted items are always marked awaiting confirmation, missing facts are shown as Not recorded or Unknown, and the treating doctor remains responsible for all clinical decisions.',
              'AI-সংগৃহীত তথ্যগুলো সর্বদা নিশ্চিতকরণ বাকি হিসেবে চিহ্নিত থাকে, অনুপস্থিত তথ্য নথিভুক্ত নয় বা অজানা হিসেবে দেখানো হয় এবং সকল ক্লিনিকাল সিদ্ধান্তের দায়িত্ব চিকিৎসাধীন ডাক্তারের থাকে।'
            )}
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
    <div className="min-h-screen bg-[#EDE5D8] dark:bg-[#111D16]">
      <PublicNavbar />
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-12">
        <h1 className="text-3xl font-extrabold text-[#2F4A3A] dark:text-white">{t('landing.howTitle')}</h1>
        <div className="grid gap-5 md:grid-cols-2">
          {[
            { title: t('landing.stepAdd'), desc: t('landing.stepAddDesc') },
            { title: t('landing.stepOrganize'), desc: t('landing.stepOrganizeDesc') },
            { title: t('landing.stepShare'), desc: t('landing.stepShareDesc') },
            { title: t('landing.stepContinue'), desc: t('landing.stepContinueDesc') },
          ].map((s) => (
            <div key={s.title} className="card-surface p-6">
              <h2 className="text-lg font-semibold text-[#6E7C61]">{s.title}</h2>
              <p className="mt-2 text-sm text-[#494035] dark:text-[#D8C8B4]">{s.desc}</p>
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
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  return (
    <div className="min-h-screen bg-[#EDE5D8] dark:bg-[#111D16]">
      <PublicNavbar />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-[#6E7C61]" />
          <h1 className="text-3xl font-extrabold text-[#2F4A3A] dark:text-white">{t('nav.security')}</h1>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card-surface p-5">
            <Lock className="h-5 w-5 text-[#2F4A3A]" />
            <h2 className="mt-2 font-semibold">
              {tr('Geniffy Path 1 Isolation', 'Geniffy Path 1 বিচ্ছিন্নতা')}
            </h2>
            <p className="mt-1 text-sm text-[#494035] dark:text-[#D8C8B4]">
              {tr(
                'Each patient receives an isolated space (`user_patient_uuid`) derived from backend-authenticated identity.',
                'ব্যাকএন্ড-যাচাইকৃত পরিচয়ের ভিত্তিতে প্রতিটি রোগী একটি আলাদা স্পেস (`user_patient_uuid`) পান।'
              )}
            </p>
          </div>
          <div className="card-surface p-5">
            <CheckCircle2 className="h-5 w-5 text-[#2F4A3A]" />
            <h2 className="mt-2 font-semibold">
              {tr('Revocable Consent & Forget Me', 'বাতিলযোগ্য অনুমতি ও ফরগেট মি')}
            </h2>
            <p className="mt-1 text-sm text-[#494035] dark:text-[#D8C8B4]">
              {tr(
                'Every doctor read/write verifies active consent server-side. Patients can revoke grants or delete their entire memory space anytime.',
                'ডাক্তারের প্রতিটি দেখা বা সংরক্ষণের সময় সার্ভার-সাইডে সক্রিয় অনুমতি যাচাই করা হয়। রোগীরা যেকোনো সময় অনুমোদন বাতিল করতে বা সম্পূর্ণ মেমরি স্পেস মুছে ফেলতে পারেন।'
              )}
            </p>
          </div>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

const BN_SEVERITY: Record<string, string> = {
  mild: 'মৃদু',
  moderate: 'মাঝারি',
  severe: 'তীব্র',
  critical: 'জরুরি',
};

export const EmergencyPassportPublicPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiRequest(`/emergency/${token}`)
      .then(setData)
      .catch((e) => setError(e.message || '__fallback__'));
  }, [token]);

  const errorText =
    error === '__fallback__'
      ? tr('Unable to load emergency passport.', 'জরুরি পাসপোর্ট লোড করা যাচ্ছে না।')
      : error;

  return (
    <div className="min-h-screen bg-[#EDE5D8] dark:bg-[#111D16]">
      <PublicNavbar />
      <div className="mx-auto max-w-2xl px-4 py-10">
        {errorText ? (
          <div className="card-surface border-l-4 border-l-[#494035] p-6 text-[#332C24] dark:text-[#D8C8B4]">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-5 w-5" />
              <span>{tr('Emergency Passport Unavailable', 'জরুরি পাসপোর্ট উপলব্ধ নয়')}</span>
            </div>
            <p className="mt-2 text-sm">{errorText}</p>
          </div>
        ) : !data ? (
          <div className="card-surface p-6 text-sm">
            {tr('Loading emergency profile...', 'জরুরি প্রোফাইল লোড হচ্ছে...')}
          </div>
        ) : (
          <div className="card-surface space-y-5 p-6">
            <div className="border-b border-[#D2C7B8] pb-4 dark:border-[#9B8D7A]/30">
              <div className="text-xs font-semibold uppercase text-[#332C24]">
                {tr('Limited Emergency Health Passport', 'সীমিত জরুরি স্বাস্থ্য পাসপোর্ট')}
              </div>
              <h1 className="mt-1 text-2xl font-bold">{data.patient_name}</h1>
              <div className="text-xs text-[#625749]">
                {tr('ID:', 'আইডি:')} {data.medledger_patient_code}
              </div>
            </div>

            {data.blood_group && (
              <div>
                <div className="text-xs font-semibold uppercase text-[#625749]">
                  {tr('Blood Group', 'রক্তের গ্রুপ')}
                </div>
                <div className="text-lg font-bold text-[#332C24] dark:text-[#D8C8B4]">{data.blood_group}</div>
              </div>
            )}

            <div>
              <div className="text-xs font-semibold uppercase text-[#625749]">
                {tr('Critical Allergies', 'জরুরি অ্যালার্জি')}
              </div>
              {data.critical_allergies?.length ? (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[#332C24] dark:text-[#D8C8B4]">
                  {data.critical_allergies.map((a: any, i: number) => (
                    <li key={i}>
                      <strong>{a.allergen}</strong> —{' '}
                      {a.reaction || tr('Reaction unspecified', 'প্রতিক্রিয়া উল্লেখ নেই')} (
                      {isBn ? BN_SEVERITY[(a.severity || '').toLowerCase()] || a.severity : a.severity})
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[#625749]">
                  {tr('None shared or recorded.', 'কোনো তথ্য শেয়ার বা নথিভুক্ত করা হয়নি।')}
                </p>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-[#625749]">
                {tr('Current Medicines', 'বর্তমান ওষুধসমূহ')}
              </div>
              {data.current_medicines?.length ? (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                  {data.current_medicines.map((m: any, i: number) => (
                    <li key={i}>{m.name} {m.dosage} {m.frequency}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[#625749]">
                  {tr('None shared or recorded.', 'কোনো তথ্য শেয়ার বা নথিভুক্ত করা হয়নি।')}
                </p>
              )}
            </div>

            {data.emergency_contact?.name && (
              <div className="rounded-lg bg-[#EDE5D8] p-3 text-sm dark:bg-[#1D3025]">
                <strong>{tr('Emergency Contact:', 'জরুরি যোগাযোগ:')}</strong> {data.emergency_contact.name} ({data.emergency_contact.phone})
              </div>
            )}

            {data.emergency_notes && (
              <div className="text-xs text-[#494035] dark:text-[#9B8D7A]">
                <strong>{tr('Notes:', 'নোট:')}</strong> {data.emergency_notes}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
