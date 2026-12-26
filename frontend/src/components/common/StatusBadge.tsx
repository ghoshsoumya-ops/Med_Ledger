import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Clock, HelpCircle, ShieldAlert, UserCheck } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

/**
 * Semantic status badges harmonized strictly within MedLedger's 5-color
 * Earthy Botanical MedTech palette (using distinct contrast, rings & icons):
 *   - Verified / Active: Olive Sage & Forest Green pill
 *   - Patient-reported: Warm Beige pill with Forest Green text
 *   - Pending / Warning: Mushroom Taupe soft tint with deep Taupe border
 *   - Critical / Revoked / Stopped: High-contrast Deep Forest/Taupe inverted pill
 */
const BN_STATUS_LABELS: Record<string, string> = {
  active: 'সক্রিয়',
  approved: 'অনুমোদিত',
  completed: 'সম্পন্ন',
  confirmed: 'নিশ্চিত',
  extracted: 'সংগৃহীত',
  pending: 'অপেক্ষমাণ',
  critical: 'জরুরি',
  severe: 'তীব্র',
  rejected: 'প্রত্যাখ্যাত',
  revoked: 'বাতিলকৃত',
  discontinued_by_doctor: 'ডাক্তার কর্তৃক বন্ধ',
  stopped_by_patient: 'রোগী কর্তৃক বন্ধ',
  warning: 'সতর্কতা',
  attention: 'মনোযোগ প্রয়োজন',
  moderate: 'মাঝারি',
  more_info_requested: 'অতিরিক্ত তথ্য প্রয়োজন',
  suspended: 'স্থগিত',
  unknown: 'অজানা',
  not_recorded: 'নথিভুক্ত নয়',
  unverified: 'অযাচাইকৃত',
  inactive: 'নিষ্ক্রিয়',
  expired: 'মেয়াদোত্তীর্ণ',
  draft: 'খসড়া',
  scheduled: 'নির্ধারিত',
  cancelled: 'বাতিল',
  resolved: 'সমাধান হয়েছে',
  open: 'খোলা',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const formatStatus = (s: string) =>
    isBn ? BN_STATUS_LABELS[s] || s.replace(/_/g, ' ') : s.replace(/_/g, ' ');

  switch (status) {
    case 'verified':
    case 'active':
    case 'approved':
    case 'completed':
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE2D6] px-2.5 py-0.5 text-xs font-semibold text-[#2F4A3A] ring-1 ring-[#6E7C61]/45 dark:bg-[#2F4A3A] dark:text-[#EDE5D8] dark:ring-[#6E7C61]/60">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#2F4A3A] dark:text-[#D8C8B4]" />
          {status === 'verified' ? t('common.verified') : formatStatus(status)}
        </span>
      );
    case 'patient_reported':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#D8C8B4]/75 px-2.5 py-0.5 text-xs font-semibold text-[#2F4A3A] ring-1 ring-[#9B8D7A]/45 dark:bg-[#26392D] dark:text-[#D8C8B4] dark:ring-[#9B8D7A]/45">
          <UserCheck className="h-3.5 w-3.5 text-[#47513E] dark:text-[#D8C8B4]" />
          {t('common.patientReported')}
        </span>
      );
    case 'ai_extracted_pending':
    case 'extracted':
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EDE5D8] px-2.5 py-0.5 text-xs font-semibold text-[#494035] ring-1 ring-[#9B8D7A]/55 dark:bg-[#332C24] dark:text-[#D8C8B4] dark:ring-[#9B8D7A]/50">
          <Clock className="h-3.5 w-3.5 text-[#625749] dark:text-[#D8C8B4]" />
          {status === 'ai_extracted_pending' ? t('common.aiPending') : formatStatus(status)}
        </span>
      );
    case 'critical':
    case 'severe':
    case 'rejected':
    case 'revoked':
    case 'discontinued_by_doctor':
    case 'stopped_by_patient':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#332C24] px-2.5 py-0.5 text-xs font-bold text-[#EDE5D8] ring-1 ring-[#D8C8B4]/50 dark:bg-[#D8C8B4] dark:text-[#111D16] dark:ring-[#2F4A3A]/40">
          <ShieldAlert className="h-3.5 w-3.5" />
          {formatStatus(status)}
        </span>
      );
    case 'warning':
    case 'attention':
    case 'moderate':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#D8C8B4] px-2.5 py-0.5 text-xs font-semibold text-[#332C24] ring-1 ring-[#494035]/35 dark:bg-[#494035] dark:text-[#EDE5D8] dark:ring-[#D8C8B4]/35">
          <AlertTriangle className="h-3.5 w-3.5" />
          {formatStatus(status)}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAE3DA] px-2.5 py-0.5 text-xs font-medium text-[#494035] ring-1 ring-[#9B8D7A]/40 dark:bg-[#223026] dark:text-[#D8C8B4] dark:ring-[#9B8D7A]/30">
          <HelpCircle className="h-3.5 w-3.5" />
          {formatStatus(status)}
        </span>
      );
  }
};
