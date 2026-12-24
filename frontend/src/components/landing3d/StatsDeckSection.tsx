import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Brain, Globe, Layers, Timer } from 'lucide-react';
import { OdometerNumber } from '../ui/OdometerNumber';
import { TiltGlassCard } from '../ui/TiltGlassCard';

const STATS = [
  {
    value: 30,
    suffix: 's',
    label: 'Medical Briefing',
    note: 'Target / demonstration capability',
    detail: 'Concise reason-specific briefing surfacing allergies, meds & duplicate labs.',
    icon: <Timer className="h-5 w-5" />,
    tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(244,220,199,0.55), rgba(220,232,220,0.22) 48%, transparent 74%)',
    bgClass: 'from-[#FCF3EA]/90 via-[#F5F1E8]/85 to-[#DCE8DC]/55 dark:from-[#2A2018]/85 dark:via-[#192820]/80 dark:to-[#16241C]/85',
    badgeClass: 'bg-peach-100/80 text-[#8C401B] dark:bg-[#3A271B] dark:text-peach-100',
    stackOffset: { x: 185, y: 8, r: -8, z: 1 },
  },
  {
    value: 3,
    suffix: '',
    label: 'Dedicated Access Modes',
    note: 'Patient • Doctor • Admin',
    detail: 'Strict role-isolated workspaces with consent-gated clinical access.',
    icon: <Layers className="h-5 w-5" />,
    tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(220,232,220,0.6), rgba(52,75,61,0.12) 48%, transparent 74%)',
    bgClass: 'from-[#EEF4EE]/92 via-[#F5F1E8]/85 to-[#DCE8DC]/65 dark:from-[#1B2F24]/88 dark:via-[#14231B]/82 dark:to-[#192D22]/86',
    badgeClass: 'bg-sage-200/85 text-moss-800 dark:bg-moss-800 dark:text-sage-200',
    stackOffset: { x: 64, y: -6, r: -2.5, z: 3 },
  },
  {
    value: 2,
    suffix: '',
    label: 'Language Support',
    note: 'English & বাংলা (Bengali)',
    detail: 'Full bilingual interface, voice input, neural speech & record capture.',
    icon: <Globe className="h-5 w-5" />,
    tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(244,220,199,0.5), rgba(220,232,220,0.3) 48%, transparent 74%)',
    bgClass: 'from-[#F5F1E8]/92 via-[#FCF3EA]/78 to-[#DCE8DC]/58 dark:from-[#1C2A22]/88 dark:via-[#262019]/78 dark:to-[#16251D]/84',
    badgeClass: 'bg-ivory-200 text-moss-800 dark:bg-moss-800 dark:text-peach-100',
    stackOffset: { x: -64, y: 6, r: 2.5, z: 4 },
  },
  {
    value: 1,
    suffix: '',
    label: 'Unified Medical Memory',
    note: 'Geniffy Path 1 isolated space',
    detail: 'One portable patient-controlled memory carried across hospitals.',
    icon: <Brain className="h-5 w-5" />,
    tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(86,117,98,0.28), rgba(244,220,199,0.32) 50%, transparent 74%)',
    bgClass: 'from-[#E5EFE4]/92 via-[#F5F1E8]/82 to-[#F4DCC7]/48 dark:from-[#1A3024]/90 dark:via-[#16261E]/85 dark:to-[#2B2019]/78',
    badgeClass: 'bg-moss-700 text-ivory dark:bg-peach-100 dark:text-moss-900',
    stackOffset: { x: -185, y: -8, r: 7.5, z: 2 },
  },
];

/**
 * Stacked-to-Spread translucent 3D glass statistics deck inspired by fanned card decks.
 * Reversibly spreads outward from a central stack on scroll down, stacks back on scroll up.
 */
export const StatsDeckSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 1024) return; // Mobile/tablet stay cleanly readable in grid

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 86%',
          end: 'center 52%',
          scrub: 0.9,
        },
      });

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const off = STATS[idx].stackOffset;
        tl.fromTo(
          el,
          { x: off.x, y: off.y, rotation: off.r, scale: 0.94 },
          { x: 0, y: 0, rotation: 0, scale: 1, ease: 'power2.out' },
          0
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="stats"
      aria-label="MedLedger Platform Capabilities"
      className="relative py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
              Platform Snapshot
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.025em] text-moss-900 sm:text-3xl dark:text-ivory">
              Designed for clarity in real clinical workflows.
            </h2>
          </div>
          <p className="max-w-xs text-xs text-moss-700/75 dark:text-sage-200/75">
            Scroll gently to fan out the cards — reverse scrolling folds them smoothly back together.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s, idx) => (
            <div
              key={s.label}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              style={{ zIndex: s.stackOffset.z }}
              className="will-change-transform"
            >
              <TiltGlassCard
                maxTilt={8}
                hoverScale={1.032}
                tintGradient={s.tint}
                className={`h-full rounded-[1.75rem] border border-moss-700/15 bg-gradient-to-br ${s.bgClass} p-6 backdrop-blur-xl dark:border-sage-200/16`}
              >
                <div className="flex items-start justify-between">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm ${s.badgeClass}`}>
                    {s.icon}
                  </span>
                  <span className="font-display text-[11px] font-extrabold tracking-[0.2em] text-moss-700/45 dark:text-sage-200/45">
                    0{idx + 1}
                  </span>
                </div>

                <div className="mt-7 font-display text-5xl font-extrabold tracking-tight text-moss-900 dark:text-ivory">
                  <OdometerNumber value={s.value} suffix={s.suffix} />
                </div>

                <div className="mt-2 font-display text-base font-bold text-moss-800 dark:text-peach-100">
                  {s.label}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-moss-600/80 dark:text-sage-200/80">
                  {s.note}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                  {s.detail}
                </p>
              </TiltGlassCard>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
