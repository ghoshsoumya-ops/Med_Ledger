import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest, getAuthToken, getDocumentFileUrl, getNexaTtsUrl } from '../services/api';
import { useAuth } from './AuthContext';
import type { NexaOrbState } from '../components/nexa/NexaOrb';

export interface NexaRecordCard {
  id: string;
  record_id: string;
  category: string;
  title: string;
  date: string;
  hospital_or_lab?: string | null;
  doctor_name?: string | null;
  summary: string;
  source_type: string;
  author_name: string;
  verification_code:
    | 'doctor_verified'
    | 'original_document'
    | 'ai_extracted_unverified'
    | 'patient_reported'
    | 'geniffy_memory_only';
  verification_label: string;
  verification_status: string;
  is_synthetic_demo?: boolean;
  document_id?: string | null;
  document_name?: string | null;
  document_mime?: string | null;
  parameters?: {
    parameter_name: string;
    result_value: string;
    unit?: string;
    reference_range?: string;
    abnormal_flag?: string;
  }[];
}

export interface NexaComparisonRow {
  parameter: string;
  unit: string;
  previous_value: string;
  previous_date: string;
  latest_value: string;
  latest_date: string;
  direction: 'up' | 'down' | 'unchanged';
  delta: string;
  reference_range: string;
  abnormal_flag: string;
}

export interface NexaExternalSource {
  title: string;
  snippet: string;
  url: string;
  source_name: string;
  category: string;
}

export interface NexaAction {
  type: 'navigate' | 'apply_filter' | 'open_document' | 'prefill_add_record' | 'open_login' | 'open_smart_share';
  route: string;
  params?: Record<string, string>;
  prefill?: Record<string, any>;
  label: string;
  requires_confirmation?: boolean;
  auto_navigate?: boolean;
}

export interface NexaConflict {
  type: string;
  subject: string;
  message: string;
}

export interface NexaTimingsMs {
  intent_ms: number;
  supabase_ms: number;
  geniffy_ms: number;
  gemini_ms: number;
  total_ms: number;
}

export interface NexaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: 'en' | 'bn';
  timestamp: string;
  intent?: string;
  intent_category?: string;
  answer_mode?: 'fast' | 'intelligent';
  answer_mode_label?: string;
  comparison_table?: NexaComparisonRow[] | null;
  timings_ms?: NexaTimingsMs;
  emergency_warning?: boolean;
  personal_records?: NexaRecordCard[];
  conflicts?: NexaConflict[];
  external_sources?: NexaExternalSource[];
  external_search_status?: string | null;
  actions?: NexaAction[];
  follow_up_prompt?: string | null;
  follow_up_suggestions?: { label: string; query: string }[];
  requires_confirmation?: boolean;
  confirmation_payload?: {
    type: 'save_memory' | 'prefill_add_record';
    category?: string;
    content?: string;
    event_date?: string;
    hospital_name?: string | null;
    prefill?: Record<string, any>;
    route?: string;
  } | null;
  confirmation_status?: 'pending' | 'confirmed' | 'cancelled';
  geniffy_mode?: string | null;
  geniffy_mock_notice?: string | null;
  disclaimer?: string;
}

export interface NexaQuickAction {
  id: string;
  label: string;
  query: string;
}

export interface DocumentPreviewState {
  docId: string;
  fileName: string;
  mimeType: string;
  url: string;
  mode: 'signed' | 'blob';
  expiresIn?: number | null;
}

interface NexaContextValue {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
  toggleOpen: () => void;
  orbState: NexaOrbState;
  messages: NexaMessage[];
  draftInput: string;
  setDraftInput: (v: string) => void;
  language: 'en' | 'bn';
  setLanguage: (l: 'en' | 'bn') => void;
  voiceOutputEnabled: boolean;
  toggleVoiceOutput: () => void;
  isListening: boolean;
  isRecordingFallback: boolean;
  micLevel: number;
  isSpeaking: boolean;
  isPaused: boolean;
  isTtsLoading: boolean;
  activeSpeechMsgId: string | null;
  activeVoiceName: string | null;
  playbackSpeed: number;
  setPlaybackSpeed: (rate: number) => void;
  voiceNotice: string | null;
  quickActions: NexaQuickAction[];
  lastAnswerMode: 'fast' | 'intelligent' | null;
  welcomeMessage: string;
  disclaimer: string;
  previousRoute: string | null;
  goBackToPreviousRoute: () => void;
  sendMessage: (text?: string) => Promise<void>;
  executeAction: (action: NexaAction) => void;
  confirmSaveMemory: (messageId: string) => Promise<void>;
  cancelConfirmation: (messageId: string) => void;
  startListening: () => void;
  stopListening: () => void;
  stopSpeaking: () => void;
  pauseSpeaking: () => void;
  resumeSpeaking: () => void;
  replaySpeaking: () => void;
  speakText: (text: string, lang?: 'en' | 'bn', msgId?: string) => Promise<void>;
  previewDoc: DocumentPreviewState | null;
  previewLoading: boolean;
  openDocumentPreview: (docId: string, fileName: string, mimeType?: string | null) => Promise<void>;
  closeDocumentPreview: () => void;
  clearConversation: () => void;
}

const NexaContext = createContext<NexaContextValue | undefined>(undefined);

const DEFAULT_WELCOME = {
  en: "Hi! I'm Nexa, your MedLedger AI assistant. I can help you find your medical records, understand your health history, locate reports and assist you throughout MedLedger. How can I help you today?",
  bn: 'নমস্কার! আমি নেক্সা (Nexa), আপনার MedLedger এআই সহকারী। আমি আপনার মেডিকেল রেকর্ড খুঁজতে, স্বাস্থ্য ইতিহাস বুঝতে, রিপোর্ট খুঁজে পেতে এবং MedLedger-এর বিভিন্ন কাজে সাহায্য করতে পারি। আজ আপনাকে কীভাবে সাহায্য করতে পারি?',
};

/** Context-aware suggested questions tailored to the active MedLedger route. */
function contextualSuggestions(
  pathname: string,
  role: string | null | undefined,
  lang: 'en' | 'bn',
  backendFallback: NexaQuickAction[]
): NexaQuickAction[] {
  const path = (pathname || '/').toLowerCase();

  // Public landing page
  if (!role && (path === '/' || path === '/about' || path === '/how-it-works' || path === '/security')) {
    return lang === 'bn'
      ? [
          { id: 'land-how', label: 'MedLedger কীভাবে কাজ করে?', query: 'MedLedger কীভাবে কাজ করে?' },
          { id: 'land-sec', label: 'আমার ডেটা কি সুরক্ষিত?', query: 'What about security and privacy in MedLedger?' },
          { id: 'land-login', label: 'রোগী হিসেবে লগইন', query: 'Help me log in.' },
          { id: 'land-mri', label: 'MRI কী?', query: 'What is an MRI?' },
        ]
      : [
          { id: 'land-how', label: 'How does MedLedger work?', query: 'How does MedLedger work?' },
          { id: 'land-sec', label: 'How is my privacy protected?', query: 'Tell me about MedLedger security and privacy.' },
          { id: 'land-login', label: 'Help me sign in', query: 'Help me log in.' },
          { id: 'land-mri', label: 'What is an MRI?', query: 'What is an MRI?' },
        ];
  }

  // Login / Register pages
  if (path.startsWith('/login') || path.startsWith('/register')) {
    return lang === 'bn'
      ? [
          { id: 'auth-pat', label: 'রোগী লগইন সাহায্য', query: 'আমাকে লগইন করতে সাহায্য করো।' },
          { id: 'auth-doc', label: 'ডাক্তার লগইন পাতা', query: 'Help me log in as a doctor.' },
          { id: 'auth-how', label: 'MedLedger কীভাবে কাজ করে?', query: 'MedLedger কীভাবে কাজ করে?' },
        ]
      : [
          { id: 'auth-pat', label: 'Patient login help', query: 'Help me log in.' },
          { id: 'auth-doc', label: 'Doctor sign-in', query: 'Help me log in as a doctor.' },
          { id: 'auth-reg', label: 'Create a patient account', query: 'Help me register as a patient.' },
          { id: 'auth-how', label: 'About MedLedger', query: 'How does MedLedger work?' },
        ];
  }

  if (role === 'patient') {
    // Investigations / lab reports page
    if (path.startsWith('/patient/investigations')) {
      return lang === 'bn'
        ? [
            { id: 'inv-latest', label: 'সর্বশেষ রক্তের রিপোর্ট', query: 'আমার সর্বশেষ রক্তের রিপোর্ট দেখাও।' },
            { id: 'inv-cmp', label: 'রক্তের রিপোর্ট তুলনা', query: 'আমার আগের ও সর্বশেষ রক্তের রিপোর্টের তুলনা করো।' },
            { id: 'inv-ct', label: 'সিটি স্ক্যান খুঁজুন', query: 'আমার সিটি স্ক্যান রিপোর্ট দেখাও।' },
            { id: 'inv-xray', label: 'হাঁটুর এক্স-রে', query: 'আমার হাঁটুর এক্স-রে দেখাও।' },
          ]
        : [
            { id: 'inv-latest', label: 'Latest blood report', query: 'What is my last blood report?' },
            { id: 'inv-cmp', label: 'Compare my blood reports', query: 'Compare my previous and latest blood reports.' },
            { id: 'inv-ct', label: 'Show my CT scan', query: 'Show my CT scan.' },
            { id: 'inv-xray', label: 'Find my knee X-ray', query: 'What is my previous knee X-ray?' },
          ];
    }

    // Medical History / Journey page
    if (path.startsWith('/patient/journey') || path.startsWith('/patient/history')) {
      return lang === 'bn'
        ? [
            { id: 'hist-knee', label: 'হাঁটুর ব্যথার ইতিহাস', query: 'আমার আগের হাঁটুর ব্যথার ও অর্থোপেডিক রেকর্ড দেখাও।' },
            { id: 'hist-head', label: 'মাথাব্যথার ইতিহাস', query: 'আমার মাথাব্যথার ইতিহাস দেখাও।' },
            { id: 'hist-fever', label: 'জ্বরের ইতিহাস', query: 'আমার জ্বরের রেকর্ড দেখাও।' },
            { id: 'hist-sum', label: 'হাসপাতাল ইতিহাসের সারসংক্ষেপ', query: 'ডাক্তারের জন্য আমার মেডিকেল ইতিহাসের সারসংক্ষেপ দাও।' },
          ]
        : [
            { id: 'hist-knee', label: 'Show my knee pain history', query: 'Show my knee pain history.' },
            { id: 'hist-head', label: 'Show my headache history', query: 'Show my headache history.' },
            { id: 'hist-visits', label: 'Previous hospital visits', query: 'Show my previous hospital visits.' },
            { id: 'hist-sum', label: 'Summarize for a new doctor', query: 'Summarise my medical history for a new doctor.' },
          ];
    }

    // Medicines / Allergies page
    if (path.startsWith('/patient/medicines') || path.startsWith('/patient/allergies')) {
      return lang === 'bn'
        ? [
            { id: 'med-cur', label: 'বর্তমান সক্রিয় ওষুধ', query: 'আমি এখন কী কী ওষুধ নিচ্ছি?' },
            { id: 'med-all', label: 'অ্যালার্জির তালিকা', query: 'আমার রেকর্ডে কী কী অ্যালার্জি আছে?' },
            { id: 'med-rx', label: 'সর্বশেষ প্রেসক্রিপশন', query: 'আমার সর্বশেষ প্রেসক্রিপশন দেখাও।' },
          ]
        : [
            { id: 'med-cur', label: 'Current medications only', query: 'Show my current medications.' },
            { id: 'med-all', label: 'Do I have any allergies?', query: 'Do I have any recorded allergies?' },
            { id: 'med-rx', label: 'Show my latest prescription', query: 'Show my latest prescription.' },
          ];
    }

    // Patient dashboard default
    return lang === 'bn'
      ? [
          { id: 'dash-sum', label: 'ড্যাশবোর্ড সারসংক্ষেপ', query: 'আমার ড্যাশবোর্ড সারসংক্ষেপ দেখাও।' },
          { id: 'dash-lab', label: 'সর্বশেষ রক্তের রিপোর্ট', query: 'আমার সর্বশেষ রক্তের রিপোর্ট দেখাও।' },
          { id: 'dash-all', label: 'অ্যালার্জি পরীক্ষা', query: 'আমার রেকর্ডে কী কী অ্যালার্জি আছে?' },
          { id: 'dash-knee', label: 'হাঁটুর সমস্যার ইতিহাস', query: 'আমার আগের হাঁটুর ব্যথার ও অর্থোপেডিক রেকর্ড দেখাও।' },
          { id: 'dash-fu', label: 'পরবর্তী ফলো-আপ', query: 'আমার আসন্ন ফলো-আপগুলো দেখাও।' },
        ]
      : [
          { id: 'dash-sum', label: 'Show my dashboard summary', query: 'Give me a quick dashboard summary.' },
          { id: 'dash-lab', label: 'Latest blood report', query: 'What is my last blood report?' },
          { id: 'dash-meds', label: 'Current medications', query: 'Show my current medications.' },
          { id: 'dash-all', label: 'Check my allergies', query: 'What allergies do I have recorded?' },
          { id: 'dash-fu', label: 'Next follow-up', query: 'When is my next follow-up?' },
        ];
  }

  return backendFallback;
}

export const NexaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [orbState, setOrbState] = useState<NexaOrbState>('idle');
  const [messages, setMessages] = useState<NexaMessage[]>([]);
  const [draftInput, setDraftInput] = useState('');
  const [nexaLang, setNexaLang] = useState<'en' | 'bn'>(i18n.language === 'bn' ? 'bn' : 'en');
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexa-voice-output') !== 'off';
    } catch {
      return true;
    }
  });
  const [playbackSpeed, setPlaybackSpeedState] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('nexa-voice-speed'));
      return Number.isFinite(v) && v >= 0.75 && v <= 1.4 ? v : 1.0;
    } catch {
      return 1.0;
    }
  });

  const [isListening, setIsListening] = useState(false);
  const [isRecordingFallback, setIsRecordingFallback] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isTtsLoading, setIsTtsLoading] = useState(false);
  const [activeSpeechMsgId, setActiveSpeechMsgId] = useState<string | null>(null);
  const [activeVoiceName, setActiveVoiceName] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [backendQuickActions, setBackendQuickActions] = useState<NexaQuickAction[]>([]);
  const [lastAnswerMode, setLastAnswerMode] = useState<'fast' | 'intelligent' | null>(null);
  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME.en);
  const [disclaimer, setDisclaimer] = useState(
    'Nexa is an AI assistant, not a doctor. It cannot diagnose, prescribe, or change medications.'
  );
  const [previousRoute, setPreviousRoute] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewState | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const lastUserIdRef = useRef<string | null>(null);

  // Real Edge TTS Audio & Cancellation refs
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const lastSpokenRef = useRef<{ text: string; lang: 'en' | 'bn'; msgId?: string } | null>(null);

  // Real Microphone AudioContext / AnalyserNode refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setNexaLang(i18n.language === 'bn' ? 'bn' : 'en');
  }, [i18n.language]);

  const stopMicMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startMicMeter = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const ctx: AudioContext = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!micStreamRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 180;
        setMicLevel(Math.min(1, Math.max(0, avg)));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Meter optional; speech recognition may still work or show denied error
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {
        // ignore
      }
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
        audioElRef.current.src = '';
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      try {
        URL.revokeObjectURL(audioUrlRef.current);
      } catch {
        // ignore
      }
      audioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsTtsLoading(false);
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveSpeechMsgId(null);
    setActiveVoiceName(null);
    setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const pauseSpeaking = useCallback(() => {
    if (audioElRef.current && !audioElRef.current.paused) {
      audioElRef.current.pause();
      setIsPaused(true);
      setIsSpeaking(false);
      setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
    }
  }, []);

  const resumeSpeaking = useCallback(() => {
    if (audioElRef.current && audioElRef.current.paused) {
      audioElRef.current.playbackRate = playbackSpeed;
      audioElRef.current.play().catch(() => {});
      setIsPaused(false);
      setIsSpeaking(true);
      setOrbState('speaking');
    }
  }, [playbackSpeed]);

  const setPlaybackSpeed = useCallback((rate: number) => {
    const safe = Math.max(0.75, Math.min(1.4, rate));
    setPlaybackSpeedState(safe);
    try {
      localStorage.setItem('nexa-voice-speed', String(safe));
    } catch {
      // ignore
    }
    if (audioElRef.current) {
      audioElRef.current.playbackRate = safe;
    }
  }, []);

  const speakText = useCallback(
    async (text: string, lang?: 'en' | 'bn', msgId?: string) => {
      const targetLang: 'en' | 'bn' =
        lang || (/[\u0980-\u09ff]/.test(text || '') ? 'bn' : nexaLang);
      const clean = (text || '').trim();
      if (!clean) return;

      // Cancel any ongoing audio or in-flight TTS request first (strict non-overlapping!)
      stopSpeaking();
      setVoiceNotice(null);
      lastSpokenRef.current = { text: clean, lang: targetLang, msgId };

      const controller = new AbortController();
      ttsAbortRef.current = controller;
      setIsTtsLoading(true);
      setActiveSpeechMsgId(msgId || null);

      try {
        const token = getAuthToken();
        const res = await fetch(getNexaTtsUrl(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            text: clean,
            language: targetLang,
            speed: playbackSpeed,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let detail =
            targetLang === 'bn'
              ? 'বাংলা নিউরাল ভয়েস (bn-IN-TanishaaNeural) এই মুহূর্তে উপলব্ধ নয়। ইংরেজি ভয়েস দিয়ে পরিবর্তন করা হয়নি।'
              : 'Neural voice playback is temporarily unavailable. Text response remains available.';
          try {
            const errJson = await res.json();
            if (errJson?.detail) detail = String(errJson.detail);
          } catch {
            // keep default honest message
          }
          setVoiceNotice(detail);
          setIsTtsLoading(false);
          setActiveSpeechMsgId(null);
          return;
        }

        const voiceHeader = res.headers.get('X-Nexa-Voice') || (targetLang === 'bn' ? 'bn-IN-TanishaaNeural' : 'en-IN-NeerjaNeural');
        const blob = await res.blob();
        if (controller.signal.aborted) return;

        const blobUrl = URL.createObjectURL(blob);
        audioUrlRef.current = blobUrl;
        const audio = new Audio(blobUrl);
        audio.playbackRate = playbackSpeed;
        audioElRef.current = audio;

        audio.onplay = () => {
          setIsTtsLoading(false);
          setIsSpeaking(true);
          setIsPaused(false);
          setActiveVoiceName(voiceHeader);
          setOrbState('speaking');
        };
        audio.onended = () => {
          if (audioUrlRef.current === blobUrl) {
            URL.revokeObjectURL(blobUrl);
            audioUrlRef.current = null;
          }
          audioElRef.current = null;
          setIsSpeaking(false);
          setIsPaused(false);
          setIsTtsLoading(false);
          setActiveSpeechMsgId(null);
          setActiveVoiceName(null);
          setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          setIsTtsLoading(false);
          setActiveSpeechMsgId(null);
          setActiveVoiceName(null);
          setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
          setVoiceNotice(
            targetLang === 'bn'
              ? 'বাংলা অডিও চালানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'Audio playback failed in this browser.'
          );
        };

        await audio.play();
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // Normal interruption cancellation
        setIsTtsLoading(false);
        setActiveSpeechMsgId(null);
        setVoiceNotice(
          targetLang === 'bn'
            ? 'বাংলা নিউরাল ভয়েস (bn-IN-TanishaaNeural) লোড করা যায়নি। টেক্সট উত্তর নিচে রয়েছে।'
            : 'Neural voice service is unreachable right now. Text response remains available.'
        );
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
      }
    },
    [nexaLang, playbackSpeed, stopSpeaking]
  );

  const replaySpeaking = useCallback(() => {
    if (lastSpokenRef.current) {
      speakText(lastSpokenRef.current.text, lastSpokenRef.current.lang, lastSpokenRef.current.msgId);
    }
  }, [speakText]);

  // Security: clear conversation state whenever authenticated user changes / logs out
  useEffect(() => {
    const currentId = user?.id || null;
    if (lastUserIdRef.current !== null && lastUserIdRef.current !== currentId) {
      stopSpeaking();
      stopMicMeter();
      setMessages([]);
      setPreviousRoute(null);
      setDraftInput('');
      setPreviewDoc(null);
      setLastAnswerMode(null);
    }
    lastUserIdRef.current = currentId;
  }, [user?.id, stopSpeaking, stopMicMeter]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      stopMicMeter();
    };
  }, [stopSpeaking, stopMicMeter]);

  // Fetch backend config
  useEffect(() => {
    let active = true;
    apiRequest(`/nexa/config?lang=${nexaLang}`)
      .then((cfg) => {
        if (!active) return;
        setWelcomeMessage(cfg.welcome_message || DEFAULT_WELCOME[nexaLang]);
        setDisclaimer(cfg.disclaimer || disclaimer);
        setBackendQuickActions(Array.isArray(cfg.quick_actions) ? cfg.quick_actions : []);
      })
      .catch(() => {
        if (!active) return;
        setWelcomeMessage(DEFAULT_WELCOME[nexaLang]);
      });
    return () => {
      active = false;
    };
  }, [user?.id, user?.role, nexaLang]);

  const quickActions = useMemo(
    () => contextualSuggestions(location.pathname, user?.role, nexaLang, backendQuickActions),
    [location.pathname, user?.role, nexaLang, backendQuickActions]
  );

  const toggleVoiceOutput = useCallback(() => {
    setVoiceOutputEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('nexa-voice-output', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      if (!next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  const openDocumentPreview = useCallback(async (docId: string, fileName: string, mimeType?: string | null) => {
    setPreviewLoading(true);
    try {
      const meta = await apiRequest(`/documents/${docId}/signed-url`);
      if (meta.mode === 'signed' && meta.url) {
        setPreviewDoc({
          docId,
          fileName: meta.file_name || fileName,
          mimeType: meta.mime_type || mimeType || 'application/octet-stream',
          url: meta.url,
          mode: 'signed',
          expiresIn: meta.expires_in,
        });
        return;
      }
      const token = getAuthToken();
      const res = await fetch(getDocumentFileUrl(docId), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Unable to load original document.');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      setPreviewDoc({
        docId,
        fileName: meta.file_name || fileName,
        mimeType: blob.type || mimeType || 'application/octet-stream',
        url: blobUrl,
        mode: 'blob',
      });
    } catch (err: any) {
      setVoiceNotice(err?.message || 'Unable to preview document.');
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const closeDocumentPreview = useCallback(() => {
    setPreviewDoc((prev) => {
      if (prev?.mode === 'blob' && prev.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const executeAction = useCallback(
    (action: NexaAction) => {
      if (!action?.route) return;
      if (action.route !== location.pathname) {
        setPreviousRoute(location.pathname + location.search);
      }
      if (action.type === 'prefill_add_record') {
        navigate(action.route, { state: { nexaPrefill: action.prefill || {} } });
        return;
      }
      if (action.type === 'open_smart_share') {
        navigate(action.route, { state: { smartSharePreselect: action.prefill || {} } });
        return;
      }
      const query = action.params && Object.keys(action.params).length
        ? `?${new URLSearchParams(action.params).toString()}`
        : '';
      navigate(`${action.route}${query}`);
    },
    [location.pathname, location.search, navigate]
  );

  const goBackToPreviousRoute = useCallback(() => {
    if (!previousRoute) return;
    const dest = previousRoute;
    setPreviousRoute(null);
    navigate(dest);
  }, [navigate, previousRoute]);

  const extractDoctorPatientId = (): string | null => {
    if (user?.role !== 'doctor') return null;
    const m = location.pathname.match(/^\/doctor\/patients\/([0-9a-fA-F\-]{8,})$/);
    return m ? m[1] : null;
  };

  const sendMessage = useCallback(
    async (explicitText?: string) => {
      const text = (explicitText !== undefined ? explicitText : draftInput).trim();
      if (!text) return;

      // Immediately interrupt ongoing speech or listening!
      stopSpeaking();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      stopMicMeter();
      setIsListening(false);
      setVoiceNotice(null);
      if (explicitText === undefined) setDraftInput('');

      const userMsg: NexaMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        language: /[\u0980-\u09ff]/.test(text) ? 'bn' : nexaLang,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);

      const looksLikeSearch = /find|show|search|blood|knee|headache|ct|fever|orthopedic|report|mri|hba1c|medicine|allergy|খুঁজ|দেখাও|রিপোর্ট|হাঁটু|মাথাব্যথা|জ্বর|রক্ত/i.test(text);
      setOrbState(looksLikeSearch ? 'searching' : 'thinking');

      try {
        const endpoint = user ? '/nexa/chat' : '/nexa/public-chat';
        const res = await apiRequest(endpoint, {
          method: 'POST',
          body: JSON.stringify({
            message: text,
            current_page: location.pathname,
            language: nexaLang,
            context_patient_id: extractDoctorPatientId(),
          }),
        });

        const mode: 'fast' | 'intelligent' = res.answer_mode === 'intelligent' ? 'intelligent' : 'fast';
        setLastAnswerMode(mode);

        const assistantMsg: NexaMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer || '',
          language: res.language === 'bn' ? 'bn' : 'en',
          timestamp: new Date().toISOString(),
          intent: res.intent,
          intent_category: res.intent_category,
          answer_mode: mode,
          answer_mode_label: res.answer_mode_label || (mode === 'intelligent' ? 'Detailed Analysis' : 'Quick Answer'),
          comparison_table: res.comparison_table || null,
          timings_ms: res.timings_ms,
          emergency_warning: Boolean(res.emergency_warning),
          personal_records: res.personal_records || [],
          conflicts: res.conflicts || [],
          external_sources: res.external_sources || [],
          external_search_status: res.external_search_status || null,
          actions: res.actions || [],
          follow_up_prompt: res.follow_up_prompt || null,
          follow_up_suggestions: res.follow_up_suggestions || [],
          requires_confirmation: Boolean(res.requires_confirmation),
          confirmation_payload: res.confirmation_payload || null,
          confirmation_status: res.requires_confirmation ? 'pending' : undefined,
          geniffy_mode: res.geniffy_mode || null,
          geniffy_mock_notice: res.geniffy_mock_notice || null,
          disclaimer: res.disclaimer,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setOrbState('idle');

        const autoAction = (res.actions || []).find((a: NexaAction) => a.auto_navigate);
        if (autoAction) executeAction(autoAction);

        // Non-blocking: text renders immediately while Edge TTS streams in background!
        if (voiceOutputEnabled && assistantMsg.text) {
          void speakText(assistantMsg.text, assistantMsg.language, assistantMsg.id);
        }
      } catch (err: any) {
        setOrbState('error');
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text:
              err?.message ||
              (nexaLang === 'bn'
                ? 'দুঃখিত, এই মুহূর্তে নেক্সা অনুরোধটি সম্পন্ন করতে পারেনি। অনুগ্রহ করে আবার চেষ্টা করুন।'
                : 'Sorry, Nexa could not complete that request right now. Please try again.'),
            language: nexaLang,
            timestamp: new Date().toISOString(),
          },
        ]);
        window.setTimeout(() => setOrbState((s) => (s === 'error' ? 'idle' : s)), 3500);
      }
    },
    [draftInput, nexaLang, user, location.pathname, voiceOutputEnabled, speakText, stopSpeaking, stopMicMeter, executeAction]
  );

  const confirmSaveMemory = useCallback(async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.confirmation_payload || target.confirmation_payload.type !== 'save_memory') return;

    setOrbState('thinking');
    try {
      await apiRequest('/nexa/confirm-memory', {
        method: 'POST',
        body: JSON.stringify({
          category: target.confirmation_payload.category || 'visit',
          content: target.confirmation_payload.content || '',
          event_date: target.confirmation_payload.event_date || undefined,
          hospital_name: target.confirmation_payload.hospital_name || undefined,
        }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, confirmation_status: 'confirmed' } : m))
      );
      setOrbState('idle');
    } catch (err: any) {
      setOrbState('error');
      setVoiceNotice(err?.message || 'Failed to save memory note.');
    }
  }, [messages]);

  const cancelConfirmation = useCallback((messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, confirmation_status: 'cancelled' } : m))
    );
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopMicMeter();
    setIsListening(false);
    setIsRecordingFallback(false);
    setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
  }, [stopMicMeter]);

  const startListening = useCallback(async () => {
    // Immediate speech interruption before listening!
    stopSpeaking();
    setVoiceNotice(null);

    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = nexaLang === 'bn' ? 'bn-IN' : 'en-IN';
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.onstart = () => {
          setIsListening(true);
          setOrbState('listening');
          void startMicMeter();
        };
        rec.onresult = (event: any) => {
          let finalText = '';
          let interim = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) finalText += res[0].transcript;
            else interim += res[0].transcript;
          }
          setDraftInput((finalText + ' ' + interim).trim());
        };
        rec.onerror = (ev: any) => {
          stopMicMeter();
          setVoiceNotice(
            ev?.error === 'not-allowed'
              ? 'Microphone permission was denied. Please allow mic access or type below.'
              : 'Voice capture stopped. You can edit the transcript or type your message.'
          );
          setIsListening(false);
          setOrbState('idle');
        };
        rec.onend = () => {
          stopMicMeter();
          setIsListening(false);
          setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
        };
        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {
        stopMicMeter();
        // fall through to MediaRecorder fallback
      }
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx: AudioContext = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (!micStreamRef.current) return;
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            setMicLevel(Math.min(1, sum / data.length / 180));
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }

        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stopMicMeter();
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          setIsRecordingFallback(false);
          setIsListening(false);
          setOrbState('thinking');
          try {
            const form = new FormData();
            form.append('file', blob, 'nexa-voice.webm');
            form.append('language', nexaLang);
            const res = await apiRequest('/nexa/transcribe', {
              method: 'POST',
              body: form,
              isFormData: true,
            });
            if (res.transcript) {
              setDraftInput(res.transcript);
              setVoiceNotice('Review your transcript above and click Send.');
            }
          } catch (err: any) {
            setVoiceNotice(err?.message || 'Voice transcription fallback unavailable. Please type your message.');
          } finally {
            setOrbState('idle');
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setIsListening(true);
        setIsRecordingFallback(true);
        setOrbState('listening');
        return;
      } catch {
        stopMicMeter();
        setVoiceNotice('Microphone unavailable or permission denied. Please type your message.');
        return;
      }
    }

    setVoiceNotice('Speech recognition is not supported in this browser. Please type your message.');
  }, [nexaLang, stopSpeaking, startMicMeter, stopMicMeter]);

  const clearConversation = useCallback(() => {
    stopSpeaking();
    setMessages([]);
    setLastAnswerMode(null);
    setVoiceNotice(null);
  }, [stopSpeaking]);

  return (
    <NexaContext.Provider
      value={{
        isOpen,
        setIsOpen,
        toggleOpen: () => setIsOpen((v) => !v),
        orbState,
        messages,
        draftInput,
        setDraftInput,
        language: nexaLang,
        setLanguage: setNexaLang,
        voiceOutputEnabled,
        toggleVoiceOutput,
        isListening,
        isRecordingFallback,
        micLevel,
        isSpeaking,
        isPaused,
        isTtsLoading,
        activeSpeechMsgId,
        activeVoiceName,
        playbackSpeed,
        setPlaybackSpeed,
        voiceNotice,
        quickActions,
        lastAnswerMode,
        welcomeMessage,
        disclaimer,
        previousRoute,
        goBackToPreviousRoute,
        sendMessage,
        executeAction,
        confirmSaveMemory,
        cancelConfirmation,
        startListening,
        stopListening,
        stopSpeaking,
        pauseSpeaking,
        resumeSpeaking,
        replaySpeaking,
        speakText,
        previewDoc,
        previewLoading,
        openDocumentPreview,
        closeDocumentPreview,
        clearConversation,
      }}
    >
      {children}
    </NexaContext.Provider>
  );
};

export function useNexa(): NexaContextValue {
  const ctx = useContext(NexaContext);
  if (!ctx) throw new Error('useNexa must be used inside NexaProvider');
  return ctx;
}
