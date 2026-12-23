import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Globe,
  History,
  Hospital,
  Lock,
  Mic,
  Pill,
  QrCode,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import { LandingNavbar } from '../../components/layout/LandingNavbar';
import { LandingFooter } from '../../components/layout/LandingFooter';
import { FloatingQuickAction } from '../../components/common/FloatingQuickAction';
import { ScrollReveal } from '../../components/common/ScrollReveal';
import { HeroMedicalEcosystemSvg } from '../../components/illustrations/HeroMedicalEcosystemSvg';
import {
  LandingFragmentedToUnifiedSvg,
  LandingSecurityShieldSvg,
  LandingStepCaptureSvg,
  LandingStepContinueSvg,
  LandingStepMemorySvg,
} from '../../components/illustrations/LandingIllustrations';

interface GalleryFeature {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  route: string;
  surfaceClass: string;
  span: string;
  icon: React.ReactNode;
}

export const LandingPage: React.FC = () => {
  const { t } = useTranslation();
  const [selectedFeature, setSelectedFeature] = useState<GalleryFeature | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);

  const shellRef = useRef<HTMLDivElement | null>(null);

  // Smooth diffused pointer ambient glow (desktop non-touch & non-reduced-motion only)
  useEffect(() => {
    const el = shellRef.current;
    if (!el || typeof window === 'undefined') return;

    const coarseQuery = window.matchMedia?.('(pointer: coarse)');
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (coarseQuery?.matches || motionQuery?.matches) return;

    let targetX = 62;
    let targetY = 34;
    let currentX = 62;
    let currentY = 34;
    let rafId = 0;

    const step = () => {
      currentX += (targetX - currentX) * 0.085;
      currentY += (targetY - currentY) * 0.085;
      el.style.setProperty('--ml-mx', `${currentX.toFixed(2)}%`);
      el.style.setProperty('--ml-my', `${currentY.toFixed(2)}%`);

      if (Math.abs(targetX - currentX) > 0.08 || Math.abs(targetY - currentY) > 0.08) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
      targetY = Math.max(4, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
      if (!rafId) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    el.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const workflowSteps = [
    {
      num: '01',
      title: 'Add medical information',
      desc: 'Enter visits via structured text, prescription/lab images, PDFs, or Bengali & English audio notes.',
      detail: 'Preserves the original uploaded file, transcript, language, and timestamp alongside extracted candidates.',
      icon: <Upload className="h-5 w-5 text-moss-700 dark:text-peach-200" />,
      badge: 'Text • Image • Voice',
      illustration: <LandingStepCaptureSvg className="h-28 w-auto" />,
    },
    {
      num: '02',
      title: 'Verify and organise records',
      desc: 'Review AI-extracted fields before confirmation — uncertain OCR stays marked unverified.',
      detail: 'Nothing enters your confirmed clinical record until you or an authorised clinician confirms the extracted facts.',
      icon: <ClipboardCheck className="h-5 w-5 text-moss-600 dark:text-sage-300" />,
      badge: 'Human Confirmed',
      illustration: <LandingStepCaptureSvg className="h-28 w-auto" />,
    },
    {
      num: '03',
      title: 'Save patient-specific medical memory',
      desc: 'Confirmed history syncs to PostgreSQL and your isolated Geniffy Path 1 patient space.',
      detail: 'Each patient receives a dedicated namespace so records from different clinics stay separated and portable.',
      icon: <Brain className="h-5 w-5 text-moss-700 dark:text-peach-200" />,
      badge: 'Path 1 Isolated',
      illustration: <LandingStepMemorySvg className="h-28 w-auto" />,
    },
    {
      num: '04',
      title: 'Retrieve relevant history',
      desc: 'At a referral hospital, consent unlocks reason-specific historical context on demand.',
      detail: 'Doctors retrieve matching past diagnoses, prior medications, and recent lab reports without digging through bags of paper.',
      icon: <History className="h-5 w-5 text-[#B45324] dark:text-peach-200" />,
      badge: 'Consent Gated',
      illustration: <LandingStepMemorySvg className="h-28 w-auto" />,
    },
    {
      num: '05',
      title: 'Concise medical briefing',
      desc: 'Treating doctors view allergies, medicine changes, duplicate labs, and outcomes in <30s.',
      detail: 'Surfaces critical drug allergy alerts and recent lab overlaps first so short OPD visits remain focused.',
      icon: <Stethoscope className="h-5 w-5 text-moss-700 dark:text-sage-300" />,
      badge: 'Clinical Context',
      illustration: <LandingStepContinueSvg className="h-28 w-auto" />,
    },
    {
      num: '06',
      title: 'Continue the medical journey',
      desc: 'Follow-ups, pending reports, and treatment responses stay preserved chronologically.',
      detail: 'Outcome updates never erase prior treatments — complete longitudinal history travels forward with you.',
      icon: <Activity className="h-5 w-5 text-moss-600 dark:text-peach-200" />,
      badge: 'Longitudinal Care',
      illustration: <LandingStepContinueSvg className="h-28 w-auto" />,
    },
  ];

  const journeyEvents = [
    {
      date: '14 Oct 2025',
      hospital: 'District Hospital — Bardhaman',
      type: 'Visit & Allergy Check',
      title: 'Fever consultation & Penicillin allergy recorded',
      detail: 'Recorded severe urticaria on Penicillin. Paracetamol & Azithromycin initiated.',
      tone: 'border-[#E5A97C]/70 bg-peach-50/90 text-[#8C401B] dark:border-peach-200/30 dark:bg-moss-800/70 dark:text-peach-200',
    },
    {
      date: '26 Oct 2025',
      hospital: 'Local Clinic — Serampore',
      type: 'Medication Update',
      title: 'Azithromycin discontinued — history preserved',
      detail: 'Course completed and marked Stopped with mild gastric discomfort noted.',
      tone: 'border-sage-300 bg-sage-50/95 text-moss-800 dark:border-sage-300/25 dark:bg-moss-800/60 dark:text-sage-200',
    },
    {
      date: '04 Nov 2025',
      hospital: 'Diagnostic Lab — Howrah',
      type: 'Investigation',
      title: 'CBC report uploaded & confirmed',
      detail: 'Hemoglobin 11.4 g/dL. Flagged cleanly so referral clinics avoid repeating CBC unnecessarily.',
      tone: 'border-moss-600/25 bg-ivory-50 text-moss-800 dark:border-sage-300/25 dark:bg-moss-800/60 dark:text-ivory',
    },
    {
      date: '12 Nov 2025',
      hospital: 'Referral Hospital — Kolkata',
      type: 'Referral Briefing',
      title: '<30s Medical Briefing delivered after consent',
      detail: 'Specialist sees Penicillin allergy, prior Azithromycin response, and 8-day-old CBC immediately.',
      tone: 'border-moss-700/35 bg-sage-100/90 text-moss-900 dark:border-peach-200/30 dark:bg-moss-700/80 dark:text-ivory',
    },
  ];

  const clinicalAlerts = [
    {
      icon: <ShieldAlert className="h-5 w-5 text-[#9F3A22] dark:text-peach-200" />,
      badge: 'Critical Safety Flag',
      title: 'Allergy Alert',
      subtitle: 'Penicillin vs Amoxicillin',
      desc: 'Recorded severe Penicillin hypersensitivity surfaced before cross-reactive beta-lactam prescribing.',
      cls: 'border-[#E5B8A8] bg-[#FDF5F2] text-[#7A2E1D] dark:border-red-900/60 dark:bg-[#2B1917] dark:text-red-200',
    },
    {
      icon: <FlaskConical className="h-5 w-5 text-[#A15C24] dark:text-peach-200" />,
      badge: 'Repeat Check',
      title: 'Recently Repeated Investigation',
      subtitle: 'CBC recorded 10 days ago',
      desc: 'Highlights accessible prior lab results so doctors can evaluate before re-ordering identical panels.',
      cls: 'border-peach-200 bg-peach-50/95 text-[#7C4418] dark:border-amber-900/60 dark:bg-[#2A2215] dark:text-amber-200',
    },
    {
      icon: <Pill className="h-5 w-5 text-moss-700 dark:text-sage-200" />,
      badge: 'Continuity Event',
      title: 'Medication Change',
      subtitle: 'Azithromycin — Discontinued',
      desc: 'Preserves stop reason and reported side effects instead of letting previous prescriptions vanish.',
      cls: 'border-sage-300 bg-sage-50/95 text-moss-800 dark:border-moss-600 dark:bg-moss-800/80 dark:text-sage-100',
    },
    {
      icon: <AlertTriangle className="h-5 w-5 text-moss-600 dark:text-sage-300" />,
      badge: 'Doctor Review Needed',
      title: 'Unresolved Information',
      subtitle: 'Missing outcome or unconfirmed dose',
      desc: 'Clearly labels unverified OCR scans or missing treatment responses rather than inventing clinical facts.',
      cls: 'border-moss-700/15 bg-ivory-100/95 text-moss-800 dark:border-sage-300/20 dark:bg-moss-900/80 dark:text-ivory',
    },
  ];

  const galleryFeatures: GalleryFeature[] = [
    {
      id: 'memory',
      title: 'Medical Memory',
      subtitle: 'Geniffy Path 1 Spaces',
      description: 'Isolated, patient-owned memory recall for reason-specific doctor consultations.',
      route: '/patient/memory',
      surfaceClass: 'from-moss-900 via-moss-800 to-moss-700 text-ivory border-moss-600/40',
      span: 'md:col-span-2',
      icon: <Brain className="h-6 w-6 text-peach-200" />,
    },
    {
      id: 'journey',
      title: 'Medical Journey',
      subtitle: 'Chronological Timeline',
      description: 'Filter visits, medicines, labs, and outcomes across hospitals.',
      route: '/patient/journey',
      surfaceClass: 'from-moss-700 via-moss-600 to-[#4E7A61] text-ivory border-sage-300/40',
      span: 'md:col-span-1',
      icon: <History className="h-6 w-6 text-ivory" />,
    },
    {
      id: 'documents',
      title: 'Document Records',
      subtitle: 'Text, Photo, PDF & Voice',
      description: 'Capture handwritten prescriptions and Bengali audio notes with human confirmation.',
      route: '/patient/documents',
      surfaceClass: 'from-moss-800 to-[#395747] text-ivory border-moss-600/40',
      span: 'md:col-span-1',
      icon: <FileText className="h-6 w-6 text-peach-100" />,
    },
    {
      id: 'allergies',
      title: 'Allergy Alerts',
      subtitle: 'Safety Checks',
      description: 'Deterministic allergy conflict alerts surfaced visibly in every briefing.',
      route: '/patient/allergies',
      surfaceClass: 'from-[#6D4735] via-[#83533C] to-[#98644A] text-ivory border-peach-200/35',
      span: 'md:col-span-1',
      icon: <ShieldAlert className="h-6 w-6 text-peach-100" />,
    },
    {
      id: 'investigations',
      title: 'Investigation History',
      subtitle: 'Repeat Test Awareness',
      description: 'Compare past lab values and catch recent duplicate blood panels.',
      route: '/patient/investigations',
      surfaceClass: 'from-[#446353] to-moss-700 text-ivory border-sage-300/35',
      span: 'md:col-span-1',
      icon: <FlaskConical className="h-6 w-6 text-ivory" />,
    },
    {
      id: 'outcomes',
      title: 'Treatment Response',
      subtitle: 'Immutable Events',
      description: 'Track whether medicines worked, caused side effects, or were stopped.',
      route: '/patient/outcomes',
      surfaceClass: 'from-moss-700 via-moss-800 to-moss-900 text-ivory border-sage-300/30',
      span: 'md:col-span-1',
      icon: <Pill className="h-6 w-6 text-peach-200" />,
    },
    {
      id: 'smart-share',
      title: 'MedLedger Smart Share',
      subtitle: 'Custom PDF & Device Sharing',
      description: 'Your medical history, ready when your doctor needs it. Find specific reports, prepare customised medical summaries and securely share them through WhatsApp, email or your device sharing options. No MedLedger account is required for the receiving doctor.',
      route: '/patient/smart-share',
      surfaceClass: 'from-[#2F4F3E] via-[#3B624D] to-[#98644A] text-ivory border-peach-200/40',
      span: 'md:col-span-2',
      icon: <Share2 className="h-6 w-6 text-peach-100" />,
    },
    {
      id: 'passport',
      title: 'Emergency Passport',
      subtitle: 'Revocable Limited QR',
      description: 'Expose only critical allergies, key medicines, and emergency contacts via QR.',
      route: '/patient/passport',
      surfaceClass: 'from-[#2A4939] via-moss-700 to-[#785942] text-ivory border-peach-200/35',
      span: 'md:col-span-1',
      icon: <QrCode className="h-6 w-6 text-peach-100" />,
    },
  ];

  const activeStep = workflowSteps[activeStepIndex] || workflowSteps[0];

  return (
    <div
      ref={shellRef}
      className="ml-landing-shell relative flex min-h-screen flex-col overflow-x-clip"
    >
      {/* Ambient Moving Light-Orange + Soft Sage Backdrop & Pointer Glow */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ml-ambient-orange-layer absolute -inset-16" />
        <div className="ml-ambient-sage-layer absolute -inset-12" />
        <div className="ml-pointer-glow absolute inset-0" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        {/* ============================================================
            HERO — Glassmorphic Composition + Animated Medical Ecosystem
            ============================================================ */}
        <section id="hero-top" className="px-3 pb-14 pt-6 sm:px-6 lg:px-8 lg:pb-20 lg:pt-10">
          <div className="mx-auto max-w-7xl">
            <div className="ml-glass-hero relative overflow-hidden rounded-[2rem] p-6 sm:p-10 lg:p-12">
              <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
                {/* Left Column: Copy & Working CTAs */}
                <div className="space-y-6 lg:col-span-6">
                  <div className="animate-ml-fade-up inline-flex items-center gap-2 rounded-full border border-moss-700/15 bg-ivory-50/90 px-3.5 py-1.5 text-xs font-semibold text-moss-700 shadow-sm dark:border-sage-300/20 dark:bg-moss-800/80 dark:text-peach-200">
                    <span className="h-2 w-2 rounded-full bg-moss-600 dark:bg-peach-200" />
                    <span>{t('brand.tagline')}</span>
                  </div>

                  <h1 className="animate-ml-fade-up text-3xl font-extrabold leading-[1.12] tracking-tight text-moss-900 sm:text-4xl lg:text-[2.85rem] dark:text-ivory">
                    {t('brand.headline')}
                  </h1>

                  <p className="animate-ml-fade-up-delay-1 max-w-xl text-base leading-relaxed text-moss-800/80 sm:text-lg dark:text-sage-200/90">
                    {t('brand.supporting')}
                  </p>

                  {/* Primary & Secondary Action Buttons */}
                  <div className="animate-ml-fade-up-delay-2 flex flex-wrap items-center gap-3 pt-1">
                    <Link to="/register/patient" className="ml-btn-moss px-6 py-3 text-sm">
                      <span>{t('landing.ctaPrimary')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <a href="#how-it-works" className="ml-btn-cream px-6 py-3 text-sm">
                      <span>Explore {t('nav.howItWorks')}</span>
                    </a>
                  </div>

                  {/* Direct Role Login Pills */}
                  <div className="animate-ml-fade-up-delay-2 flex flex-wrap items-center gap-2.5">
                    <Link
                      to="/login/patient"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-moss-700/15 bg-white/75 px-3.5 py-2 text-xs font-semibold text-moss-800 transition hover:-translate-y-0.5 hover:border-moss-600/35 hover:bg-sage-100/90 dark:border-sage-300/20 dark:bg-moss-800/70 dark:text-ivory"
                    >
                      <Hospital className="h-3.5 w-3.5 text-moss-600 dark:text-peach-200" />
                      <span>{t('nav.patientLogin')}</span>
                    </Link>
                    <Link
                      to="/login/doctor"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-peach-200/80 bg-peach-50/80 px-3.5 py-2 text-xs font-semibold text-[#8C401B] transition hover:-translate-y-0.5 hover:bg-peach-100/85 dark:border-peach-200/25 dark:bg-moss-800/70 dark:text-peach-200"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      <span>{t('nav.doctorLogin')}</span>
                    </Link>
                  </div>

                  {/* Grounded Feature Capabilities Strip */}
                  <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3">
                    <div className="ml-glass-card flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs">
                      <Mic className="h-4 w-4 shrink-0 text-moss-700 dark:text-peach-200" />
                      <div>
                        <div className="font-bold text-moss-900 dark:text-ivory">3 Input Modes</div>
                        <div className="text-[11px] text-moss-700/75 dark:text-sage-300">Text, Photo &amp; Voice</div>
                      </div>
                    </div>
                    <div className="ml-glass-card flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs">
                      <Globe className="h-4 w-4 shrink-0 text-moss-600 dark:text-sage-200" />
                      <div>
                        <div className="font-bold text-moss-900 dark:text-ivory">EN &amp; বাংলা</div>
                        <div className="text-[11px] text-moss-700/75 dark:text-sage-300">Full Bilingual Care</div>
                      </div>
                    </div>
                    <div className="ml-glass-card flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[#B45324] dark:text-peach-200" />
                      <div>
                        <div className="font-bold text-moss-900 dark:text-ivory">Consent First</div>
                        <div className="text-[11px] text-moss-700/75 dark:text-sage-300">Patient-Owned Spaces</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Bespoke Animated Medical Ecosystem Vector Illustration */}
                <div className="lg:col-span-6">
                  <div className="relative mx-auto max-w-[560px]">
                    <div className="ml-glass-card rounded-[1.75rem] p-3 sm:p-5">
                      <HeroMedicalEcosystemSvg />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            ABOUT MEDLEDGER — Continuity Problem & Solution
            ============================================================ */}
        <section
          id="about"
          className="border-y border-moss-700/10 bg-sage-50/75 py-16 lg:py-20 dark:border-sage-300/10 dark:bg-moss-900/60"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="grid items-center gap-10 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-moss-700/15 bg-ivory-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-moss-700 dark:border-sage-300/20 dark:bg-moss-800 dark:text-peach-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>About MedLedger</span>
                  </span>
                  <h2 className="text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('landing.problemTitle')}
                  </h2>
                  <p className="text-sm leading-relaxed text-moss-800/80 sm:text-base dark:text-sage-200/90">
                    {t('landing.problemDesc')}
                  </p>
                  <div className="ml-glass-card rounded-2xl p-5">
                    <div className="text-xs font-bold uppercase tracking-wider text-moss-700 dark:text-peach-200">
                      Patient-Owned Continuity Architecture
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-moss-800/85 dark:text-sage-100">
                      {t('landing.solutionDesc')}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="ml-glass-card rounded-3xl p-6">
                    <LandingFragmentedToUnifiedSvg className="w-full" />
                    <p className="mt-4 text-center text-xs font-medium text-moss-700/75 dark:text-sage-300">
                      Paper prescriptions, diagnostic PDFs, and spoken updates converge into one verified record you control.
                    </p>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            HOW MEDLEDGER WORKS — Interactive Connected Steps
            ============================================================ */}
        <section id="how-it-works" className="py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <span className="inline-block rounded-full border border-peach-200/80 bg-peach-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#8C401B] dark:border-peach-200/25 dark:bg-moss-800 dark:text-peach-200">
                    {t('nav.howItWorks')}
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('landing.howTitle')}
                  </h2>
                  <p className="mt-2 text-sm text-moss-800/75 dark:text-sage-200/85">
                    Select or hover over any stage to preview how patient records move securely across hospitals.
                  </p>
                </div>

                {/* Live Active Step Preview Pill */}
                <div className="ml-glass-card flex items-center gap-4 rounded-2xl px-4 py-3">
                  {activeStep.illustration}
                  <div className="max-w-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-moss-600 dark:text-peach-200">
                      Step {activeStep.num} — {activeStep.badge}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-moss-900 dark:text-ivory">
                      {activeStep.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-moss-800/80 dark:text-sage-200">
                      {activeStep.detail}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {workflowSteps.map((step, idx) => {
                  const isActive = idx === activeStepIndex;
                  return (
                    <button
                      key={step.num}
                      type="button"
                      onClick={() => setActiveStepIndex(idx)}
                      onMouseEnter={() => setActiveStepIndex(idx)}
                      className={`ml-glass-card group relative flex flex-col items-start rounded-2xl p-6 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-moss-600 ${
                        isActive
                          ? 'ring-2 ring-moss-600/70 dark:ring-peach-200/50'
                          : ''
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-100 transition-transform duration-200 group-hover:scale-105 dark:bg-moss-800">
                          {step.icon}
                        </div>
                        <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-extrabold text-moss-700 dark:bg-moss-800 dark:text-peach-200">
                          Step {step.num}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-bold text-moss-900 dark:text-ivory">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/85">
                        {step.desc}
                      </p>
                      <div className="mt-4 text-[11px] font-semibold text-moss-600 dark:text-peach-200">
                        {isActive ? 'Selected stage →' : step.badge}
                      </div>
                    </button>
                  );
                })}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            MEDICAL JOURNEY INTELLIGENCE (Synthetic Demo Timeline)
            ============================================================ */}
        <section className="border-y border-moss-700/10 bg-sage-50/75 py-16 lg:py-20 dark:border-sage-300/10 dark:bg-moss-900/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-moss-700/15 bg-ivory px-3 py-1 text-xs font-bold text-moss-700 dark:border-sage-300/20 dark:bg-moss-800 dark:text-peach-200">
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>Illustrative Timeline Preview</span>
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    Medical Journey Intelligence
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-moss-800/75 dark:text-sage-200/85">
                    See how visits, allergy discoveries, medicine outcomes, and investigations stay linked across different hospitals.
                  </p>
                </div>
                <span className="rounded-xl border border-peach-200 bg-peach-50 px-3 py-1.5 text-xs font-semibold text-[#8C401B] dark:border-peach-200/25 dark:bg-moss-800 dark:text-peach-200">
                  Synthetic Demonstration Data
                </span>
              </div>

              <div className="relative mt-10 grid gap-5 md:grid-cols-4">
                <div
                  className="pointer-events-none absolute left-6 right-6 top-6 hidden h-0.5 bg-gradient-to-r from-peach-200 via-sage-300 to-moss-600/50 md:block"
                  aria-hidden="true"
                />
                {journeyEvents.map((ev, index) => (
                  <div
                    key={ev.title}
                    className={`relative rounded-2xl border p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-moss-soft ${ev.tone}`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span>{ev.date}</span>
                      <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] dark:bg-moss-900/70">
                        0{index + 1}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold opacity-80">{ev.hospital}</div>
                    <h3 className="mt-2.5 text-sm font-bold leading-snug">{ev.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed opacity-85">{ev.detail}</p>
                    <div className="mt-3 text-[10px] font-bold uppercase tracking-wider opacity-75">
                      {ev.type}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            CLINICAL CONTEXT & ALERTS
            ============================================================ */}
        <section className="py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="max-w-2xl">
                <span className="inline-block rounded-full border border-peach-200 bg-peach-50 px-3 py-1 text-xs font-bold text-[#8C401B] dark:border-peach-200/25 dark:bg-moss-800 dark:text-peach-200">
                  Clinical Context &amp; Safety Checks
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                  Transparent Alerts That Support Doctor Review
                </h2>
                <p className="mt-2 text-sm text-moss-800/75 dark:text-sage-200/85">
                  Deterministic MVP rules highlight potential issues using recorded history. Alerts never replace clinical judgement.
                </p>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {clinicalAlerts.map((a) => (
                  <div
                    key={a.title}
                    className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:shadow-moss-soft ${a.cls}`}
                  >
                    <div className="flex items-center justify-between">
                      {a.icon}
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                        {a.badge}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-bold">{a.title}</h3>
                    <div className="mt-0.5 text-xs font-semibold opacity-90">{a.subtitle}</div>
                    <p className="mt-2 text-xs leading-relaxed opacity-85">{a.desc}</p>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            PATIENT & DOCTOR BENEFITS
            ============================================================ */}
        <section
          id="benefits"
          className="border-y border-moss-700/10 bg-sage-50/75 py-16 lg:py-20 dark:border-sage-300/10 dark:bg-moss-900/60"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="ml-glass-card rounded-3xl p-7 sm:p-9">
                  <div className="inline-flex items-center gap-2 rounded-full border border-moss-700/15 bg-ivory px-3 py-1 text-xs font-bold text-moss-700 shadow-sm dark:border-sage-300/20 dark:bg-moss-800 dark:text-peach-200">
                    <Globe className="h-3.5 w-3.5" />
                    <span>For Patients</span>
                  </div>
                  <h2 className="mt-4 text-2xl font-extrabold text-moss-900 dark:text-ivory">
                    {t('benefits.patientHeading')}
                  </h2>
                  <p className="mt-2 text-sm text-moss-800/75 dark:text-sage-200">
                    {t('benefits.patientSub')}
                  </p>
                  <ul className="mt-6 space-y-3 text-sm text-moss-800 dark:text-sage-100">
                    {[
                      'Medical history organisation across hospitals & clinics',
                      'Better continuity without carrying paper folders everywhere',
                      'Consent-controlled access with single-use QR & revocation',
                      'Easier record sharing in both English & বাংলা (Bengali)',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-moss-600 dark:text-peach-200" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7">
                    <Link to="/register/patient" className="ml-btn-moss px-5 py-2.5 text-sm">
                      <span>{t('landing.ctaPrimary')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>

                <div className="rounded-3xl bg-gradient-to-br from-moss-900 via-moss-800 to-moss-700 p-7 text-ivory shadow-moss-soft sm:p-9">
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-peach-200">
                    <Stethoscope className="h-3.5 w-3.5" />
                    <span>For Doctors</span>
                  </div>
                  <h2 className="mt-4 text-2xl font-extrabold">{t('benefits.doctorHeading')}</h2>
                  <p className="mt-2 text-sm text-sage-200">{t('benefits.doctorSub')}</p>
                  <ul className="mt-6 space-y-3 text-sm text-ivory/95">
                    {[
                      'Relevant historical context before beginning consultation',
                      'Previous medication status, dose changes & recorded outcomes',
                      'Investigation history with recent duplicate warnings',
                      'Concise <30-second consultation briefing in English & Bengali',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-peach-200" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7">
                    <Link
                      to="/login/doctor"
                      className="inline-flex items-center gap-2 rounded-xl bg-ivory px-5 py-2.5 text-sm font-semibold text-moss-800 transition hover:-translate-y-0.5 hover:bg-peach-50"
                    >
                      <span>{t('nav.doctorLogin')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECURITY & PRIVACY
            ============================================================ */}
        <section id="security" className="py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="grid items-center gap-10 lg:grid-cols-12">
                <div className="flex justify-center lg:col-span-5">
                  <div className="ml-glass-card rounded-3xl p-6">
                    <LandingSecurityShieldSvg className="h-52 w-full sm:h-60" />
                  </div>
                </div>
                <div className="space-y-4 lg:col-span-7">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-moss-700/15 bg-sage-100 px-3 py-1 text-xs font-bold text-moss-700 dark:border-sage-300/20 dark:bg-moss-800 dark:text-peach-200">
                    <Lock className="h-3.5 w-3.5" />
                    <span>{t('nav.security')}</span>
                  </span>
                  <h2 className="text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    Built Around Patient Consent, Privacy &amp; Full Auditability
                  </h2>
                  <p className="text-sm leading-relaxed text-moss-800/80 dark:text-sage-200">
                    Every doctor read and write verifies active consent server-side. MedLedger does not claim unverified regulatory certifications — instead, it enforces transparent architectural controls you can review.
                  </p>
                  <div className="grid gap-3 pt-2 sm:grid-cols-2">
                    {[
                      {
                        icon: <ShieldCheck className="h-4 w-4 text-moss-600 dark:text-peach-200" />,
                        title: 'Patient Consent',
                        desc: 'Approve, reject, or revoke access anytime, or issue single-use QR tokens.',
                      },
                      {
                        icon: <Lock className="h-4 w-4 text-[#B45324] dark:text-peach-200" />,
                        title: 'Secure Access',
                        desc: 'Verified doctor checks, hashed tokens, and server-side role enforcement.',
                      },
                      {
                        icon: <History className="h-4 w-4 text-moss-700 dark:text-sage-200" />,
                        title: 'Access History',
                        desc: 'Audit which doctor and hospital accessed records, when, and why.',
                      },
                      {
                        icon: <Brain className="h-4 w-4 text-moss-600 dark:text-peach-200" />,
                        title: 'Correction & Deletion',
                        desc: 'Audit-trailed corrections and patient-controlled Forget Me erasure.',
                      },
                    ].map((item) => (
                      <div key={item.title} className="ml-glass-card rounded-2xl p-4">
                        <div className="flex items-center gap-2 text-xs font-bold text-moss-900 dark:text-ivory">
                          {item.icon}
                          <span>{item.title}</span>
                        </div>
                        <div className="mt-1 text-xs text-moss-800/75 dark:text-sage-300">
                          {item.desc}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            INTERACTIVE FEATURES GALLERY
            ============================================================ */}
        <section
          id="features-gallery"
          className="border-t border-moss-700/10 bg-sage-50/75 py-16 lg:py-20 dark:border-sage-300/10 dark:bg-moss-900/60"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="inline-block rounded-full border border-moss-700/15 bg-ivory px-3 py-1 text-xs font-bold uppercase tracking-wider text-moss-700 dark:border-sage-300/20 dark:bg-moss-800 dark:text-peach-200">
                    Platform Modules
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    Explore Core MedLedger Capabilities
                  </h2>
                </div>
                <p className="max-w-sm text-xs text-moss-800/70 dark:text-sage-300">
                  Select any module to preview details and jump directly to its route.
                </p>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {galleryFeatures.map((feat) => (
                  <button
                    key={feat.id}
                    type="button"
                    onClick={() => setSelectedFeature(feat)}
                    className={`group relative overflow-hidden rounded-3xl border bg-gradient-to-br ${feat.surfaceClass} p-6 text-left shadow-moss-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated focus:outline-none focus:ring-2 focus:ring-moss-600 ${feat.span}`}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur transition-transform duration-300 group-hover:scale-110">
                      {feat.icon}
                    </div>
                    <div className="mt-8">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ivory/75">
                        {feat.subtitle}
                      </div>
                      <h3 className="mt-1 text-lg font-bold">{feat.title}</h3>
                      <p className="mt-1 text-xs text-ivory/85">{feat.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {selectedFeature && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feature-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-moss-900/55 p-4 backdrop-blur-sm"
            onClick={() => setSelectedFeature(null)}
          >
            <div
              className="animate-ml-pop w-full max-w-lg rounded-3xl border border-moss-700/15 bg-ivory p-6 shadow-elevated dark:border-sage-300/20 dark:bg-moss-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-moss-600 dark:text-peach-200">
                    {selectedFeature.subtitle}
                  </div>
                  <h3
                    id="feature-modal-title"
                    className="mt-1 text-xl font-extrabold text-moss-900 dark:text-ivory"
                  >
                    {selectedFeature.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFeature(null)}
                  aria-label="Close modal"
                  className="rounded-xl p-1.5 text-moss-700 hover:bg-sage-100 dark:text-sage-200 dark:hover:bg-moss-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-moss-800/80 dark:text-sage-200">
                {selectedFeature.description}
              </p>
              <div className="mt-6 flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedFeature(null)}
                  className="ml-btn-cream px-4 py-2 text-xs"
                >
                  {t('common.close')}
                </button>
                <Link to={selectedFeature.route} className="ml-btn-moss px-4 py-2 text-xs">
                  <span>Open Feature</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            CTA BANNER
            ============================================================ */}
        <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-moss-900 via-moss-800 to-moss-700 p-8 text-ivory shadow-moss-soft sm:flex sm:items-center sm:justify-between sm:p-10">
            <div className="max-w-xl">
              <h2 className="text-2xl font-extrabold">{t('landing.ctaBannerTitle')}</h2>
              <p className="mt-2 text-sm text-sage-200">{t('landing.ctaBannerDesc')}</p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3 sm:mt-0">
              <Link
                to="/login/patient"
                className="rounded-xl bg-ivory px-5 py-2.5 text-sm font-semibold text-moss-800 transition hover:-translate-y-0.5 hover:bg-peach-50"
              >
                {t('nav.patientLogin')}
              </Link>
              <Link
                to="/login/doctor"
                className="rounded-xl border border-peach-200/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-ivory backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                {t('nav.doctorLogin')}
              </Link>
            </div>
          </div>
        </section>

        <FloatingQuickAction />
        <LandingFooter />
      </div>
    </div>
  );
};
