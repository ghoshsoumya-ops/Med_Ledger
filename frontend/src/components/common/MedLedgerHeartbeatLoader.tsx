import React from 'react';

interface MedLedgerHeartbeatLoaderProps {
  message?: string;
  variant?: 'inline' | 'card' | 'fullscreen';
  percentage?: number;
  className?: string;
}

/**
 * Reusable ECG-inspired horizontal heartbeat waveform loader for MedLedger.
 * Supports optional staged percentage readout and translucent backdrop blur.
 * Respects prefers-reduced-motion automatically via CSS.
 */
export const MedLedgerHeartbeatLoader: React.FC<MedLedgerHeartbeatLoaderProps> = ({
  message = 'Connecting securely to MedLedger...',
  variant = 'card',
  percentage,
  className = '',
}) => {
  const waveform = (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-center ${className}`}
    >
      {typeof percentage === 'number' && (
        <span className="font-display text-xs font-extrabold tracking-[0.2em] text-[#344B3D] tabular-nums dark:text-[#F4DCC7]">
          {Math.max(0, Math.min(100, Math.round(percentage)))}%
        </span>
      )}
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-2xl ${
          variant === 'inline' ? 'h-9 w-28' : 'h-16 w-60 sm:w-72'
        } border border-[#2F4F3E]/12 bg-[#FAF8F3]/90 px-3 shadow-sm dark:border-[#C6D8C5]/15 dark:bg-[#16261E]/90`}
      >
        <svg
          viewBox="0 0 280 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          {/* Baseline faint sage waveform */}
          <path
            d="M 4 32 L 58 32 L 70 32 L 78 24 L 86 38 L 96 10 L 108 50 L 118 28 L 128 32 L 178 32 L 190 32 L 198 22 L 208 42 L 218 14 L 228 46 L 236 32 L 276 32"
            stroke="#C6D8C5"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="dark:stroke-[#2A4939]"
          />
          {/* Traveling bright moss + warm-peach ECG pulse */}
          <defs>
            <linearGradient id="ml-ecg-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3B624D" stopOpacity="0.15" />
              <stop offset="55%" stopColor="#2F4F3E" stopOpacity="1" />
              <stop offset="85%" stopColor="#C27848" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#F5CCA8" stopOpacity="0.2" />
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
      {message && (
        <span
          className={`font-medium tracking-wide text-[#2F4F3E] dark:text-[#DCE7DB] ${
            variant === 'inline' ? 'text-[11px]' : 'text-xs sm:text-sm'
          }`}
        >
          {message}
        </span>
      )}
    </div>
  );

  if (variant === 'fullscreen') {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#FAF8F3]/85 backdrop-blur-md dark:bg-[#0E1A14]/88">
        <div className="rounded-3xl border border-[#2F4F3E]/15 bg-white/95 px-8 py-9 shadow-elevated dark:border-[#C6D8C5]/15 dark:bg-[#16261E]/95">
          {waveform}
        </div>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className="rounded-3xl border border-[#2F4F3E]/12 bg-[#FAF8F3]/80 p-8 dark:border-[#C6D8C5]/15 dark:bg-[#14221B]">
        {waveform}
      </div>
    );
  }

  return waveform;
};
