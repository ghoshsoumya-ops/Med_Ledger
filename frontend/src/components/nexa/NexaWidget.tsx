import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useNexa, type NexaRecordCard } from '../../contexts/NexaContext';
import { NexaOrb } from './NexaOrb';

const STATUS_LABEL: Record<string, { en: string; bn: string }> = {
  idle: { en: 'Ready to help', bn: 'সহায়তার জন্য প্রস্তুত' },
  listening: { en: 'Listening...', bn: 'শুনছি...' },
  thinking: { en: 'Analyzing...', bn: 'বিশ্লেষণ করছি...' },
  searching: { en: 'Searching records...', bn: 'রেকর্ড খুঁজছি...' },
  speaking: { en: 'Speaking...', bn: 'বলছি...' },
  error: { en: 'Needs attention', bn: 'সমস্যা হয়েছে' },
};

const VERIFICATION_STYLE: Record<NexaRecordCard['verification_code'], string> = {
  doctor_verified:
    'bg-[#EEF1EA] text-[#2F4A3A] border-[#A4B297] dark:bg-[#1D3025]/60 dark:text-[#D8C8B4] dark:border-[#6E7C61]',
  original_document:
    'bg-[#DCE2D6] text-[#2F4A3A] border-[#A4B297] dark:bg-[#1D3025] dark:text-[#DCE2D6] dark:border-[#4B6756]',
  ai_extracted_unverified:
    'bg-[#EDE5D8] text-[#494035] border-[#9B8D7A] dark:bg-[#332C24]/60 dark:text-[#D8C8B4] dark:border-[#625749]',
  patient_reported:
    'bg-[#EDE5D8] text-[#494035] border-[#D2C7B8] dark:bg-[#1D3025] dark:text-[#D8C8B4] dark:border-[#9B8D7A]/30',
  geniffy_memory_only:
    'bg-[#EDE5D8] text-[#494035] border-[#D8C8B4] dark:bg-[#332C24] dark:text-[#D8C8B4] dark:border-[#494035]',
};

const PLAYBACK_SPEEDS = [0.85, 1, 1.15, 1.25];
const FAB_SIZE = 84;
const FAB_MARGIN = 18;

interface FabPosition {
  x: number;
  y: number;
}

/** Render clean bold **segments**, bullet lists & italicized notes with zero raw markdown asterisks. */
function renderInlineFormatting(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#2F4A3A] dark:text-[#EEF1EA]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic opacity-85">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const RichNexaText: React.FC<{ text: string; isUser?: boolean }> = ({ text, isUser }) => {
  if (isUser) {
    return <div className="whitespace-pre-line">{text}</div>;
  }
  const lines = (text || '').split('\n');
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (!bulletBuffer.length) return;
    blocks.push(
      <ul key={keyPrefix} className="my-1 space-y-1 pl-4">
        {bulletBuffer.map((item, i) => (
          <li key={i} className="list-disc marker:text-[#4B6756] dark:marker:text-[#D8C8B4]">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const ln = rawLine.trim();
    if (!ln) {
      flushBullets(`b-${idx}`);
      return;
    }
    if (ln.startsWith('- ') || ln.startsWith('• ')) {
      bulletBuffer.push(ln.slice(2));
      return;
    }
    flushBullets(`b-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineFormatting(ln)}
      </p>
    );
  });
  flushBullets('b-end');

  return <div className="space-y-1.5">{blocks}</div>;
};

function getRouteGreetingGroup(pathname: string): 'landing' | 'login' | 'patient' {
  const p = (pathname || '/').toLowerCase();
  if (p.startsWith('/login') || p.startsWith('/register')) return 'login';
  if (p.startsWith('/patient')) return 'patient';
  return 'landing';
}

const CATEGORY_LABEL_BN: Record<string, string> = {
  medicine: 'ওষুধ',
  medication: 'ওষুধ',
  allergy: 'অ্যালার্জি',
  investigation: 'পরীক্ষা',
  lab: 'ল্যাব রিপোর্ট',
  imaging: 'ইমেজিং',
  visit: 'ভিজিট',
  consultation: 'পরামর্শ',
  diagnosis: 'রোগ নির্ণয়',
  followup: 'ফলো-আপ',
  outcome: 'ফলাফল',
  document: 'নথিপত্র',
};

const VERIFICATION_LABEL_BN: Record<NexaRecordCard['verification_code'], string> = {
  doctor_verified: 'ডাক্তার-যাচাইকৃত',
  original_document: 'মূল নথি',
  ai_extracted_unverified: 'AI-সংগৃহীত — যাচাই বাকি',
  patient_reported: 'রোগী কর্তৃক প্রদত্ত',
  geniffy_memory_only: 'কেবল Geniffy মেমরি',
};

function recordCategoryAccent(category: string): string {
  switch ((category || '').toLowerCase()) {
    case 'medicine':
    case 'medication':
      return 'ml-cat-medicine';
    case 'allergy':
      return 'ml-cat-allergy';
    case 'investigation':
    case 'lab':
    case 'imaging':
      return 'ml-cat-investigation';
    case 'followup':
      return 'ml-cat-followup';
    case 'document':
      return 'ml-cat-share';
    default:
      return 'ml-cat-consultation';
  }
}

export const NexaWidget: React.FC = () => {
  const location = useLocation();
  const { i18n } = useTranslation();
  const {
    isOpen,
    setIsOpen,
    orbState,
    messages,
    draftInput,
    setDraftInput,
    language,
    setLanguage,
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
  } = useNexa();

  const isBn = language ? language === 'bn' : i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const [fabPos, setFabPos] = useState<FabPosition | null>(() => {
    try {
      const saved = localStorage.getItem('nexa-fab-pos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  // Floating Greeting Bubble (once per route group per session, auto-fades, dismisses on scroll/open)
  const routeGroup = getRouteGreetingGroup(location.pathname);
  const [showGreeting, setShowGreeting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShowGreeting(false);
      return;
    }
    const key = `nexa-greeted-${routeGroup}`;
    try {
      if (sessionStorage.getItem(key) === '1') return;
    } catch {
      // ignore
    }
    const showTimer = window.setTimeout(() => {
      setShowGreeting(true);
      try {
        sessionStorage.setItem(key, '1');
      } catch {
        // ignore
      }
    }, 900);
    const hideTimer = window.setTimeout(() => setShowGreeting(false), 7400);

    const onScroll = () => setShowGreeting(false);
    window.addEventListener('scroll', onScroll, { passive: true, once: true });

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [routeGroup, isOpen]);

  const greetingText = (() => {
    if (language === 'bn') {
      if (routeGroup === 'login') return 'নমস্কার, আমি নেক্সা। অ্যাকাউন্টে লগইন করতে সাহায্য লাগবে?';
      if (routeGroup === 'patient') return 'নমস্কার, আমি নেক্সা। আপনার রিপোর্ট, ভিজিট বা ওষুধ সম্পর্কে জিজ্ঞাসা করুন!';
      return 'নমস্কার, আমি নেক্সা। MedLedger সম্পর্কে জানতে বা লগইন করতে সাহায্য লাগবে?';
    }
    if (routeGroup === 'login') return "Hi, I'm Nexa. Need help accessing your MedLedger account?";
    if (routeGroup === 'patient') return "Hi, I'm Nexa. Ask me about your reports, visits, or medicines!";
    return "Hi, I'm Nexa. Want a quick tour of MedLedger or help signing in?";
  })();

  // Clamp saved FAB position inside viewport on resize
  useEffect(() => {
    const clamp = () => {
      setFabPos((prev) => {
        if (!prev) return null;
        const maxX = Math.max(FAB_MARGIN, window.innerWidth - FAB_SIZE - FAB_MARGIN);
        const maxY = Math.max(FAB_MARGIN, window.innerHeight - FAB_SIZE - FAB_MARGIN);
        return {
          x: Math.min(Math.max(FAB_MARGIN, prev.x), maxX),
          y: Math.min(Math.max(FAB_MARGIN, prev.y), maxY),
        };
      });
    };
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch' && window.innerWidth < 640) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) st.moved = true;
    if (!st.moved) return;

    const maxX = Math.max(FAB_MARGIN, window.innerWidth - FAB_SIZE - FAB_MARGIN);
    const maxY = Math.max(FAB_MARGIN, window.innerHeight - FAB_SIZE - FAB_MARGIN);
    setFabPos({
      x: Math.min(Math.max(FAB_MARGIN, st.originX + dx), maxX),
      y: Math.min(Math.max(FAB_MARGIN, st.originY + dy), maxY),
    });
  };

  const handleFabPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    dragStateRef.current = null;
    if (!st) {
      setShowGreeting(false);
      setIsOpen(true);
      return;
    }
    if (st.moved && fabPos) {
      try {
        localStorage.setItem('nexa-fab-pos', JSON.stringify(fabPos));
      } catch {
        // ignore
      }
      return;
    }
    e.preventDefault();
    setShowGreeting(false);
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftInput.trim()) return;
    void sendMessage();
  };

  const panelRef = useRef<HTMLElement>(null);
  const [panelMounted, setPanelMounted] = useState(isOpen);
  const [panelClosing, setPanelClosing] = useState(false);

  // Smooth two-phase liquid emergence & contraction back toward the floating Nexa orb
  useEffect(() => {
    if (isOpen) {
      setPanelMounted(true);
      setPanelClosing(false);
    } else if (panelMounted) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        setPanelMounted(false);
        setPanelClosing(false);
        return;
      }
      setPanelClosing(true);
      const timer = window.setTimeout(() => {
        setPanelMounted(false);
        setPanelClosing(false);
      }, 240);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, panelMounted]);

  // Outside-click / outside-tap & Escape key minimize (preserves conversation & state!)
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current && panelRef.current.contains(target)) return;
      setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, setIsOpen]);

  const statusText =
    STATUS_LABEL[orbState]?.[isBn ? 'bn' : 'en'] ||
    (isBn ? STATUS_LABEL.idle.bn : STATUS_LABEL.idle.en);
  const hasActiveAudio = isSpeaking || isPaused || isTtsLoading;

  return (
    <>
      {/* ================================================================
          FLOATING DRAGGABLE NEXA ORB + GREETING BUBBLE (Bottom-Right)
          ================================================================ */}
      {!isOpen && (
        <div
          className="no-print fixed z-50 flex flex-col items-end gap-2"
          style={
            fabPos
              ? { left: `${fabPos.x}px`, top: `${fabPos.y}px` }
              : { right: '20px', bottom: '20px' }
          }
        >
          {showGreeting && (
            <div
              role="status"
              aria-live="polite"
              className="animate-nexa-bubble max-w-[235px] rounded-2xl rounded-br-sm border border-[#2F4A3A]/15 bg-[#EDE5D8]/95 px-3.5 py-2.5 text-xs leading-snug text-[#2F4A3A] shadow-[0_14px_34px_-12px_rgba(47,79,62,0.3)] backdrop-blur-md dark:border-[#A4B297]/20 dark:bg-[#16251C]/95 dark:text-[#EDE5D8]"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowGreeting(false);
                    setIsOpen(true);
                  }}
                  className="text-left font-medium hover:text-[#2F4A3A] dark:hover:text-[#D8C8B4]"
                >
                  {greetingText}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGreeting(false)}
                  aria-label={tr('Dismiss greeting', 'অভিবাদন বন্ধ করুন')}
                  className="mt-0.5 rounded p-0.5 text-[#6E7C61] hover:bg-[#DCE2D6] dark:text-[#A4B297] dark:hover:bg-[#2F4A3A]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          <div className="nexa-fab-float relative flex flex-col items-center gap-1.5">
            {/* Overlapping organic morphing liquid-glass aura strictly behind the Nexa orb */}
            <div className="nexa-liquid-aura pointer-events-none" aria-hidden="true">
              <span className="nexa-liquid-aura-lobe nexa-liquid-aura-lobe--gold" />
              <span className="nexa-liquid-aura-lobe nexa-liquid-aura-lobe--moss" />
              <span className="nexa-liquid-aura-lobe nexa-liquid-aura-lobe--forest" />
            </div>
            <button
              type="button"
              onPointerDown={handleFabPointerDown}
              onPointerMove={handleFabPointerMove}
              onPointerUp={handleFabPointerUp}
              onClick={(e) => {
                if (e.detail === 0) {
                  setShowGreeting(false);
                  setIsOpen(true);
                }
              }}
              aria-label={tr('Open Nexa AI Assistant', 'নেক্সা এআই সহকারী খুলুন')}
              title={tr('Ask Nexa (drag to reposition)', 'নেক্সাকে জিজ্ঞাসা করুন (টেনে সরান)')}
              className="nexa-fab-crystal group relative z-10 flex h-[74px] w-[74px] cursor-grab items-center justify-center rounded-full p-1 backdrop-blur-md transition-transform duration-300 ease-out hover:scale-110 active:scale-95 active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-[#D6B878] focus:ring-offset-2 sm:h-[84px] sm:w-[84px]"
            >
              <NexaOrb state={orbState} size="fab" />
            </button>
            <span className="pointer-events-none relative z-10 select-none rounded-full border border-[#D6B878]/65 bg-gradient-to-r from-[#1D3025] via-[#2F4A3A] to-[#414D2F] px-3 py-0.5 text-[10px] font-bold tracking-[0.2em] text-[#E7D3A3] shadow-sm">
              NEXA
            </span>
          </div>
        </div>
      )}

      {/* ================================================================
          EXPANDED GLASSMORPHIC NEXA ASSISTANT PANEL (Centered Hero Orb)
          ================================================================ */}
      {panelMounted && (
        <aside
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label={tr('Nexa AI Assistant', 'নেক্সা এআই সহকারী')}
          className={`nexa-glass-panel fixed bottom-3 right-3 z-50 flex h-[min(86vh,720px)] w-[calc(100vw-24px)] max-w-[445px] flex-col overflow-hidden rounded-[26px] text-[#2F4A3A] shadow-[0_30px_80px_-20px_rgba(25,41,32,0.45)] sm:bottom-5 sm:right-5 dark:text-[#EDE5D8] ${
            panelClosing ? 'nexa-panel-closing' : 'nexa-panel-open'
          }`}
        >
          {/* Compact Top Action Bar */}
          <div className="flex items-center justify-between bg-[#2F4A3A] px-4 py-2.5 text-[#EDE5D8] dark:bg-[#16251C]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold tracking-[0.12em]">NEXA</span>
              <span className="rounded-full bg-[#D8C8B4]/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#D8C8B4]">
                MedLedger AI
              </span>
              {lastAnswerMode && (
                <span
                  data-testid="nexa-mode-badge"
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    lastAnswerMode === 'fast'
                      ? 'bg-[#DCE2D6]/20 text-[#DCE2D6]'
                      : 'bg-[#D8C8B4]/25 text-[#EDE5D8]'
                  }`}
                >
                  {lastAnswerMode === 'fast' ? <Zap className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
                  <span>
                    {lastAnswerMode === 'fast'
                      ? tr('Quick Answer', 'দ্রুত উত্তর')
                      : tr('Detailed Analysis', 'বিস্তারিত বিশ্লেষণ')}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLanguage(isBn ? 'en' : 'bn')}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-[#EDE5D8] transition hover:bg-white/20"
                title={tr('Switch Nexa Language', 'নেক্সার ভাষা পরিবর্তন করুন')}
                aria-label={tr('Switch Nexa Language', 'নেক্সার ভাষা পরিবর্তন করুন')}
              >
                <Globe className="h-3 w-3" />
                <span>{isBn ? 'বাংলা' : 'EN'}</span>
              </button>
              <button
                type="button"
                onClick={toggleVoiceOutput}
                className="rounded-lg p-1.5 text-[#EDE5D8]/90 transition hover:bg-white/20"
                title={
                  voiceOutputEnabled
                    ? tr('Mute Nexa voice', 'নেক্সার কণ্ঠ নীরব করুন')
                    : tr('Enable Nexa voice', 'নেক্সার কণ্ঠ চালু করুন')
                }
                aria-label={
                  voiceOutputEnabled
                    ? tr('Mute Nexa voice', 'নেক্সার কণ্ঠ নীরব করুন')
                    : tr('Enable Nexa voice', 'নেক্সার কণ্ঠ চালু করুন')
                }
              >
                {voiceOutputEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="rounded-lg p-1.5 text-[#EDE5D8]/80 transition hover:bg-white/20"
                  title={tr('New conversation', 'নতুন কথোপকথন')}
                  aria-label={tr('Clear conversation', 'কথোপকথন মুছুন')}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-[#EDE5D8]/90 transition hover:bg-white/20"
                title={tr('Minimize Nexa', 'নেক্সা ছোট করুন')}
                aria-label={tr('Minimize Nexa', 'নেক্সা ছোট করুন')}
              >
                <Minimize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  stopListening();
                  setIsOpen(false);
                }}
                className="rounded-lg p-1.5 text-[#EDE5D8]/90 transition hover:bg-white/20"
                title={tr('Close Nexa', 'নেক্সা বন্ধ করুন')}
                aria-label={tr('Close Nexa', 'নেক্সা বন্ধ করুন')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Prominently Centered Hero Orb Stage with subtle morphing liquid backdrop */}
          <div className="nexa-hero-stage relative flex shrink-0 flex-col items-center justify-center overflow-hidden px-4 py-3.5 text-center text-[#EDE5D8]">
            <div className="nexa-stage-aura pointer-events-none" aria-hidden="true">
              <span className="nexa-liquid-aura-lobe nexa-liquid-aura-lobe--gold" />
              <span className="nexa-liquid-aura-lobe nexa-liquid-aura-lobe--moss" />
            </div>
            <div className="relative z-10 flex flex-col items-center">
              <NexaOrb
                state={orbState}
                size={messages.length === 0 ? 'hero' : 'md'}
                audioLevel={micLevel}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold tracking-wide text-[#D8C8B4]">
              <span>{statusText}</span>
              {activeVoiceName && isSpeaking && (
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-medium text-[#EDE5D8]/90">
                  {activeVoiceName}
                </span>
              )}
            </div>
            {/* Real Microphone Amplitude Bars (strictly active only when mic is listening!) */}
            {isListening && (
              <div className="mt-1.5 flex h-4 items-center gap-1" aria-label={tr('Live microphone waveform', 'লাইভ মাইক্রোফোন তরঙ্গ')}>
                {[0.5, 0.85, 1.0, 0.78, 0.45].map((w, i) => {
                  const h = Math.max(4, Math.round(4 + micLevel * 12 * w));
                  return (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className="w-1 rounded-full bg-[#D8C8B4] transition-all duration-75"
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Back to previous page banner after automated navigation */}
          {previousRoute && (
            <div className="flex items-center justify-between border-b border-[#2F4A3A]/10 bg-[#DCE2D6] px-4 py-1.5 text-[11px] dark:border-[#A4B297]/15 dark:bg-[#1D3025]">
              <span className="font-medium text-[#2F4A3A] dark:text-[#DCE2D6]">
                {tr('Navigated with Nexa', 'নেক্সার মাধ্যমে এই পাতায় এসেছেন')}
              </span>
              <button
                type="button"
                onClick={goBackToPreviousRoute}
                className="inline-flex items-center gap-1 font-bold text-[#2F4A3A] hover:underline dark:text-[#D8C8B4]"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>{tr('Back', 'ফিরে যান')}</span>
              </button>
            </div>
          )}

          {/* Scrollable Message Area */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#2F4A3A]/10 bg-[#FFFFFF]/80 p-4 text-center shadow-sm dark:border-[#A4B297]/15 dark:bg-[#16251C]/85">
                  <h2 className="text-sm font-extrabold text-[#2F4A3A] dark:text-[#D8C8B4]">
                    {language === 'bn' ? 'নমস্কার, আমি নেক্সা' : "Hi, I'm Nexa"}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#47513E] dark:text-[#C3CCB8]">
                    {welcomeMessage}
                  </p>
                  <p className="mt-2 text-[10px] font-medium text-[#6E7C61] dark:text-[#A4B297]">
                    {disclaimer}
                  </p>
                </div>

                {quickActions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6E7C61] dark:text-[#A4B297]">
                      <Sparkles className="h-3 w-3 text-[#6E7C61] dark:text-[#D8C8B4]" />
                      <span>{language === 'bn' ? 'প্রস্তাবিত প্রশ্ন' : 'Suggested for this page'}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {quickActions.map((qa) => (
                        <button
                          key={qa.id}
                          type="button"
                          onClick={() => void sendMessage(qa.query)}
                          className="rounded-xl border border-[#2F4A3A]/15 bg-[#FFFFFF]/90 px-3 py-1.5 text-left text-[11px] font-semibold text-[#2F4A3A] shadow-sm transition hover:-translate-y-0.5 hover:border-[#4B6756]/50 hover:bg-[#EDE5D8] dark:border-[#A4B297]/20 dark:bg-[#1D3025] dark:text-[#EDE5D8] dark:hover:bg-[#2F4A3A]"
                        >
                          {qa.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Conversation Stream */}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[94%] rounded-2xl px-3.5 py-2.5 text-xs ${
                    msg.role === 'user'
                      ? 'bg-[#2F4A3A] text-[#EDE5D8] shadow-sm dark:bg-[#4B6756]'
                      : 'border border-[#2F4A3A]/10 bg-[#FFFFFF]/90 text-[#21362A] shadow-sm dark:border-[#A4B297]/15 dark:bg-[#1D3025] dark:text-[#EDE5D8]'
                  }`}
                >
                  {msg.emergency_warning && (
                    <div className="mb-2 flex items-start gap-2 rounded-xl border border-[#9B8D7A] bg-[#E2D4C2] p-2 text-[11px] font-semibold text-[#332C24] dark:border-[#494035] dark:bg-[#26211B]/60 dark:text-[#D8C8B4]">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        {tr(
                          'Urgent symptom noticed: seek immediate emergency medical care if symptoms are severe.',
                          'জরুরি উপসর্গ লক্ষ্য করা গেছে: উপসর্গ গুরুতর হলে অবিলম্বে জরুরি চিকিৎসা নিন।'
                        )}
                      </span>
                    </div>
                  )}

                  <RichNexaText text={msg.text} isUser={msg.role === 'user'} />

                  {/* Structured Side-by-Side Comparison Table */}
                  {msg.comparison_table && msg.comparison_table.length > 0 && (
                    <div className="mt-2.5 overflow-x-auto rounded-xl border border-[#2F4A3A]/10 bg-[#EDE5D8] dark:border-[#A4B297]/15 dark:bg-[#111D16]">
                      <table className="w-full text-left text-[10px]">
                        <thead className="bg-[#DCE2D6] text-[#2F4A3A] dark:bg-[#1D3025] dark:text-[#DCE2D6]">
                          <tr>
                            <th className="px-2 py-1.5 font-bold">{tr('Parameter', 'প্যারামিটার')}</th>
                            <th className="px-2 py-1.5 font-bold">{tr('Prev', 'পূর্বের')}</th>
                            <th className="px-2 py-1.5 font-bold">{tr('Latest', 'সর্বশেষ')}</th>
                            <th className="px-2 py-1.5 font-bold">Δ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {msg.comparison_table.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-t border-[#2F4A3A]/10 dark:border-[#A4B297]/10"
                            >
                              <td className="px-2 py-1 font-semibold">{row.parameter}</td>
                              <td className="px-2 py-1 opacity-80">{row.previous_value}</td>
                              <td className="px-2 py-1 font-bold">
                                {row.latest_value} {row.unit}
                              </td>
                              <td
                                className={`px-2 py-1 font-bold ${
                                  row.direction === 'up'
                                    ? 'text-[#494035] dark:text-[#D8C8B4]'
                                    : row.direction === 'down'
                                      ? 'text-[#2F4A3A] dark:text-[#D8C8B4]'
                                      : 'text-[#2F4A3A] dark:text-[#D8C8B4]'
                                }`}
                              >
                                {row.direction === 'up' ? '↑' : row.direction === 'down' ? '↓' : '='}{' '}
                                {row.delta}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {msg.role === 'assistant' && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#2F4A3A]/10 pt-1.5 text-[10px] text-[#625749] dark:border-[#A4B297]/10 dark:text-[#A4B297]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold">
                          {isBn
                            ? msg.answer_mode === 'intelligent'
                              ? 'বিস্তারিত বিশ্লেষণ'
                              : 'দ্রুত উত্তর'
                            : msg.answer_mode_label ||
                              (msg.answer_mode === 'intelligent' ? 'Detailed Analysis' : 'Quick Answer')}
                        </span>
                        {msg.timings_ms && (
                          <span className="opacity-70">{Math.round(msg.timings_ms.total_ms)}ms</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void speakText(msg.text, msg.language, msg.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#DCE2D6] px-2 py-0.5 font-bold text-[#2F4A3A] transition hover:bg-[#DCE2D6] dark:bg-[#253C2E] dark:text-[#D8C8B4]"
                        title={tr('Listen with neural voice', 'নিউরাল কণ্ঠে শুনুন')}
                      >
                        {isTtsLoading && activeSpeechMsgId === msg.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Volume2 className="h-3 w-3" />
                        )}
                        <span>{language === 'bn' ? 'শুনুন' : 'Listen'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {msg.geniffy_mock_notice && (
                  <div className="mt-1 max-w-[92%] rounded-lg bg-[#EDE5D8] px-2 py-1 text-[10px] text-[#494035] dark:bg-[#332C24]/50 dark:text-[#D8C8B4]">
                    {msg.geniffy_mock_notice}
                  </div>
                )}

                {msg.conflicts && msg.conflicts.length > 0 && (
                  <div className="mt-2 w-full space-y-1">
                    {msg.conflicts.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border border-[#9B8D7A] bg-[#EDE5D8] p-2.5 text-[11px] text-[#494035] dark:border-[#625749] dark:bg-[#332C24]/40 dark:text-[#D8C8B4]"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{c.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Personal Medical Record Cards */}
                {msg.personal_records && msg.personal_records.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#2F4A3A] dark:text-[#D8C8B4]">
                      {language === 'bn' ? 'আপনার ব্যক্তিগত রেকর্ড থেকে' : 'From Your Personal Records'}
                    </div>
                    {msg.personal_records.map((rec) => (
                      <div
                        key={rec.id}
                        className={`${recordCategoryAccent(rec.category)} rounded-xl border p-3 text-xs shadow-sm`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div className="font-bold text-[#2F4A3A] dark:text-white">{rec.title}</div>
                          <span className="rounded bg-[#DCE2D6] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#2F4A3A] dark:bg-[#2F4A3A] dark:text-[#DCE2D6]">
                            {isBn ? CATEGORY_LABEL_BN[(rec.category || '').toLowerCase()] || rec.category : rec.category}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#625749] dark:text-[#A4B297]">
                          {rec.date || tr('Date unrecorded', 'তারিখ নথিভুক্ত নয়')}
                          {rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                          {rec.doctor_name ? ` • ${rec.doctor_name}` : ''}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#47513E] dark:text-[#DCE2D6]">
                          {rec.summary}
                        </p>
                        {rec.parameters && rec.parameters.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-1">
                            {rec.parameters.map((p, pi) => (
                              <div
                                key={pi}
                                className="rounded-lg border border-[#2F4A3A]/10 bg-[#EDE5D8] px-2 py-1 text-[10px] dark:border-[#A4B297]/10 dark:bg-[#111D16]"
                              >
                                <span className="font-semibold text-[#2F4A3A] dark:text-[#DCE2D6]">{p.parameter_name}: </span>
                                <span className="font-bold">{p.result_value}</span> {p.unit || ''}
                                {p.reference_range && (
                                  <span className="block text-[9px] text-[#625749]">{tr('Ref:', 'রেফ:')} {p.reference_range}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${
                                VERIFICATION_STYLE[rec.verification_code]
                              }`}
                            >
                              {isBn
                                ? VERIFICATION_LABEL_BN[rec.verification_code] || rec.verification_label
                                : rec.verification_label}
                            </span>
                            {rec.is_synthetic_demo && (
                              <span className="rounded-full border border-[#9B8D7A]/70 bg-[#EDE5D8] px-2 py-0.5 text-[9px] font-semibold text-[#494035] dark:bg-[#332C24] dark:text-[#D8C8B4]">
                                {tr('Demo', 'ডেমো')}
                              </span>
                            )}
                          </div>
                          {rec.document_id && (
                            <button
                              type="button"
                              onClick={() =>
                                void openDocumentPreview(
                                  rec.document_id!,
                                  rec.document_name || rec.title,
                                  rec.document_mime
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#DCE2D6] px-2 py-1 text-[10px] font-bold text-[#2F4A3A] hover:bg-[#DCE2D6] dark:bg-[#253C2E] dark:text-[#D8C8B4]"
                            >
                              <FileText className="h-3 w-3" />
                              <span>{previewLoading ? tr('Loading...', 'লোড হচ্ছে...') : tr('View Original', 'মূল নথি দেখুন')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* External General Medical Sources */}
                {msg.external_sources && msg.external_sources.length > 0 && (
                  <div className="mt-2 w-full space-y-2 rounded-xl border border-[#A4B297] bg-[#DCE2D6]/75 p-2.5 dark:border-[#4B6756] dark:bg-[#16251C]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#2F4A3A] dark:text-[#DCE2D6]">
                      {language === 'bn'
                        ? 'সাধারণ চিকিৎসা তথ্য (বাহ্যিক উৎস)'
                        : 'General Medical Information (External Sources — Not Your Records)'}
                    </div>
                    {msg.external_sources.map((src, i) => (
                      <a
                        key={`${src.url}-${i}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg border border-[#2F4A3A]/10 bg-white p-2 text-xs transition hover:border-[#4B6756]/40 dark:border-[#A4B297]/15 dark:bg-[#111D16]"
                      >
                        <div className="flex items-start justify-between gap-2 font-bold text-[#2F4A3A] dark:text-white">
                          <span className="leading-snug">{src.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#2F4A3A] dark:text-[#D8C8B4]" />
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#4B6756] dark:text-[#A4B297]">
                          {src.source_name}
                        </div>
                        <p className="mt-1 text-[10px] text-[#4B6756] dark:text-[#C3CCB8]">
                          {src.snippet}
                        </p>
                      </a>
                    ))}
                  </div>
                )}

                {/* Confirmation Card for Persistent Memory Writes */}
                {msg.confirmation_payload?.type === 'save_memory' && (
                  <div className="mt-2 w-full rounded-xl border border-[#A4B297] bg-[#DCE2D6] p-3 text-xs dark:border-[#4B6756] dark:bg-[#16251C]">
                    {msg.confirmation_status === 'confirmed' ? (
                      <div className="flex items-center gap-1.5 font-bold text-[#2F4A3A] dark:text-[#D8C8B4]">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{tr('Saved as patient-reported entry.', 'রোগী কর্তৃক প্রদত্ত তথ্য হিসেবে সংরক্ষিত হয়েছে।')}</span>
                      </div>
                    ) : msg.confirmation_status === 'cancelled' ? (
                      <div className="text-[#625749]">{tr('Cancelled — nothing was saved.', 'বাতিল হয়েছে — কিছু সংরক্ষণ করা হয়নি।')}</div>
                    ) : (
                      <div className="space-y-2">
                        <div className="font-bold text-[#2F4A3A] dark:text-[#D8C8B4]">
                          {tr('Confirm saving to medical memory?', 'মেডিকেল মেমরিতে সংরক্ষণ নিশ্চিত করবেন?')}
                        </div>
                        <div className="rounded bg-white/90 p-2 text-[11px] dark:bg-[#111D16]">
                          {msg.confirmation_payload.content}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void confirmSaveMemory(msg.id)}
                            className="ml-btn-moss px-3 py-1.5 text-[11px]"
                          >
                            {tr('Confirm & Save', 'নিশ্চিত করুন ও সংরক্ষণ করুন')}
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelConfirmation(msg.id)}
                            className="ml-btn-cream px-3 py-1.5 text-[11px]"
                          >
                            {tr('Cancel', 'বাতিল')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Chips */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.actions.map((act, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => executeAction(act)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#4B6756]/35 bg-[#EDE5D8] px-2.5 py-1 text-[11px] font-semibold text-[#2F4A3A] transition hover:bg-[#D8C8B4] dark:border-[#D8C8B4]/30 dark:bg-[#26211B] dark:text-[#D8C8B4]"
                      >
                        <span>{act.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Contextual Follow-up Prompt & Suggestion Chips */}
                {(msg.follow_up_prompt || (msg.follow_up_suggestions && msg.follow_up_suggestions.length > 0)) && (
                  <div className="mt-2 w-full rounded-xl border border-[#2F4A3A]/10 bg-[#EDE5D8]/80 p-2.5 text-[11px] dark:border-[#A4B297]/10 dark:bg-[#16251C]">
                    {msg.follow_up_prompt && (
                      <p className="font-medium text-[#2F4A3A] dark:text-[#DCE2D6]">{msg.follow_up_prompt}</p>
                    )}
                    {msg.follow_up_suggestions && msg.follow_up_suggestions.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {msg.follow_up_suggestions.map((fs, fsi) => (
                          <button
                            key={fsi}
                            type="button"
                            onClick={() => void sendMessage(fs.query)}
                            className="rounded-lg border border-[#2F4A3A]/15 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2F4A3A] hover:bg-[#DCE2D6] dark:bg-[#1D3025] dark:text-[#D8C8B4]"
                          >
                            {fs.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            <div ref={messagesEndRef} />
          </div>

          {/* Voice notice / honest error alert */}
          {voiceNotice && (
            <div className="border-t border-[#9B8D7A] bg-[#EDE5D8] px-4 py-1.5 text-[10px] font-medium text-[#494035] dark:border-[#625749] dark:bg-[#332C24]/50 dark:text-[#D8C8B4]">
              {voiceNotice}
            </div>
          )}

          {/* Audio Playback Bar (Play / Pause / Resume / Stop / Replay / Speed) */}
          {hasActiveAudio && (
            <div
              data-testid="nexa-playback-bar"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2F4A3A]/10 bg-[#DCE2D6] px-3.5 py-2 text-[11px] dark:border-[#A4B297]/15 dark:bg-[#16251C]"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#2F4A3A] dark:text-[#D8C8B4]">
                {isTtsLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{language === 'bn' ? 'অডিও তৈরি হচ্ছে...' : 'Preparing voice...'}</span>
                  </>
                ) : isPaused ? (
                  <span>{language === 'bn' ? 'বিরতি দেওয়া হয়েছে' : 'Paused'}</span>
                ) : (
                  <span>{language === 'bn' ? 'নেক্সা বলছে...' : 'Nexa is speaking...'}</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={pauseSpeaking}
                    aria-label={tr('Pause speech', 'কথা থামান (বিরতি)')}
                    className="rounded-md bg-white/80 p-1 text-[#2F4A3A] hover:bg-white dark:bg-[#253C2E] dark:text-[#EDE5D8]"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                )}
                {isPaused && (
                  <button
                    type="button"
                    onClick={resumeSpeaking}
                    aria-label={tr('Resume speech', 'পুনরায় চালান')}
                    className="rounded-md bg-white/80 p-1 text-[#2F4A3A] hover:bg-white dark:bg-[#253C2E] dark:text-[#EDE5D8]"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={replaySpeaking}
                  aria-label={tr('Replay speech', 'আবার শুনুন')}
                  className="rounded-md bg-white/80 p-1 text-[#2F4A3A] hover:bg-white dark:bg-[#253C2E] dark:text-[#EDE5D8]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stopSpeaking}
                  aria-label={tr('Stop speech', 'কথা বন্ধ করুন')}
                  className="rounded-md bg-[#2F4A3A] px-1.5 py-1 text-[10px] font-bold text-[#EDE5D8]"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
                <select
                  aria-label={tr('Playback speed', 'প্লেব্যাক গতি')}
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  className="rounded-md border border-[#2F4A3A]/20 bg-white/90 px-1 py-0.5 text-[10px] font-bold text-[#2F4A3A] dark:border-[#A4B297]/25 dark:bg-[#253C2E] dark:text-[#EDE5D8]"
                >
                  {PLAYBACK_SPEEDS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}x
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#2F4A3A]/10 bg-[#EDE5D8]/95 p-3 dark:border-[#A4B297]/15 dark:bg-[#111D16]"
          >
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={isListening ? stopListening : () => void startListening()}
                aria-label={
                  isListening
                    ? tr('Stop voice input', 'ভয়েস ইনপুট বন্ধ করুন')
                    : tr('Start voice input', 'ভয়েস ইনপুট শুরু করুন')
                }
                title={
                  isListening
                    ? isRecordingFallback
                      ? tr('Stop recording & transcribe', 'রেকর্ডিং বন্ধ করে লিখুন')
                      : tr('Stop listening', 'শোনা বন্ধ করুন')
                    : tr('Speak in English', 'বাংলায় কথা বলুন')
                }
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition ${
                  isListening
                    ? 'bg-[#332C24] text-white shadow-md ring-2 ring-[#9B8D7A]'
                    : 'border border-[#2F4A3A]/20 bg-[#DCE2D6] text-[#2F4A3A] hover:bg-[#DCE2D6] dark:border-[#A4B297]/20 dark:bg-[#1D3025] dark:text-[#D8C8B4]'
                }`}
              >
                {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              <textarea
                rows={1}
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (draftInput.trim()) void sendMessage();
                  }
                }}
                placeholder={
                  language === 'bn'
                    ? 'আপনার মেডিকেল রেকর্ড খুঁজুন বা প্রশ্ন করুন...'
                    : 'Ask Nexa about your records or health...'
                }
                className="max-h-24 min-h-[44px] flex-1 resize-none rounded-2xl border border-[#2F4A3A]/20 bg-white px-3.5 py-2.5 text-xs text-[#2F4A3A] placeholder:text-[#7D705F] focus:border-[#4B6756] focus:outline-none focus:ring-2 focus:ring-[#4B6756]/20 dark:border-[#A4B297]/20 dark:bg-[#1D3025] dark:text-[#EDE5D8]"
              />

              <button
                type="submit"
                disabled={!draftInput.trim() || orbState === 'thinking' || orbState === 'searching'}
                aria-label={tr('Send message to Nexa', 'নেক্সাকে বার্তা পাঠান')}
                className="ml-btn-moss h-11 w-11 shrink-0 rounded-2xl p-0 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 text-center text-[9px] text-[#6E7C61] dark:text-[#A4B297]">
              {tr(
                'Nexa AI assistant — not a substitute for professional medical advice.',
                'নেক্সা এআই সহকারী — এটি পেশাদার চিকিৎসা পরামর্শের বিকল্প নয়।'
              )}
            </div>
          </form>
        </aside>
      )}

      {/* ================================================================
          SECURE DOCUMENT PREVIEW MODAL
          ================================================================ */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr('Secure Document Preview', 'সুরক্ষিত নথি প্রিভিউ')}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#111D16]/70 p-4 backdrop-blur-sm"
          onClick={closeDocumentPreview}
        >
          <div
            className="flex h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2F4A3A]/20 bg-[#EDE5D8] shadow-elevated dark:border-[#A4B297]/20 dark:bg-[#111D16]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#2F4A3A]/10 px-4 py-3 dark:border-[#A4B297]/15">
              <div>
                <div className="text-sm font-bold text-[#2F4A3A] dark:text-[#EDE5D8]">
                  {previewDoc.fileName}
                </div>
                <div className="text-[10px] text-[#625749] dark:text-[#A4B297]">
                  {previewDoc.mode === 'signed'
                    ? isBn
                      ? `স্বল্পমেয়াদি Supabase সাইনড লিংক (${Math.round((previewDoc.expiresIn || 300) / 60)} মিনিটে মেয়াদ শেষ)`
                      : `Short-lived Supabase signed URL (expires in ${Math.round((previewDoc.expiresIn || 300) / 60)} min)`
                    : tr('Authenticated document stream', 'যাচাইকৃত নথি স্ট্রিম')}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-btn-cream px-3 py-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{tr('Open Tab', 'নতুন ট্যাবে খুলুন')}</span>
                </a>
                <button
                  type="button"
                  onClick={closeDocumentPreview}
                  aria-label={tr('Close document preview', 'নথি প্রিভিউ বন্ধ করুন')}
                  className="rounded-lg p-1.5 text-[#625749] hover:bg-[#DCE2D6] dark:hover:bg-[#1D3025]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#DCE2D6] p-4 dark:bg-[#0E1913]">
              {previewDoc.mimeType.includes('pdf') ? (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.fileName}
                  className="h-full w-full rounded-lg bg-white"
                />
              ) : (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.fileName}
                  className="mx-auto max-h-full rounded-lg object-contain shadow"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
