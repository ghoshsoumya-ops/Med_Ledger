import React from 'react';

/**
 * Reusable MedLedger Fluid UI, Liquid Glass & Ambient Lighting Primitives.
 * Strictly honors Linen Cream (#EDE5D8), Warm Beige (#D8C8B4),
 * Mushroom Taupe (#9B8D7A), Olive Sage (#6E7C61), Forest Green (#2F4A3A).
 */

export const AmbientGlow: React.FC<{ restrained?: boolean; className?: string }> = ({
  restrained = false,
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`ml-ambient-canvas ${restrained ? 'ml-ambient-canvas--restrained' : ''} ${className}`}
  />
);

export const FluidButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'accent';
  }
> = ({ variant = 'primary', className = '', children, ...rest }) => {
  const base =
    variant === 'secondary'
      ? 'btn-secondary'
      : variant === 'accent'
        ? 'btn-accent'
        : 'btn-primary';
  return (
    <button className={`ml-fluid-btn ${base} ${className}`} {...rest}>
      {children}
    </button>
  );
};

export const GlassCard: React.FC<
  React.HTMLAttributes<HTMLDivElement> & {
    intensity?: 'strong' | 'moderate' | 'subtle';
  }
> = ({ intensity = 'moderate', className = '', children, ...rest }) => {
  const surface =
    intensity === 'strong'
      ? 'ml-editorial-glass'
      : intensity === 'subtle'
        ? 'card-surface'
        : 'ml-glass-card';
  return (
    <div className={`${surface} rounded-2xl ${className}`} {...rest}>
      {children}
    </div>
  );
};

export const LiquidPanel: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`ml-glass-hero rounded-3xl border border-[#9B8D7A]/35 p-6 dark:border-[#9B8D7A]/25 ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const FluidModal: React.FC<{
  open: boolean;
  onClose: () => void;
  titleId?: string;
  children: React.ReactNode;
}> = ({ open, onClose, titleId, children }) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111D16]/60 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="ml-glass-hero animate-ml-pop w-full max-w-lg rounded-3xl border border-[#9B8D7A]/40 p-6 shadow-elevated dark:border-[#9B8D7A]/30"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};
