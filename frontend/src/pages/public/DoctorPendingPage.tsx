import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '../../components/auth/AuthShell';
import { DoctorVerificationPending } from '../../components/common/AuthStatusAnimations';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Dedicated blocked screen for doctors whose account is pending, rejected,
 * awaiting more information, or suspended. Prevents accessing restricted doctor tools.
 */
export const DoctorPendingPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  const doc = user?.doctor_profile;

  const handleCheck = async () => {
    setChecking(true);
    try {
      const fresh = await refreshUser();
      if (fresh?.doctor_profile?.verification_status === 'verified') {
        navigate('/doctor');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <AuthShell
      badgeText={tr('Doctor Verification Gate', 'ডাক্তার যাচাইকরণ ধাপ')}
      headline={tr('Your clinical credentials are protected.', 'আপনার চিকিৎসক পরিচয়পত্র সুরক্ষিত রয়েছে।')}
      subtext={tr(
        'Only administrator-approved doctors can search consented patients or view clinical briefings.',
        'কেবল অ্যাডমিন-অনুমোদিত ডাক্তাররাই অনুমতিপ্রাপ্ত রোগী খুঁজতে বা ক্লিনিকাল ব্রিফিং দেখতে পারেন।'
      )}
    >
      {checking ? (
        <MedLedgerHeartbeatLoader
          variant="card"
          message={tr('Checking your verification status...', 'আপনার যাচাইকরণের অবস্থা পরীক্ষা করা হচ্ছে...')}
        />
      ) : (
        <>
          <DoctorVerificationPending
            hospitalName={doc?.hospital_name}
            speciality={doc?.speciality}
            registrationNumber={doc?.medical_registration_number}
            status={doc?.verification_status || 'pending'}
            notes={doc?.verification_notes}
            onCheckStatus={() => void handleCheck()}
          />
          {user && (
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="mx-auto mt-4 block text-xs font-semibold text-[#625749] hover:underline"
            >
              {tr('Sign out', 'সাইন আউট')}
            </button>
          )}
        </>
      )}
    </AuthShell>
  );
};
