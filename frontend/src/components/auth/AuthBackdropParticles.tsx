import React, { useEffect, useRef } from 'react';

interface AuthBackdropParticlesProps {
  variant?: 'patient' | 'doctor' | 'admin' | 'onboarding';
}

/**
 * Lightweight 60fps canvas ambient environment tailored for Auth & Get Started pages:
 *   - patient / onboarding: subtle DNA helix double-strand particles + drifting spheres
 *   - doctor: connected molecular / clinical data nodes
 *   - admin: structured geometric network lattice
 * Uses MedLedger's official palette (Deep Teal, Soft Eucalyptus, Mist Blue,
 * Champagne Gold, Soft Terracotta) with zero extra WebGL context cost.
 */
export const AuthBackdropParticles: React.FC<AuthBackdropParticlesProps> = ({
  variant = 'onboarding',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      if (/jsdom/i.test(navigator.userAgent || '')) return;
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx) return;

    const palette = ['#167C78', '#7B9BBB', '#C2DAD1', '#E7CF83', '#F0C5A9'];
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const isMobile = width < 768;
    const count = isMobile ? 22 : variant === 'admin' ? 34 : 46;

    const nodes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 197.3) % 100) * (width / 100),
      y: ((i * 131.7) % 100) * (height / 100),
      vx: (Math.sin(i * 2.1) * 0.22),
      vy: (Math.cos(i * 1.7) * 0.18),
      r: 2.2 + (i % 5) * 1.15,
      color: palette[i % palette.length],
      phase: i * 0.7,
    }));

    let raf = 0;
    let t = 0;
    let paused = document.hidden;

    const onVisibility = () => {
      paused = document.hidden;
    };
    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize, { passive: true });

    const draw = () => {
      raf = window.requestAnimationFrame(draw);
      if (paused) return;
      t += 0.014;
      ctx.clearRect(0, 0, width, height);

      // Subtle DNA helix strand overlay for patient & onboarding pages
      if (variant === 'patient' || variant === 'onboarding') {
        const cx = width * (isMobile ? 0.5 : 0.82);
        const span = height * 0.86;
        const top = height * 0.07;
        for (let i = 0; i < 24; i++) {
          const frac = i / 23;
          const y = top + frac * span;
          const ang = frac * Math.PI * 3.4 + t * 0.85;
          const amp = isMobile ? 42 : 78;
          const x1 = cx + Math.cos(ang) * amp;
          const x2 = cx + Math.cos(ang + Math.PI) * amp;

          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.strokeStyle = 'rgba(220, 229, 240, 0.36)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x1, y, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(36, 91, 89, 0.34)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x2, y, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = i % 3 === 0 ? 'rgba(232, 221, 187, 0.55)' : 'rgba(159, 194, 182, 0.45)';
          ctx.fill();
        }
      }

      // Floating fragmented molecular particles & connections
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = width + 20;
        if (n.x > width + 20) n.x = -20;
        if (n.y < -20) n.y = height + 20;
        if (n.y > height + 20) n.y = -20;

        if (variant === 'doctor' || variant === 'admin' || variant === 'onboarding') {
          for (let j = i + 1; j < nodes.length; j++) {
            const m = nodes[j];
            const dx = n.x - m.x;
            const dy = n.y - m.y;
            const d = Math.hypot(dx, dy);
            const maxDist = variant === 'doctor' ? 145 : variant === 'admin' ? 130 : 115;
            if (d < maxDist) {
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, m.y);
              ctx.strokeStyle = `rgba(36, 91, 89, ${(1 - d / maxDist) * 0.14})`;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
        }

        const alpha = 0.28 + 0.16 * Math.sin(t * 2.0 + n.phase);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    draw();
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};
