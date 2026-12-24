import React, { useRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

interface MagneticProps {
  /** Max magnetic pull radius in pixels (restrained so clicking always feels exact). */
  strength?: number;
  className?: string;
  children: React.ReactNode;
}

function useMagnetic(strength: number) {
  const ref = useRef<HTMLElement>(null);

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * strength;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * strength;
    el.style.setProperty('--mx', `${Math.max(-strength, Math.min(strength, dx)).toFixed(1)}px`);
    el.style.setProperty('--my', `${Math.max(-strength, Math.min(strength, dy)).toFixed(1)}px`);
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--bx', `${px.toFixed(1)}%`);
    el.style.setProperty('--by', `${py.toFixed(1)}%`);
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--mx', '0px');
    el.style.setProperty('--my', '0px');
  };

  return { ref, onMove, onLeave };
}

export const MagneticButton: React.FC<
  MagneticProps & React.ButtonHTMLAttributes<HTMLButtonElement>
> = ({ strength = 6, className = '', children, ...rest }) => {
  const { ref, onMove, onLeave } = useMagnetic(strength);
  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`ml-magnetic-jelly ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export const MagneticLink: React.FC<MagneticProps & LinkProps> = ({
  strength = 6,
  className = '',
  children,
  ...rest
}) => {
  const { ref, onMove, onLeave } = useMagnetic(strength);
  return (
    <Link
      ref={ref as React.RefObject<HTMLAnchorElement>}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`ml-magnetic-jelly ${className}`}
      {...rest}
    >
      {children}
    </Link>
  );
};
