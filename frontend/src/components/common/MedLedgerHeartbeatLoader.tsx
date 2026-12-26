import React from 'react';
import { useTranslation } from 'react-i18next';

interface MedLedgerHeartbeatLoaderProps {
  message?: string;
  variant?: 'inline' | 'card' | 'fullscreen';
  percentage?: number;
  className?: string;
}

export const MedLedgerHeartbeatLoader: React.FC<MedLedgerHeartbeatLoaderProps> = ({
  message,
  variant = 'card',
  percentage,
  className = '',
}) => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const resolvedMessage =
    message !== undefined
      ? message
      : tr('Connecting securely to MedLedger...', 'নিরাপদে MedLedger-এর সাথে সংযুক্ত হচ্ছে...');
  const waveform = (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-center ${className}`}
    >
      {typeof percentage === 'number' && (
        <span className="font-display text-xs font-extrabold tracking-[0.2em] text-[#2F4A3A] tabular-nums dark:text-[#D8C8B4]">
          {Math.max(0, Math.min(100, Math.round(percentage)))}%
        </span>
      )}
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-2xl ${
          variant === 'inline' ? 'h-9 w-28' : 'h-16 w-60 sm:w-72'
        } border border-[#9B8D7A]/35 bg-[#EDE5D8]/90 px-3 shadow-sm dark:border-[#9B8D7A]/25 dark:bg-[#16251C]/90`}
      >
        <svg
          viewBox="0 0 280 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M 4 32 L 58 32 L 70 32 L 78 24 L 86 38 L 96 10 L 108 50 L 118 28 L 128 32 L 178 32 L 190 32 L 198 22 L 208 42 L 218 14 L 228 46 L 236 32 L 276 32"
            stroke="#9B8D7A"
            strokeOpacity="0.45"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="dark:stroke-[#6E7C61]"
          />
          <defs>
            <linearGradient id="ml-ecg-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6E7C61" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#2F4A3A" stopOpacity="1" />
              <stop offset="85%" stopColor="#6E7C61" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#D8C8B4" stopOpacity="0.35" />
            </linearGradient>
          </defs>
          <path
            d="M 4 32 L 58 32 L 70 32 L 78 24 L 86 38 L 96 10 L 108 50 L 118 28 L 128 32 L 178 32 L 190 32 L 198 22 L 208 42 L 218 14 L 228 46 L 236 32 L 276 32"
            stroke="url(#ml-ecg-grad)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ml-ecg-pulse"
          />
        </svg>
      </div>
      {resolvedMessage && (
        <span
          className={`font-medium tracking-wide text-[#2F4A3A] dark:text-[#D8C8B4] ${
            variant === 'inline' ? 'text-[11px]' : 'text-xs sm:text-sm'
          }`}
        >
          {resolvedMessage}
        </span>
      )}
    </div>
  );

  if (variant === 'fullscreen') {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#EDE5D8]/85 backdrop-blur-md dark:bg-[#111D16]/90">
        <div className="rounded-3xl border border-[#9B8D7A]/35 bg-[#F7F3EC]/95 px-8 py-9 shadow-elevated dark:border-[#9B8D7A]/25 dark:bg-[#16251C]/95">
          {waveform}
        </div>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className="rounded-3xl border border-[#9B8D7A]/30 bg-[#EDE5D8]/80 p-8 dark:border-[#9B8D7A]/20 dark:bg-[#16251C]">
        {waveform}
      </div>
    );
  }

  return waveform;
};
