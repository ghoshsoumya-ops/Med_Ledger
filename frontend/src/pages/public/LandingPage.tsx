import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  Building2,
  Camera,
  CheckCircle2,
  FileText,
  FlaskConical,
  Globe,
  History,
  Lock,
  Mic,
  Pill,
  QrCode,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { FloatingQuickAction } from '../../components/common/FloatingQuickAction';
import { ScrollReveal } from '../../components/common/ScrollReveal';
import {
  FragmentedToUnifiedIllustration,
  SecurityShieldIllustration,
  StepCaptureIllustration,
  StepContinueIllustration,
  StepMemoryIllustration,
} from '../../components/illustrations/MedIllustrations';
import heroMedtechImg from '../../assets/images/hero-medtech.webp';
import clinicContinuityImg from '../../assets/images/clinic-continuity.webp';
import securityVaultImg from '../../assets/images/security-vault.webp';

interface GalleryFeature {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  route: string;
  accent: string;
  span: string;
  icon: React.ReactNode;
  image?: string;
}

export const LandingPage: React.FC = () => {
  const { t } = useTranslation();
  const [activeStep, setActiveStep] = useState<number>(0);
  const [selectedFeature, setSelectedFeature] = useState<GalleryFeature | null>(null);

  const steps = [
    {
      num: '01',
      title: 'Add Medical Records',
      short: t('landing.stepAddDesc'),
      detail:
        'Patients or doctors record visits via structured text, natural-language notes, JPG/PNG/PDF prescriptions & lab reports, or Bengali & English voice notes. AI-extracted items always wait for your confirmation.',
      illustration: <StepCaptureIllustration className="h-28 w-full" />,
    },
    {
      num: '02',
      title: 'Build Your Medical Memory',
      short: t('landing.stepOrganizeDesc'),
      detail:
        'Confirmed records persist in PostgreSQL and your isolated Geniffy Path 1 memory space (user_uuid), preserving diagnoses, allergies, discontinued medicines, and lab provenance across sessions.',
      illustration: <StepMemoryIllustration className="h-28 w-full" />,
    },
    {
      num: '03',
      title: 'Continue Care Across Hospitals',
      short: t('landing.stepContinueDesc'),
      detail:
        'Grant time-bound consent or show a single-use QR token at the next hospital. The treating doctor receives a <30-second Medical Briefing with allergy conflicts and recent duplicate test warnings.',
      illustration: <StepContinueIllustration className="h-28 w-full" />,
    },
  ];

  const demoTimeline = [
    {
      date: 'Day 1 — Hospital A',
      place: 'Baruipur Sub-Divisional Hospital',
      title: 'Initial Fever Consultation & Allergy Recorded',
      detail: 'Dr. Anirban Sen documents severe Penicillin allergy (urticarial rash) and starts Azithromycin 500 mg.',
      badge: 'Verified Doctor Entry',
      color: 'bg-[#133A2A] text-white',
    },
    {
      date: 'Day 5 — Treatment Update',
      place: 'Treatment Response Memory',
      title: 'Azithromycin Discontinued — History Preserved',
      detail: 'Patient experienced nausea and persistent fever. MedicationEvent records discontinuation without erasing prior therapy.',
      badge: 'Treatment Response',
      color: 'bg-[#C86D44] text-white',
    },
    {
      date: 'Day 8 — Diagnostic Lab',
      place: 'District Laboratory',
      title: 'CBC Report Uploaded & Confirmed',
      detail: 'Hemoglobin 12.1 g/dL, WBC 11,800 /uL. Saved to PostgreSQL and Geniffy patient memory space.',
      badge: 'Lab Investigation',
      color: 'bg-[#1F6E65] text-white',
    },
    {
      date: 'Day 18 — Hospital B',
      place: 'SSKM Tertiary Referral (Synthetic Demo)',
      title: '<30s Medical Briefing & Continued Care',
      detail: 'After patient approves consent, Dr. Sohini Chatterjee instantly sees Penicillin allergy, recent CBC warning, and prior drug response.',
      badge: 'Continuity Achieved',
      color: 'bg-[#2A503E] text-white',
    },
  ];

  const galleryFeatures: GalleryFeature[] = [
    {
      id: 'memory',
      title: 'Medical Memory',
      subtitle: 'Geniffy Path 1 Isolated Spaces',
      description:
        'Each patient owns an isolated persistent memory space (`user_uuid`) supporting SAVE → RETURN → RETRIEVE → CONTINUE, memory recall, corrections, and Forget Me.',
      route: '/patient/memory',
      accent: 'from-[#133A2A]/90 to-[#1F6E65]/80',
      span: 'md:col-span-2',
      icon: <Brain className="h-5 w-5" />,
      image: heroMedtechImg,
    },
    {
      id: 'journey',
      title: 'Medical Journey',
      subtitle: 'Chronological Cross-Hospital Timeline',
      description:
        'Filterable timeline and relational graph connecting hospitals, doctors, visits, diagnoses, prescriptions, and lab investigations.',
      route: '/patient/journey',
      accent: 'from-[#1F6E65]/90 to-[#133A2A]/85',
      span: 'md:col-span-1',
      icon: <Activity className="h-5 w-5" />,
      image: clinicContinuityImg,
    },
    {
      id: 'documents',
      title: 'Prescription & Document Records',
      subtitle: 'JPG, PNG, PDF + Audio & Text',
      description:
        'Upload prescriptions or lab reports, review extracted fields (`ai_extracted_pending`), and confirm into structured medical history while preserving original files.',
      route: '/patient/add-record',
      accent: 'from-[#2A503E]/90 to-[#133A2A]/85',
      span: 'md:col-span-1',
      icon: <FileText className="h-5 w-5" />,
    },
    {
      id: 'allergies',
      title: 'Allergy Alerts',
      subtitle: 'Deterministic Clinical Safety Engine',
      description:
        'Flags exact allergen matches and explicitly configured MVP cross-reactivity pairs (such as Penicillin ↔ Amoxicillin) with source and date provenance.',
      route: '/patient/allergies',
      accent: 'from-[#9E3B28]/90 to-[#C86D44]/85',
      span: 'md:col-span-1',
      icon: <AlertTriangle className="h-5 w-5" />,
    },
    {
      id: 'investigations',
      title: 'Investigation History',
      subtitle: 'Recent Duplicate Test Warnings',
      description:
        'Tracks lab parameters, reference ranges, and warns doctors when an equivalent test (e.g. CBC) was already recorded within the lookback window.',
      route: '/patient/investigations',
      accent: 'from-[#133A2A]/90 to-[#2A503E]/85',
      span: 'md:col-span-1',
      icon: <FlaskConical className="h-5 w-5" />,
    },
    {
      id: 'outcomes',
      title: 'Treatment Response',
      subtitle: 'Immutable Medication Events',
      description:
        'Preserves active, doctor-discontinued, and patient-stopped medicines alongside side effects and patient feedback.',
      route: '/patient/outcomes',
      accent: 'from-[#C86D44]/90 to-[#8F4625]/85',
      span: 'md:col-span-1',
      icon: <Pill className="h-5 w-5" />,
    },
    {
      id: 'passport',
      title: 'Emergency Passport',
      subtitle: 'Revocable Limited QR Profile',
      description:
        'Share only explicitly authorized critical allergies, active medicines, confirmed blood group, and emergency contact via a revocable QR link.',
      route: '/patient/passport',
      accent: 'from-[#133A2A]/90 to-[#1F6E65]/85',
      span: 'md:col-span-2',
      icon: <QrCode className="h-5 w-5" />,
      image: securityVaultImg,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1C2420] dark:bg-[#091310] dark:text-[#F1F5F2]">
      <PublicNavbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pb-16 pt-8 sm:pt-12 lg:pb-24 lg:pt-16">
        {/* Subtle decorative warm sage & terracotta organic shapes */}
        <div
          aria-hidden="true"
          className="animate-ml-float-slow pointer-events-none absolute -right-24 -top-20 h-96 w-96 rounded-full bg-[#DCE7DC]/60 blur-3xl dark:bg-[#163327]/40"
        />
        <div
          aria-hidden="true"
          className="animate-ml-float pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-[#FAE0D2]/50 blur-3xl dark:bg-[#3A2218]/30"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <div className="animate-ml-fade-up inline-flex items-center gap-2 rounded-full border border-[#ADC7AF] bg-[#EEF3EE] px-3.5 py-1.5 text-xs font-semibold text-[#133A2A] dark:border-[#1F342C] dark:bg-[#13251E] dark:text-[#5EEAD4]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C86D44]" />
              <span>{t('brand.tagline')}</span>
            </div>

            <h1 className="animate-ml-fade-up-delay-1 mt-5 text-3xl font-extrabold tracking-tight text-[#133A2A] sm:text-5xl sm:leading-[1.12] dark:text-[#FAF9F5]">
              {t('brand.headline')}
            </h1>

            <p className="animate-ml-fade-up-delay-2 mt-5 max-w-xl text-base leading-relaxed text-[#526059] sm:text-lg dark:text-[#B5C6BD]">
              {t('brand.supporting')}
            </p>

            <div className="animate-ml-fade-up-delay-2 mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/register/patient" className="btn-primary px-6 py-3.5 text-sm sm:text-base">
                <span>{t('landing.ctaPrimary')}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how-it-works" className="btn-secondary px-6 py-3.5 text-sm sm:text-base">
                <span>Explore {t('nav.howItWorks')}</span>
              </a>
            </div>

            {/* Subtle trust highlights */}
            <div className="mt-9 grid grid-cols-3 gap-3 border-t border-[#D6DFD8] pt-6 text-xs dark:border-[#1F342C]">
              <div>
                <div className="font-bold text-[#133A2A] dark:text-[#5EEAD4]">Text · Photo · Voice</div>
                <div className="mt-0.5 text-[#526059] dark:text-[#9EB0A6]">Multimodal capture</div>
              </div>
              <div>
                <div className="font-bold text-[#133A2A] dark:text-[#5EEAD4]">English &amp; বাংলা</div>
                <div className="mt-0.5 text-[#526059] dark:text-[#9EB0A6]">Full bilingual UX</div>
              </div>
              <div>
                <div className="font-bold text-[#C86D44]">Consent-First</div>
                <div className="mt-0.5 text-[#526059] dark:text-[#9EB0A6]">Geniffy Path 1 Spaces</div>
              </div>
            </div>
          </div>

          {/* Editorial MedTech Visual */}
          <div className="relative lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-[#D6DFD8] bg-white p-3 shadow-elevated dark:border-[#1F342C] dark:bg-[#111F1A]">
              <img
                src={heroMedtechImg}
                alt="Abstract layered medical records connected across hospitals"
                className="h-72 w-full rounded-2xl object-cover sm:h-96"
              />

              {/* Subtle floating record badges */}
              <div className="animate-ml-float absolute left-6 top-6 rounded-2xl border border-[#D6DFD8] bg-[#FAF9F5]/95 px-3.5 py-2.5 shadow-soft backdrop-blur dark:border-[#1F342C] dark:bg-[#111F1A]/95">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#133A2A] dark:text-[#FAF9F5]">
                  <span className="h-2 w-2 rounded-full bg-[#C86D44]" />
                  <span>Penicillin Allergy Flagged</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#526059] dark:text-[#9EB0A6]">
                  Verified · Hospital A
                </div>
              </div>

              <div className="animate-ml-float-slow absolute bottom-6 right-6 rounded-2xl border border-[#D6DFD8] bg-[#133A2A]/95 px-4 py-3 text-[#FAF9F5] shadow-elevated backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5 text-[#5EEAD4]" />
                  <span>&lt;30s Referral Briefing Ready</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#BBD2C5]">
                  Persistent across hospitals
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION A: ABOUT MEDLEDGER */}
      <section id="about" className="border-y border-[#D6DFD8] bg-[#EEF3EE] py-16 lg:py-20 dark:border-[#1F342C] dark:bg-[#0F1D18]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#C86D44] dark:bg-[#152720]">
                  {t('nav.about')} MedLedger
                </span>
                <h2 className="text-2xl font-extrabold text-[#133A2A] sm:text-4xl dark:text-[#FAF9F5]">
                  {t('landing.problemTitle')}
                </h2>
                <p className="text-sm leading-relaxed text-[#526059] sm:text-base dark:text-[#B5C6BD]">
                  {t('landing.problemDesc')}
                </p>
                <div className="rounded-2xl border border-[#ADC7AF] bg-white p-5 dark:border-[#1F342C] dark:bg-[#111F1A]">
                  <div className="text-sm font-bold text-[#133A2A] dark:text-[#5EEAD4]">
                    {t('landing.solutionTitle')}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#526059] dark:text-[#B5C6BD]">
                    {t('landing.solutionDesc')}
                  </p>
                  <p className="mt-2.5 text-xs italic text-[#C86D44]">“{t('brand.philosophy')}”</p>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <FragmentedToUnifiedIllustration className="w-full drop-shadow-sm" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="overflow-hidden rounded-2xl border border-[#D6DFD8] bg-white dark:border-[#1F342C] dark:bg-[#111F1A]">
                    <img
                      src={clinicContinuityImg}
                      alt="Sunlit clinic tablet displaying medical timeline"
                      className="h-36 w-full object-cover transition duration-500 hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-col justify-center rounded-2xl border border-[#D6DFD8] bg-white p-4 text-xs dark:border-[#1F342C] dark:bg-[#111F1A]">
                    <div className="flex items-center gap-2 font-bold text-[#133A2A] dark:text-[#5EEAD4]">
                      <Building2 className="h-4 w-4 text-[#C86D44]" />
                      <span>Cross-Hospital Continuity</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#526059] dark:text-[#9EB0A6]">
                      Built for real referral journeys — from district clinics to tertiary hospitals — without losing prescriptions, allergies, or lab reports.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION B: INTERACTIVE 3-STEP HOW MEDLEDGER WORKS */}
      <section id="how-it-works" className="py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-block rounded-full bg-[#EEF3EE] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1F6E65] dark:bg-[#13251E] dark:text-[#5EEAD4]">
                {t('nav.howItWorks')}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-[#133A2A] sm:text-4xl dark:text-[#FAF9F5]">
                {t('landing.howTitle')}
              </h2>
              <p className="mt-2 text-sm text-[#526059] dark:text-[#9EB0A6]">
                Hover or select each step to inspect the clinical memory pipeline.
              </p>
            </div>

            <div className="relative mt-12 grid gap-6 lg:grid-cols-3">
              {/* Connecting dashed line on desktop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-16 right-16 top-20 hidden border-t-2 border-dashed border-[#ADC7AF] lg:block"
              />

              {steps.map((step, idx) => {
                const active = activeStep === idx;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onMouseEnter={() => setActiveStep(idx)}
                    onClick={() => setActiveStep(idx)}
                    className={`relative text-left transition-all duration-300 card-surface p-6 ${
                      active
                        ? '-translate-y-1 border-[#133A2A] ring-2 ring-[#1F6E65]/20 dark:border-[#5EEAD4]'
                        : 'hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#133A2A] text-xs font-bold text-white dark:bg-[#0D9488]">
                        {step.num}
                      </span>
                      <span className="text-xs font-semibold text-[#C86D44]">
                        {active ? 'Selected' : 'Explore'}
                      </span>
                    </div>
                    {step.illustration}
                    <h3 className="mt-4 text-lg font-bold text-[#133A2A] dark:text-[#FAF9F5]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#526059] dark:text-[#B5C6BD]">
                      {step.short}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Interactive Detail Drawer */}
            <div className="mt-6 rounded-2xl border border-[#ADC7AF] bg-[#EEF3EE] p-5 text-sm text-[#1C2420] transition-all dark:border-[#1F342C] dark:bg-[#111F1A] dark:text-[#F1F5F2]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#133A2A] dark:text-[#5EEAD4]">
                  Step {steps[activeStep].num}: {steps[activeStep].title}
                </span>
                <div className="flex items-center gap-3 text-xs text-[#526059] dark:text-[#9EB0A6]">
                  <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> Text</span>
                  <span className="inline-flex items-center gap-1"><Camera className="h-3.5 w-3.5" /> Photo/PDF</span>
                  <span className="inline-flex items-center gap-1"><Mic className="h-3.5 w-3.5" /> Audio</span>
                </div>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#394841] dark:text-[#B5C6BD]">
                {steps[activeStep].detail}
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION C: SAMPLE MEDICAL JOURNEY (SYNTHETIC DEMONSTRATION) */}
      <section className="border-y border-[#D6DFD8] bg-[#EEF3EE] py-16 lg:py-20 dark:border-[#1F342C] dark:bg-[#0F1D18]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#FDF2EC] px-3 py-1 text-xs font-bold text-[#C86D44] dark:bg-[#2A1B14]">
                  Synthetic Demonstration — Fictional West Bengal Journey
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-[#133A2A] sm:text-3xl dark:text-[#FAF9F5]">
                  How Medical Journey Intelligence Connects Two Hospitals
                </h2>
              </div>
              <Link to="/login/patient" className="btn-secondary text-xs">
                Try Live Demo Account →
              </Link>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {demoTimeline.map((item) => (
                <div
                  key={item.title}
                  className="card-surface flex flex-col justify-between p-5 transition duration-300 hover:-translate-y-1 hover:shadow-elevated"
                >
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#C86D44]">
                      {item.date}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#526059] dark:text-[#9EB0A6]">
                      {item.place}
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-[#133A2A] dark:text-[#FAF9F5]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#526059] dark:text-[#B5C6BD]">
                      {item.detail}
                    </p>
                  </div>
                  <div className="mt-4 pt-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.color}`}>
                      {item.badge}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION D: PATIENT & DOCTOR BENEFITS */}
      <section id="benefits" className="py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Patient Panel */}
              <div className="rounded-3xl border border-[#ADC7AF] bg-[#EEF3EE] p-7 sm:p-9 dark:border-[#1F342C] dark:bg-[#111F1A]">
                <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#133A2A] dark:bg-[#182E26] dark:text-[#5EEAD4]">
                  <Globe className="h-3.5 w-3.5 text-[#C86D44]" />
                  <span>Patient Portal</span>
                </div>
                <h2 className="mt-4 text-2xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">
                  {t('benefits.patientHeading')}
                </h2>
                <p className="mt-2 text-sm text-[#526059] dark:text-[#B5C6BD]">{t('benefits.patientSub')}</p>

                <ul className="mt-6 space-y-3 text-sm">
                  {[
                    'One organized chronological medical history across clinics & hospitals',
                    'Full control over medical data — approve, reject, revoke, or Forget Me',
                    'Complete Bengali (বাংলা) & English experience across dashboards & voice notes',
                    'Easy access to past prescriptions, lab results, and Emergency Passport QR',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F6E65] dark:text-[#5EEAD4]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7">
                  <Link to="/register/patient" className="btn-primary">
                    Create Patient Memory
                  </Link>
                </div>
              </div>

              {/* Doctor Panel */}
              <div className="rounded-3xl bg-[#133A2A] p-7 text-[#FAF9F5] shadow-elevated sm:p-9">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#1B4D38] px-3 py-1 text-xs font-bold text-[#5EEAD4]">
                  <Stethoscope className="h-3.5 w-3.5" />
                  <span>Doctor Workspace</span>
                </div>
                <h2 className="mt-4 text-2xl font-extrabold">{t('benefits.doctorHeading')}</h2>
                <p className="mt-2 text-sm text-[#BBD2C5]">{t('benefits.doctorSub')}</p>

                <ul className="mt-6 space-y-3 text-sm text-[#E6EFE9]">
                  {[
                    'Faster access to relevant clinical history via the <30s Medical Briefing',
                    'Medical journey context showing previous hospital visits & treatment responses',
                    'Deterministic allergy cross-reactivity and recent duplicate test warnings',
                    'Seamless continuity between consultations saved back to PostgreSQL & Geniffy',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E07A5F]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7">
                  <Link
                    to="/login/doctor"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FAF9F5] px-5 py-2.5 text-sm font-semibold text-[#133A2A] transition hover:-translate-y-0.5 hover:bg-[#EEF3EE]"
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

      {/* SECTION E: SECURITY & PRIVACY */}
      <section id="security" className="border-y border-[#D6DFD8] bg-[#EEF3EE] py-16 lg:py-20 dark:border-[#1F342C] dark:bg-[#0F1D18]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-[#D6DFD8] bg-white p-2 dark:border-[#1F342C] dark:bg-[#111F1A]">
                  <img
                    src={securityVaultImg}
                    alt="MedLedger patient privacy and consent shield"
                    className="h-52 w-full rounded-xl object-cover"
                  />
                </div>
                <div className="flex items-center justify-center rounded-2xl border border-[#D6DFD8] bg-white p-3 dark:border-[#1F342C] dark:bg-[#111F1A]">
                  <SecurityShieldIllustration className="h-48 w-full" />
                </div>
              </div>

              <div className="space-y-4 lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#133A2A] dark:bg-[#152720] dark:text-[#5EEAD4]">
                  <Lock className="h-3.5 w-3.5 text-[#C86D44]" />
                  <span>{t('nav.security')}</span>
                </span>
                <h2 className="text-2xl font-extrabold text-[#133A2A] sm:text-3xl dark:text-[#FAF9F5]">
                  Patient-Controlled Consent, Access Audit &amp; Data Sovereignty
                </h2>
                <p className="text-sm leading-relaxed text-[#526059] dark:text-[#B5C6BD]">
                  Every doctor read and write verifies active patient consent server-side. MedLedger never claims external regulatory certifications without independent verification — instead, it enforces transparent architectural controls you can inspect.
                </p>
                <div className="grid gap-3 pt-2 sm:grid-cols-2">
                  {[
                    { title: 'Explicit & QR Consent', desc: 'Approve, reject, revoke anytime, or issue single-use hashed QR tokens.' },
                    { title: 'Full Access History', desc: 'See which doctor and hospital accessed your records, when, and why.' },
                    { title: 'Memory Correction', desc: 'Audit-trailed corrections via Geniffy correct() without silent rewrites.' },
                    { title: 'Forget Me Erasure', desc: 'Revoke grants, delete Geniffy space, purge files, and erase records.' },
                  ].map((item) => (
                    <div key={item.title} className="rounded-xl border border-[#D6DFD8] bg-white p-3.5 dark:border-[#1F342C] dark:bg-[#111F1A]">
                      <div className="text-xs font-bold text-[#133A2A] dark:text-[#FAF9F5]">{item.title}</div>
                      <div className="mt-1 text-xs text-[#526059] dark:text-[#9EB0A6]">{item.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION F: INTERACTIVE MEDICAL TECHNOLOGY / FEATURES GALLERY */}
      <section id="features-gallery" className="py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#EEF3EE] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1F6E65] dark:bg-[#13251E] dark:text-[#5EEAD4]">
                  Interactive Platform Gallery
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-[#133A2A] sm:text-4xl dark:text-[#FAF9F5]">
                  Explore MedLedger Capabilities
                </h2>
              </div>
              <p className="max-w-md text-xs text-[#526059] dark:text-[#9EB0A6]">
                Select any capability tile to inspect how it works in MedLedger or jump straight to its workflow.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {galleryFeatures.map((feat) => (
                <button
                  key={feat.id}
                  type="button"
                  onClick={() => setSelectedFeature(feat)}
                  className={`group relative overflow-hidden rounded-3xl border border-[#D6DFD8] text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated focus:outline-none focus:ring-2 focus:ring-[#1F6E65] dark:border-[#1F342C] ${feat.span} min-h-[210px]`}
                >
                  {feat.image ? (
                    <img
                      src={feat.image}
                      alt={feat.title}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-[#EEF3EE] transition-transform duration-500 group-hover:scale-105 dark:bg-[#111F1A]" />
                  )}

                  <div
                    className={`absolute inset-0 bg-gradient-to-t ${feat.accent} opacity-90 transition-opacity duration-300 group-hover:opacity-95`}
                  />

                  <div className="relative flex h-full flex-col justify-between p-6 text-white">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                      {feat.icon}
                    </div>
                    <div className="mt-10">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                        {feat.subtitle}
                      </div>
                      <h3 className="mt-1 text-lg font-bold">{feat.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-white/85">{feat.description}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Feature Details Modal */}
      {selectedFeature && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="feature-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setSelectedFeature(null)}
        >
          <div
            className="animate-ml-pop w-full max-w-lg rounded-3xl border border-[#D6DFD8] bg-white p-6 shadow-elevated dark:border-[#1F342C] dark:bg-[#111F1A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#C86D44]">
                  {selectedFeature.subtitle}
                </div>
                <h3 id="feature-modal-title" className="mt-1 text-xl font-extrabold text-[#133A2A] dark:text-[#FAF9F5]">
                  {selectedFeature.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFeature(null)}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-[#526059] hover:bg-[#EEF3EE] dark:hover:bg-[#193027]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#526059] dark:text-[#B5C6BD]">
              {selectedFeature.description}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setSelectedFeature(null)} className="btn-secondary">
                {t('common.close')}
              </button>
              <Link to={selectedFeature.route} className="btn-primary">
                <span>Open Feature</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* CTA BANNER */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-[#133A2A] to-[#1F6E65] p-8 text-[#FAF9F5] shadow-elevated sm:flex sm:items-center sm:justify-between sm:p-10">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold">{t('landing.ctaBannerTitle')}</h2>
            <p className="mt-2 text-sm text-[#D5E4DC]">{t('landing.ctaBannerDesc')}</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-0">
            <Link
              to="/login/patient"
              className="rounded-xl bg-[#C86D44] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#B35A33]"
            >
              {t('nav.patientLogin')}
            </Link>
            <Link
              to="/login/doctor"
              className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#133A2A] transition hover:-translate-y-0.5 hover:bg-[#EEF3EE]"
            >
              {t('nav.doctorLogin')}
            </Link>
          </div>
        </div>
      </section>

      <FloatingQuickAction />
      <PublicFooter />
    </div>
  );
};
