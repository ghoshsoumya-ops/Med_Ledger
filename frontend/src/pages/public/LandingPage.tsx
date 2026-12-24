import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Brain,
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
import { MedLedgerIntroLoader } from '../../components/landing3d/MedLedgerIntroLoader';
import { MedicalFallbackVisual } from '../../components/landing3d/MedicalFallbackVisual';
import { StatsDeckSection } from '../../components/landing3d/StatsDeckSection';
import { TiltGlassCard } from '../../components/ui/TiltGlassCard';
import { MagneticLink } from '../../components/ui/MagneticButton';
import { TypewriterText } from '../../components/ui/TypewriterText';

const LivingMedicalScene = React.lazy(
  () => import('../../components/landing3d/LivingMedicalScene')
);

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode; onFallback: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onFallback();
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="pointer-events-none fixed inset-0 z-0 flex items-center justify-end overflow-hidden opacity-75">
          <div className="mr-4 h-[520px] w-[520px] max-w-[92vw] lg:mr-14">
            <MedicalFallbackVisual />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface GalleryFeature {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  route: string;
  span: string;
  accentClass: string;
  bgClass: string;
  tint: string;
  icon: React.ReactNode;
}

const HERO_TYPEWRITER_PHRASES = [
  'Wherever Your Care Takes You.',
  'Across Every Hospital.',
  'For Every Stage of Life.',
  'Always Within Your Reach.',
];

export const LandingPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [sceneReady, setSceneReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<GalleryFeature | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [nexaPreviewState, setNexaPreviewState] = useState<'Idle' | 'Listening' | 'Thinking' | 'Speaking'>('Idle');

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const handleIntroComplete = useCallback(() => setIntroDone(true), []);

  // Phase 10: Slow reversible central-stack -> outward spread for About 4 connected nodes
  const aboutSectionRef = useRef<HTMLElement>(null);
  const aboutCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  useEffect(() => {
    const el = aboutSectionRef.current;
    if (!el || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 1024) return;
    gsap.registerPlugin(ScrollTrigger);
    const offsets = [
      { x: 115, y: 76, r: -7 },
      { x: -115, y: 76, r: 6 },
      { x: 115, y: -76, r: 5 },
      { x: -115, y: -76, r: -6 },
    ];
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top 92%',
          end: 'bottom 44%',
          scrub: 1.45,
        },
      });
      aboutCardRefs.current.forEach((node, idx) => {
        if (!node) return;
        const off = offsets[idx];
        tl.fromTo(
          node,
          { x: off.x, y: off.y, rotation: off.r, scale: 0.9 },
          { x: 0, y: 0, rotation: 0, scale: 1, ease: 'power2.out' },
          idx * 0.05
        );
      });
    }, el);
    return () => ctx.revert();
  }, []);

  const fourStages = [
    {
      num: '01',
      label: 'COLLECT',
      title: 'Capture prescriptions, labs & voice',
      desc: 'Add medical records as text, photos, PDFs, or Bengali & English audio notes while preserving every original file.',
    },
    {
      num: '02',
      label: 'ORGANISE',
      title: 'Structure into one patient memory',
      desc: 'AI-extracted fields stay clearly marked unverified until confirmed, preventing guesswork from entering clinical records.',
    },
    {
      num: '03',
      label: 'UNDERSTAND',
      title: 'Retrieve context in seconds',
      desc: 'Surface allergy alerts, discontinued medicines, recent repeated tests, and concise target <30s consultation briefings.',
    },
    {
      num: '04',
      label: 'SHARE',
      title: 'Consent-controlled continuity',
      desc: 'Grant time-bound doctor access, single-use emergency QR, or send customised Smart Share PDF summaries.',
    },
  ];

  const workflowSteps = [
    {
      num: '01',
      title: 'Add medical information',
      desc: 'Structured text, prescription/lab images, PDFs, or Bengali & English voice notes.',
      detail: 'Preserves the original uploaded file, transcript, language, and timestamp alongside extracted candidates.',
      icon: <Upload className="h-4 w-4 text-moss-700 dark:text-peach-200" />,
      badge: 'Text • Image • Voice',
    },
    {
      num: '02',
      title: 'Verify and organise records',
      desc: 'Review AI-extracted fields before confirmation — uncertain OCR stays marked unverified.',
      detail: 'Nothing enters your confirmed clinical record until you or an authorised clinician confirms the extracted facts.',
      icon: <ClipboardCheck className="h-4 w-4 text-moss-600 dark:text-sage-300" />,
      badge: 'Human Confirmed',
    },
    {
      num: '03',
      title: 'Save patient-specific medical memory',
      desc: 'Confirmed history syncs to PostgreSQL and your isolated Geniffy Path 1 patient space.',
      detail: 'Each patient receives a dedicated namespace so records from different clinics stay separated and portable.',
      icon: <Brain className="h-4 w-4 text-moss-700 dark:text-peach-200" />,
      badge: 'Path 1 Isolated',
    },
    {
      num: '04',
      title: 'Retrieve relevant history',
      desc: 'At a referral hospital, consent unlocks reason-specific historical context on demand.',
      detail: 'Doctors retrieve matching past diagnoses, prior medications, and recent lab reports without paper folders.',
      icon: <History className="h-4 w-4 text-[#A15C2E] dark:text-peach-200" />,
      badge: 'Consent Gated',
    },
    {
      num: '05',
      title: 'Concise medical briefing',
      desc: 'Treating doctors view allergies, medicine changes, duplicate labs, and outcomes in <30s.',
      detail: 'Surfaces critical drug allergy alerts and recent lab overlaps first so short OPD visits remain focused.',
      icon: <Stethoscope className="h-4 w-4 text-moss-700 dark:text-sage-300" />,
      badge: 'Clinical Context',
    },
    {
      num: '06',
      title: 'Continue the medical journey',
      desc: 'Follow-ups, pending reports, and treatment responses stay preserved chronologically.',
      detail: 'Outcome updates never erase prior treatments — complete longitudinal history travels forward with you.',
      icon: <Activity className="h-4 w-4 text-moss-600 dark:text-peach-200" />,
      badge: 'Longitudinal Care',
    },
  ];

  const journeyEvents = [
    {
      date: '14 Oct 2025',
      hospital: 'District Hospital — Bardhaman',
      title: 'Fever consultation & Penicillin allergy recorded',
      detail: 'Recorded severe urticaria on Penicillin. Paracetamol & Azithromycin initiated.',
      tag: 'Visit & Allergy',
    },
    {
      date: '26 Oct 2025',
      hospital: 'Local Clinic — Serampore',
      title: 'Azithromycin discontinued — history preserved',
      detail: 'Course completed and marked Stopped with mild gastric discomfort noted.',
      tag: 'Medication Event',
    },
    {
      date: '04 Nov 2025',
      hospital: 'Diagnostic Lab — Howrah',
      title: 'CBC report uploaded & confirmed',
      detail: 'Hemoglobin 11.4 g/dL. Highlighted clearly so referral clinics avoid repeating CBC unnecessarily.',
      tag: 'Investigation',
    },
    {
      date: '12 Nov 2025',
      hospital: 'Referral Hospital — Kolkata',
      title: '<30s Medical Briefing delivered after consent',
      detail: 'Specialist sees Penicillin allergy, prior Azithromycin response, and recent CBC immediately.',
      tag: 'Continuity Briefing',
    },
  ];

  const galleryFeatures: GalleryFeature[] = [
    {
      id: 'memory',
      title: 'Medical Memory',
      subtitle: 'Geniffy Path 1 Spaces',
      description: 'Isolated, patient-owned memory recall for reason-specific doctor consultations.',
      route: '/patient/memory',
      span: 'md:col-span-2',
      accentClass: 'text-[#F6F3EB] bg-[#167C78] dark:text-[#29343B] dark:bg-[#E7CF83]',
      bgClass: 'from-[#BFDCD0]/94 via-[#F6F3EB]/88 to-[#C9DAF0]/75 dark:from-[#172B29]/92 dark:to-[#18242C]/88',
      tint: 'radial-gradient(380px circle at var(--gx,50%) var(--gy,40%), rgba(220,229,240,0.62), rgba(36,91,89,0.2) 50%, transparent 74%)',
      icon: <Brain className="h-5 w-5" />,
    },
    {
      id: 'journey',
      title: 'Medical Journey',
      subtitle: 'Chronological Timeline',
      description: 'Filter visits, medicines, labs, and outcomes across hospitals.',
      route: '/patient/journey',
      span: 'md:col-span-1',
      accentClass: 'text-[#29343B] bg-[#C9DAF0] dark:text-[#C9DAF0] dark:bg-[#23323F]',
      bgClass: 'from-[#C9DAF0]/90 to-[#F6F3EB]/92 dark:from-[#1B2630]/90 dark:to-[#15201E]/86',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(220,229,240,0.68), transparent 72%)',
      icon: <History className="h-5 w-5" />,
    },
    {
      id: 'documents',
      title: 'Source Verification',
      subtitle: 'Text, Photo, PDF & Voice',
      description: 'Capture handwritten prescriptions and Bengali audio notes with human confirmation.',
      route: '/patient/documents',
      span: 'md:col-span-1',
      accentClass: 'text-[#167C78] bg-[#BFDCD0] dark:text-[#E7CF83] dark:bg-[#1E3430]',
      bgClass: 'from-[#BFDCD0]/90 to-[#F7F2E2]/78 dark:from-[#182C28]/90 dark:to-[#242119]/84',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(232,221,187,0.58), transparent 72%)',
      icon: <FileText className="h-5 w-5" />,
    },
    {
      id: 'allergies',
      title: 'Allergy Alerts',
      subtitle: 'Safety Checks',
      description: 'Deterministic allergy conflict alerts surfaced visibly in every briefing.',
      route: '/patient/allergies',
      span: 'md:col-span-1',
      accentClass: 'text-[#874D32] bg-[#F0C5A9] dark:text-[#F0C5A9] dark:bg-[#3B261C]',
      bgClass: 'from-[#FBF1EA]/92 to-[#F0C5A9]/58 dark:from-[#2B201A]/90 dark:to-[#1B2220]/84',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(242,217,200,0.68), transparent 72%)',
      icon: <ShieldAlert className="h-5 w-5" />,
    },
    {
      id: 'investigations',
      title: 'Investigation History',
      subtitle: 'Repeat Test Awareness',
      description: 'Compare past lab values and catch recent duplicate blood panels.',
      route: '/patient/investigations',
      span: 'md:col-span-1',
      accentClass: 'text-[#29343B] bg-[#E7CF83] dark:text-[#E7CF83] dark:bg-[#3D341F]',
      bgClass: 'from-[#F7F2E2]/92 to-[#C9DAF0]/65 dark:from-[#242117]/90 dark:to-[#19252D]/85',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(232,221,187,0.62), transparent 72%)',
      icon: <FlaskConical className="h-5 w-5" />,
    },
    {
      id: 'outcomes',
      title: 'Treatment Response',
      subtitle: 'Immutable Events',
      description: 'Track whether medicines worked, caused side effects, or were stopped.',
      route: '/patient/outcomes',
      span: 'md:col-span-1',
      accentClass: 'text-[#F6F3EB] bg-[#344B3D] dark:text-[#29343B] dark:bg-[#BFDCD0]',
      bgClass: 'from-[#F6F3EB]/94 to-[#BFDCD0]/68 dark:from-[#1B2822]/90 dark:to-[#15221F]/84',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(220,233,228,0.65), transparent 72%)',
      icon: <Pill className="h-5 w-5" />,
    },
    {
      id: 'smart-share',
      title: 'MedLedger Smart Share',
      subtitle: 'Custom PDF & Device Sharing',
      description:
        'Your medical history, ready when your doctor needs it. Find specific reports, prepare customised medical summaries and securely share them through WhatsApp, email or your device sharing options. No MedLedger account is required for the receiving doctor.',
      route: '/patient/smart-share',
      span: 'md:col-span-2',
      accentClass: 'text-[#F6F3EB] bg-gradient-to-br from-[#167C78] via-[#344B3D] to-[#874D32]',
      bgClass: 'from-[#C9DAF0]/86 via-[#F6F3EB]/90 to-[#F0C5A9]/76 dark:from-[#1B2731]/90 dark:via-[#172522]/88 dark:to-[#2B2019]/85',
      tint: 'radial-gradient(400px circle at var(--gx,50%) var(--gy,40%), rgba(242,217,200,0.62), rgba(220,229,240,0.34) 52%, transparent 74%)',
      icon: <Share2 className="h-5 w-5" />,
    },
    {
      id: 'passport',
      title: 'Emergency Passport',
      subtitle: 'Revocable Limited QR',
      description: 'Expose only critical allergies, key medicines, and emergency contacts via QR.',
      route: '/patient/passport',
      span: 'md:col-span-1',
      accentClass: 'text-[#F6F3EB] bg-[#167C78] dark:text-[#29343B] dark:bg-[#F0C5A9]',
      bgClass: 'from-[#FBF1EA]/90 to-[#BFDCD0]/72 dark:from-[#29201B]/90 dark:to-[#182927]/85',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(242,217,200,0.6), transparent 72%)',
      icon: <QrCode className="h-5 w-5" />,
    },
  ];

  const activeStep = workflowSteps[activeStepIndex] || workflowSteps[0];
  const isBengali = i18n.language === 'bn';

  return (
    <div className="ml-living-shell relative flex min-h-screen flex-col overflow-x-clip">
      {/* Phase 2 — Refined 7–8s ECG Intro Loader with Percentage (once per fresh session) */}
      <MedLedgerIntroLoader sceneReady={sceneReady} onComplete={handleIntroComplete} />

      {/* Preserved Continuous Single-Canvas Real-Time 3D WebGL DNA Environment */}
      <SceneErrorBoundary onFallback={handleSceneReady}>
        <Suspense fallback={null}>
          <LivingMedicalScene
            onReady={handleSceneReady}
            startFormation={introDone}
            nexaPreviewState={nexaPreviewState}
          />
        </Suspense>
      </SceneErrorBoundary>

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        {/* ============================================================
            PHASE 5 — HERO: Preserved 3D DNA + Typewriter Headline + Magnetic CTA
            (NO redundant Patient Login / Doctor Login buttons inside hero!)
            ============================================================ */}
        <section
          id="hero-top"
          className="relative flex min-h-[calc(100svh-5rem)] items-center px-4 pb-16 pt-10 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12"
        >
          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-moss-700/85 dark:text-peach-100/90">
                <span className="h-[1px] w-7 bg-moss-700/50 dark:bg-peach-100/60" />
                <span>Intelligent Healthcare · Patient First</span>
              </div>

              <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-moss-900 sm:text-5xl lg:text-[3.65rem] dark:text-ivory">
                {isBengali ? (
                  t('brand.headline')
                ) : (
                  <>
                    Your Medical History.
                    <br />
                    <span className="text-moss-600 dark:text-peach-100">
                      <TypewriterText phrases={HERO_TYPEWRITER_PHRASES} />
                    </span>
                  </>
                )}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-moss-800/80 sm:text-[1.06rem] dark:text-sage-200/90">
                {isBengali
                  ? t('brand.supporting')
                  : 'One intelligent medical memory connecting your health records, hospitals and healthcare journey — securely in one place.'}
              </p>

              {/* Magnetic Jelly Get Started CTA + Explore MedLedger */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <MagneticLink
                  to="/get-started"
                  className="ml-btn-moss rounded-full px-7 py-3.5 text-sm font-bold tracking-wide"
                >
                  <span>{t('landing.ctaPrimary')}</span>
                  <ArrowRight className="h-4 w-4" />
                </MagneticLink>
                <a
                  href="#how-it-works"
                  className="ml-nav-chip inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-moss-800 dark:text-ivory"
                >
                  <span>Explore MedLedger</span>
                </a>
              </div>

              <div className="pt-4 text-xs font-medium tracking-[0.06em] text-moss-700/70 dark:text-sage-300/75">
                {t('brand.tagline')}
              </div>
            </div>

            <div className="relative flex min-h-[260px] flex-col items-center justify-end lg:col-span-6 lg:min-h-[540px]">
              <div
                role="img"
                aria-label="MedLedger connected medical memory ecosystem"
                className="relative h-full w-full flex-1"
              />
              <div className="pointer-events-none flex w-full max-w-md items-center justify-between border-t border-moss-700/12 pt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-moss-700/65 dark:border-sage-200/15 dark:text-sage-200/65">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-moss-600 dark:bg-peach-100" />
                  The Living Medical Memory
                </span>
                <span className="inline-flex items-center gap-1">
                  Scroll to explore <ArrowDown className="h-3 w-3" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* PHASE 6 — STACKED-TO-SPREAD 3D GLASS STATISTICS DECK */}
        <StatsDeckSection />

        {/* ============================================================
            SECTION 01 — ABOUT MEDLEDGER (Text Left, 4 Spreading Connected Node Cards Right)
            ============================================================ */}
        <section
          ref={aboutSectionRef}
          id="about"
          className="relative overflow-hidden border-t border-[#344B3D]/10 py-24 lg:py-32 dark:border-[#BFDCD0]/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-[#167C78]/[0.07] sm:text-[11rem] dark:text-[#E7CF83]/[0.05]"
          >
            01
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="grid items-center gap-12 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#167C78] dark:text-[#E7CF83]">
                    01 · About MedLedger
                  </div>
                  <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-[#29343B] sm:text-4xl dark:text-[#F6F3EB]">
                    {t('landing.problemTitle')}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#29343B]/80 sm:text-base dark:text-[#BFDCD0]/85">
                    {t('landing.problemDesc')}
                  </p>
                  <p className="border-l-2 border-[#167C78]/45 pl-4 text-sm font-medium leading-relaxed text-[#29343B]/90 dark:border-[#E7CF83]/55 dark:text-[#F6F3EB]/90">
                    {t('landing.solutionDesc')}
                  </p>
                  <div className="flex flex-wrap gap-6 pt-3 text-xs text-[#167C78] dark:text-[#C9DAF0]">
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <Mic className="h-4 w-4" />
                      <span>Text, Photo, PDF &amp; Voice</span>
                    </div>
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <Globe className="h-4 w-4" />
                      <span>English &amp; বাংলা</span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6 lg:col-start-7">
                  {[
                    {
                      k: 'Local Clinic',
                      v: 'Rural visit & handwritten notes',
                      bg: 'from-[#BFDCD0]/94 to-[#F6F3EB]/90 dark:from-[#1A2F2C]/90 dark:to-[#142220]/88',
                      tint: 'radial-gradient(280px circle at var(--gx,50%) var(--gy,40%), rgba(36,91,89,0.22), transparent 72%)',
                    },
                    {
                      k: 'Diagnostic Lab',
                      v: 'CBC, imaging & lab PDFs',
                      bg: 'from-[#C9DAF0]/94 to-[#F6F3EB]/90 dark:from-[#1C2833]/90 dark:to-[#142220]/88',
                      tint: 'radial-gradient(280px circle at var(--gx,50%) var(--gy,40%), rgba(79,113,145,0.25), transparent 72%)',
                    },
                    {
                      k: 'Hospital',
                      v: 'Consent-gated <30s referral briefing',
                      bg: 'from-[#FBF1EA]/94 to-[#F0C5A9]/58 dark:from-[#2B2019]/90 dark:to-[#192220]/88',
                      tint: 'radial-gradient(280px circle at var(--gx,50%) var(--gy,40%), rgba(242,217,200,0.58), transparent 72%)',
                    },
                    {
                      k: 'Patient / Medical Memory',
                      v: 'Isolated Geniffy Path 1 patient space',
                      bg: 'from-[#F7F2E2]/94 to-[#E7CF83]/62 dark:from-[#262318]/90 dark:to-[#172420]/88',
                      tint: 'radial-gradient(280px circle at var(--gx,50%) var(--gy,40%), rgba(232,221,187,0.62), transparent 72%)',
                    },
                  ].map((node, i) => (
                    <div
                      key={node.k}
                      ref={(el) => {
                        aboutCardRefs.current[i] = el;
                      }}
                      className="will-change-transform"
                    >
                      <TiltGlassCard
                        maxTilt={7}
                        tintGradient={node.tint}
                        className={`h-full rounded-2xl border border-[#344B3D]/14 bg-gradient-to-br ${node.bg} p-5 backdrop-blur-xl dark:border-[#BFDCD0]/16`}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#167C78] dark:text-[#E7CF83]">
                          Node 0{i + 1}
                        </div>
                        <div className="mt-1.5 font-display text-base font-bold text-[#29343B] dark:text-[#F6F3EB]">
                          {node.k}
                        </div>
                        <p className="mt-1 text-xs text-[#4F5D66] dark:text-[#BFDCD0]/85">{node.v}</p>
                      </TiltGlassCard>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 02 — HOW IT WORKS (Alternating: Pipeline Left, Narrative Right)
            ============================================================ */}
        <section
          id="how-it-works"
          className="relative overflow-hidden border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-8 select-none font-display text-[8rem] font-extrabold leading-none text-moss-700/[0.06] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            02
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="grid items-start gap-12 lg:grid-cols-12">
                {/* Left: Interactive 6-Step Deep Pipeline Card */}
                <div className="ml-editorial-glass rounded-3xl p-6 sm:p-8 lg:col-span-6">
                  <div className="border-b border-moss-700/10 pb-5 dark:border-sage-200/12">
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-moss-600 dark:text-peach-100">
                      Step {activeStep.num} — {activeStep.badge}
                    </div>
                    <div className="mt-1 font-display text-xl font-bold text-moss-900 dark:text-ivory">
                      {activeStep.title}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-moss-800/80 dark:text-sage-200/85">
                      {activeStep.detail}
                    </p>
                  </div>

                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    {workflowSteps.map((step, idx) => {
                      const isActive = idx === activeStepIndex;
                      return (
                        <button
                          key={step.num}
                          type="button"
                          onClick={() => setActiveStepIndex(idx)}
                          onMouseEnter={() => setActiveStepIndex(idx)}
                          className={`flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-left transition ${
                            isActive
                              ? 'bg-moss-700 text-ivory shadow-sm dark:bg-peach-100 dark:text-moss-900'
                              : 'hover:bg-sage-100/70 dark:hover:bg-moss-800/60'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                              isActive ? 'bg-white/15 dark:bg-moss-900/10' : 'bg-sage-200/70 dark:bg-moss-800'
                            }`}
                          >
                            {step.icon}
                          </span>
                          <div>
                            <div className="text-[9px] font-bold uppercase tracking-wider opacity-75">
                              Step {step.num}
                            </div>
                            <div className="text-xs font-bold leading-snug">{step.title}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right: 4-Stage Editorial Ribbon */}
                <div className="space-y-8 lg:col-span-6 lg:pl-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                      02 · How It Works
                    </div>
                    <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                      One continuous flow from fragmented paper to living memory.
                    </h2>
                  </div>

                  <div className="grid gap-6 border-t border-moss-700/12 pt-8 sm:grid-cols-2 dark:border-sage-200/15">
                    {fourStages.map((s) => (
                      <div key={s.num} className="space-y-2">
                        <div className="font-display text-xs font-extrabold tracking-[0.22em] text-moss-600 dark:text-peach-100">
                          {s.num} — {s.label}
                        </div>
                        <h3 className="font-display text-base font-bold text-moss-900 dark:text-ivory">
                          {s.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                          {s.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 03 — CORE FEATURES & BENEFITS (3D Tilt Glass Bento)
            ============================================================ */}
        <section
          id="benefits"
          className="relative overflow-hidden border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-moss-700/[0.06] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            03
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div id="features-gallery" className="pb-16">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                      03 · Core Features
                    </div>
                    <h2 className="mt-2 font-display text-3xl font-extrabold text-moss-900 sm:text-4xl dark:text-ivory">
                      Explore Core MedLedger Capabilities
                    </h2>
                  </div>
                  <p className="max-w-xs text-xs text-moss-700/75 dark:text-sage-200/75">
                    Tilt, hover, and select any module to preview details and open its workspace.
                  </p>
                </div>

                <div className="mt-10 grid gap-4 md:grid-cols-3">
                  {galleryFeatures.map((feat) => (
                    <TiltGlassCard
                      key={feat.id}
                      as="button"
                      maxTilt={7}
                      hoverScale={1.024}
                      tintGradient={feat.tint}
                      onClick={() => setSelectedFeature(feat)}
                      className={`group flex flex-col justify-between rounded-3xl border border-moss-700/14 bg-gradient-to-br ${feat.bgClass} p-6 text-left backdrop-blur-xl dark:border-sage-200/15 ${feat.span}`}
                    >
                      <div className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm transition-transform group-hover:scale-110 ${feat.accentClass}`}>
                        {feat.icon}
                      </div>
                      <div className="mt-8">
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-moss-600/85 dark:text-peach-100/85">
                          {feat.subtitle}
                        </div>
                        <h3 className="mt-1 font-display text-lg font-bold text-moss-900 dark:text-ivory">
                          {feat.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                          {feat.description}
                        </p>
                      </div>
                    </TiltGlassCard>
                  ))}
                </div>
              </div>

              {/* Concise Patient & Doctor Value Comparison */}
              <div className="grid gap-10 border-t border-moss-700/12 pt-14 lg:grid-cols-2 dark:border-sage-200/12">
                <div className="space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                    For Patients
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('benefits.patientHeading')}
                  </h2>
                  <p className="text-sm text-moss-800/75 dark:text-sage-200/85">{t('benefits.patientSub')}</p>
                  <ul className="space-y-2.5 pt-2 text-sm text-moss-800/90 dark:text-sage-100">
                    {[
                      'Portable medical history across hospitals & clinics',
                      'Consent-controlled access with single-use QR & revocation',
                      'Smart Share PDF summaries — no account needed for receiving doctors',
                      'Full English & বাংলা (Bengali) experience',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-moss-600 dark:text-peach-100" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9A5B30] dark:text-peach-100">
                    For Doctors
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('benefits.doctorHeading')}
                  </h2>
                  <p className="text-sm text-moss-800/75 dark:text-sage-200/85">{t('benefits.doctorSub')}</p>
                  <ul className="space-y-2.5 pt-2 text-sm text-moss-800/90 dark:text-sage-100">
                    {[
                      'Reason-specific history before starting short OPD consultations',
                      'Prior medication changes, side effects & recorded outcomes',
                      'Recent duplicate investigation flags to reduce wasted tests',
                      'Concise target <30-second consultation briefing after explicit consent',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B30] dark:text-peach-100" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 04 — NEXA AI SHOWCASE (Fixed Layering: Clear Orb Left, Glass Copy Right)
            ============================================================ */}
        <section
          id="nexa-showcase"
          className="relative flex min-h-[82svh] items-center overflow-hidden border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-8 select-none font-display text-[8rem] font-extrabold leading-none text-moss-700/[0.06] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            04
          </span>
          <div className="relative z-20 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
            {/* Dedicated breathing window for 3D GLSL Nexa orb — zero overlap with text */}
            <div className="min-h-[260px] lg:col-span-6 lg:min-h-[430px]" aria-hidden="true" />

            <ScrollReveal className="lg:col-span-6">
              <div className="ml-editorial-glass space-y-6 rounded-[2rem] p-7 sm:p-9">
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>04 · Nexa AI Showcase</span>
                </div>
                <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                  Calm, bilingual intelligence over your own medical history.
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-moss-800/85 sm:text-base dark:text-sage-200/90">
                  Nexa pairs instant record retrieval with grounded general medical education and natural English &amp; Bengali neural voice — without acting as an independent doctor or guessing missing clinical facts.
                </p>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap gap-2">
                    {(['Idle', 'Listening', 'Thinking', 'Speaking'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setNexaPreviewState(st)}
                        className={`ml-nav-chip rounded-full px-4 py-1.5 text-xs font-semibold ${
                          nexaPreviewState === st
                            ? '!border-moss-700 !bg-moss-700 !bg-none !text-ivory dark:!bg-peach-100 dark:!text-moss-900'
                            : 'text-moss-800 dark:text-sage-200'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] font-medium text-moss-700/75 dark:text-sage-300/80">
                    Preview state: <strong className="text-moss-900 dark:text-peach-100">{nexaPreviewState}</strong> · Illustrative public demonstration — no private patient records loaded.
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 05 — MEDICAL JOURNEY (Alternating 3D Spatial Timeline Cards)
            ============================================================ */}
        <section
          id="medical-journey"
          className="relative overflow-hidden border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-moss-700/[0.06] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            05
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-xl">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                    05 · Medical Journey
                  </div>
                  <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                    Every visit, medicine &amp; report connected across hospitals.
                  </h2>
                </div>
                <span className="rounded-full border border-[#D8B696] bg-peach-50/85 px-3.5 py-1 text-[11px] font-semibold text-[#8C401B] dark:border-peach-200/25 dark:bg-moss-800 dark:text-peach-100">
                  Synthetic Demonstration Data
                </span>
              </div>

              <div className="mt-14 grid gap-6 md:grid-cols-4">
                {journeyEvents.map((ev, idx) => (
                  <TiltGlassCard
                    key={ev.title}
                    maxTilt={6}
                    className={`ml-editorial-glass flex flex-col justify-between rounded-3xl p-5 ${
                      idx % 2 === 1 ? 'md:translate-y-6' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-moss-600 dark:text-peach-100">
                        <span>{ev.date}</span>
                        <span>0{idx + 1}</span>
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-moss-700/75 dark:text-sage-300/80">
                        {ev.hospital}
                      </div>
                      <h3 className="mt-3 font-display text-sm font-bold leading-snug text-moss-900 dark:text-ivory">
                        {ev.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                        {ev.detail}
                      </p>
                    </div>
                    <div className="mt-4 border-t border-moss-700/10 pt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-moss-600/75 dark:border-sage-200/12 dark:text-peach-100/80">
                      {ev.tag}
                    </div>
                  </TiltGlassCard>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 06 — PRIVACY & SECURITY (3D Lattice Shield Left, Controls Right)
            ============================================================ */}
        <section
          id="security"
          className="relative flex min-h-[76svh] items-center overflow-hidden border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-8 select-none font-display text-[8rem] font-extrabold leading-none text-moss-700/[0.06] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            06
          </span>
          <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
            <div className="min-h-[220px] lg:col-span-5 lg:min-h-[380px]" aria-hidden="true" />

            <ScrollReveal className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                <Lock className="h-3.5 w-3.5" />
                <span>06 · Privacy &amp; Security</span>
              </div>
              <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                Protected by consent, role isolation &amp; transparent audit logs.
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-moss-800/80 sm:text-base dark:text-sage-200/85">
                Every clinical read checks active patient consent server-side. MedLedger avoids unsupported certification or absolute-protection claims — instead it enforces verifiable architectural controls.
              </p>

              <div className="grid gap-5 border-t border-moss-700/12 pt-7 sm:grid-cols-2 dark:border-sage-200/15">
                {[
                  { icon: <ShieldCheck className="h-4 w-4" />, title: 'Patient Control & Consent', desc: 'Approve, reject, or revoke access anytime, or issue single-use QR tokens.' },
                  { icon: <Lock className="h-4 w-4" />, title: 'Authentication & Verification', desc: 'Google OAuth & email sign-in with admin-verified doctor access gates.' },
                  { icon: <History className="h-4 w-4" />, title: 'Protected Audit History', desc: 'Track which doctor and hospital accessed records, when, and why.' },
                  { icon: <Brain className="h-4 w-4" />, title: 'Role-Based Isolation', desc: 'Strict separation between Patient, Doctor, Admin & memory namespaces.' },
                ].map((item) => (
                  <div key={item.title} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-moss-900 dark:text-peach-100">
                      {item.icon}
                      <span>{item.title}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 07 — PATIENT & DOCTOR LOGIN / EXPERIENCE CARDS
            (Placed right AFTER Security & Privacy!)
            ============================================================ */}
        <section
          id="experience-cards"
          className="relative overflow-hidden border-t border-moss-700/10 py-24 lg:py-28 dark:border-sage-200/10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-moss-700/[0.06] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            07
          </span>
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="mx-auto max-w-2xl text-center">
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                  07 · Patient &amp; Doctor Experience
                </div>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                  Choose your secure MedLedger portal.
                </h2>
              </div>

              <div className="mt-12 grid gap-7 md:grid-cols-2">
                {/* Patient Card */}
                <TiltGlassCard
                  maxTilt={6}
                  tintGradient="radial-gradient(420px circle at var(--gx,50%) var(--gy,40%), rgba(220,232,220,0.6), rgba(52,75,61,0.12) 52%, transparent 74%)"
                  className="flex flex-col justify-between rounded-[2rem] border border-moss-700/18 bg-gradient-to-br from-[#F5F1E8]/94 via-[#E6EFE5]/88 to-white/90 p-8 backdrop-blur-xl dark:border-sage-200/16 dark:from-[#17291F]/92 dark:via-[#1C3327]/88 dark:to-[#111D17]/90"
                >
                  <div>
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-moss-700 p-3.5 text-peach-100 shadow-sm w-fit">
                      <Hospital className="h-6 w-6" />
                    </div>
                    <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-moss-600 dark:text-peach-100">
                      Patient Experience
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-extrabold text-moss-900 dark:text-ivory">
                      Own your medical memory.
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-moss-800/80 dark:text-sage-200/85">
                      Organise visits, reports, and prescriptions, ask Nexa AI in English or Bengali, track your medical journey, and share records selectively via consent or Smart Share PDF.
                    </p>
                  </div>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <MagneticLink to="/login/patient" className="ml-btn-moss rounded-xl px-5 py-2.5 text-xs font-bold">
                      <span>{t('nav.patientLogin')}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </MagneticLink>
                    <Link to="/register/patient" className="ml-btn-cream rounded-xl px-5 py-2.5 text-xs font-semibold">
                      Create Account
                    </Link>
                  </div>
                </TiltGlassCard>

                {/* Doctor Card */}
                <TiltGlassCard
                  maxTilt={6}
                  tintGradient="radial-gradient(420px circle at var(--gx,50%) var(--gy,40%), rgba(244,220,199,0.62), rgba(152,100,74,0.12) 52%, transparent 74%)"
                  className="flex flex-col justify-between rounded-[2rem] border border-[#E6B88F]/55 bg-gradient-to-br from-[#F5F1E8]/94 via-[#FCF3EA]/90 to-white/90 p-8 backdrop-blur-xl dark:border-peach-200/20 dark:from-[#261D17]/92 dark:via-[#2E2219]/88 dark:to-[#151D19]/90"
                >
                  <div>
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#98644A] p-3.5 text-ivory shadow-sm w-fit">
                      <Stethoscope className="h-6 w-6" />
                    </div>
                    <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#8E4B23] dark:text-peach-100">
                      Doctor Experience
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-extrabold text-moss-900 dark:text-ivory">
                      Focused clinical continuity.
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-moss-800/80 dark:text-sage-200/85">
                      Access patient-authorised medical information after explicit consent, review structured summaries, spot allergy alerts, and view relevant previous reports in seconds.
                    </p>
                  </div>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <MagneticLink to="/login/doctor" className="inline-flex items-center gap-2 rounded-xl bg-[#98644A] px-5 py-2.5 text-xs font-bold text-ivory shadow-sm transition hover:bg-[#82533D]">
                      <span>{t('nav.doctorLogin')}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </MagneticLink>
                    <Link to="/register/doctor" className="ml-btn-cream rounded-xl px-5 py-2.5 text-xs font-semibold">
                      Join as Doctor
                    </Link>
                  </div>
                </TiltGlassCard>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            FINAL CTA — Calm Luminous Memory Composition
            ============================================================ */}
        <section
          id="final-cta"
          className="relative flex min-h-[58svh] items-center justify-center border-t border-moss-700/10 px-4 py-28 text-center sm:px-6 dark:border-sage-200/10"
        >
          <ScrollReveal className="relative z-10 mx-auto max-w-2xl space-y-7">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.24em] text-moss-600 dark:text-peach-100">
              <span className="h-1.5 w-1.5 rounded-full bg-moss-600 dark:bg-peach-100" />
              <span>MedLedger</span>
            </div>
            <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.03em] text-moss-900 sm:text-5xl dark:text-ivory">
              Your Health Journey Deserves Continuity.
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-moss-800/75 sm:text-base dark:text-sage-200/85">
              One patient-controlled medical memory built for clarity across clinics, laboratories, and referral hospitals.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <MagneticLink to="/get-started" className="ml-btn-moss rounded-full px-8 py-4 text-sm font-bold">
                <span>Get Started with MedLedger</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticLink>
            </div>
          </ScrollReveal>
        </section>

        {/* Interactive Feature Gallery Modal */}
        {selectedFeature && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feature-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-moss-900/60 p-4 backdrop-blur-sm"
            onClick={() => setSelectedFeature(null)}
          >
            <div
              className="animate-ml-pop w-full max-w-lg rounded-3xl border border-moss-700/15 bg-ivory p-6 shadow-elevated dark:border-sage-300/20 dark:bg-moss-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-moss-600 dark:text-peach-100">
                    {selectedFeature.subtitle}
                  </div>
                  <h3
                    id="feature-modal-title"
                    className="mt-1 font-display text-xl font-extrabold text-moss-900 dark:text-ivory"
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
                <MagneticLink to={selectedFeature.route} className="ml-btn-moss px-4 py-2 text-xs">
                  <span>Open Feature</span>
                  <ArrowRight className="h-4 w-4" />
                </MagneticLink>
              </div>
            </div>
          </div>
        )}

        <LandingFooter />
      </div>

      <FloatingQuickAction />
    </div>
  );
};
