import React from 'react';
import iconLightSvg from '../../assets/medledger-icon.svg';
import iconDarkSvg from '../../assets/medledger-icon-dark.svg';

interface BrandLogoProps {
  compact?: boolean;
  variant?: 'auto' | 'light' | 'dark';
  className?: string;
}

/**
 * Reusable MedLedger Logo component supporting light, dark, and compact icon-only modes.
 */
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
              isDarkSurface ? 'text-[#FAF9F5]' : 'text-[#133A2A] dark:text-[#FAF9F5]'
            }`}
          >
            Med
            <span className={isDarkSurface ? 'text-[#5EEAD4]' : 'text-[#1F6E65] dark:text-[#5EEAD4]'}>
              Ledger
            </span>
          </div>
          <div
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
              isDarkSurface ? 'text-[#A7C4B5]' : 'text-[#526059] dark:text-[#9EB0A6]'
            }`}
          >
            Medical Memory
          </div>
        </div>
      )}
    </div>
  );
};
