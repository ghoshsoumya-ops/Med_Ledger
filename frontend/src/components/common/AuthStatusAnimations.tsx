import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Home, ShieldCheck } from 'lucide-react';

interface PatientSuccessProps {
  patientCode?: string;
  onContinue: () => void;
}

export const PatientRegistrationSuccess: React.FC<PatientSuccessProps> = ({
  patientCode,
  onContinue,
}) => (
  <div className="flex flex-col items-center py-6 text-center">
    <div className="relative flex h-28 w-28 items-center justify-center">
      <span className="ml-success-ring absolute inset-0 rounded-full border-2 border-[#3B624D]/40 bg-[#EBF1EA]/70" />
      <span className="absolute -inset-2 rounded-full border border-[#F5CCA8]/60 opacity-70 animate-pulse" />
      <svg viewBox="0 0 80 80" className="relative h-20 w-20" aria-hidden="true">
        <circle cx="40" cy="40" r="34" fill="#2F4F3E" />
        <path
          d="M 24 41 L 35 52 L 56 29"
          fill="none"
          stroke="#FAF8F3"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ml-checkmark-draw"
        />
      </svg>
    </div>

    <h2 className="mt-6 text-2xl font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">
      Your Medical Memory Starts Here.
    </h2>
    <p className="mt-2 max-w-sm text-sm text-[#425548] dark:text-[#D5E2D4]">
      Your MedLedger patient account has been created successfully.
    </p>
    {patientCode && (
      <div className="mt-3 rounded-full border border-[#2F4F3E]/15 bg-[#EBF1EA] px-4 py-1 text-xs font-bold text-[#2F4F3E] dark:bg-[#1E3629] dark:text-[#FBE6D4]">
        Patient ID: {patientCode}
      </div>
    )}
    <button type="button" onClick={onContinue} className="ml-btn-moss mt-6 px-7 py-3 text-sm">
      <span>Continue to Dashboard</span>
      <ArrowRight className="h-4 w-4" />
    </button>
  </div>
);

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
  const isRejected = status === 'rejected';
  const isMoreInfo = status === 'more_info_requested';
  const isSuspended = status === 'suspended';

  return (
    <div className="flex flex-col items-center py-4 text-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span
          className={`absolute inset-0 rounded-full border-2 border-dashed ${
            isRejected || isSuspended
              ? 'border-red-400/70'
              : 'border-[#C27848]/70 nexa-ring-slow'
          }`}
        />
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm ${
            isRejected || isSuspended
              ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
              : 'bg-[#FDF5EE] text-[#8E4B23] dark:bg-[#3A271B] dark:text-[#F5CCA8]'
          }`}
        >
          {isRejected || isSuspended ? <ShieldCheck className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
        </div>
      </div>

      <h2 className="mt-5 text-xl font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">
        {isRejected
          ? 'Verification Not Approved'
          : isSuspended
            ? 'Account Access Suspended'
            : isMoreInfo
              ? 'Additional Information Requested'
              : 'Registration Submitted Successfully'}
      </h2>

      <span
        className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
          isRejected || isSuspended
            ? 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'
            : 'border-[#E6B88F] bg-[#FDF5EE] text-[#8E4B23] dark:bg-[#3A271B] dark:text-[#F5CCA8]'
        }`}
      >
        {isRejected
          ? 'Status: Rejected'
          : isSuspended
            ? 'Status: Suspended'
            : isMoreInfo
              ? 'Status: More Info Needed'
              : 'Awaiting Admin Verification'}
      </span>

      <p className="mt-3 max-w-md text-xs leading-relaxed text-[#425548] dark:text-[#D5E2D4]">
        {notes
          ? notes
          : isRejected
            ? 'Your doctor account remains stored, though verified access was not approved. Please contact the MedLedger administration team for clarification.'
            : isSuspended
              ? 'Restricted doctor access is currently unavailable. Please contact MedLedger administration.'
              : 'Your professional details have been submitted. Our administration team will review your medical registration information before activating your verified doctor access.'}
      </p>

      <div className="mt-4 w-full max-w-sm space-y-1.5 rounded-2xl border border-[#2F4F3E]/12 bg-[#FAF8F3] p-4 text-left text-xs dark:border-[#C6D8C5]/15 dark:bg-[#14221B]">
        <div className="flex justify-between gap-2">
          <span className="text-[#5F7365]">Registration Status</span>
          <strong className="capitalize text-[#2F4F3E] dark:text-[#FBE6D4]">{status.replace(/_/g, ' ')}</strong>
        </div>
        {speciality && (
          <div className="flex justify-between gap-2">
            <span className="text-[#5F7365]">Specialty</span>
            <strong className="text-[#1F2D25] dark:text-white">{speciality}</strong>
          </div>
        )}
        {hospitalName && (
          <div className="flex justify-between gap-2">
            <span className="text-[#5F7365]">Hospital / Clinic</span>
            <strong className="text-right text-[#1F2D25] dark:text-white">{hospitalName}</strong>
          </div>
        )}
        {registrationNumber && (
          <div className="flex justify-between gap-2">
            <span className="text-[#5F7365]">Reg. Number</span>
            <strong className="font-mono text-[#1F2D25] dark:text-white">{registrationNumber}</strong>
          </div>
        )}
      </div>

      {/* Subtle pending progress track (no fake percentage!) */}
      {!isRejected && !isSuspended && (
        <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-[#DCE7DB] dark:bg-[#244132]">
          <div className="ml-pending-bar h-full w-1/3 rounded-full bg-[#3B624D]" />
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        {onCheckStatus && (
          <button type="button" onClick={onCheckStatus} className="ml-btn-moss px-5 py-2.5 text-xs">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Check Verification Status</span>
          </button>
        )}
        <Link to="/" className="ml-btn-cream px-5 py-2.5 text-xs">
          <Home className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>
    </div>
  );
};

export const LoginSuccessFlash: React.FC<{ label?: string }> = ({
  label = 'Authenticated! Opening your MedLedger workspace...',
}) => (
  <div className="flex flex-col items-center py-8 text-center">
    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2F4F3E] text-[#FAF8F3] shadow-lg">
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
    <p className="mt-4 text-sm font-bold text-[#2F4F3E] dark:text-[#FBE6D4]">{label}</p>
  </div>
);
