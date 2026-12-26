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
import { AboutNodesEcosystem } from '../../components/landing3d/AboutNodesEcosystem';
import { ScrollRoadmap } from '../../components/landing3d/ScrollRoadmap';
import { JourneyProgressLine } from '../../components/landing3d/JourneyProgressLine';
import { ClinicianPerspectivesMarquee } from '../../components/landing3d/ClinicianPerspectivesMarquee';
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
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [sceneReady, setSceneReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [nexaPreviewState, setNexaPreviewState] = useState<'Idle' | 'Listening' | 'Thinking' | 'Speaking'>('Idle');

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const handleIntroComplete = useCallback(() => setIntroDone(true), []);

  const nexaStateLabel = (st: 'Idle' | 'Listening' | 'Thinking' | 'Speaking') => {
    if (st === 'Listening') return tr('Listening', 'শুনছে');
    if (st === 'Thinking') return tr('Thinking', 'ভাবছে');
    if (st === 'Speaking') return tr('Speaking', 'বলছে');
    return tr('Idle', 'নিষ্ক্রিয়');
  };

  const fourStages = [
    {
      num: isBn ? '০১' : '01',
      label: tr('COLLECT', 'সংগ্রহ'),
      title: tr('Capture prescriptions, labs & voice', 'প্রেসক্রিপশন, রিপোর্ট ও ভয়েস সংরক্ষণ করুন'),
      desc: tr(
        'Add medical records as text, photos, PDFs, or Bengali & English audio notes while preserving every original file.',
        'প্রতিটি মূল ফাইল অক্ষুণ্ণ রেখে টেক্সট, ছবি, PDF অথবা বাংলা ও ইংরেজি ভয়েস নোটে মেডিকেল রেকর্ড যোগ করুন।'
      ),
    },
    {
      num: isBn ? '০২' : '02',
      label: tr('ORGANISE', 'বিন্যাস'),
      title: tr('Structure into one patient memory', 'একটি সুসংগঠিত রোগী মেমরিতে সাজান'),
      desc: tr(
        'AI-extracted fields stay clearly marked unverified until confirmed, preventing guesswork from entering clinical records.',
        'নিশ্চিত না হওয়া পর্যন্ত AI-সংগৃহীত তথ্য স্পষ্টভাবে অযাচাইকৃত হিসেবে চিহ্নিত থাকে, যাতে অনুমান ক্লিনিকাল রেকর্ডে ঢুকতে না পারে।'
      ),
    },
    {
      num: isBn ? '০৩' : '03',
      label: tr('UNDERSTAND', 'বিশ্লেষণ'),
      title: tr('Retrieve context in seconds', 'কয়েক সেকেন্ডেই প্রাসঙ্গিক তথ্য পান'),
      desc: tr(
        'Surface allergy alerts, discontinued medicines, recent repeated tests, and concise target <30s consultation briefings.',
        'অ্যালার্জি সতর্কতা, বন্ধ হওয়া ওষুধ, সাম্প্রতিক পুনরাবৃত্ত পরীক্ষা এবং ৩০ সেকেন্ডের কম সময়ের সংক্ষিপ্ত পরামর্শ ব্রিফিং সামনে তুলে আনে।'
      ),
    },
    {
      num: isBn ? '০৪' : '04',
      label: tr('SHARE', 'শেয়ার'),
      title: tr('Consent-controlled continuity', 'অনুমতি-নিয়ন্ত্রিত চিকিৎসার ধারাবাহিকতা'),
      desc: tr(
        'Grant time-bound doctor access, single-use emergency QR, or send customised Smart Share PDF summaries.',
        'ডাক্তারকে নির্দিষ্ট সময়ের অ্যাক্সেস দিন, এককালীন জরুরি QR দেখান অথবা কাস্টমাইজড স্মার্ট শেয়ার PDF সারসংক্ষেপ পাঠান।'
      ),
    },
  ];

  const workflowSteps = [
    {
      num: isBn ? '০১' : '01',
      title: tr('Add medical information', 'চিকিৎসা তথ্য যোগ করুন'),
      desc: tr(
        'Structured text, prescription/lab images, PDFs, or Bengali & English voice notes.',
        'স্ট্রাকচার্ড টেক্সট, প্রেসক্রিপশন/রিপোর্টের ছবি, PDF অথবা বাংলা ও ইংরেজি ভয়েস নোট।'
      ),
      detail: tr(
        'Preserves the original uploaded file, transcript, language, and timestamp alongside extracted candidates.',
        'সংগৃহীত সম্ভাব্য তথ্যের পাশাপাশি মূল আপলোড করা ফাইল, ট্রান্সক্রিপ্ট, ভাষা এবং সময়সূচি সংরক্ষিত থাকে।'
      ),
      icon: <Upload className="h-4 w-4 text-[#566A42] dark:text-[#D6B878]" />,
      badge: tr('Text • Image • Voice', 'টেক্সট • ছবি • ভয়েস'),
    },
    {
      num: isBn ? '০২' : '02',
      title: tr('Verify and organise records', 'রেকর্ড যাচাই ও বিন্যাস করুন'),
      desc: tr(
        'Review AI-extracted fields before confirmation — uncertain OCR stays marked unverified.',
        'নিশ্চিত করার আগে AI-সংগৃহীত তথ্য পর্যালোচনা করুন — অনিশ্চিত OCR অযাচাইকৃত হিসেবেই চিহ্নিত থাকে।'
      ),
      detail: tr(
        'Nothing enters your confirmed clinical record until you or an authorised clinician confirms the extracted facts.',
        'আপনি বা অনুমোদিত চিকিৎসক নিশ্চিত না করা পর্যন্ত কোনো তথ্য আপনার চূড়ান্ত ক্লিনিকাল রেকর্ডে যুক্ত হয় না।'
      ),
      icon: <ClipboardCheck className="h-4 w-4 text-[#2F4A3A] dark:text-sage-300" />,
      badge: tr('Human Confirmed', 'মানুষ কর্তৃক নিশ্চিত'),
    },
    {
      num: isBn ? '০৩' : '03',
      title: tr('Save patient-specific medical memory', 'রোগী-ভিত্তিক মেডিকেল মেমরি সংরক্ষণ করুন'),
      desc: tr(
        'Confirmed history syncs to PostgreSQL and your isolated Geniffy Path 1 patient space.',
        'নিশ্চিত করা ইতিহাস PostgreSQL এবং আপনার বিচ্ছিন্ন Geniffy Path 1 রোগী স্পেসে সিঙ্ক হয়।'
      ),
      detail: tr(
        'Each patient receives a dedicated namespace so records from different clinics stay separated and portable.',
        'প্রতিটি রোগী একটি আলাদা নেমস্পেস পান, ফলে বিভিন্ন ক্লিনিকের রেকর্ড আলাদা ও বহনযোগ্য থাকে।'
      ),
      icon: <Brain className="h-4 w-4 text-[#8F7045] dark:text-[#D6B878]" />,
      badge: tr('Path 1 Isolated', 'Path 1 বিচ্ছিন্ন'),
    },
    {
      num: isBn ? '০৪' : '04',
      title: tr('Retrieve relevant history', 'প্রাসঙ্গিক ইতিহাস পুনরুদ্ধার করুন'),
      desc: tr(
        'At a referral hospital, consent unlocks reason-specific historical context on demand.',
        'রেফারেল হাসপাতালে আপনার অনুমতি পরামর্শের কারণ অনুযায়ী প্রাসঙ্গিক ইতিহাস তাৎক্ষণিক উন্মুক্ত করে।'
      ),
      detail: tr(
        'Doctors retrieve matching past diagnoses, prior medications, and recent lab reports without paper folders.',
        'কাগজের ফাইল ছাড়াই ডাক্তাররা আগের রোগ নির্ণয়, ওষুধ এবং সাম্প্রতিক ল্যাব রিপোর্ট দেখতে পারেন।'
      ),
      icon: <History className="h-4 w-4 text-[#2F4A3A] dark:text-[#D8C8B4]" />,
      badge: tr('Consent Gated', 'অনুমতি-নিয়ন্ত্রিত'),
    },
    {
      num: isBn ? '০৫' : '05',
      title: tr('Concise medical briefing', 'সংক্ষিপ্ত মেডিকেল ব্রিফিং'),
      desc: tr(
        'Treating doctors view allergies, medicine changes, duplicate labs, and outcomes in <30s.',
        'চিকিৎসাধীন ডাক্তাররা ৩০ সেকেন্ডের কম সময়ে অ্যালার্জি, ওষুধের পরিবর্তন, পুনরাবৃত্ত পরীক্ষা ও ফলাফল দেখেন।'
      ),
      detail: tr(
        'Surfaces critical drug allergy alerts and recent lab overlaps first so short OPD visits remain focused.',
        'গুরুত্বপূর্ণ ওষুধ অ্যালার্জি সতর্কতা ও সাম্প্রতিক একই পরীক্ষা প্রথমেই দেখায়, যাতে সংক্ষিপ্ত OPD পরামর্শ ফলপ্রসূ হয়।'
      ),
      icon: <Stethoscope className="h-4 w-4 text-[#8D5642] dark:text-[#ECCFC3]" />,
      badge: tr('Clinical Context', 'ক্লিনিকাল প্রেক্ষাপট'),
    },
    {
      num: isBn ? '০৬' : '06',
      title: tr('Continue the medical journey', 'চিকিৎসা যাত্রা চালিয়ে যান'),
      desc: tr(
        'Follow-ups, pending reports, and treatment responses stay preserved chronologically.',
        'ফলো-আপ, বাকি থাকা রিপোর্ট এবং চিকিৎসার ফলাফল কালানুক্রমিকভাবে সংরক্ষিত থাকে।'
      ),
      detail: tr(
        'Outcome updates never erase prior treatments — complete longitudinal history travels forward with you.',
        'ফলাফল আপডেটে আগের চিকিৎসা কখনো মুছে যায় না — সম্পূর্ণ ধারাবাহিক ইতিহাস আপনার সাথেই থাকে।'
      ),
      icon: <Activity className="h-4 w-4 text-[#566A42] dark:text-peach-200" />,
      badge: tr('Longitudinal Care', 'দীর্ঘমেয়াদি সেবা'),
    },
  ];

  const journeyEvents = [
    {
      date: '14 Oct 2025',
      hospital: 'District Hospital — Bardhaman',
      title: tr(
        'Fever consultation & Penicillin allergy recorded',
        'জ্বরের পরামর্শ ও Penicillin অ্যালার্জি নথিভুক্ত'
      ),
      detail: tr(
        'Recorded severe urticaria on Penicillin. Paracetamol & Azithromycin initiated.',
        'Penicillin-এ তীব্র আর্টিকারিয়া নথিভুক্ত হয়েছে। Paracetamol ও Azithromycin শুরু করা হয়েছে।'
      ),
      tag: tr('Visit & Allergy', 'ভিজিট ও অ্যালার্জি'),
      tagClass: 'border-[#B87962]/40 bg-[#F6E8E2]/80 text-[#8D5642] dark:border-[#CF9A85]/35 dark:bg-[#2F211C] dark:text-[#ECCFC3]',
    },
    {
      date: '26 Oct 2025',
      hospital: 'Local Clinic — Serampore',
      title: tr(
        'Azithromycin discontinued — history preserved',
        'Azithromycin বন্ধ করা হয়েছে — ইতিহাস সংরক্ষিত'
      ),
      detail: tr(
        'Course completed and marked Stopped with mild gastric discomfort noted.',
        'কোর্স সম্পন্ন করে হালকা গ্যাস্ট্রিক অস্বস্তির নোটসহ বন্ধ হিসেবে চিহ্নিত করা হয়েছে।'
      ),
      tag: tr('Medication Event', 'ওষুধের ঘটনা'),
      tagClass: 'border-[#B89555]/40 bg-[#F3E8CE]/75 text-[#6E5532] dark:border-[#D6B878]/35 dark:bg-[#2B2519] dark:text-[#E7D3A3]',
    },
    {
      date: '04 Nov 2025',
      hospital: 'Diagnostic Lab — Howrah',
      title: tr(
        'CBC report uploaded & confirmed',
        'CBC রিপোর্ট আপলোড ও নিশ্চিত করা হয়েছে'
      ),
      detail: tr(
        'Hemoglobin 11.4 g/dL. Highlighted clearly so referral clinics avoid repeating CBC unnecessarily.',
        'হিমোগ্লোবিন 11.4 g/dL। স্পষ্টভাবে চিহ্নিত করা হয়েছে যাতে রেফারেল ক্লিনিকে অপ্রয়োজনীয়ভাবে আবার CBC না করতে হয়।'
      ),
      tag: tr('Investigation', 'পরীক্ষা-নিরীক্ষা'),
      tagClass: 'border-[#566A42]/35 bg-[#DCE2D6]/85 text-[#414D2F] dark:border-[#88977A]/35 dark:bg-[#1E2E21] dark:text-[#C6D0BA]',
    },
    {
      date: '12 Nov 2025',
      hospital: 'Referral Hospital — Kolkata',
      title: tr(
        '<30s Medical Briefing delivered after consent',
        'অনুমতির পর ৩০ সেকেন্ডের কম সময়ে মেডিকেল ব্রিফিং প্রদান'
      ),
      detail: tr(
        'Specialist sees Penicillin allergy, prior Azithromycin response, and recent CBC immediately.',
        'বিশেষজ্ঞ তাৎক্ষণিকভাবে Penicillin অ্যালার্জি, পূর্ববর্তী Azithromycin প্রতিক্রিয়া এবং সাম্প্রতিক CBC দেখতে পান।'
      ),
      tag: tr('Continuity Briefing', 'ধারাবাহিকতা ব্রিফিং'),
      tagClass: 'border-[#D6B878]/50 bg-[#2F4A3A]/10 text-[#2F4A3A] dark:border-[#D6B878]/40 dark:bg-[#24392C] dark:text-[#E7D3A3]',
    },
  ];

  const galleryFeatures: GalleryFeature[] = [
    {
      id: 'memory',
      title: tr('Medical Memory', 'মেডিকেল মেমরি'),
      subtitle: tr('Geniffy Path 1 Spaces', 'Geniffy Path 1 স্পেস'),
      description: tr(
        'Isolated, patient-owned memory recall for reason-specific doctor consultations.',
        'পরামর্শের কারণ অনুযায়ী ডাক্তারের দেখার জন্য বিচ্ছিন্ন ও রোগী-মালিকানাধীন মেমরি পুনরুদ্ধার।'
      ),
      route: '/patient/memory',
      span: 'md:col-span-2',
      accentClass: 'text-[#F3E8CE] bg-gradient-to-br from-[#2F4A3A] to-[#566A42] ring-1 ring-[#D6B878]/45 dark:text-[#111D16] dark:from-[#D6B878] dark:to-[#E7D3A3]',
      bgClass: 'border-[#566A42]/35 from-[#DCE2D6]/95 via-[#EDE5D8]/90 to-[#F3E8CE]/55 dark:from-[#24392C]/90 dark:via-[#1C2D22]/90 dark:to-[#242118]/85',
      tint: 'radial-gradient(380px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.34), rgba(214,184,120,0.32) 50%, transparent 74%)',
      icon: <Brain className="h-5 w-5" />,
    },
    {
      id: 'journey',
      title: tr('Medical Journey', 'চিকিৎসা যাত্রা'),
      subtitle: tr('Chronological Timeline', 'কালানুক্রমিক টাইমলাইন'),
      description: tr(
        'Filter visits, medicines, labs, and outcomes across hospitals.',
        'বিভিন্ন হাসপাতালের ভিজিট, ওষুধ, পরীক্ষা এবং ফলাফল ফিল্টার করে দেখুন।'
      ),
      route: '/patient/journey',
      span: 'md:col-span-1',
      accentClass: 'text-[#2F4A3A] bg-gradient-to-br from-[#E7D3A3] to-[#D6B878] dark:text-[#EDE5D8] dark:bg-[#6E5532]',
      bgClass: 'border-[#B89555]/40 from-[#F3E8CE]/75 via-[#EDE5D8]/92 to-[#D8C8B4]/70 dark:from-[#262319]/90 dark:to-[#16251C]/90',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(214,184,120,0.48), transparent 72%)',
      icon: <History className="h-5 w-5" />,
    },
    {
      id: 'documents',
      title: tr('Source Verification', 'তথ্যের উৎস যাচাইকরণ'),
      subtitle: tr('Text, Photo, PDF & Voice', 'টেক্সট, ছবি, PDF ও ভয়েস'),
      description: tr(
        'Capture handwritten prescriptions and Bengali audio notes with human confirmation.',
        'হাতে লেখা প্রেসক্রিপশন ও বাংলা অডিও নোট সংরক্ষণ করুন এবং যাচাইয়ের মাধ্যমে নিশ্চিত করুন।'
      ),
      route: '/patient/documents',
      span: 'md:col-span-1',
      accentClass: 'text-[#F7F3EC] bg-[#566A42] dark:text-[#F3E8CE] dark:bg-[#414D2F]',
      bgClass: 'border-[#566A42]/35 from-[#DCE2D6]/90 to-[#EDE5D8]/90 dark:from-[#1F3327]/90 dark:to-[#16251C]/90',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.42), transparent 72%)',
      icon: <FileText className="h-5 w-5" />,
    },
    {
      id: 'allergies',
      title: tr('Allergy Alerts', 'অ্যালার্জি সতর্কতা'),
      subtitle: tr('Safety Checks', 'নিরাপত্তা যাচাই'),
      description: tr(
        'Deterministic allergy conflict alerts surfaced visibly in every briefing.',
        'প্রতিটি ব্রিফিংয়ে স্পষ্টভাবে প্রদর্শিত নির্ধারিত অ্যালার্জি সংঘাত সতর্কতা।'
      ),
      route: '/patient/allergies',
      span: 'md:col-span-1',
      accentClass: 'text-[#F6E8E2] bg-gradient-to-br from-[#8D5642] to-[#B87962] dark:text-[#2B1E19] dark:from-[#ECCFC3] dark:to-[#CF9A85]',
      bgClass: 'border-[#B87962]/45 from-[#F6E8E2]/80 via-[#EDE5D8]/90 to-[#E2D4C2]/75 dark:from-[#2C201B]/90 dark:to-[#1A261F]/90',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(184,121,98,0.4), rgba(214,184,120,0.22) 55%, transparent 74%)',
      icon: <ShieldAlert className="h-5 w-5" />,
    },
    {
      id: 'investigations',
      title: tr('Investigation History', 'পরীক্ষা-নিরীক্ষার ইতিহাস'),
      subtitle: tr('Repeat Test Awareness', 'পুনরাবৃত্ত পরীক্ষা সতর্কতা'),
      description: tr(
        'Compare past lab values and catch recent duplicate blood panels.',
        'আগের ল্যাব রিপোর্টের মান তুলনা করুন এবং সাম্প্রতিক একই পরীক্ষা দ্রুত চিহ্নিত করুন।'
      ),
      route: '/patient/investigations',
      span: 'md:col-span-1',
      accentClass: 'text-[#EDE5D8] bg-gradient-to-br from-[#2F4A3A] to-[#566A42] dark:text-[#EDE5D8] dark:bg-[#4B6756]',
      bgClass: 'border-[#566A42]/38 from-[#EEF1EA]/95 to-[#C3CCB8]/65 dark:from-[#1D3025]/90 dark:to-[#16251C]/90',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.38), rgba(214,184,120,0.2) 60%, transparent 74%)',
      icon: <FlaskConical className="h-5 w-5" />,
    },
    {
      id: 'outcomes',
      title: tr('Treatment Response', 'চিকিৎসার ফলাফল'),
      subtitle: tr('Immutable Events', 'অপরিবর্তনীয় ঘটনা'),
      description: tr(
        'Track whether medicines worked, caused side effects, or were stopped.',
        'কোনো ওষুধ কাজ করেছে কি না, পার্শ্বপ্রতিক্রিয়া হয়েছে কি না বা বন্ধ করা হয়েছে কি না তা ট্র্যাক করুন।'
      ),
      route: '/patient/outcomes',
      span: 'md:col-span-1',
      accentClass: 'text-[#F7F3EC] bg-gradient-to-br from-[#8F7045] to-[#B87962] dark:text-[#111D16] dark:bg-[#E7D3A3]',
      bgClass: 'border-[#B89555]/40 from-[#F3E8CE]/60 via-[#EDE5D8]/92 to-[#ECCFC3]/50 dark:from-[#26221B]/90 dark:to-[#24211B]/85',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(184,149,85,0.38), rgba(184,121,98,0.24) 55%, transparent 74%)',
      icon: <Pill className="h-5 w-5" />,
    },
    {
      id: 'smart-share',
      title: tr('MedLedger Smart Share', 'MedLedger স্মার্ট শেয়ার'),
      subtitle: tr('Custom PDF & Device Sharing', 'কাস্টম PDF ও ডিভাইস শেয়ারিং'),
      description: tr(
        'Your medical history, ready when your doctor needs it. Find specific reports, prepare customised medical summaries and securely share them through WhatsApp, email or your device sharing options. No MedLedger account is required for the receiving doctor.',
        'আপনার ডাক্তারের প্রয়োজনের সময় আপনার চিকিৎসা ইতিহাস প্রস্তুত। নির্দিষ্ট রিপোর্ট খুঁজুন, কাস্টমাইজড চিকিৎসা সারসংক্ষেপ তৈরি করুন এবং WhatsApp, ইমেইল বা ডিভাইস শেয়ারিংয়ের মাধ্যমে নিরাপদে পাঠান। গ্রহণকারী ডাক্তারের কোনো MedLedger অ্যাকাউন্টের প্রয়োজন নেই।'
      ),
      route: '/patient/smart-share',
      span: 'md:col-span-2',
      accentClass: 'text-[#F3E8CE] bg-gradient-to-br from-[#2F4A3A] via-[#566A42] to-[#8F7045] ring-1 ring-[#D6B878]/45',
      bgClass: 'border-[#B89555]/35 from-[#DCE2D6]/95 via-[#EDE5D8]/90 to-[#F3E8CE]/65 dark:from-[#22382B]/95 dark:via-[#1D3025]/90 dark:to-[#282319]/90',
      tint: 'radial-gradient(400px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.34), rgba(214,184,120,0.36) 52%, transparent 74%)',
      icon: <Share2 className="h-5 w-5" />,
    },
    {
      id: 'passport',
      title: tr('Emergency Passport', 'জরুরি পাসপোর্ট'),
      subtitle: tr('Revocable Limited QR', 'বাতিলযোগ্য সীমিত QR'),
      description: tr(
        'Expose only critical allergies, key medicines, and emergency contacts via QR.',
        'QR-এর মাধ্যমে কেবল জরুরি অ্যালার্জি, গুরুত্বপূর্ণ ওষুধ এবং জরুরি যোগাযোগের তথ্য প্রদর্শন করুন।'
      ),
      route: '/patient/passport',
      span: 'md:col-span-1',
      accentClass: 'text-[#8D5642] bg-[#F6E8E2] ring-1 ring-[#B87962]/40 dark:text-[#ECCFC3] dark:bg-[#3A2822]',
      bgClass: 'border-[#B87962]/40 from-[#ECCFC3]/55 via-[#EDE5D8]/85 to-[#DCE2D6]/65 dark:from-[#2B201C]/90 dark:to-[#1D3025]/90',
      tint: 'radial-gradient(300px circle at var(--gx,50%) var(--gy,40%), rgba(184,121,98,0.38), rgba(214,184,120,0.24) 55%, transparent 74%)',
      icon: <QrCode className="h-5 w-5" />,
    },
  ];

  const activeStep = workflowSteps[activeStepIndex] || workflowSteps[0];
  const selectedFeature = selectedFeatureId
    ? galleryFeatures.find((f) => f.id === selectedFeatureId) || null
    : null;
  const isBengali = isBn;

  return (
    <div className="ml-living-shell relative flex min-h-screen flex-col overflow-x-clip">
      {/* Phase 2 — Refined 7–8s ECG Intro Loader with Percentage (once per fresh session) */}
      <MedLedgerIntroLoader sceneReady={sceneReady} onComplete={handleIntroComplete} />

      {/* Floating Champagne-Gold, Ivory, Olive Sage & Forest Green Liquid-Glass Ambient Structures */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="ml-ambient-bubble ml-ambient-bubble--sage" />
        <div className="ml-ambient-bubble ml-ambient-bubble--champagne" />
        <div className="ml-ambient-bubble ml-ambient-bubble--ivory" />
        <div className="ml-ambient-bubble ml-ambient-bubble--forest" />
        <div className="ml-ambient-bubble ml-ambient-bubble--gold" />
      </div>
      <div aria-hidden="true" className="ml-liquid-glass-veil" />

      {/* Scroll Roadmap (strictly hidden on hero; appears only after scrolling past Statistics) */}
      <ScrollRoadmap />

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
              <div className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#2F4A3A] dark:text-[#D8C8B4]/90">
                <span className="h-[1px] w-7 bg-[#B89555]/90 dark:bg-[#D6B878]/75" />
                <span>{tr('Intelligent Healthcare · Patient First', 'বুদ্ধিমান স্বাস্থ্যসেবা · রোগীই প্রথম')}</span>
              </div>

              <h1
                className={
                  isBengali
                    ? 'font-bengali text-4xl font-extrabold leading-[1.12] tracking-[-0.02em] text-moss-900 sm:text-5xl lg:text-[3.4rem] dark:text-ivory'
                    : 'font-serif text-5xl font-normal leading-[1.03] tracking-[-0.015em] text-moss-900 sm:text-6xl lg:text-[4.35rem] dark:text-ivory'
                }
              >
                {isBengali ? (
                  t('brand.headline')
                ) : (
                  <>
                    Your Medical History.
                    <br />
                    <span className="inline-block min-h-[1.12em] italic text-[#2F4A3A] dark:text-[#D8C8B4]">
                      <TypewriterText phrases={HERO_TYPEWRITER_PHRASES} />
                    </span>
                  </>
                )}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#1D3025] sm:text-[1.06rem] dark:text-sage-200/90">
                {isBengali
                  ? t('brand.supporting')
                  : 'One intelligent medical memory connecting your health records, hospitals and healthcare journey — securely in one place.'}
              </p>

              {/* Hero CTAs with Directional Left-to-Right Color Flow Sweep */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <MagneticLink
                  to="/get-started"
                  className="ml-cta-flow-primary inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold tracking-wide"
                >
                  <span>{t('landing.ctaPrimary')}</span>
                  <ArrowRight className="h-4 w-4" />
                </MagneticLink>
                <a
                  href="#how-it-works"
                  className="ml-cta-flow-secondary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  <span>{tr('Explore MedLedger', 'MedLedger অন্বেষণ করুন')}</span>
                </a>
              </div>

              <div className="pt-4 font-serif text-base font-normal italic tracking-[0.015em] text-[#363E2F] dark:text-[#D8C8B4]/90">
                {t('brand.tagline')}
              </div>
            </div>

            <div className="relative flex min-h-[260px] flex-col items-center justify-end lg:col-span-6 lg:min-h-[540px]">
              <div
                role="img"
                aria-label={tr(
                  'MedLedger connected medical memory ecosystem',
                  'MedLedger সংযুক্ত মেডিকেল মেমরি ইকোসিস্টেম'
                )}
                className="relative h-full w-full flex-1"
              />
              <div className="pointer-events-none flex w-full max-w-md items-center justify-between border-t border-[#2F4A3A]/20 pt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#363E2F] dark:border-sage-200/15 dark:text-sage-200/65">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#B89555] dark:bg-[#D6B878]" />
                  {tr('The Living Medical Memory', 'জীবন্ত মেডিকেল মেমরি')}
                </span>
                <span className="inline-flex items-center gap-1">
                  {tr('Scroll to explore', 'দেখতে স্ক্রল করুন')} <ArrowDown className="h-3 w-3" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* PHASE 6 — STACKED-TO-SPREAD 3D GLASS STATISTICS DECK */}
        <StatsDeckSection />

        {/* ============================================================
            SECTION 01 — ABOUT MEDLEDGER (Text Left, Constellation Visual Right)
            ============================================================ */}
        <section
          id="about"
          className="ml-section-olive relative overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-32 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            01
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="grid items-center gap-12 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                    {tr('01 · About MedLedger', '০১ · MedLedger সম্পর্কে')}
                  </div>
                  <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                    {t('landing.problemTitle')}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#1D3025] sm:text-base dark:text-sage-200/85">
                    {t('landing.problemDesc')}
                  </p>
                  <p className="border-l-2 border-[#B89555]/70 pl-4 text-sm font-medium leading-relaxed text-[#1D3025] dark:border-[#D6B878]/60 dark:text-ivory/90">
                    {t('landing.solutionDesc')}
                  </p>
                  <div className="flex flex-wrap gap-6 pt-3 text-xs text-moss-700 dark:text-sage-200">
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <Mic className="h-4 w-4 text-[#566A42] dark:text-[#D6B878]" />
                      <span>{tr('Text, Photo, PDF & Voice', 'টেক্সট, ছবি, PDF ও ভয়েস')}</span>
                    </div>
                    <div className="inline-flex items-center gap-2 font-semibold">
                      <Globe className="h-4 w-4 text-[#8F7045] dark:text-[#D8C8B4]" />
                      <span>English &amp; বাংলা</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 lg:col-start-7">
                  <AboutNodesEcosystem />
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
          className="ml-section-beige relative overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-32 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-8 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            02
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="grid items-start gap-12 lg:grid-cols-12">
                {/* Left: Interactive 6-Step Deep Pipeline Card */}
                <div className="ml-editorial-glass rounded-3xl border border-[#B89555]/25 p-6 sm:p-8 lg:col-span-6">
                  <div className="border-b border-[#B89555]/25 pb-5 dark:border-[#D6B878]/15">
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8F7045] dark:text-[#D6B878]">
                      {tr(`Step ${activeStep.num} — ${activeStep.badge}`, `ধাপ ${activeStep.num} — ${activeStep.badge}`)}
                    </div>
                    <div className="mt-1 font-display text-xl font-bold text-moss-900 dark:text-ivory">
                      {activeStep.title}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#1D3025] dark:text-sage-200/85">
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
                              ? 'bg-gradient-to-br from-[#2F4A3A] to-[#566A42] text-ivory shadow-sm ring-1 ring-[#D6B878]/40 dark:bg-peach-100 dark:from-[#E7D3A3] dark:to-[#D6B878] dark:text-moss-900'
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
                              {tr(`Step ${step.num}`, `ধাপ ${step.num}`)}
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
                    <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                      {tr('02 · How It Works', '০২ · কীভাবে কাজ করে')}
                    </div>
                    <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                      {tr(
                        'One continuous flow from fragmented paper to living memory.',
                        'বিচ্ছিন্ন কাগজপত্র থেকে জীবন্ত মেমরিতে এক নিরবচ্ছিন্ন প্রবাহ।'
                      )}
                    </h2>
                  </div>

                  <div className="grid gap-6 border-t border-[#2F4A3A]/20 pt-8 sm:grid-cols-2 dark:border-sage-200/15">
                    {fourStages.map((s) => (
                      <div key={s.num} className="space-y-2">
                        <div className="font-display text-xs font-extrabold tracking-[0.22em] text-[#566A42] dark:text-[#D6B878]">
                          {s.num} — {s.label}
                        </div>
                        <h3 className="font-display text-base font-bold text-moss-900 dark:text-ivory">
                          {s.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#252B20] dark:text-[#D8C8B4]/90">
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
          className="ml-section-olive relative overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-32 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            03
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div id="features-gallery" className="pb-16">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                      {tr('03 · Core Features', '০৩ · মূল বৈশিষ্ট্যসমূহ')}
                    </div>
                    <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                      {tr('Explore Core MedLedger Capabilities', 'MedLedger-এর মূল সক্ষমতাসমূহ জানুন')}
                    </h2>
                  </div>
                  <p className="max-w-xs text-xs text-[#363E2F] dark:text-[#D8C8B4]/90">
                    {tr(
                      'Tilt, hover, and select any module to preview details and open its workspace.',
                      'বিস্তারিত দেখতে ও ওয়ার্কস্পেস খুলতে যেকোনো মডিউলের ওপর হোভার বা ক্লিক করুন।'
                    )}
                  </p>
                </div>

                <div className="mt-10 grid gap-4 md:grid-cols-3">
                  {galleryFeatures.map((feat) => {
                    const motionIconClass =
                      feat.id === 'memory'
                        ? 'ml-feat-nexa'
                        : feat.id === 'journey'
                          ? 'ml-feat-journey'
                          : feat.id === 'documents'
                            ? 'ml-feat-records'
                            : feat.id === 'allergies' || feat.id === 'passport'
                              ? 'ml-feat-shield'
                              : feat.id === 'smart-share'
                                ? 'ml-feat-share'
                                : '';
                    return (
                      <TiltGlassCard
                        key={feat.id}
                        as="button"
                        maxTilt={7}
                        hoverScale={1.024}
                        tintGradient={feat.tint}
                        onClick={() => setSelectedFeatureId(feat.id)}
                        className={`ml-cream-to-green-card ml-expand-card group flex flex-col justify-between rounded-3xl border bg-gradient-to-br ${feat.bgClass} p-6 text-left backdrop-blur-xl dark:border-sage-200/15 ${feat.span}`}
                      >
                        <div className={`ml-c2g-badge flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 ${feat.accentClass}`}>
                          <span className={`inline-flex transition-transform duration-300 ${motionIconClass}`}>
                            {feat.icon}
                          </span>
                        </div>
                        <div className="mt-8">
                          <div className="ml-c2g-meta text-[10px] font-bold uppercase tracking-[0.2em] text-[#2F4A3A] dark:text-[#D8C8B4]/85">
                            {feat.subtitle}
                          </div>
                          <h3 className="ml-c2g-title mt-1 font-display text-lg font-bold text-moss-900 dark:text-ivory">
                            {feat.title}
                          </h3>
                          <p className="ml-c2g-body mt-1.5 text-xs leading-relaxed text-[#252B20] dark:text-[#D8C8B4]/90">
                            {feat.description}
                          </p>
                        </div>
                      </TiltGlassCard>
                    );
                  })}
                </div>
              </div>

              {/* Concise Patient & Doctor Value Comparison */}
              <div className="grid gap-10 border-t border-[#2F4A3A]/20 pt-14 lg:grid-cols-2 dark:border-sage-200/10">
                <div className="space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#566A42] dark:text-[#D6B878]">
                    {tr('For Patients', 'রোগীদের জন্য')}
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('benefits.patientHeading')}
                  </h2>
                  <p className="text-sm text-[#252B20] dark:text-sage-200/85">{t('benefits.patientSub')}</p>
                  <ul className="space-y-2.5 pt-2 text-sm text-[#1D3025] dark:text-sage-100">
                    {[
                      tr(
                        'Portable medical history across hospitals & clinics',
                        'হাসপাতাল ও ক্লিনিকজুড়ে বহনযোগ্য চিকিৎসা ইতিহাস'
                      ),
                      tr(
                        'Consent-controlled access with single-use QR & revocation',
                        'এককালীন QR ও বাতিলের সুবিধাসহ অনুমতি-নিয়ন্ত্রিত অ্যাক্সেস'
                      ),
                      tr(
                        'Smart Share PDF summaries — no account needed for receiving doctors',
                        'স্মার্ট শেয়ার PDF সারসংক্ষেপ — গ্রহণকারী ডাক্তারের অ্যাকাউন্টের প্রয়োজন নেই'
                      ),
                      tr(
                        'Full English & বাংলা (Bengali) experience',
                        'সম্পূর্ণ ইংরেজি ও বাংলা দ্বিভাষিক অভিজ্ঞতা'
                      ),
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#566A42] dark:text-[#D6B878]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8D5642] dark:text-[#ECCFC3]">
                    {tr('For Doctors', 'ডাক্তারদের জন্য')}
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-moss-900 sm:text-3xl dark:text-ivory">
                    {t('benefits.doctorHeading')}
                  </h2>
                  <p className="text-sm text-[#252B20] dark:text-sage-200/85">{t('benefits.doctorSub')}</p>
                  <ul className="space-y-2.5 pt-2 text-sm text-[#1D3025] dark:text-sage-100">
                    {[
                      tr(
                        'Reason-specific history before starting short OPD consultations',
                        'সংক্ষিপ্ত OPD পরামর্শ শুরুর আগেই কারণ-ভিত্তিক প্রাসঙ্গিক ইতিহাস'
                      ),
                      tr(
                        'Prior medication changes, side effects & recorded outcomes',
                        'পূর্ববর্তী ওষুধের পরিবর্তন, পার্শ্বপ্রতিক্রিয়া ও নথিভুক্ত ফলাফল'
                      ),
                      tr(
                        'Recent duplicate investigation flags to reduce wasted tests',
                        'অপ্রয়োজনীয় পরীক্ষা কমাতে সাম্প্রতিক পুনরাবৃত্ত পরীক্ষার সতর্কতা'
                      ),
                      tr(
                        'Concise target <30-second consultation briefing after explicit consent',
                        'স্পষ্ট অনুমতির পর ৩০ সেকেন্ডের কম সময়ের সংক্ষিপ্ত পরামর্শ ব্রিফিং'
                      ),
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B87962] dark:text-[#ECCFC3]" />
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
          className="ml-section-forest-tint relative flex min-h-[82svh] items-center overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-32 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-8 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            04
          </span>
          <div className="relative z-20 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
            {/* Dedicated breathing window for 3D GLSL Nexa orb — zero overlap with text */}
            <div className="min-h-[260px] lg:col-span-6 lg:min-h-[430px]" aria-hidden="true" />

            <ScrollReveal className="lg:col-span-6">
              <div className="ml-editorial-glass space-y-6 rounded-[2rem] border border-[#D6B878]/30 p-7 sm:p-9">
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{tr('04 · Nexa AI Showcase', '০৪ · Nexa AI প্রদর্শনী')}</span>
                </div>
                <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                  {tr(
                    'Calm, bilingual intelligence over your own medical history.',
                    'আপনার নিজস্ব চিকিৎসা ইতিহাসের ওপর শান্ত ও দ্বিভাষিক বুদ্ধিমত্তা।'
                  )}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-[#1D3025] sm:text-base dark:text-sage-200/90">
                  {tr(
                    'Nexa pairs instant record retrieval with grounded general medical education and natural English & Bengali neural voice — without acting as an independent doctor or guessing missing clinical facts.',
                    'Nexa স্বতন্ত্র ডাক্তার না হয়ে বা অনুপস্থিত ক্লিনিকাল তথ্য অনুমান না করেই তাৎক্ষণিক রেকর্ড অনুসন্ধান, নির্ভরযোগ্য সাধারণ স্বাস্থ্য তথ্য এবং স্বাভাবিক বাংলা ও ইংরেজি ভয়েস সহায়তা একত্রে প্রদান করে।'
                  )}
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
                            ? '!border-[#566A42] !bg-[#2F4A3A] !bg-none !text-[#F3E8CE] ring-1 ring-[#D6B878]/45 dark:!bg-[#D6B878] dark:!text-moss-900'
                            : 'text-moss-800 dark:text-sage-200'
                        }`}
                      >
                        {nexaStateLabel(st)}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] font-medium text-[#363E2F] dark:text-[#D8C8B4]/90">
                    {tr('Preview state:', 'প্রিভিউ অবস্থা:')}{' '}
                    <strong className="text-[#2F4A3A] dark:text-[#D6B878]">{nexaStateLabel(nexaPreviewState)}</strong> ·{' '}
                    {tr(
                      'Illustrative public demonstration — no private patient records loaded.',
                      'সাধারণ প্রদর্শনী নমুনা — কোনো ব্যক্তিগত রোগীর রেকর্ড লোড করা হয়নি।'
                    )}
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
          className="ml-section-beige relative overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-32 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            05
          </span>
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-xl">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                    {tr('05 · Medical Journey', '০৫ · চিকিৎসা যাত্রা')}
                  </div>
                  <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                    {tr(
                      'Every visit, medicine & report connected across hospitals.',
                      'হাসপাতালজুড়ে প্রতিটি ভিজিট, ওষুধ ও রিপোর্ট পরস্পরের সাথে সংযুক্ত।'
                    )}
                  </h2>
                </div>
                <span className="rounded-full border border-[#B89555]/45 bg-[#F3E8CE]/80 px-3.5 py-1 text-[11px] font-semibold text-[#6E5532] dark:border-[#D6B878]/35 dark:bg-[#24392C] dark:text-[#E7D3A3]">
                  {tr('Synthetic Demonstration Data', 'সিন্থেটিক প্রদর্শনী ডেটা')}
                </span>
              </div>

              <div className="relative mt-14">
                <JourneyProgressLine />
                <div className="relative z-10 grid gap-6 pl-8 md:grid-cols-4 md:pl-0">
                  {journeyEvents.map((ev, idx) => (
                    <TiltGlassCard
                      key={ev.date}
                      maxTilt={6}
                      className={`ml-editorial-glass flex flex-col justify-between rounded-3xl p-5 ${
                        idx % 2 === 1 ? 'md:translate-y-6' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#8F7045] dark:text-[#D6B878]">
                          <span>{ev.date}</span>
                          <span>0{idx + 1}</span>
                        </div>
                        <div className="mt-1 text-[11px] font-medium text-[#363E2F] dark:text-[#D8C8B4]/90">
                          {ev.hospital}
                        </div>
                        <h3 className="mt-3 font-display text-sm font-bold leading-snug text-moss-900 dark:text-ivory">
                          {ev.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#252B20] dark:text-[#D8C8B4]/90">
                          {ev.detail}
                        </p>
                      </div>
                      <div className="mt-4 border-t border-[#2F4A3A]/15 pt-3 dark:border-sage-200/10">
                        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${ev.tagClass}`}>
                          {ev.tag}
                        </span>
                      </div>
                    </TiltGlassCard>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            SECTION 06 — PRIVACY & SECURITY (3D Lattice Shield Left, Controls Right)
            ============================================================ */}
        <section
          id="security"
          className="ml-section-olive relative flex min-h-[76svh] items-center overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-32 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 right-8 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            06
          </span>
          <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
            <div className="min-h-[220px] lg:col-span-5 lg:min-h-[380px]" aria-hidden="true" />

            <ScrollReveal className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                <Lock className="h-3.5 w-3.5" />
                <span>{tr('06 · Privacy & Security', '০৬ · গোপনীয়তা ও নিরাপত্তা')}</span>
              </div>
              <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                {tr(
                  'Protected by consent, role isolation & transparent audit logs.',
                  'অনুমতি, ভূমিকা-ভিত্তিক বিচ্ছিন্নতা এবং স্বচ্ছ অডিট লগ দ্বারা সুরক্ষিত।'
                )}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#1D3025] sm:text-base dark:text-sage-200/85">
                {tr(
                  'Every clinical read checks active patient consent server-side. MedLedger avoids unsupported certification or absolute-protection claims — instead it enforces verifiable architectural controls.',
                  'প্রতিটি ক্লিনিকাল তথ্য দেখার সময় সার্ভার-সাইডে সক্রিয় রোগীর অনুমতি যাচাই করা হয়। MedLedger অপ্রমাণিত সনদ বা সম্পূর্ণ সুরক্ষার ভিত্তিহীন দাবি করে না — বরং যাচাইযোগ্য প্রযুক্তিগত নিয়ন্ত্রণ প্রয়োগ করে।'
                )}
              </p>

              <div className="grid gap-5 border-t border-[#2F4A3A]/20 pt-7 sm:grid-cols-2 dark:border-sage-200/15">
                {[
                  {
                    icon: <ShieldCheck className="h-4 w-4 text-[#566A42] dark:text-[#C6D0BA]" />,
                    title: tr('Patient Control & Consent', 'রোগীর নিয়ন্ত্রণ ও অনুমতি'),
                    desc: tr(
                      'Approve, reject, or revoke access anytime, or issue single-use QR tokens.',
                      'যেকোনো সময় অ্যাক্সেস অনুমোদন, প্রত্যাখ্যান বা বাতিল করুন, অথবা এককালীন QR টোকেন তৈরি করুন।'
                    ),
                  },
                  {
                    icon: <Lock className="h-4 w-4 text-[#8F7045] dark:text-[#D6B878]" />,
                    title: tr('Authentication & Verification', 'অথেনটিকেশন ও যাচাইকরণ'),
                    desc: tr(
                      'Google OAuth & email sign-in with admin-verified doctor access gates.',
                      'অ্যাডমিন-যাচাইকৃত ডাক্তার অ্যাক্সেস ধাপসহ Google OAuth এবং ইমেইল সাইন-ইন।'
                    ),
                  },
                  {
                    icon: <History className="h-4 w-4 text-[#B87962] dark:text-[#ECCFC3]" />,
                    title: tr('Protected Audit History', 'সুরক্ষিত অডিট ইতিহাস'),
                    desc: tr(
                      'Track which doctor and hospital accessed records, when, and why.',
                      'কোন ডাক্তার ও হাসপাতাল, কখন এবং কী কারণে আপনার রেকর্ড দেখেছেন তা জানুন।'
                    ),
                  },
                  {
                    icon: <Brain className="h-4 w-4 text-[#2F4A3A] dark:text-[#D8C8B4]" />,
                    title: tr('Role-Based Isolation', 'ভূমিকা-ভিত্তিক বিচ্ছিন্নতা'),
                    desc: tr(
                      'Strict separation between Patient, Doctor, Admin & memory namespaces.',
                      'রোগী, ডাক্তার, অ্যাডমিন এবং মেমরি নেমস্পেসের মধ্যে কঠোর বিচ্ছিন্নতা।'
                    ),
                  },
                ].map((item) => (
                  <div key={item.title} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-moss-900 dark:text-peach-100">
                      {item.icon}
                      <span>{item.title}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#252B20] dark:text-[#D8C8B4]/90">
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
          className="ml-section-beige relative overflow-hidden border-t border-[#9B8D7A]/25 py-24 lg:py-28 dark:border-[#9B8D7A]/20"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-6 select-none font-display text-[8rem] font-extrabold leading-none text-[#2F4A3A]/[0.09] sm:text-[11rem] dark:text-sage-200/[0.05]"
          >
            07
          </span>
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
            <ScrollReveal>
              <div className="mx-auto max-w-2xl text-center">
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8F7045] dark:text-[#D6B878]">
                  {tr('07 · Patient & Doctor Experience', '০৭ · রোগী ও ডাক্তারের অভিজ্ঞতা')}
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-moss-900 sm:text-4xl dark:text-ivory">
                  {tr('Choose your secure MedLedger portal.', 'আপনার নিরাপদ MedLedger পোর্টাল বেছে নিন।')}
                </h2>
              </div>

              <div className="mt-12 grid gap-7 md:grid-cols-2">
                {/* Patient Card */}
                <TiltGlassCard
                  maxTilt={6}
                  tintGradient="radial-gradient(420px circle at var(--gx,50%) var(--gy,40%), rgba(86,106,66,0.34), rgba(214,184,120,0.22) 52%, transparent 74%)"
                  className="flex flex-col justify-between rounded-[2rem] border border-[#566A42]/45 bg-gradient-to-br from-[#EDE5D8]/95 via-[#DCE2D6]/90 to-[#F3E8CE]/60 p-8 backdrop-blur-xl dark:border-[#D6B878]/30 dark:from-[#1D3025]/95 dark:via-[#24392C]/90 dark:to-[#1E271E]/90"
                >
                  <div>
                    <div className="flex h-13 w-13 w-fit items-center justify-center rounded-2xl bg-gradient-to-br from-[#2F4A3A] to-[#566A42] p-3.5 text-[#E7D3A3] shadow-sm ring-1 ring-[#D6B878]/40">
                      <Hospital className="h-6 w-6" />
                    </div>
                    <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#566A42] dark:text-[#D6B878]">
                      {tr('Patient Experience', 'রোগীর অভিজ্ঞতা')}
                    </div>
                    <h3 className="mt-1 font-serif text-[2rem] font-normal leading-tight tracking-[-0.01em] text-[#2F4A3A] dark:text-[#EDE5D8]">
                      {tr('Own your medical memory.', 'আপনার মেডিকেল মেমরির মালিক হোন।')}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#26211B] dark:text-[#D8C8B4]/85">
                      {tr(
                        'Organise visits, reports, and prescriptions, ask Nexa AI in English or Bengali, track your medical journey, and share records selectively via consent or Smart Share PDF.',
                        'ভিজিট, রিপোর্ট ও প্রেসক্রিপশন গুছিয়ে রাখুন, বাংলা বা ইংরেজিতে Nexa AI-কে জিজ্ঞাসা করুন, আপনার চিকিৎসা যাত্রা ট্র্যাক করুন এবং অনুমতি বা স্মার্ট শেয়ার PDF-এর মাধ্যমে বেছে বেছে রেকর্ড শেয়ার করুন।'
                      )}
                    </p>
                  </div>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <MagneticLink to="/login/patient" className="ml-btn-moss rounded-xl px-5 py-2.5 text-xs font-bold">
                      <span>{t('nav.patientLogin')}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </MagneticLink>
                    <Link to="/register/patient" className="ml-btn-cream rounded-xl px-5 py-2.5 text-xs font-semibold">
                      {tr('Create Account', 'অ্যাকাউন্ট তৈরি করুন')}
                    </Link>
                  </div>
                </TiltGlassCard>

                {/* Doctor Card */}
                <TiltGlassCard
                  maxTilt={6}
                  tintGradient="radial-gradient(420px circle at var(--gx,50%) var(--gy,40%), rgba(214,184,120,0.42), rgba(184,121,98,0.22) 52%, transparent 74%)"
                  className="flex flex-col justify-between rounded-[2rem] border border-[#B89555]/45 bg-gradient-to-br from-[#F3E8CE]/65 via-[#EDE5D8]/90 to-[#ECCFC3]/55 p-8 backdrop-blur-xl dark:border-[#CF9A85]/30 dark:from-[#2A251D]/95 dark:via-[#242621]/90 dark:to-[#16251C]/90"
                >
                  <div>
                    <div className="flex h-13 w-13 w-fit items-center justify-center rounded-2xl bg-gradient-to-br from-[#8F7045] to-[#B87962] p-3.5 text-[#F7F3EC] shadow-sm ring-1 ring-[#F3E8CE]/35">
                      <Stethoscope className="h-6 w-6" />
                    </div>
                    <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#8D5642] dark:text-[#ECCFC3]">
                      {tr('Doctor Experience', 'ডাক্তারের অভিজ্ঞতা')}
                    </div>
                    <h3 className="mt-1 font-serif text-[2rem] font-normal leading-tight tracking-[-0.01em] text-[#2F4A3A] dark:text-[#EDE5D8]">
                      {tr('Focused clinical continuity.', 'লক্ষ্যনিষ্ঠ ক্লিনিকাল ধারাবাহিকতা।')}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#26211B] dark:text-[#D8C8B4]/85">
                      {tr(
                        'Access patient-authorised medical information after explicit consent, review structured summaries, spot allergy alerts, and view relevant previous reports in seconds.',
                        'স্পষ্ট অনুমতির পর রোগী-অনুমোদিত চিকিৎসা তথ্য দেখুন, গোছানো সারসংক্ষেপ পর্যালোচনা করুন, অ্যালার্জি সতর্কতা চিহ্নিত করুন এবং কয়েক সেকেন্ডেই প্রাসঙ্গিক পূর্ববর্তী রিপোর্ট দেখুন।'
                      )}
                    </p>
                  </div>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <MagneticLink to="/login/doctor" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#566A42] to-[#2F4A3A] px-5 py-2.5 text-xs font-bold text-[#F3E8CE] shadow-sm ring-1 ring-[#D6B878]/35 transition hover:brightness-105">
                      <span>{t('nav.doctorLogin')}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </MagneticLink>
                    <Link to="/register/doctor" className="ml-btn-cream rounded-xl px-5 py-2.5 text-xs font-semibold">
                      {tr('Join as Doctor', 'ডাক্তার হিসেবে যুক্ত হন')}
                    </Link>
                  </div>
                </TiltGlassCard>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ============================================================
            CLINICIAN PERSPECTIVES — 3D LIQUID GLASS MARQUEE
            (Placed immediately BEFORE "Your Health Journey Deserves Continuity.")
            ============================================================ */}
        <ClinicianPerspectivesMarquee />

        {/* ============================================================
            FINAL CTA — Calm Luminous Memory Composition
            ============================================================ */}
        <section
          id="final-cta"
          className="ml-section-olive relative flex min-h-[58svh] items-center justify-center border-t border-[#9B8D7A]/25 px-4 py-28 text-center sm:px-6 dark:border-[#9B8D7A]/20"
        >
          <ScrollReveal className="relative z-10 mx-auto max-w-2xl space-y-7">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.24em] text-[#8F7045] dark:text-[#D6B878]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B89555] dark:bg-[#D6B878]" />
              <span>MedLedger</span>
            </div>
            <h2 className="font-serif text-4xl font-normal leading-[1.06] tracking-[-0.015em] text-moss-900 sm:text-6xl dark:text-ivory">
              {isBn ? (
                <>
                  আপনার স্বাস্থ্য যাত্রার প্রাপ্য{' '}
                  <span className="italic text-[#2F4A3A] dark:text-[#D6B878]">ধারাবাহিকতা।</span>
                </>
              ) : (
                <>
                  Your Health Journey Deserves{' '}
                  <span className="italic text-[#2F4A3A] dark:text-[#D6B878]">Continuity.</span>
                </>
              )}
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-[#252B20] sm:text-base dark:text-sage-200/85">
              {tr(
                'One patient-controlled medical memory built for clarity across clinics, laboratories, and referral hospitals.',
                'ক্লিনিক, ল্যাবরেটরি ও রেফারেল হাসপাতালজুড়ে স্পষ্টতার জন্য নির্মিত একটি রোগী-নিয়ন্ত্রিত মেডিকেল মেমরি।'
              )}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <MagneticLink to="/get-started" className="ml-btn-moss rounded-full px-8 py-4 text-sm font-bold">
                <span>{tr('Get Started with MedLedger', 'MedLedger দিয়ে শুরু করুন')}</span>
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
            onClick={() => setSelectedFeatureId(null)}
          >
            <div
              className="animate-ml-pop w-full max-w-lg rounded-3xl border border-[#B89555]/30 bg-ivory p-6 shadow-elevated dark:border-sage-300/20 dark:bg-moss-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#8F7045] dark:text-[#D6B878]">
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
                  onClick={() => setSelectedFeatureId(null)}
                  aria-label={tr('Close modal', 'মোডাল বন্ধ করুন')}
                  className="rounded-xl p-1.5 text-moss-700 hover:bg-sage-100 dark:text-sage-200 dark:hover:bg-moss-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#1D3025] dark:text-sage-200">
                {selectedFeature.description}
              </p>
              <div className="mt-6 flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedFeatureId(null)}
                  className="ml-btn-cream px-4 py-2 text-xs"
                >
                  {t('common.close')}
                </button>
                <MagneticLink to={selectedFeature.route} className="ml-btn-moss px-4 py-2 text-xs">
                  <span>{tr('Open Feature', 'ফিচার খুলুন')}</span>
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
