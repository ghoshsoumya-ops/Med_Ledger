import React, { useRef, useState } from 'react';

interface TiltGlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Max tilt degrees along X/Y axes. Keep restrained (default 7°) for clinical polish. */
  maxTilt?: number;
  /** Slight scale-up zoom on hover (default 1.025). */
  hoverScale?: number;
  /** Optional internal gradient tint CSS string rendered inside the card under the pointer. */
  tintGradient?: string;
  /** Render as interactive button semantics when onClick is supplied. */
  as?: 'div' | 'button' | 'article';
  type?: 'button' | 'submit' | 'reset';
}

/**
 * Physical 3D mouse-tilting glassmorphic card with cursor-tracking internal gradient
 * illumination, gentle hover zoom, and subtle jelly press response.
 * Uses pure GPU-accelerated CSS transforms — smooth on integrated graphics laptops.
 */
export const TiltGlassCard: React.FC<TiltGlassCardProps> = ({
  children,
  className = '',
  maxTilt = 7,
  hoverScale = 1.022,
  tintGradient = 'radial-gradient(360px circle at var(--gx, 50%) var(--gy, 40%), rgba(244, 220, 199, 0.42), rgba(220, 232, 220, 0.24) 44%, transparent 72%)',
  as = 'div',
  onClick,
  style,
  type = 'button',
  ...rest
}) => {
  const ref = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState(false);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;

    el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    el.style.transform = `perspective(960px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(${hoverScale}, ${hoverScale}, 1) translateZ(6px)`;
  };

  const handleEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    setHovered(true);
  };

  const handleLeave = () => {
    setHovered(false);
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'perspective(960px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1) translateZ(0px)';
  };

  const sharedClass = `ml-tilt-card relative overflow-hidden transition-[transform,box-shadow,border-color] duration-300 ease-out active:scale-[0.988] will-change-transform ${className}`;
  const sharedProps = {
    ref: ref as any,
    className: sharedClass,
    onPointerMove: handleMove,
    onPointerEnter: handleEnter,
    onPointerLeave: handleLeave,
    onClick,
    style,
    ...rest,
  };

  const inner = (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-300 ${
          hovered ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ background: tintGradient }}
      />
      <div className="relative z-10 h-full w-full">{children}</div>
    </>
  );

  if (as === 'button') {
    return (
      <button type={type} {...(sharedProps as any)}>
        {inner}
      </button>
    );
  }
  if (as === 'article') {
    return <article {...(sharedProps as any)}>{inner}</article>;
  }
  return <div {...(sharedProps as any)}>{inner}</div>;
};
