import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2, Clock, Home, ShieldCheck } from 'lucide-react';

interface PatientSuccessProps {
  patientCode?: string;
  onContinue: () => void;
}

const BN_VERIFICATION_STATUS: Record<string, string> = {
  pending: 'অপেক্ষমাণ',
  verified: 'যাচাইকৃত',
  rejected: 'প্রত্যাখ্যাত',
  more_info_requested: 'অতিরিক্ত তথ্য প্রয়োজন',
  suspended: 'স্থগিত',
};

export const PatientRegistrationSuccess: React.FC<PatientSuccessProps> = ({
  patientCode,
  onContinue,
}) => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  return (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="ml-success-ring absolute inset-0 rounded-full border-2 border-[#4B6756]/40 bg-[#DCE2D6]/70" />
        <span className="absolute -inset-2 rounded-full border border-[#D8C8B4]/60 opacity-70 animate-pulse" />
        <svg viewBox="0 0 80 80" className="relative h-20 w-20" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#2F4A3A" />
          <path
            d="M 24 41 L 35 52 L 56 29"
            fill="none"
            stroke="#EDE5D8"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ml-checkmark-draw"
          />
        </svg>
      </div>

      <h2 className="mt-6 text-2xl font-extrabold text-[#2F4A3A] dark:text-[#D8C8B4]">
        {tr('Your Medical Memory Starts Here.', 'আপনার মেডিকেল মেমরি এখান থেকেই শুরু।')}
      </h2>
      <p className="mt-2 max-w-sm text-sm text-[#47513E] dark:text-[#C3CCB8]">
        {tr(
          'Your MedLedger patient account has been created successfully.',
          'আপনার MedLedger রোগী অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।'
        )}
      </p>
      {patientCode && (
        <div className="mt-3 rounded-full border border-[#2F4A3A]/15 bg-[#DCE2D6] px-4 py-1 text-xs font-bold text-[#2F4A3A] dark:bg-[#1D3025] dark:text-[#D8C8B4]">
          {tr(`Patient ID: ${patientCode}`, `রোগী আইডি: ${patientCode}`)}
        </div>
      )}
      <button type="button" onClick={onContinue} className="ml-btn-moss mt-6 px-7 py-3 text-sm">
        <span>{tr('Continue to Dashboard', 'ড্যাশবোর্ডে এগিয়ে যান')}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

interface DoctorPendingProps {
  hospitalName?: string;
  speciality?: string;
  registrationNumber?: string;
  status?: string;
  notes?: string | null;
  onCheckStatus?: () => void;
}

export const DoctorVerificationPending: React.FC<DoctorPendingProps> = ({
  hospitalName,
  speciality,
  registrationNumber,
  status = 'pending',
  notes,
  onCheckStatus,
}) => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  const isRejected = status === 'rejected';
  const isMoreInfo = status === 'more_info_requested';
  const isSuspended = status === 'suspended';
  const statusDisplay = isBn
    ? BN_VERIFICATION_STATUS[status] || status.replace(/_/g, ' ')
    : status.replace(/_/g, ' ');

  return (
    <div className="flex flex-col items-center py-4 text-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span
          className={`absolute inset-0 rounded-full border-2 border-dashed ${
            isRejected || isSuspended
              ? 'border-[#9B8D7A]/70'
              : 'border-[#6E7C61]/70 nexa-ring-slow'
          }`}
        />
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm ${
            isRejected || isSuspended
              ? 'bg-[#D8C8B4] text-[#332C24] dark:bg-[#26211B]/60 dark:text-[#D8C8B4]'
              : 'bg-[#EDE5D8] text-[#494035] dark:bg-[#332C24] dark:text-[#D8C8B4]'
          }`}
        >
          {isRejected || isSuspended ? <ShieldCheck className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
        </div>
      </div>

      <h2 className="mt-5 text-xl font-extrabold text-[#2F4A3A] dark:text-[#D8C8B4]">
        {isRejected
          ? tr('Verification Not Approved', 'যাচাইকরণ অনুমোদিত হয়নি')
          : isSuspended
            ? tr('Account Access Suspended', 'অ্যাকাউন্ট অ্যাক্সেস স্থগিত')
            : isMoreInfo
              ? tr('Additional Information Requested', 'অতিরিক্ত তথ্য চাওয়া হয়েছে')
              : tr('Registration Submitted Successfully', 'নিবন্ধন সফলভাবে জমা হয়েছে')}
      </h2>

      <span
        className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
          isRejected || isSuspended
            ? 'border-[#9B8D7A] bg-[#E2D4C2] text-[#332C24] dark:bg-[#26211B]/40 dark:text-[#D8C8B4]'
            : 'border-[#9B8D7A] bg-[#EDE5D8] text-[#494035] dark:bg-[#332C24] dark:text-[#D8C8B4]'
        }`}
      >
        {isRejected
          ? tr('Status: Rejected', 'অবস্থা: প্রত্যাখ্যাত')
          : isSuspended
            ? tr('Status: Suspended', 'অবস্থা: স্থগিত')
            : isMoreInfo
              ? tr('Status: More Info Needed', 'অবস্থা: অতিরিক্ত তথ্য প্রয়োজন')
              : tr('Awaiting Admin Verification', 'অ্যাডমিন যাচাইকরণের অপেক্ষায়')}
      </span>

      <p className="mt-3 max-w-md text-xs leading-relaxed text-[#47513E] dark:text-[#C3CCB8]">
        {notes
          ? notes
          : isRejected
            ? tr(
                'Your doctor account remains stored, though verified access was not approved. Please contact the MedLedger administration team for clarification.',
                'আপনার ডাক্তার অ্যাকাউন্ট সংরক্ষিত আছে, তবে যাচাইকৃত অ্যাক্সেস অনুমোদিত হয়নি। বিস্তারিত জানতে অনুগ্রহ করে MedLedger অ্যাডমিন টিমের সাথে যোগাযোগ করুন।'
              )
            : isSuspended
              ? tr(
                  'Restricted doctor access is currently unavailable. Please contact MedLedger administration.',
                  'সীমাবদ্ধ ডাক্তার অ্যাক্সেস বর্তমানে উপলব্ধ নয়। অনুগ্রহ করে MedLedger অ্যাডমিনের সাথে যোগাযোগ করুন।'
                )
              : tr(
                  'Your professional details have been submitted. Our administration team will review your medical registration information before activating your verified doctor access.',
                  'আপনার পেশাগত তথ্য জমা দেওয়া হয়েছে। আপনার যাচাইকৃত ডাক্তার অ্যাক্সেস সক্রিয় করার আগে আমাদের অ্যাডমিন টিম আপনার মেডিকেল নিবন্ধন তথ্য পর্যালোচনা করবে।'
                )}
      </p>

      <div className="mt-4 w-full max-w-sm space-y-1.5 rounded-2xl border border-[#2F4A3A]/10 bg-[#EDE5D8] p-4 text-left text-xs dark:border-[#A4B297]/15 dark:bg-[#111D16]">
        <div className="flex justify-between gap-2">
          <span className="text-[#625749]">{tr('Registration Status', 'নিবন্ধনের অবস্থা')}</span>
          <strong className="capitalize text-[#2F4A3A] dark:text-[#D8C8B4]">{statusDisplay}</strong>
        </div>
        {speciality && (
          <div className="flex justify-between gap-2">
            <span className="text-[#625749]">{tr('Specialty', 'বিশেষত্ব')}</span>
            <strong className="text-[#2F4A3A] dark:text-white">{speciality}</strong>
          </div>
        )}
        {hospitalName && (
          <div className="flex justify-between gap-2">
            <span className="text-[#625749]">{tr('Hospital / Clinic', 'হাসপাতাল / ক্লিনিক')}</span>
            <strong className="text-right text-[#2F4A3A] dark:text-white">{hospitalName}</strong>
          </div>
        )}
        {registrationNumber && (
          <div className="flex justify-between gap-2">
            <span className="text-[#625749]">{tr('Reg. Number', 'নিবন্ধন নম্বর')}</span>
            <strong className="font-mono text-[#2F4A3A] dark:text-white">{registrationNumber}</strong>
          </div>
        )}
      </div>

      {/* Subtle pending progress track (no fake percentage!) */}
      {!isRejected && !isSuspended && (
        <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-[#DCE2D6] dark:bg-[#253C2E]">
          <div className="ml-pending-bar h-full w-1/3 rounded-full bg-[#4B6756]" />
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        {onCheckStatus && (
          <button type="button" onClick={onCheckStatus} className="ml-btn-moss px-5 py-2.5 text-xs">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{tr('Check Verification Status', 'যাচাইকরণের অবস্থা দেখুন')}</span>
          </button>
        )}
        <Link to="/" className="ml-btn-cream px-5 py-2.5 text-xs">
          <Home className="h-3.5 w-3.5" />
          <span>{tr('Back to Home', 'হোমে ফিরে যান')}</span>
        </Link>
      </div>
    </div>
  );
};

export const LoginSuccessFlash: React.FC<{ label?: string }> = ({ label }) => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const resolvedLabel =
    label ??
    tr(
      'Authenticated! Opening your MedLedger workspace...',
      'যাচাই সম্পন্ন! আপনার MedLedger ওয়ার্কস্পেস খোলা হচ্ছে...'
    );

  return (
    <div className="flex flex-col items-center py-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2F4A3A] text-[#EDE5D8] shadow-lg">
        <svg viewBox="0 0 60 60" className="h-10 w-10" aria-hidden="true">
          <path
            d="M 16 31 L 26 41 L 44 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ml-checkmark-draw"
          />
        </svg>
      </div>
      <p className="mt-4 text-sm font-bold text-[#2F4A3A] dark:text-[#D8C8B4]">{resolvedLabel}</p>
    </div>
  );
};
