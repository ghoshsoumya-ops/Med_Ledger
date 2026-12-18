import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Clock, HelpCircle, ShieldAlert, UserCheck } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const { t } = useTranslation();

  switch (status) {
    case 'verified':
    case 'active':
    case 'approved':
    case 'completed':
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {status === 'verified' ? t('common.verified') : status.replace(/_/g, ' ')}
        </span>
      );
    case 'patient_reported':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300">
          <UserCheck className="h-3.5 w-3.5" />
          {t('common.patientReported')}
        </span>
      );
    case 'ai_extracted_pending':
    case 'extracted':
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          {status === 'ai_extracted_pending' ? t('common.aiPending') : status.replace(/_/g, ' ')}
        </span>
      );
    case 'critical':
    case 'severe':
    case 'rejected':
    case 'revoked':
    case 'discontinued_by_doctor':
    case 'stopped_by_patient':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300">
          <ShieldAlert className="h-3.5 w-3.5" />
          {status.replace(/_/g, ' ')}
        </span>
      );
    case 'warning':
    case 'attention':
    case 'moderate':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5" />
          {status.replace(/_/g, ' ')}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
          <HelpCircle className="h-3.5 w-3.5" />
          {status.replace(/_/g, ' ')}
        </span>
      );
  }
};
