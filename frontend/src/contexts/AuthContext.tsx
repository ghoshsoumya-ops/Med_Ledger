import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../services/api';

export interface AuthUser {
  id: string;
  email: string;
  phone?: string | null;
  role: 'patient' | 'doctor' | 'admin';
  full_name: string;
  preferred_language: 'en' | 'bn';
  avatar_url?: string | null;
  auth_provider?: 'email' | 'google';
  needs_profile_completion?: boolean;
  missing_profile_fields?: string[];
  patient_profile?: {
    id: string;
    medledger_patient_code: string;
    state?: string | null;
    district?: string | null;
    blood_group?: string | null;
    blood_group_confirmed: boolean;
    geniffy_space_id: string;
  };
  doctor_profile?: {
    id: string;
    hospital_name: string;
    state?: string | null;
    district?: string | null;
    speciality: string;
    medical_registration_number: string;
    verification_status: 'pending' | 'verified' | 'rejected' | 'more_info_requested' | 'suspended';
    verification_notes?: string | null;
    evidence_file_name?: string | null;
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  loginWithToken: (token: string, user: AuthUser) => void;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const { i18n } = useTranslation();

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const token = localStorage.getItem('medledger-token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await apiRequest<AuthUser>('/auth/me');
      setUser(me);
      if (me.preferred_language && !localStorage.getItem('medledger-lang')) {
        i18n.changeLanguage(me.preferred_language);
      }
      return me;
    } catch {
      localStorage.removeItem('medledger-token');
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [i18n]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithToken = useCallback((token: string, nextUser: AuthUser) => {
    localStorage.setItem('medledger-token', token);
    setUser(nextUser);
    if (nextUser.preferred_language && !localStorage.getItem('medledger-lang')) {
      i18n.changeLanguage(nextUser.preferred_language);
      localStorage.setItem('medledger-lang', nextUser.preferred_language);
    }
  }, [i18n]);

  const logout = () => {
    localStorage.removeItem('medledger-token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithToken, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
