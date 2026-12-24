import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/auth/AuthShell';
import { DoctorVerificationPending } from '../../components/common/AuthStatusAnimations';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Dedicated blocked screen for doctors whose account is pending, rejected,
 * awaiting more information, or suspended. Prevents accessing restricted doctor tools.
 */
export const DoctorPendingPage: React.FC = () => {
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
      badgeText="Doctor Verification Gate"
      headline="Your clinical credentials are protected."
      subtext="Only administrator-approved doctors can search consented patients or view clinical briefings."
    >
      {checking ? (
        <MedLedgerHeartbeatLoader variant="card" message="Checking your verification status..." />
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
              className="mx-auto mt-4 block text-xs font-semibold text-[#5F7365] hover:underline"
            >
              Sign out
            </button>
          )}
        </>
      )}
    </AuthShell>
  );
};
