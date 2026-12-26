import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Building2, FlaskConical, Hospital, Pill } from 'lucide-react';
import { TiltGlassCard } from '../ui/TiltGlassCard';

const ECOSYSTEM_NODES = [
  {
    k: 'Local Clinic',
    v: 'Rural visit & handwritten notes',
    icon: <Building2 className="h-4 w-4" />,
    cardClass:
      'border-[#625749]/45 from-[#EDE5D8]/95 via-[#D8C8B4]/85 to-[#C5B39C]/65 dark:border-[#9B8D7A]/35 dark:from-[#26392D]/95 dark:to-[#1D3025]/90',
    badgeClass: 'bg-[#494035] text-[#EDE5D8]',
    rot: -4,
  },
  {
    k: 'Diagnostic Lab',
    v: 'CBC, imaging & lab PDFs',
    icon: <FlaskConical className="h-4 w-4" />,
    cardClass:
      'border-[#2F4A3A]/40 from-[#C3CCB8]/95 via-[#DCE2D6]/95 to-[#EDE5D8]/90 dark:border-[#6E7C61]/40 dark:from-[#24392C]/95 dark:to-[#16251C]/90',
    badgeClass: 'bg-[#2F4A3A] text-[#F7F3EC]',
    rot: 4,
  },
  {
    k: 'Pharmacy Trail',
    v: 'Active & stopped medications',
    icon: <Pill className="h-4 w-4" />,
    cardClass:
      'border-[#6E7C61]/45 from-[#D8C8B4]/90 via-[#EDE5D8]/95 to-[#C3CCB8]/80 dark:border-[#9B8D7A]/35 dark:from-[#1D3025]/95 dark:to-[#24392C]/90',
    badgeClass: 'bg-[#6E7C61] text-[#F7F3EC]',
    rot: 3.5,
  },
  {
    k: 'Referral Hospital',
    v: 'Consent-gated <30s briefing',
    icon: <Hospital className="h-4 w-4" />,
    cardClass:
      'border-[#1D3025]/60 from-[#2F4A3A]/95 via-[#253C2E]/95 to-[#1D3025]/95 text-[#EDE5D8] dark:border-[#D8C8B4]/35 dark:from-[#2F4A3A]/95 dark:to-[#16251C]/95',
    badgeClass: 'bg-[#D8C8B4] text-[#1D3025]',
    isDarkSurface: true,
    rot: -3.5,
  },
];

export const AboutNodesEcosystem: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const localizedLabels = [
    { k: tr('Local Clinic', 'স্থানীয় ক্লিনিক'), v: tr('Rural visit & handwritten notes', 'গ্রামীণ ভিজিট ও হাতে লেখা নোট') },
    { k: tr('Diagnostic Lab', 'ডায়াগনস্টিক ল্যাব'), v: tr('CBC, imaging & lab PDFs', 'CBC, ইমেজিং ও ল্যাব PDF') },
    { k: tr('Pharmacy Trail', 'ওষুধের ইতিহাস'), v: tr('Active & stopped medications', 'চলমান ও বন্ধ হওয়া ওষুধ') },
    { k: tr('Referral Hospital', 'রেফারেল হাসপাতাল'), v: tr('Consent-gated <30s briefing', 'অনুমতি-ভিত্তিক ৩০ সেকেন্ডের ব্রিফিং') },
  ];
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lineRefs = useRef<Array<SVGPathElement | null>>([]);
  const hubRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 640) return;

    gsap.registerPlugin(ScrollTrigger);

    const getDeltaToCenter = (idx: number) => {
      const el = cardRefs.current[idx];
      if (!el) return { x: 0, y: 0 };
      const wRect = wrap.getBoundingClientRect();
      const cRect = el.getBoundingClientRect();
      const curX = Number(gsap.getProperty(el, 'x')) || 0;
      const curY = Number(gsap.getProperty(el, 'y')) || 0;
      const wx = wRect.left + wRect.width / 2;
      const wy = wRect.top + wRect.height / 2;
      const cx = cRect.left + cRect.width / 2 - curX;
      const cy = cRect.top + cRect.height / 2 - curY;
      return {
        x: (wx - cx) * 0.72,
        y: (wy - cy) * 0.72,
      };
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrap,
          start: 'top 86%',
          end: 'center 50%',
          scrub: 0.95,
          invalidateOnRefresh: true,
        },
      });

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const node = ECOSYSTEM_NODES[idx];
        tl.fromTo(
          el,
          {
            x: () => getDeltaToCenter(idx).x,
            y: () => getDeltaToCenter(idx).y,
            rotation: node.rot,
            scale: 0.86,
          },
          {
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            ease: 'power2.out',
          },
          0
        );
      });

      lineRefs.current.forEach((path) => {
        if (!path || typeof path.getTotalLength !== 'function') return;
        let len = 180;
        try {
          len = path.getTotalLength();
        } catch {
          len = 180;
        }
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        tl.to(path, { strokeDashoffset: 0, ease: 'power1.inOut' }, 0.08);
      });

      if (hubRef.current) {
        tl.fromTo(
          hubRef.current,
          { scale: 1.35, opacity: 0.96 },
          { scale: 1, opacity: 1, ease: 'power2.out' },
          0
        );
      }
    }, wrap);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={wrapRef} className="relative py-2">
      {/* Bold Animated Connecting Links SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
      >
        <defs>
          <linearGradient id="ml-node-link" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D3025" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#2F4A3A" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        {[
          'M200,140 Q145,100 95,68',
          'M200,140 Q255,100 305,68',
          'M200,140 Q145,180 95,212',
          'M200,140 Q255,180 305,212',
        ].map((d, i) => (
          <g key={i}>
            <path
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              d={d}
              fill="none"
              stroke="url(#ml-node-link)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d={d}
              fill="none"
              stroke="#EDE5D8"
              strokeOpacity="0.92"
              strokeWidth="2.8"
              strokeLinecap="round"
              className="ml-node-travel-pulse"
              style={{ animationDelay: `${(i * 0.72).toFixed(2)}s` }}
            />
          </g>
        ))}
      </svg>

      {/* Center Medical Memory Core Hub Badge */}
      <div
        ref={hubRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 z-20 hidden h-13 w-13 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#D6B878] bg-gradient-to-br from-[#1D3025] via-[#2F4A3A] to-[#414D2F] p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#F5EFE4] shadow-[0_12px_30px_-6px_rgba(29,48,37,0.72),0_0_20px_-4px_rgba(214,184,120,0.55)] sm:flex dark:border-[#D6B878]/80"
      >
        {tr('ONE', 'এক')}
      </div>

      {/* Four Interconnected Healthcare Ecosystem Node Cards */}
      <div className="relative z-10 grid gap-4 sm:grid-cols-2 sm:gap-5">
        {ECOSYSTEM_NODES.map((node, i) => (
          <div
            key={node.k}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className="will-change-transform"
          >
            <TiltGlassCard
              maxTilt={6}
              hoverScale={1.03}
              tintGradient={
                node.isDarkSurface
                  ? 'radial-gradient(280px circle at var(--gx,50%) var(--gy,40%), rgba(216,200,180,0.34), transparent 72%)'
                  : 'radial-gradient(280px circle at var(--gx,50%) var(--gy,40%), rgba(47,74,58,0.22), rgba(216,200,180,0.28) 50%, transparent 74%)'
              }
              className={`h-full rounded-2xl border bg-gradient-to-br p-5 backdrop-blur-xl ${node.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-sm ${node.badgeClass}`}>
                  {node.icon}
                </span>
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${
                    node.isDarkSurface
                      ? 'text-[#D8C8B4]'
                      : 'text-[#2F4A3A] dark:text-[#D8C8B4]'
                  }`}
                >
                  {tr(`Node 0${i + 1}`, `নোড ০${i + 1}`)}
                </span>
              </div>
              <div
                className={`mt-4 font-display text-base font-extrabold ${
                  node.isDarkSurface ? 'text-[#F7F3EC]' : 'text-[#1D3025] dark:text-[#EDE5D8]'
                }`}
              >
                {localizedLabels[i].k}
              </div>
              <p
                className={`mt-1 text-xs font-medium ${
                  node.isDarkSurface ? 'text-[#EDE5D8]/95' : 'text-[#332C24] dark:text-[#D8C8B4]/90'
                }`}
              >
                {localizedLabels[i].v}
              </p>
            </TiltGlassCard>
          </div>
        ))}
      </div>
    </div>
  );
};
