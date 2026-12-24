import React, { Suspense, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  icon: React.ReactNode;
}

export const LandingPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [sceneReady, setSceneReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<GalleryFeature | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [nexaPreviewState, setNexaPreviewState] = useState<'Idle' | 'Listening' | 'Thinking' | 'Speaking'>('Idle');

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const handleIntroComplete = useCallback(() => setIntroDone(true), []);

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
      desc: 'Surface allergy alerts, discontinued medicines, recent repeated tests, and concise <30s consultation briefings.',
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
      accentClass: 'text-moss-700 bg-sage-200/80 dark:text-peach-100 dark:bg-moss-700/70',
      icon: <Brain className="h-5 w-5" />,
    },
    {
      id: 'journey',
      title: 'Medical Journey',
      subtitle: 'Chronological Timeline',
      description: 'Filter visits, medicines, labs, and outcomes across hospitals.',
      route: '/patient/journey',
      span: 'md:col-span-1',
      accentClass: 'text-moss-700 bg-ivory-200/90 dark:text-sage-100 dark:bg-moss-800',
      icon: <History className="h-5 w-5" />,
    },
    {
      id: 'documents',
      title: 'Document Records',
      subtitle: 'Text, Photo, PDF & Voice',
      description: 'Capture handwritten prescriptions and Bengali audio notes with human confirmation.',
      route: '/patient/documents',
      span: 'md:col-span-1',
      accentClass: 'text-moss-700 bg-sage-100 dark:text-peach-100 dark:bg-moss-800',
      icon: <FileText className="h-5 w-5" />,
    },
    {
      id: 'allergies',
      title: 'Allergy Alerts',
      subtitle: 'Safety Checks',
      description: 'Deterministic allergy conflict alerts surfaced visibly in every briefing.',
      route: '/patient/allergies',
      span: 'md:col-span-1',
      accentClass: 'text-[#8C401B] bg-peach-100/90 dark:text-peach-200 dark:bg-[#3A271B]',
      icon: <ShieldAlert className="h-5 w-5" />,
    },
    {
      id: 'investigations',
      title: 'Investigation History',
      subtitle: 'Repeat Test Awareness',
      description: 'Compare past lab values and catch recent duplicate blood panels.',
      route: '/patient/investigations',
      span: 'md:col-span-1',
      accentClass: 'text-moss-700 bg-sage-200/70 dark:text-sage-100 dark:bg-moss-800',
      icon: <FlaskConical className="h-5 w-5" />,
    },
    {
      id: 'outcomes',
      title: 'Treatment Response',
      subtitle: 'Immutable Events',
      description: 'Track whether medicines worked, caused side effects, or were stopped.',
      route: '/patient/outcomes',
      span: 'md:col-span-1',
      accentClass: 'text-moss-700 bg-ivory-200/80 dark:text-peach-100 dark:bg-moss-800',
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
      accentClass: 'text-ivory bg-moss-700 dark:text-moss-900 dark:bg-peach-100',
      icon: <Share2 className="h-5 w-5" />,
    },
    {
      id: 'passport',
      title: 'Emergency Passport',
      subtitle: 'Revocable Limited QR',
      description: 'Expose only critical allergies, key medicines, and emergency contacts via QR.',
      route: '/patient/passport',
      span: 'md:col-span-1',
      accentClass: 'text-[#8C401B] bg-peach-100/85 dark:text-peach-100 dark:bg-[#3A271B]',
      icon: <QrCode className="h-5 w-5" />,
    },
  ];

  const activeStep = workflowSteps[activeStepIndex] || workflowSteps[0];
  const isBengali = i18n.language === 'bn';

  return (
    <div className="ml-living-shell relative flex min-h-screen flex-col overflow-x-clip">
      {/* Phase 1 — Cinematic ECG Warm-Ivory Intro Loader (once per fresh session) */}
      <MedLedgerIntroLoader sceneReady={sceneReady} onComplete={handleIntroComplete} />

      {/* Continuous Single-Canvas Real-Time 3D WebGL Environment */}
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
            PHASE 2 — HERO: Open Editorial Left + 3D Living DNA Right
            ============================================================ */}
        <section
          id="hero-top"
          className="relative flex min-h-[calc(100svh-5rem)] items-center px-4 pb-16 pt-10 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12"
        >
          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 lg:grid-cols-12">
            {/* Left Side — Clean Open Typography (NO rectangular box around text) */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-moss-700/85 dark:text-peach-100/90">
                <span className="h-[1px] w-7 bg-moss-700/50 dark:bg-peach-100/60" />
                <span>Intelligent Healthcare · Patient First</span>
              </div>

              <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] text-moss-900 sm:text-5xl lg:text-[3.75rem] dark:text-ivory">
                {isBengali ? (
                  t('brand.headline')
                ) : (
                  <>
                    Your Medical History.
                    <br />
                    <span className="text-moss-600 dark:text-peach-100">
                      Wherever Your Care Takes You.
                    </span>
                  </>
                )}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-moss-800/80 sm:text-[1.06rem] dark:text-sage-200/90">
                {isBengali
                  ? t('brand.supporting')
                  : 'One intelligent medical memory connecting your health records, hospitals and healthcare journey — securely in one place.'}
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/get-started"
                  className="ml-btn-moss rounded-full px-7 py-3.5 text-sm font-bold tracking-wide"
                >
                  <span>{t('landing.ctaPrimary')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="ml-btn-cream rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  <span>Explore MedLedger</span>
                </a>
              </div>

              {/* Subtle direct login links */}
              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-semibold text-moss-700/85 dark:text-sage-200/85">
                <Link
                  to="/login/patient"
                  className="transition hover:text-moss-900 hover:underline dark:hover:text-peach-100"
                >
                  {t('nav.patientLogin')} →
                </Link>
                <Link
                  to="/login/doctor"
                  className="transition hover:text-moss-900 hover:underline dark:hover:text-peach-100"
                >
                  {t('nav.doctorLogin')} →
                </Link>
              </div>

              <div className="pt-5 text-xs font-medium tracking-[0.06em] text-moss-700/70 dark:text-sage-300/75">
                {t('brand.tagline')}
              </div>
            </div>

            {/* Right Side — Open Spatial Window for the Live 3D DNA Double Helix */}
            <div className="relative flex min-h-[260px] flex-col items-center justify-end lg:col-span-6 lg:min-h-[540px]">
              <div
                role="img"
                aria-label="MedLedger connected medical memory ecosystem"
                className="relative h-full w-full flex-1"
              />
              {/* Delicate minimal captions only — zero heavy card */}
              <div className="pointer-events-none flex w-full max-w-md items-center justify-between border-t border-moss-700/12 pt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-moss-700/65 dark:border-sage-200/15 dark:text-sage-200/65">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-moss-600 dark:bg-peach-100" />
                  The Living Medical Memory
                </span>
                <span className="inline-flex items-center gap-1">
                  Scroll to disassemble <ArrowDown className="h-3 w-3" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 1 — ABOUT: Connected Hospital Memory Constellation
            ============================================================ */}
        <section
          id="about"
          className="relative border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="grid items-center gap-12 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                    01 · About MedLedger
                  </div>
                  <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                    {t('landing.problemTitle')}
                  </h2>
                  <p className="text-sm leading-relaxed text-moss-800/80 sm:text-base dark:text-sage-200/85">
                    {t('landing.problemDesc')}
                  </p>
                  <p className="border-l-2 border-moss-600/40 pl-4 text-sm font-medium leading-relaxed text-moss-800/90 dark:border-peach-100/50 dark:text-ivory/90">
                    {t('landing.solutionDesc')}
                  </p>
                  <div className="flex flex-wrap gap-6 pt-3 text-xs text-moss-700 dark:text-sage-200">
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <Mic className="h-4 w-4 text-moss-600 dark:text-peach-100" />
                      <span>Text, Photo, PDF &amp; Voice</span>
                    </div>
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <Globe className="h-4 w-4 text-moss-600 dark:text-peach-100" />
                      <span>English &amp; বাংলা</span>
                    </div>
                  </div>
                </div>

                {/* Right negative space letting 3D Connected Hospital Network shine */}
                <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6 lg:col-start-7">
                  {[
                    { k: 'Local Clinic', v: 'Rural visit & handwritten notes' },
                    { k: 'Diagnostic Lab', v: 'CBC, imaging & lab PDFs' },
                    { k: 'Pharmacy Trail', v: 'Active & stopped medications' },
                    { k: 'Referral Hospital', v: 'Consent-gated <30s briefing' },
                  ].map((node, i) => (
                    <div
                      key={node.k}
                      className="ml-editorial-glass rounded-2xl p-5 transition duration-300 hover:-translate-y-1"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-moss-600/80 dark:text-peach-100/80">
                        Node 0{i + 1}
                      </div>
                      <div className="mt-1.5 font-display text-base font-bold text-moss-900 dark:text-ivory">
                        {node.k}
                      </div>
                      <p className="mt-1 text-xs text-moss-800/75 dark:text-sage-200/80">{node.v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 2 — HOW IT WORKS: 01 COLLECT -> 02 ORGANISE -> 03 UNDERSTAND -> 04 SHARE
            ============================================================ */}
        <section
          id="how-it-works"
          className="relative border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="max-w-2xl">
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                  02 · How It Works
                </div>
                <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                  One continuous flow from fragmented paper to living memory.
                </h2>
              </div>

              {/* 4-Stage Editorial Ribbon (separated by hairlines, no repetitive boxes) */}
              <div className="mt-12 grid gap-8 border-t border-moss-700/12 pt-10 sm:grid-cols-2 lg:grid-cols-4 dark:border-sage-200/15">
                {fourStages.map((s) => (
                  <div key={s.num} className="space-y-3">
                    <div className="font-display text-xs font-extrabold tracking-[0.22em] text-moss-600 dark:text-peach-100">
                      {s.num} — {s.label}
                    </div>
                    <h3 className="font-display text-lg font-bold text-moss-900 dark:text-ivory">
                      {s.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                      {s.desc}
                    </p>
                  </div>
                ))}
              </div>

              {/* Interactive 6-Step Deep Pipeline Strip */}
              <div className="ml-editorial-glass mt-16 rounded-3xl p-6 sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-moss-700/10 pb-5 dark:border-sage-200/12">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-moss-600 dark:text-peach-100">
                      Step {activeStep.num} — {activeStep.badge}
                    </div>
                    <div className="mt-1 font-display text-xl font-bold text-moss-900 dark:text-ivory">
                      {activeStep.title}
                    </div>
                  </div>
                  <p className="max-w-md text-xs leading-relaxed text-moss-800/80 dark:text-sage-200/85">
                    {activeStep.detail}
                  </p>
                </div>

                <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {workflowSteps.map((step, idx) => {
                    const isActive = idx === activeStepIndex;
                    return (
                      <button
                        key={step.num}
                        type="button"
                        onClick={() => setActiveStepIndex(idx)}
                        onMouseEnter={() => setActiveStepIndex(idx)}
                        className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 text-left transition ${
                          isActive
                            ? 'bg-moss-700 text-ivory shadow-sm dark:bg-peach-100 dark:text-moss-900'
                            : 'hover:bg-sage-100/70 dark:hover:bg-moss-800/60'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            isActive ? 'bg-white/15 dark:bg-moss-900/10' : 'bg-sage-200/70 dark:bg-moss-800'
                          }`}
                        >
                          {step.icon}
                        </span>
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                            Step {step.num}
                          </div>
                          <div className="text-xs font-bold leading-snug">{step.title}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 3 — FEATURES & BENEFITS (Selective Glass Bento)
            ============================================================ */}
        <section
          id="benefits"
          className="relative border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="grid gap-12 border-b border-moss-700/12 pb-16 lg:grid-cols-2 dark:border-sage-200/12">
                <div className="space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                    For Patients
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('benefits.patientHeading')}
                  </h2>
                  <p className="text-sm text-moss-800/75 dark:text-sage-200/85">
                    {t('benefits.patientSub')}
                  </p>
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
                  <p className="text-sm text-moss-800/75 dark:text-sage-200/85">
                    {t('benefits.doctorSub')}
                  </p>
                  <ul className="space-y-2.5 pt-2 text-sm text-moss-800/90 dark:text-sage-100">
                    {[
                      'Reason-specific history before starting short OPD consultations',
                      'Prior medication changes, side effects & recorded outcomes',
                      'Recent duplicate investigation flags to reduce wasted tests',
                      'Concise <30-second consultation briefing after explicit consent',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B30] dark:text-peach-100" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div id="features-gallery" className="pt-16">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                      Platform Modules
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-extrabold text-moss-900 sm:text-3xl dark:text-ivory">
                      Explore Core MedLedger Capabilities
                    </h2>
                  </div>
                  <p className="max-w-xs text-xs text-moss-700/75 dark:text-sage-200/75">
                    Select any module to preview details and open its workspace.
                  </p>
                </div>

                <div className="mt-9 grid gap-4 md:grid-cols-3">
                  {galleryFeatures.map((feat) => (
                    <button
                      key={feat.id}
                      type="button"
                      onClick={() => setSelectedFeature(feat)}
                      className={`ml-editorial-glass group flex flex-col justify-between rounded-3xl p-6 text-left transition duration-300 hover:-translate-y-1 hover:border-moss-700/30 ${feat.span}`}
                    >
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${feat.accentClass}`}>
                        {feat.icon}
                      </div>
                      <div className="mt-7">
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-moss-600/80 dark:text-peach-100/80">
                          {feat.subtitle}
                        </div>
                        <h3 className="mt-1 font-display text-lg font-bold text-moss-900 dark:text-ivory">
                          {feat.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-moss-800/75 dark:text-sage-200/80">
                          {feat.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 4 — NEXA AI SHOWCASE: 3D Spherical Orb Left, Editorial Copy Right
            ============================================================ */}
        <section
          id="nexa-showcase"
          className="relative flex min-h-[78svh] items-center border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
            {/* Left empty breathing stage for the 3D GLSL Nexa Spherical Orb */}
            <div className="min-h-[240px] lg:col-span-6 lg:min-h-[420px]" aria-hidden="true" />

            <ScrollReveal className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-moss-600 dark:text-peach-100">
                <Sparkles className="h-3.5 w-3.5" />
                <span>04 · Nexa AI Showcase</span>
              </div>
              <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-moss-900 sm:text-4xl dark:text-ivory">
                Calm, bilingual intelligence over your own medical history.
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-moss-800/80 sm:text-base dark:text-sage-200/85">
                Nexa pairs instant record retrieval with grounded general medical education and natural English &amp; Bengali neural voice — without acting as an independent doctor or guessing missing clinical facts.
              </p>

              {/* Controlled Public Visual Preview Controls (no patient data exposed) */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap gap-2">
                  {(['Idle', 'Listening', 'Thinking', 'Speaking'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNexaPreviewState(st)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        nexaPreviewState === st
                          ? 'bg-moss-700 text-ivory dark:bg-peach-100 dark:text-moss-900'
                          : 'border border-moss-700/20 bg-white/55 text-moss-800 hover:bg-sage-100 dark:border-sage-200/20 dark:bg-moss-800/50 dark:text-sage-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] font-medium text-moss-700/70 dark:text-sage-300/75">
                  Preview state: <strong className="text-moss-900 dark:text-peach-100">{nexaPreviewState}</strong> · Illustrative public demonstration — no private patient records loaded.
                </p>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 5 — MEDICAL JOURNEY: Spatial Chronological Timeline
            ============================================================ */}
        <section
          id="medical-journey"
          className="relative border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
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
                  <div
                    key={ev.title}
                    className="ml-editorial-glass flex flex-col justify-between rounded-3xl p-5 transition duration-300 hover:-translate-y-1"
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
                    <div className="mt-4 pt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-moss-600/75 border-t border-moss-700/10 dark:border-sage-200/12 dark:text-peach-100/80">
                      {ev.tag}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 6 — PRIVACY & SECURITY: 3D Protective Lattice Shield
            ============================================================ */}
        <section
          id="security"
          className="relative flex min-h-[76svh] items-center border-t border-moss-700/10 py-24 lg:py-32 dark:border-sage-200/10"
        >
          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
            {/* Open left window for 3D Protective Icosahedral Shield */}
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
                Every clinical read checks active patient consent server-side. MedLedger makes no unsupported regulatory certification claims — instead it enforces verifiable architectural controls.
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
            SECTION 7 — FINAL CTA: Calm Minimal Composition
            ============================================================ */}
        <section
          id="final-cta"
          className="relative flex min-h-[60svh] items-center justify-center border-t border-moss-700/10 px-4 py-28 text-center sm:px-6 dark:border-sage-200/10"
        >
          <ScrollReveal className="relative mx-auto max-w-2xl space-y-7">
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
              <Link to="/get-started" className="ml-btn-moss rounded-full px-8 py-4 text-sm font-bold">
                <span>Get Started with MedLedger</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </ScrollReveal>
        </section>

        {/* Modal for Interactive Feature Gallery Tiles */}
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
                <Link to={selectedFeature.route} className="ml-btn-moss px-4 py-2 text-xs">
                  <span>Open Feature</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Section 8 — Deep Moss-Green Grounded Footer */}
        <LandingFooter />
      </div>

      {/* Preserved Quick Help floating action on LEFT side (NexaWidget sits on RIGHT in App.tsx) */}
      <FloatingQuickAction />
    </div>
  );
};
