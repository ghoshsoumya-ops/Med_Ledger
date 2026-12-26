import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Layers, ShieldCheck, Timer, Users } from 'lucide-react';
import { OdometerNumber } from '../ui/OdometerNumber';
import { TiltGlassCard } from '../ui/TiltGlassCard';

/**
 * MedLedger 2.0 Earthy Botanical 5-color glass statistics deck.
 * Reversible center-to-outward ScrollTrigger choreography.
 * All 4 cards use guaranteed valid CSS gradients and crisp dark Forest/Taupe
 * typography in light mode (high WCAG contrast) with balanced dark-mode surfaces.
 */
export const StatsDeckSection: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const sectionRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const section = sectionRef.current;
    const grid = gridRef.current;
    if (!section || !grid || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 1024) return;

    gsap.registerPlugin(ScrollTrigger);

    const centerSpread = [-26, -9, 9, 26];
    const centerY = [10, -6, 6, -10];
    const centerRot = [-6.5, -2.2, 2.2, 6.5];

    const getOffsetToCenter = (idx: number) => {
      const el = cardRefs.current[idx];
      if (!el) return 0;
      const gRect = grid.getBoundingClientRect();
      const cRect = el.getBoundingClientRect();
      const gridCenter = gRect.left + gRect.width / 2;
      const cardCenter = cRect.left + cRect.width / 2;
      const currentX = Number(gsap.getProperty(el, 'x')) || 0;
      return gridCenter - (cardCenter - currentX) + centerSpread[idx];
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 92%',
          end: 'center 48%',
          scrub: 0.9,
          invalidateOnRefresh: true,
        },
      });

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        tl.fromTo(
          el,
          {
            x: () => getOffsetToCenter(idx),
            y: centerY[idx],
            rotation: centerRot[idx],
            scale: idx === 1 || idx === 2 ? 0.92 : 0.87,
          },
          {
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            ease: 'power2.out',
          },
          idx === 1 || idx === 2 ? 0.02 : 0.06
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  const cards = [
    {
      numNode: <OdometerNumber value={30} suffix={tr(' Seconds', ' সেকেন্ড')} durationMs={2200} />,
      title: tr('Medical Briefing', 'মেডিকেল ব্রিফিং'),
      note: tr('Target / demo capability', 'লক্ষ্যমাত্রা / ডেমো সক্ষমতা'),
      detail: tr(
        'Concise consultation summary highlighting allergies, medications & recent tests.',
        'অ্যালার্জি, ওষুধ ও সাম্প্রতিক পরীক্ষার সংক্ষিপ্ত পরামর্শ সারসংক্ষেপ।'
      ),
      icon: <Timer className="h-5 w-5" />,
      tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(214,184,120,0.48), rgba(216,200,180,0.28) 50%, transparent 74%)',
      bgClass:
        'border-[#B89555]/45 bg-gradient-to-br from-[#F3E8CE]/95 via-[#E7D3A3]/85 to-[#D8C8B4]/78 dark:border-[#D6B878]/40 dark:from-[#3A3221]/95 dark:via-[#24392C]/90 dark:to-[#16251C]/95',
      badgeClass: 'bg-[#8F7045] text-[#F5EFE4] dark:bg-[#D6B878] dark:text-[#111D16]',
      z: 1,
    },
    {
      numNode: (
        <span className="inline-flex items-baseline gap-1.5 tabular-nums">
          <OdometerNumber value={3} durationMs={1800} />
          <span className="text-[#414D2F] dark:text-[#D6B878]">+</span>
          <OdometerNumber value={2} durationMs={2000} />
        </span>
      ),
      title: tr('Dedicated Access Modes + Language Support', 'নিবেদিত অ্যাক্সেস মোড + ভাষা সহায়তা'),
      note: tr('Patient • Doctor • Admin  |  EN & বাংলা', 'রোগী • ডাক্তার • অ্যাডমিন  |  EN ও বাংলা'),
      detail: tr(
        '3 strict role-isolated modes paired with 2 supported languages: English and Bengali.',
        '৩টি আলাদা রোল-ভিত্তিক মোড এবং ২টি ভাষা: ইংরেজি ও বাংলা।'
      ),
      icon: <Layers className="h-5 w-5" />,
      tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.46), rgba(214,184,120,0.26) 52%, transparent 74%)',
      bgClass:
        'border-[#2F4A3A]/45 bg-gradient-to-br from-[#C3CCB8]/95 via-[#DCE2D6]/95 to-[#F3E8CE]/90 dark:border-[#6E7C61]/55 dark:from-[#2F4A3A]/95 dark:via-[#21362A]/95 dark:to-[#16251C]/95',
      badgeClass: 'bg-[#2F4A3A] text-[#F5EFE4] dark:bg-[#D6B878] dark:text-[#111D16]',
      z: 4,
    },
    {
      numNode: <OdometerNumber value={100} suffix="%" durationMs={2400} />,
      title: tr('Secure Privacy and Login', 'নিরাপদ গোপনীয়তা ও লগইন'),
      note: tr('Illustrative design goal — not a verified guarantee', 'ডিজাইন লক্ষ্যমাত্রা — যাচাইকৃত নিশ্চয়তা নয়'),
      detail: tr(
        'Consent-first architecture with role isolation, audit trails & Google/email sign-in.',
        'অনুমতি-ভিত্তিক নিরাপত্তা, রোল বিচ্ছিন্নতা, অডিট লগ এবং গুগল/ইমেইল সাইন-ইন।'
      ),
      icon: <ShieldCheck className="h-5 w-5" />,
      tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(184,121,98,0.34), rgba(214,184,120,0.34) 50%, transparent 74%)',
      bgClass:
        'border-[#B87962]/45 bg-gradient-to-br from-[#F6E8E2]/95 via-[#F5EFE4]/92 to-[#E7D3A3]/76 dark:border-[#B87962]/40 dark:from-[#3B2B25]/92 dark:via-[#1D3025]/90 dark:to-[#16251C]/95',
      badgeClass: 'bg-[#8D5642] text-[#F5EFE4] dark:bg-[#CF9A85] dark:text-[#111D16]',
      z: 3,
    },
    {
      numNode: <OdometerNumber value={10} suffix="+" durationMs={2000} />,
      title: tr('Live Users', 'সক্রিয় ব্যবহারকারী'),
      note: tr('Demo / placeholder statistic', 'ডেমো / নমুনা পরিসংখ্যান'),
      detail: tr(
        'Synthetic Buildathon preview figure — not a live production user count.',
        'সিন্থেটিক Buildathon প্রিভিউ সংখ্যা — আসল প্রোডাকশন ব্যবহারকারীর সংখ্যা নয়।'
      ),
      icon: <Users className="h-5 w-5" />,
      tint: 'radial-gradient(340px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.38), rgba(214,184,120,0.34) 52%, transparent 74%)',
      bgClass:
        'border-[#566A42]/45 bg-gradient-to-br from-[#C7D3CA]/95 via-[#DCE2D6]/90 to-[#E7D3A3]/80 dark:border-[#9B8D7A]/40 dark:from-[#1D3025]/95 dark:via-[#26392D]/95 dark:to-[#223026]/95',
      badgeClass: 'bg-[#414D2F] text-[#F5EFE4] dark:bg-[#D6B878] dark:text-[#111D16]',
      z: 2,
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="stats"
      aria-label="MedLedger Platform Statistics"
      className="ml-section-beige relative overflow-x-clip border-t border-[#625749]/30 py-20 lg:py-28 dark:border-[#9B8D7A]/25"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#2F4A3A] dark:text-[#D6B878]">
              {tr('Platform Snapshot', 'প্ল্যাটফর্মের ঝলক')}
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#1D3025] sm:text-3xl dark:text-[#EDE5D8]">
              {tr(
                'Built for fast clarity, privacy & bilingual care.',
                'দ্রুত স্পষ্টতা, গোপনীয়তা ও দ্বিভাষিক সেবার জন্য তৈরি।'
              )}
            </h2>
          </div>
          <p className="max-w-xs text-xs font-medium text-[#332C24] dark:text-[#D8C8B4]/90">
            {tr(
              'Scroll down to watch all four cards unfold from center — scrolling up gathers them back smoothly.',
              'নিচে স্ক্রল করে দেখুন চারটি কার্ড কেন্দ্র থেকে কীভাবে খুলে যায় — উপরে স্ক্রল করলে আবার গুটিয়ে যায়।'
            )}
          </p>
        </div>

        <div ref={gridRef} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
                className={`ml-cream-to-green-card ml-expand-card h-full rounded-[1.85rem] border bg-gradient-to-br p-6 backdrop-blur-xl ${c.bgClass}`}
              >
                <div className="flex items-start justify-between">
                  <span className={`ml-c2g-badge flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm ${c.badgeClass}`}>
                    {c.icon}
                  </span>
                  <span className="ml-c2g-meta font-display text-[11px] font-extrabold tracking-[0.2em] text-[#2F4A3A]/75 dark:text-[#D8C8B4]/75">
                    0{idx + 1}
                  </span>
                </div>

                <div className="ml-c2g-num mt-7 font-serif text-[2.85rem] font-normal leading-none tracking-[-0.01em] text-[#1D3025] dark:text-[#F7F3EC]">
                  {c.numNode}
                </div>

                <div className="ml-c2g-title mt-3 font-display text-sm font-extrabold leading-snug text-[#2F4A3A] dark:text-[#EDE5D8]">
                  {c.title}
                </div>
                <div className="ml-c2g-meta mt-1 text-[10px] font-bold uppercase tracking-wider text-[#494035] dark:text-[#D8C8B4]">
                  {c.note}
                </div>
                <p className="ml-c2g-body mt-3 text-xs font-medium leading-relaxed text-[#252B20] dark:text-[#EDE5D8]/90">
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
