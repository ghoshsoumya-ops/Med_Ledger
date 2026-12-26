import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { prefetchRoute } from '../../routes/preload';

/**
 * Global directional jelly-press handler, hover/focus route prefetcher, and
 * balanced ~760ms origin-based liquid page transition.
 *
 * Timing:
 *   - 0ms:    Liquid radial wave blooms immediately from exact click coordinates (x, y)
 *             while destination chunk prefetch begins immediately.
 *   - 220ms:  Client-side navigate() swaps the route cleanly behind the expanding crest
 *             (no white/black flash, never waits for unrelated API calls).
 *   - 760ms:  Liquid overlay dissolves smoothly and unmounts cleanly.
 */
export const GlobalFluidSystem: React.FC = () => {
  const navigate = useNavigate();
  const [wave, setWave] = useState<{ x: number; y: number; r: number; key: number } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const prefersReduced = () =>
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const INTERACTIVE_SELECTOR =
      'button:not(:disabled), .btn-primary, .btn-secondary, .btn-accent, .btn-navy, .btn-danger, .ml-btn-moss, .ml-btn-cream, .ml-nav-chip, .ml-fluid-btn';

    const MAJOR_ROUTE_PREFIXES = [
      '/get-started',
      '/login/',
      '/register/',
      '/patient',
      '/doctor',
      '/admin',
    ];

    let activeEl: HTMLElement | null = null;
    let navTimer = 0;
    let clearTimer = 0;

    const release = () => {
      if (!activeEl) return;
      const el = activeEl;
      activeEl = null;
      if (el.getAttribute('data-jelly') === 'press') {
        el.setAttribute('data-jelly', 'rebound');
        window.setTimeout(() => {
          if (el.getAttribute('data-jelly') === 'rebound') {
            el.removeAttribute('data-jelly');
          }
        }, 460);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReduced()) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('input, textarea, select, table, [data-no-jelly="true"]')) return;

      const el = target.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
      if (!el || el.hasAttribute('disabled')) return;
      if (el.getAttribute('aria-label') === 'Open Nexa AI Assistant') return;

      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const px = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const py = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const normX = (px / rect.width - 0.5) * 2;

      el.style.setProperty('--jx', `${((px / rect.width) * 100).toFixed(1)}%`);
      el.style.setProperty('--jy', `${((py / rect.height) * 100).toFixed(1)}%`);
      el.style.setProperty('--jskew', `${(normX * 2.4).toFixed(2)}deg`);
      el.setAttribute('data-jelly', 'press');
      activeEl = el;

      const maxDim = Math.max(rect.width, rect.height) * 2.4;
      const ripple = document.createElement('span');
      ripple.className = 'ml-jelly-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.left = `${px}px`;
      ripple.style.top = `${py}px`;
      ripple.style.width = `${maxDim}px`;
      ripple.style.height = `${maxDim}px`;
      el.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 600);
    };

    const maybePrefetch = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank') return;
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('/') && !href.startsWith('//')) {
        prefetchRoute(href);
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (prefersReduced()) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref.startsWith('/') || rawHref.startsWith('//')) return;

      const isMajor = MAJOR_ROUTE_PREFIXES.some((p) => rawHref.startsWith(p));
      if (!isMajor || rawHref === window.location.pathname) return;

      const x = e.clientX || window.innerWidth / 2;
      const y = e.clientY || window.innerHeight / 2;
      const maxDistX = Math.max(x, window.innerWidth - x);
      const maxDistY = Math.max(y, window.innerHeight - y);
      const r = Math.hypot(maxDistX, maxDistY) + 32;

      // Start prefetching immediately at t=0
      prefetchRoute(rawHref);

      const waveKey = Date.now();
      setWave({ x, y, r, key: waveKey });
      window.clearTimeout(navTimer);
      window.clearTimeout(clearTimer);

      e.preventDefault();
      // Swap destination route right behind the expanding liquid crest (no blank flash!)
      navTimer = window.setTimeout(() => {
        navigate(rawHref);
      }, 220);

      clearTimer = window.setTimeout(() => {
        setWave((prev) => (prev && prev.key === waveKey ? null : prev));
      }, 780);
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', release, { passive: true });
    document.addEventListener('pointerover', maybePrefetch, { passive: true });
    document.addEventListener('focusin', maybePrefetch, { passive: true });
    document.addEventListener('click', onClickCapture, true);

    return () => {
      window.clearTimeout(navTimer);
      window.clearTimeout(clearTimer);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
      document.removeEventListener('pointerover', maybePrefetch);
      document.removeEventListener('focusin', maybePrefetch);
      document.removeEventListener('click', onClickCapture, true);
    };
  }, [navigate]);

  if (!wave) return null;

  return (
    <div
      key={wave.key}
      aria-hidden="true"
      className="ml-liquid-transition-overlay"
      style={
        {
          '--ml-nav-x': `${wave.x}px`,
          '--ml-nav-y': `${wave.y}px`,
          '--ml-nav-r': `${wave.r}px`,
        } as React.CSSProperties
      }
    />
  );
};
