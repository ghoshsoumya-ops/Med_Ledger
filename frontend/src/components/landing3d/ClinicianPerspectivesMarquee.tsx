import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, Building2, HeartPulse, ShieldAlert, Stethoscope } from 'lucide-react';
import { ScrollReveal } from '../common/ScrollReveal';

/**
 * Future-ready schema so verified, consented doctor endorsements can be added later
 * without altering the layout. Only records with BOTH `consentStatus === 'approved'`
 * AND `verificationStatus === 'verified'` will ever display a verified doctor identity.
 */
export interface ClinicianPerspectiveItem {
  id: string;
  roleEn: string;
  roleBn: string;
  specialityEn: string;
  specialityBn: string;
  quoteEn: string;
  quoteBn: string;
  /** Future verified fields — intentionally omitted for illustrative entries. */
  approvedDisplayName?: string;
  verifiedQualification?: string;
  verifiedSpeciality?: string;
  approvedLocation?: string;
  consentStatus: 'illustrative' | 'approved';
  verificationStatus: 'illustrative' | 'verified';
  tone: 'forest' | 'gold' | 'terracotta' | 'moss' | 'bronze';
  icon: 'stethoscope' | 'activity' | 'emergency' | 'community' | 'continuity';
}

const PERSPECTIVES: ClinicianPerspectiveItem[] = [
  {
    id: 'gp-continuity',
    roleEn: 'General Physician',
    roleBn: 'সাধারণ চিকিৎসক',
    specialityEn: 'General Practice',
    specialityBn: 'সাধারণ চিকিৎসা',
    quoteEn:
      "Having a patient's medical history available across consultations can make continuity of care much more practical.",
    quoteBn:
      'প্রতিটি পরামর্শে রোগীর পূর্ববর্তী চিকিৎসা ইতিহাস হাতের নাগালে থাকলে চিকিৎসার ধারাবাহিকতা বজায় রাখা অনেক বেশি কার্যকর হয়।',
    consentStatus: 'illustrative',
    verificationStatus: 'illustrative',
    tone: 'forest',
    icon: 'stethoscope',
  },
  {
    id: 'internal-medicine',
    roleEn: 'Internal Medicine',
    roleBn: 'ইন্টারনাল মেডিসিন',
    specialityEn: 'Internal Medicine',
    specialityBn: 'ইন্টারনাল মেডিসিন',
    quoteEn:
      'Organised medical records can help clinicians understand previous consultations, investigations and treatments more efficiently.',
    quoteBn:
      'গোছানো মেডিকেল রেকর্ড চিকিৎসকদের পূর্ববর্তী পরামর্শ, পরীক্ষা-নিরীক্ষা ও চিকিৎসা দ্রুত বুঝতে সাহায্য করতে পারে।',
    consentStatus: 'illustrative',
    verificationStatus: 'illustrative',
    tone: 'gold',
    icon: 'activity',
  },
  {
    id: 'emergency-care',
    roleEn: 'Emergency Care',
    roleBn: 'জরুরি বিভাগ',
    specialityEn: 'Emergency Care',
    specialityBn: 'জরুরি চিকিৎসা',
    quoteEn:
      "In urgent situations, accessible and relevant medical information can be valuable when understanding a patient's history.",
    quoteBn:
      'জরুরি পরিস্থিতিতে রোগীর ইতিহাস বোঝার জন্য সহজলভ্য ও প্রাসঙ্গিক চিকিৎসা তথ্য অত্যন্ত মূল্যবান হতে পারে।',
    consentStatus: 'illustrative',
    verificationStatus: 'illustrative',
    tone: 'terracotta',
    icon: 'emergency',
  },
  {
    id: 'community-healthcare',
    roleEn: 'Community Healthcare',
    roleBn: 'কমিউনিটি স্বাস্থ্যসেবা',
    specialityEn: 'Community Healthcare',
    specialityBn: 'কমিউনিটি স্বাস্থ্যসেবা',
    quoteEn:
      'Connecting records across healthcare providers is an important step towards more coordinated patient care.',
    quoteBn:
      'বিভিন্ন স্বাস্থ্যসেবা প্রতিষ্ঠানের মধ্যে রেকর্ড সংযুক্ত করা আরও সমন্বিত রোগীসেবার দিকে একটি গুরুত্বপূর্ণ পদক্ষেপ।',
    consentStatus: 'illustrative',
    verificationStatus: 'illustrative',
    tone: 'moss',
    icon: 'community',
  },
  {
    id: 'referral-coordination',
    roleEn: 'Referral Care Perspective',
    roleBn: 'রেফারেল সেবা দৃষ্টিভঙ্গি',
    specialityEn: 'Multi-Hospital Care',
    specialityBn: 'বহু-হাসপাতাল সেবা',
    quoteEn:
      'Structured summaries that separate verified notes from patient-reported updates support clearer handovers between hospitals.',
    quoteBn:
      'যাচাইকৃত নোট এবং রোগীর প্রদত্ত তথ্য আলাদা করে রাখা গোছানো সারসংক্ষেপ হাসপাতালগুলোর মধ্যে স্পষ্ট তথ্য আদান-প্রদানে সহায়ক।',
    consentStatus: 'illustrative',
    verificationStatus: 'illustrative',
    tone: 'bronze',
    icon: 'continuity',
  },
];

const TONE_CLASSES: Record<ClinicianPerspectiveItem['tone'], { card: string; badge: string; quote: string }> = {
  forest: {
    card: 'ml-persp-card--forest',
    badge: 'bg-[#2F4A3A] text-[#F5EFE4] ring-1 ring-[#D6B878]/45',
    quote: 'text-[#B89555] dark:text-[#D6B878]',
  },
  gold: {
    card: 'ml-persp-card--gold',
    badge: 'bg-[#8F7045] text-[#F5EFE4] ring-1 ring-[#F3E8CE]/50',
    quote: 'text-[#8F7045] dark:text-[#E7D3A3]',
  },
  terracotta: {
    card: 'ml-persp-card--terracotta',
    badge: 'bg-[#8D5642] text-[#F5EFE4] ring-1 ring-[#ECCFC3]/50',
    quote: 'text-[#B87962] dark:text-[#ECCFC3]',
  },
  moss: {
    card: 'ml-persp-card--moss',
    badge: 'bg-[#566A42] text-[#F5EFE4] ring-1 ring-[#D6B878]/40',
    quote: 'text-[#566A42] dark:text-[#C3CCB8]',
  },
  bronze: {
    card: 'ml-persp-card--bronze',
    badge: 'bg-[#414D2F] text-[#F3E8CE] ring-1 ring-[#D6B878]/45',
    quote: 'text-[#B89555] dark:text-[#D6B878]',
  },
};

function renderRoleIcon(icon: ClinicianPerspectiveItem['icon']) {
  switch (icon) {
    case 'activity':
      return <Activity className="h-4 w-4" />;
    case 'emergency':
      return <ShieldAlert className="h-4 w-4" />;
    case 'community':
      return <Building2 className="h-4 w-4" />;
    case 'continuity':
      return <HeartPulse className="h-4 w-4" />;
    default:
      return <Stethoscope className="h-4 w-4" />;
  }
}

export const ClinicianPerspectivesMarquee: React.FC = () => {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  // Pause CSS marquee cleanly when scrolled off-screen to preserve GPU/battery
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleCardMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--rx', `${((0.5 - py) * 7).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((px - 0.5) * 9).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
  };

  const handleCardLeave = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    setIsPaused(false);
  };

  const renderCard = (item: ClinicianPerspectiveItem, keyPrefix: string, isClone = false) => {
    const tone = TONE_CLASSES[item.tone];
    const isVerifiedReal =
      item.consentStatus === 'approved' &&
      item.verificationStatus === 'verified' &&
      Boolean(item.approvedDisplayName);

    const roleTitle = isBn ? item.roleBn : item.roleEn;
    const speciality = isBn ? item.specialityBn : item.specialityEn;
    const quoteText = isBn ? item.quoteBn : item.quoteEn;

    return (
      <article
        key={`${keyPrefix}-${item.id}`}
        aria-hidden={isClone ? 'true' : undefined}
        tabIndex={isClone ? -1 : 0}
        onPointerEnter={() => setIsPaused(true)}
        onPointerMove={handleCardMove}
        onPointerLeave={handleCardLeave}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
        className={`ml-persp-card ${tone.card} group relative flex w-[286px] shrink-0 snap-center flex-col justify-between rounded-[2rem] p-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B878] sm:w-[340px] lg:w-[372px]`}
      >
        {/* Subtle cursor-tracked glass specular sheen */}
        <span aria-hidden="true" className="ml-persp-card-sheen pointer-events-none absolute inset-0 rounded-[inherit]" />

        <div className="relative z-10">
          {/* Top bar: Role badge + Oversized editorial quotation mark */}
          <div className="flex items-start justify-between gap-3">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:scale-110 ${tone.badge}`}
            >
              {renderRoleIcon(item.icon)}
            </span>
            <span
              aria-hidden="true"
              className={`select-none font-serif text-[4.6rem] leading-[0.65] opacity-55 transition-all duration-300 group-hover:opacity-90 ${tone.quote}`}
            >
              &ldquo;
            </span>
          </div>

          {/* Concise Quotation */}
          <blockquote className="mt-4 text-[14.5px] font-medium leading-relaxed text-[#1D3025] transition-colors duration-200 group-hover:text-[#111D16] dark:text-[#F5EFE4] dark:group-hover:text-[#FFFFFF]">
            &ldquo;{quoteText}&rdquo;
          </blockquote>
        </div>

        {/* Attribution footer — strictly honest; real names only appear if verified & approved */}
        <div className="relative z-10 mt-6 border-t border-[#8F7045]/25 pt-4 dark:border-[#D6B878]/20">
          {isVerifiedReal ? (
            <>
              <div className="font-display text-sm font-bold text-[#1D3025] dark:text-[#F5EFE4]">
                {item.approvedDisplayName}
                {item.verifiedQualification ? (
                  <span className="ml-1.5 text-xs font-medium text-[#566A42] dark:text-[#D6B878]">
                    {item.verifiedQualification}
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[#494035] dark:text-[#D8C8B4]">
                {item.verifiedSpeciality || speciality}
                {item.approvedLocation ? ` · ${item.approvedLocation}` : ''}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">
                  {roleTitle}
                </span>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B89555] shadow-[0_0_8px_rgba(214,184,120,0.85)] dark:bg-[#D6B878]" />
              </div>
              <div className="mt-1 text-[11px] font-semibold tracking-[0.01em] text-[#5C5244] dark:text-[#D8C8B4]/90">
                {tr('Illustrative clinician perspective', 'দৃষ্টান্তমূলক চিকিৎসক দৃষ্টিভঙ্গি')} · {speciality}
              </div>
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <section
      ref={sectionRef}
      id="clinician-perspectives"
      aria-labelledby="clinician-perspectives-heading"
      className="ml-section-forest-tint relative overflow-x-clip border-t border-[#9B8D7A]/25 py-24 lg:py-28 dark:border-[#D6B878]/20"
    >
      {/* Subtle Champagne-Gold & Rich Moss ambient background illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(48% 58% at 18% 52%, rgba(214, 184, 120, 0.28) 0%, transparent 72%), radial-gradient(46% 52% at 84% 48%, rgba(86, 106, 66, 0.28) 0%, transparent 72%), radial-gradient(38% 40% at 50% 80%, rgba(184, 121, 98, 0.14) 0%, transparent 72%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-10">
        <ScrollReveal>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B89555]/45 bg-[#F5EFE4]/85 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] shadow-sm backdrop-blur-md dark:border-[#D6B878]/35 dark:bg-[#1D3025]/85 dark:text-[#D6B878]">
            <Stethoscope className="h-3.5 w-3.5" />
            <span>{tr('Clinician Perspectives', 'চিকিৎসকদের দৃষ্টিভঙ্গি')}</span>
          </div>

          <h2
            id="clinician-perspectives-heading"
            className="mt-4 font-serif text-4xl font-normal leading-[1.08] tracking-[-0.015em] text-[#1D3025] sm:text-5xl lg:text-6xl dark:text-[#F5EFE4]"
          >
            {isBn ? (
              <>
                চিকিৎসকদের <span className="italic text-[#2F4A3A] dark:text-[#D6B878]">আস্থায়</span>
              </>
            ) : (
              <>
                Trusted by <span className="italic text-[#2F4A3A] dark:text-[#D6B878]">Doctors</span>
              </>
            )}
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm font-medium leading-relaxed text-[#332C24] sm:text-base dark:text-[#D8C8B4]">
            {tr(
              'Perspectives on a more connected future of healthcare.',
              'আরও সংযুক্ত স্বাস্থ্যসেবার ভবিষ্যৎ নিয়ে দৃষ্টিভঙ্গি।'
            )}
          </p>

          {/* Clear, readable authenticity disclosure (never hidden in tiny microtext) */}
          <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-[#9B8D7A]/40 bg-[#EDE5D8]/85 px-4 py-1.5 text-xs font-semibold text-[#494035] backdrop-blur-md dark:border-[#D6B878]/25 dark:bg-[#16251C]/85 dark:text-[#D8C8B4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B89555] dark:bg-[#D6B878]" />
            <span>
              {tr(
                'Illustrative clinician perspectives · Not actual endorsements.',
                'দৃষ্টান্তমূলক চিকিৎসক দৃষ্টিভঙ্গি · প্রকৃত অনুমোদন নয়।'
              )}
            </span>
          </p>
        </ScrollReveal>
      </div>

      {/* Liquid 3D Marquee Viewport (soft edge fade masks + generous vertical room for hover pop!) */}
      <div className="ml-marquee-viewport relative z-10 mt-10 w-full py-8">
        <div
          className={`ml-marquee-track flex w-max items-stretch gap-6 px-4 sm:gap-7 ${
            isPaused || !inView ? 'is-paused' : ''
          }`}
        >
          {PERSPECTIVES.map((item) => renderCard(item, 'primary', false))}
          {/* Seamless duplicated track for infinite right-to-left loop */}
          {PERSPECTIVES.map((item) => renderCard(item, 'clone', true))}
        </div>
      </div>

      {/* Clean mobile swipe hint */}
      <p className="relative z-10 mt-1 text-center text-[11px] font-medium text-[#5C5244] md:hidden dark:text-[#D8C8B4]/80">
        {tr('Swipe horizontally to read all perspectives.', 'সবগুলো দৃষ্টিভঙ্গি পড়তে অনুভূমিকভাবে সোয়াইপ করুন।')}
      </p>
    </section>
  );
};
