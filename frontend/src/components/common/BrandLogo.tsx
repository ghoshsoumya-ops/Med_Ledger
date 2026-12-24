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
        <>
          <img
            src={iconLightSvg}
            alt="MedLedger"
            className="h-9 w-9 shrink-0 rounded-xl shadow-sm dark:hidden"
          />
          <img
            src={iconDarkSvg}
            alt="MedLedger"
            className="hidden h-9 w-9 shrink-0 rounded-xl shadow-sm dark:block"
          />
        </>
      ) : (
        <img
          src={isDarkSurface ? iconDarkSvg : iconLightSvg}
          alt="MedLedger"
          className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
        />
      )}

      {!compact && (
        <div className="leading-tight">
          <div
            className={`text-lg font-extrabold tracking-tight ${
              isDarkSurface ? 'text-white' : 'text-[#344B3D] dark:text-white'
            }`}
          >
            Med
            <span className={isDarkSurface ? 'text-[#E7CF83]' : 'text-[#167C78] dark:text-[#E7CF83]'}>
              Ledger
            </span>
          </div>
          <div
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
              isDarkSurface ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Medical Memory
          </div>
        </div>
      )}
    </div>
  );
};
