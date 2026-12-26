import React from 'react';
import iconLightSvg from '../../assets/medledger-icon.svg';
import iconDarkSvg from '../../assets/medledger-icon-dark.svg';

interface BrandLogoProps {
  compact?: boolean;
  variant?: 'auto' | 'light' | 'dark';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  variant = 'auto',
  className = '',
}) => {
  const isDarkSurface = variant === 'dark';

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {variant === 'auto' ? (
        <span className="ml-logo-living inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <img
            src={iconLightSvg}
            alt="MedLedger"
            className="h-9 w-9 rounded-xl shadow-sm dark:hidden"
          />
          <img
            src={iconDarkSvg}
            alt="MedLedger"
            className="hidden h-9 w-9 rounded-xl shadow-sm dark:block"
          />
        </span>
      ) : (
        <span className="ml-logo-living inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <img
            src={isDarkSurface ? iconDarkSvg : iconLightSvg}
            alt="MedLedger"
            className="h-9 w-9 rounded-xl shadow-sm"
          />
        </span>
      )}

      {!compact && (
        <div className="leading-tight">
          <div
            className={`text-lg font-extrabold tracking-tight ${
              isDarkSurface ? 'text-[#EDE5D8]' : 'text-[#2F4A3A] dark:text-[#EDE5D8]'
            }`}
          >
            Med
            <span className={isDarkSurface ? 'text-[#D8C8B4]' : 'text-[#6E7C61] dark:text-[#D8C8B4]'}>
              Ledger
            </span>
          </div>
          <div
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
              isDarkSurface ? 'text-[#D8C8B4]/80' : 'text-[#625749] dark:text-[#D8C8B4]/75'
            }`}
          >
            Medical Memory
          </div>
        </div>
      )}
    </div>
  );
};
