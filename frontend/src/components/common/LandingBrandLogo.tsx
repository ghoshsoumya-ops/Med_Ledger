import React from 'react';
import mossIcon from '../../assets/medledger-icon-moss.svg';

interface LandingBrandLogoProps {
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  className?: string;
}

/**
 * Landing-specific MedLedger emblem & wordmark using the restored
 * moss green, warm ivory, and light peach accent identity.
 */
export const LandingBrandLogo: React.FC<LandingBrandLogoProps> = ({
  variant = 'light',
  showTagline = false,
  className = '',
}) => {
  const isDark = variant === 'dark';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span className="ml-logo-living inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
        <img
          src={mossIcon}
          alt="MedLedger Logo"
          className="h-9 w-9 rounded-xl shadow-sm"
        />
      </span>
      <div className="flex flex-col leading-none">
        <span
          className={`text-[17px] font-bold tracking-tight ${
            isDark
              ? 'text-ivory'
              : 'text-moss-700 dark:text-ivory'
          }`}
        >
          Med<span className={isDark ? 'text-peach-200' : 'text-moss-500 dark:text-peach-200'}>Ledger</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 text-[10px] font-medium tracking-wide ${
              isDark ? 'text-sage-200/80' : 'text-sage-600 dark:text-sage-300'
            }`}
          >
            One Patient. One Medical Memory.
          </span>
        )}
      </div>
    </div>
  );
};
