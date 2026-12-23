import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest, getAuthToken, getDocumentFileUrl } from '../services/api';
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
  document_id?: string | null;
  document_name?: string | null;
  document_mime?: string | null;
}

export interface NexaExternalSource {
  title: string;
  snippet: string;
  url: string;
  source_name: string;
  category: string;
}

export interface NexaAction {
  type: 'navigate' | 'apply_filter' | 'open_document' | 'prefill_add_record' | 'open_login';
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

export interface NexaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: 'en' | 'bn';
  timestamp: string;
  intent?: string;
  emergency_warning?: boolean;
  personal_records?: NexaRecordCard[];
  conflicts?: NexaConflict[];
  external_sources?: NexaExternalSource[];
  external_search_status?: string | null;
  actions?: NexaAction[];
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
  isSpeaking: boolean;
  voiceNotice: string | null;
  quickActions: NexaQuickAction[];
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
  speakText: (text: string, lang?: 'en' | 'bn') => void;
  previewDoc: DocumentPreviewState | null;
  previewLoading: boolean;
  openDocumentPreview: (docId: string, fileName: string, mimeType?: string | null) => Promise<void>;
  closeDocumentPreview: () => void;
  clearConversation: () => void;
}

const NexaContext = createContext<NexaContextValue | undefined>(undefined);

const FEMALE_VOICE_HINTS = [
  'female', 'natural', 'neural', 'neerja', 'heera', 'priya', 'tanishaa', 'nabanita',
  'zira', 'aria', 'jenny', 'samantha', 'karen', 'moira', 'susan', 'victoria',
  'veena', 'lekha', 'tessa', 'serena', 'fiona', 'libby', 'sonia', 'hazel',
];

const MALE_VOICE_HINTS = [
  'male', 'david', 'mark', 'george', 'daniel', 'prabhat', 'ravi', 'bashkar',
  'james', 'richard', 'alex', 'fred', 'thomas', 'rishi',
];

function selectBestFemaleVoice(voices: SpeechSynthesisVoice[], lang: 'en' | 'bn'): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const langPrefix = lang === 'bn' ? 'bn' : 'en';
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;

  for (const v of voices) {
    const vLang = (v.lang || '').toLowerCase();
    const vName = (v.name || '').toLowerCase();
    let score = 0;

    if (vLang.startsWith(langPrefix)) score += 40;
    else if (lang === 'en' && vLang.startsWith('en-')) score += 35;
    else continue;

    if (lang === 'en' && vLang === 'en-in') score += 8;
    if (lang === 'bn' && vLang === 'bn-in') score += 8;
    if (FEMALE_VOICE_HINTS.some((h) => vName.includes(h))) score += 20;
    if (MALE_VOICE_HINTS.some((h) => vName.includes(h))) score -= 25;
    if (v.localService) score += 2;

    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }
  return best;
}

const DEFAULT_WELCOME = {
  en: "Hi! I'm Nexa, your MedLedger AI assistant. I can help you find your medical records, understand your health history, locate reports and assist you throughout MedLedger. How can I help you today?",
  bn: 'নমস্কার! আমি নেক্সা (Nexa), আপনার MedLedger এআই সহকারী। আমি আপনার মেডিকেল রেকর্ড খুঁজতে, স্বাস্থ্য ইতিহাস বুঝতে, রিপোর্ট খুঁজে পেতে এবং MedLedger-এর বিভিন্ন কাজে সাহায্য করতে পারি। আজ আপনাকে কীভাবে সাহায্য করতে পারি?',
};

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
  const [isListening, setIsListening] = useState(false);
  const [isRecordingFallback, setIsRecordingFallback] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [quickActions, setQuickActions] = useState<NexaQuickAction[]>([]);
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

  // Keep Nexa language synced with app i18n initially / on change
  useEffect(() => {
    setNexaLang(i18n.language === 'bn' ? 'bn' : 'en');
  }, [i18n.language]);

  // Security: clear conversation state whenever authenticated user changes / logs out
  useEffect(() => {
    const currentId = user?.id || null;
    if (lastUserIdRef.current !== null && lastUserIdRef.current !== currentId) {
      setMessages([]);
      setPreviousRoute(null);
      setDraftInput('');
      setPreviewDoc(null);
    }
    lastUserIdRef.current = currentId;
  }, [user?.id]);

  // Fetch backend config (welcome message, quick actions) tailored to auth role & language
  useEffect(() => {
    let active = true;
    apiRequest(`/nexa/config?lang=${nexaLang}`)
      .then((cfg) => {
        if (!active) return;
        setWelcomeMessage(cfg.welcome_message || DEFAULT_WELCOME[nexaLang]);
        setDisclaimer(cfg.disclaimer || disclaimer);
        setQuickActions(Array.isArray(cfg.quick_actions) ? cfg.quick_actions : []);
      })
      .catch(() => {
        if (!active) return;
        setWelcomeMessage(DEFAULT_WELCOME[nexaLang]);
      });
    return () => {
      active = false;
    };
  }, [user?.id, user?.role, nexaLang]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis errors
      }
    }
    setIsSpeaking(false);
    setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const speakText = useCallback(
    (text: string, lang?: 'en' | 'bn') => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceNotice('Voice output is not supported in this browser; text responses remain available.');
        return;
      }
      const targetLang = lang || nexaLang;
      const cleanText = (text || '')
        .replace(/[#*_`]/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .slice(0, 700);
      if (!cleanText.trim()) return;

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = targetLang === 'bn' ? 'bn-IN' : 'en-IN';
        utter.rate = 0.97;
        utter.pitch = 1.04;
        const voices = window.speechSynthesis.getVoices() || [];
        const picked = selectBestFemaleVoice(voices, targetLang);
        if (picked) utter.voice = picked;

        utter.onstart = () => {
          setIsSpeaking(true);
          setOrbState('speaking');
        };
        utter.onend = () => {
          setIsSpeaking(false);
          setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
        };
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [nexaLang]
  );

  const toggleVoiceOutput = useCallback(() => {
    setVoiceOutputEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('nexa-voice-output', next ? 'on' : 'off');
      } catch {
        // ignore storage errors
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
      // Proxy fallback for local SQLite development storage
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
      if (prev?.mode === 'blob' && prev.url) {
        URL.revokeObjectURL(prev.url);
      }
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

  // Extract doctor's active patient context ONLY as an optional hint (backend strictly verifies consent!)
  const extractDoctorPatientId = (): string | null => {
    if (user?.role !== 'doctor') return null;
    const m = location.pathname.match(/^\/doctor\/patients\/([0-9a-fA-F\-]{8,})$/);
    return m ? m[1] : null;
  };

  const sendMessage = useCallback(
    async (explicitText?: string) => {
      const text = (explicitText !== undefined ? explicitText : draftInput).trim();
      if (!text) return;

      stopSpeaking();
      setVoiceNotice(null);
      if (explicitText === undefined) setDraftInput('');

      const userMsg: NexaMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        language: nexaLang,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);

      const looksLikeSearch = /find|show|search|blood|knee|orthopedic|report|mri|ct|hba1c|medicine|allergy|খুঁজ|দেখাও|রিপোর্ট|হাঁটু|রক্ত/i.test(text);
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

        const assistantMsg: NexaMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer || '',
          language: res.language === 'bn' ? 'bn' : 'en',
          timestamp: new Date().toISOString(),
          intent: res.intent,
          emergency_warning: Boolean(res.emergency_warning),
          personal_records: res.personal_records || [],
          conflicts: res.conflicts || [],
          external_sources: res.external_sources || [],
          external_search_status: res.external_search_status || null,
          actions: res.actions || [],
          requires_confirmation: Boolean(res.requires_confirmation),
          confirmation_payload: res.confirmation_payload || null,
          confirmation_status: res.requires_confirmation ? 'pending' : undefined,
          geniffy_mode: res.geniffy_mode || null,
          geniffy_mock_notice: res.geniffy_mock_notice || null,
          disclaimer: res.disclaimer,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        // Auto-execute strictly safe validated navigation/prefill actions
        const autoAction = (res.actions || []).find((a: NexaAction) => a.auto_navigate);
        if (autoAction) {
          executeAction(autoAction);
        }

        if (voiceOutputEnabled && assistantMsg.text) {
          speakText(assistantMsg.text, assistantMsg.language);
        } else {
          setOrbState('idle');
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
    [draftInput, nexaLang, user, location.pathname, voiceOutputEnabled, speakText, stopSpeaking, executeAction]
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
    setIsListening(false);
    setIsRecordingFallback(false);
    setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
  }, []);

  const startListening = useCallback(async () => {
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
          setVoiceNotice(
            ev?.error === 'not-allowed'
              ? 'Microphone permission was denied. Please allow mic access or type below.'
              : 'Voice capture stopped. You can edit the transcript or type your message.'
          );
          setIsListening(false);
          setOrbState('idle');
        };
        rec.onend = () => {
          setIsListening(false);
          setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
        };
        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {
        // fall through to MediaRecorder fallback
      }
    }

    // Fallback: record audio and send to Gemini transcription endpoint
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((tr) => tr.stop());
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
        setVoiceNotice('Microphone unavailable or permission denied. Please type your message.');
        return;
      }
    }

    setVoiceNotice('Speech recognition is not supported in this browser. Please type your message.');
  }, [nexaLang, stopSpeaking]);

  const clearConversation = useCallback(() => {
    stopSpeaking();
    setMessages([]);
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
        isSpeaking,
        voiceNotice,
        quickActions,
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
