import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const ROADMAP_SECTIONS = [
  { id: 'stats', num: '01', label: 'Statistics' },
  { id: 'about', num: '02', label: 'About MedLedger' },
  { id: 'how-it-works', num: '03', label: 'How It Works' },
  { id: 'benefits', num: '04', label: 'Core Features' },
  { id: 'nexa-showcase', num: '05', label: 'Nexa AI' },
  { id: 'medical-journey', num: '06', label: 'Medical Journey' },
  { id: 'security', num: '07', label: 'Security & Privacy' },
  { id: 'experience-cards', num: '08', label: 'Choose Portal' },
];

/**
 * Minimal frameless vertical Scroll Roadmap sitting directly over the ambient background.
 * Performance-tuned:
 *   - Progress line transform is written straight to DOM ref via rAF (ZERO React re-render per scroll pixel!).
 *   - Section offsets are cached on mount/resize (ZERO layout thrashing during scrolling!).
 *   - State updates fire ONLY when visibility boolean or active section ID changes.
 */
export const ScrollRoadmap: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const roadmapLabels: Record<string, string> = {
    stats: tr('Statistics', 'পরিসংখ্যান'),
    about: tr('About MedLedger', 'MedLedger সম্পর্কে'),
    'how-it-works': tr('How It Works', 'কীভাবে কাজ করে'),
    benefits: tr('Core Features', 'মূল বৈশিষ্ট্যসমূহ'),
    'nexa-showcase': tr('Nexa AI', 'Nexa AI'),
    'medical-journey': tr('Medical Journey', 'চিকিৎসা যাত্রা'),
    security: tr('Security & Privacy', 'নিরাপত্তা ও গোপনীয়তা'),
    'experience-cards': tr('Choose Portal', 'পোর্টাল বেছে নিন'),
  };
  const [visible, setVisible] = useState(false);
  const [activeId, setActiveId] = useState('about');
  const fillRef = useRef<HTMLSpanElement>(null);
  const visibleRef = useRef(false);
  const activeRef = useRef('about');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let raf = 0;
    let cachedOffsets: Array<{ id: string; top: number }> = [];
    let showThreshold = 520;
    let startY = 0;
    let rangeY = 1;
    let footerTop = 99999;

    const measure = () => {
      const statsEl = document.getElementById('stats');
      const footerEl = document.querySelector('footer');
      const vh = window.innerHeight;
      if (!statsEl) {
        cachedOffsets = [];
        return;
      }
      cachedOffsets = ROADMAP_SECTIONS.map((s) => {
        const el = document.getElementById(s.id);
        return { id: s.id, top: el ? el.offsetTop : 0 };
      });
      const statsBottom = statsEl.offsetTop + statsEl.offsetHeight * 0.7;
      showThreshold = Math.max(420, statsBottom - vh * 0.35);
      footerTop = footerEl ? (footerEl as HTMLElement).offsetTop : document.body.scrollHeight;
      startY = statsEl.offsetTop;
      rangeY = Math.max(1, footerTop - vh * 0.7 - startY);
    };

    const update = () => {
      raf = 0;
      if (!cachedOffsets.length) return;
      const scrollY = window.scrollY;
      const vh = window.innerHeight;
      const nextVis = scrollY > showThreshold && scrollY + vh * 0.85 <= footerTop;

      if (nextVis !== visibleRef.current) {
        visibleRef.current = nextVis;
        setVisible(nextVis);
      }

      const pct = Math.max(0, Math.min(1, (scrollY + vh * 0.45 - startY) / rangeY));
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleY(${pct.toFixed(4)})`;
      }

      let current = cachedOffsets[0].id;
      const probe = scrollY + vh * 0.42;
      for (const s of cachedOffsets) {
        if (s.top <= probe) current = s.id;
      }
      if (current !== activeRef.current) {
        activeRef.current = current;
        setActiveId(current);
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    update();
    // Re-measure once lazy 3D/fonts settle height
    const settleTimer = window.setTimeout(() => {
      measure();
      update();
    }, 800);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.clearTimeout(settleTimer);
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav
      aria-label={tr('Page Section Roadmap', 'পেজ সেকশন রোডম্যাপ')}
      aria-hidden={!visible}
      className={`fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end transition-all duration-500 ease-out xl:flex ${
        visible
          ? 'translate-x-0 opacity-100'
          : 'pointer-events-none translate-x-6 opacity-0'
      }`}
    >
      <div className="relative flex flex-col gap-3.5 py-2">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 right-[4px] top-3.5 w-[2px] rounded-full bg-[#9B8D7A]/45 dark:bg-[#6E7C61]/45"
        />
        <span
          ref={fillRef}
          aria-hidden="true"
          className="pointer-events-none absolute right-[4px] top-3.5 w-[2px] origin-top rounded-full bg-gradient-to-b from-[#6E7C61] to-[#2F4A3A] shadow-[0_0_10px_rgba(47,74,58,0.65)] will-change-transform dark:from-[#D8C8B4] dark:to-[#6E7C61] dark:shadow-[0_0_10px_rgba(216,200,180,0.65)]"
          style={{
            height: 'calc(100% - 1.75rem)',
            transform: 'scaleY(0)',
          }}
        />

        {ROADMAP_SECTIONS.map((s) => {
          const isActive = s.id === activeId;
          return (
            <button
              key={s.id}
              type="button"
              tabIndex={visible ? 0 : -1}
              onClick={() => jumpTo(s.id)}
              title={`${s.num} — ${roadmapLabels[s.id] || s.label}`}
              aria-label={`${tr('Jump to', 'এখানে যান')} ${s.num} ${roadmapLabels[s.id] || s.label}`}
              aria-current={isActive ? 'true' : undefined}
              className="group relative flex items-center justify-end gap-2.5 bg-transparent focus:outline-none"
            >
              <span
                className={`pointer-events-none whitespace-nowrap text-[11px] font-bold tracking-[0.04em] transition-all duration-200 ${
                  isActive
                    ? 'translate-x-0 text-[#1D3025] opacity-100 drop-shadow-[0_1px_6px_rgba(237,229,216,0.92)] dark:text-[#EDE5D8] dark:drop-shadow-[0_1px_6px_rgba(17,29,22,0.92)]'
                    : 'translate-x-1 text-[#2F4A3A]/80 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 dark:text-[#D8C8B4]/90'
                }`}
              >
                <span className="mr-1 opacity-75">{s.num}</span>
                {roadmapLabels[s.id] || s.label}
              </span>
              <span
                className={`relative z-10 flex h-2.5 w-2.5 items-center justify-center rounded-full border transition-all duration-200 ${
                  isActive
                    ? 'scale-125 border-[#2F4A3A] bg-[#2F4A3A] shadow-[0_0_12px_rgba(47,74,58,0.85)] dark:border-[#D8C8B4] dark:bg-[#D8C8B4] dark:shadow-[0_0_12px_rgba(216,200,180,0.85)]'
                    : 'border-[#9B8D7A] bg-[#EDE5D8]/90 hover:scale-110 hover:border-[#6E7C61] hover:bg-[#6E7C61] hover:shadow-[0_0_8px_rgba(110,124,97,0.65)] dark:border-[#9B8D7A]/80 dark:bg-[#24392C]'
                }`}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
};
