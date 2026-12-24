import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Layers, ShieldCheck, Timer, Users } from 'lucide-react';
import { OdometerNumber } from '../ui/OdometerNumber';
import { TiltGlassCard } from '../ui/TiltGlassCard';

/**
 * Exact 4-card MedLedger statistics deck with slow reversible central-stack -> spread
 * scroll choreography and slow, readable odometer transitions.
 * Honest disclosure labels clearly accompany illustrative/demo metrics.
 */
export const StatsDeckSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 1024) return;

    gsap.registerPlugin(ScrollTrigger);

    const offsets = [
      { x: 250, y: 18, r: -9 },
      { x: 85, y: -12, r: -3 },
      { x: -85, y: 12, r: 3 },
      { x: -250, y: -18, r: 8 },
    ];

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 95%',
          end: 'bottom 42%',
          scrub: 1.5,
        },
      });

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const off = offsets[idx];
        tl.fromTo(
          el,
          { x: off.x, y: off.y, rotation: off.r, scale: 0.9 },
          { x: 0, y: 0, rotation: 0, scale: 1, ease: 'power2.out' },
          idx * 0.04
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  const cards = [
    {
      numNode: <OdometerNumber value={30} suffix=" Seconds" durationMs={2600} />,
      title: 'Medical Briefing',
      note: 'Target / demo capability',
      detail: 'Concise consultation summary highlighting allergies, medications & recent tests.',
      icon: <Timer className="h-5 w-5" />,
      bgClass: 'from-[#FBF1EA]/94 via-[#F6F3EB]/88 to-[#E7CF83]/55 dark:from-[#2B211A]/90 dark:via-[#192422]/85 dark:to-[#242016]/85',
      badgeClass: 'bg-[#F0C5A9] text-[#874D32] dark:bg-[#412B1E] dark:text-[#F0C5A9]',
      tint: 'radial-gradient(360px circle at var(--gx,50%) var(--gy,40%), rgba(242,217,200,0.62), rgba(232,221,187,0.32) 50%, transparent 76%)',
      z: 2,
    },
    {
      numNode: (
        <span className="inline-flex items-baseline gap-1.5 tabular-nums">
          <OdometerNumber value={3} durationMs={2200} />
          <span className="text-[#167C78] dark:text-[#E7CF83]">+</span>
          <OdometerNumber value={2} durationMs={2400} />
        </span>
      ),
      title: 'Dedicated Access Modes + Language Support',
      note: 'Patient • Doctor • Admin  |  EN & বাংলা',
      detail: '3 strict role-isolated modes paired with 2 supported languages: English and Bengali.',
      icon: <Layers className="h-5 w-5" />,
      bgClass: 'from-[#BFDCD0]/94 via-[#F6F3EB]/88 to-[#C9DAF0]/78 dark:from-[#172B29]/90 dark:via-[#142220]/86 dark:to-[#1B2630]/88',
      badgeClass: 'bg-[#167C78] text-[#F6F3EB] dark:bg-[#C9DAF0] dark:text-[#29343B]',
      tint: 'radial-gradient(360px circle at var(--gx,50%) var(--gy,40%), rgba(220,229,240,0.65), rgba(36,91,89,0.16) 52%, transparent 76%)',
      z: 4,
    },
    {
      numNode: <OdometerNumber value={100} suffix="%" durationMs={2800} />,
      title: 'Secure Privacy and Login',
      note: 'Illustrative design goal — not a verified guarantee',
      detail: 'Consent-first architecture with role isolation, audit trails & Google/email sign-in.',
      icon: <ShieldCheck className="h-5 w-5" />,
      bgClass: 'from-[#C9DAF0]/92 via-[#F6F3EB]/88 to-[#BFDCD0]/72 dark:from-[#1B2732]/90 dark:via-[#152221]/86 dark:to-[#1A2923]/86',
      badgeClass: 'bg-[#344B3D] text-[#E7CF83] dark:bg-[#167C78] dark:text-[#F6F3EB]',
      tint: 'radial-gradient(360px circle at var(--gx,50%) var(--gy,40%), rgba(220,229,240,0.62), rgba(52,75,61,0.16) 52%, transparent 76%)',
      z: 3,
    },
    {
      numNode: <OdometerNumber value={10} suffix="+" durationMs={2300} />,
      title: 'Live Users',
      note: 'Demo / placeholder statistic',
      detail: 'Synthetic Buildathon preview figure — not a live production user count.',
      icon: <Users className="h-5 w-5" />,
      bgClass: 'from-[#F7F2E2]/94 via-[#F6F3EB]/88 to-[#F0C5A9]/58 dark:from-[#262319]/90 dark:via-[#162220]/86 dark:to-[#29201B]/86',
      badgeClass: 'bg-[#E7CF83] text-[#29343B] dark:bg-[#493E23] dark:text-[#E7CF83]',
      tint: 'radial-gradient(360px circle at var(--gx,50%) var(--gy,40%), rgba(232,221,187,0.64), rgba(242,217,200,0.34) 50%, transparent 76%)',
      z: 1,
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="stats"
      aria-label="MedLedger Platform Statistics"
      className="relative py-24 lg:py-36"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#167C78] dark:text-[#E7CF83]">
              Platform Snapshot
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.025em] text-[#29343B] sm:text-3xl dark:text-[#F6F3EB]">
              Built for fast clarity, privacy &amp; bilingual care.
            </h2>
          </div>
          <p className="max-w-xs text-xs text-[#4F5D66] dark:text-[#C2D4CE]">
            Scroll slowly to watch the four cards unfold from center — reverse scrolling gathers them smoothly back.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c, idx) => (
            <div
              key={c.title}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              style={{ zIndex: c.z }}
              className="will-change-transform"
            >
              <TiltGlassCard
                maxTilt={8}
                hoverScale={1.032}
                tintGradient={c.tint}
                className={`h-full rounded-[1.85rem] border border-[#344B3D]/14 bg-gradient-to-br ${c.bgClass} p-6 backdrop-blur-xl dark:border-[#BFDCD0]/16`}
              >
                <div className="flex items-start justify-between">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm ${c.badgeClass}`}>
                    {c.icon}
                  </span>
                  <span className="font-display text-[11px] font-extrabold tracking-[0.2em] text-[#29343B]/40 dark:text-[#E7CF83]/50">
                    0{idx + 1}
                  </span>
                </div>

                <div className="mt-7 font-display text-[2.25rem] font-extrabold leading-none tracking-tight text-[#29343B] dark:text-[#F6F3EB]">
                  {c.numNode}
                </div>

                <div className="mt-3 font-display text-sm font-bold leading-snug text-[#167C78] dark:text-[#E7CF83]">
                  {c.title}
                </div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#4F5D66] dark:text-[#A8C5E8]">
                  {c.note}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#29343B]/80 dark:text-[#BFDCD0]/85">
                  {c.detail}
                </p>
              </TiltGlassCard>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
