import React, { useEffect, useRef } from 'react';

interface AuthBackdropParticlesProps {
  variant?: 'patient' | 'doctor' | 'admin' | 'onboarding';
}

/**
 * Lightweight 60fps canvas ambient environment for Get Started, Login & Registration pages:
 *   - Gently rotating DNA double-helix silhouette with base-pair links
 *   - Slowly orbiting molecular ring tracks
 *   - Drifting biological particles & delicate network edges
 * Strictly uses MedLedger's 5 official Earthy Botanical colors:
 *   Forest Green #2F4A3A, Olive Sage #6E7C61, Mushroom Taupe #9B8D7A,
 *   Warm Beige #D8C8B4, Linen Cream #EDE5D8.
 * Non-obstructive, pauses when hidden, respects prefers-reduced-motion.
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

    const palette = ['#16251C', '#1D3025', '#2F4A3A', '#47513E', '#625749'];
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const isMobile = width < 768;
    const count = isMobile ? 22 : variant === 'admin' ? 36 : 48;

    const nodes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 197.3) % 100) * (width / 100),
      y: ((i * 131.7) % 100) * (height / 100),
      vx: Math.sin(i * 2.1) * 0.22,
      vy: Math.cos(i * 1.7) * 0.18,
      r: 2.6 + (i % 5) * 1.3,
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
      if (paused || !ctx) return;
      t += 0.013;
      ctx.clearRect(0, 0, width, height);

      const isDark = document.documentElement.classList.contains('dark');

      // Slowly orbiting molecular rings behind content
      const ox = width * (variant === 'onboarding' ? 0.5 : isMobile ? 0.5 : 0.18);
      const oy = height * (variant === 'onboarding' ? 0.5 : 0.48);
      const ringR1 = isMobile ? 130 : 210;
      const ringR2 = isMobile ? 185 : 300;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(t * 0.09);
      ctx.strokeStyle = isDark ? 'rgba(216,200,180,0.28)' : 'rgba(29,48,37,0.42)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR1, ringR1 * 0.46, 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isDark ? 'rgba(216,200,180,0.8)' : 'rgba(29,48,37,0.85)';
      ctx.beginPath();
      ctx.arc(Math.cos(t * 0.7) * ringR1, Math.sin(t * 0.7) * ringR1 * 0.46, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(-t * 0.14);
      ctx.strokeStyle = isDark ? 'rgba(110,124,97,0.34)' : 'rgba(71,81,62,0.45)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR2, ringR2 * 0.38, -0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Subtle DNA double-helix strand overlay
      const cx = width * (isMobile ? 0.86 : variant === 'onboarding' ? 0.85 : 0.84);
      const span = height * 0.88;
      const top = height * 0.06;
      const helixRungs = isMobile ? 16 : 24;
      for (let i = 0; i < helixRungs; i++) {
        const frac = i / (helixRungs - 1);
        const y = top + frac * span;
        const ang = frac * Math.PI * 3.4 + t * 0.85;
        const amp = isMobile ? 34 : 74;
        const x1 = cx + Math.cos(ang) * amp;
        const x2 = cx + Math.cos(ang + Math.PI) * amp;

        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.strokeStyle = isDark ? 'rgba(216,200,180,0.38)' : 'rgba(47,74,58,0.52)';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x1, y, 5.8, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(216,200,180,0.72)' : 'rgba(29,48,37,0.78)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x2, y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle =
          i % 3 === 0
            ? isDark
              ? 'rgba(164,178,151,0.85)'
              : 'rgba(71,81,62,0.82)'
            : i % 3 === 1
              ? isDark
                ? 'rgba(237,229,216,0.68)'
                : 'rgba(98,87,73,0.78)'
              : isDark
                ? 'rgba(216,200,180,0.78)'
                : 'rgba(47,74,58,0.72)';
        ctx.fill();
      }

      // Floating molecular particles & delicate links
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = width + 20;
        if (n.x > width + 20) n.x = -20;
        if (n.y < -20) n.y = height + 20;
        if (n.y > height + 20) n.y = -20;

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const d = Math.hypot(dx, dy);
          const maxDist = variant === 'doctor' ? 142 : variant === 'admin' ? 128 : 112;
          if (d < maxDist) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = isDark
              ? `rgba(216,200,180,${((1 - d / maxDist) * 0.3).toFixed(3)})`
              : `rgba(29,48,37,${((1 - d / maxDist) * 0.38).toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }

        const alpha = (isDark ? 0.52 : 0.68) + 0.2 * Math.sin(t * 2.0 + n.phase);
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
