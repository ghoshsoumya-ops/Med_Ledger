import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
    'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
  original_document:
    'bg-[#EBF1EA] text-[#2F4F3E] border-[#B9CEB8] dark:bg-[#1E3B2E] dark:text-[#DCE7DB] dark:border-[#3B624D]',
  ai_extracted_unverified:
    'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  patient_reported:
    'bg-[#F7F3EA] text-[#4C473C] border-[#DDD3C1] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  geniffy_memory_only:
    'bg-[#FDF5EE] text-[#8E4B23] border-[#ECCBAE] dark:bg-[#3A271B] dark:text-[#F5CCA8] dark:border-[#6B4229]',
};

const PLAYBACK_SPEEDS = [0.85, 1, 1.15, 1.25];
const FAB_SIZE = 66;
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
        <strong key={idx} className="font-bold text-[#1F2D25] dark:text-[#F4F8F3]">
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
          <li key={i} className="list-disc marker:text-[#3B624D] dark:marker:text-[#F5CCA8]">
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

export const NexaWidget: React.FC = () => {
  const location = useLocation();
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

  const statusText = STATUS_LABEL[orbState]?.[language] || STATUS_LABEL.idle.en;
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
              className="animate-nexa-bubble max-w-[235px] rounded-2xl rounded-br-sm border border-[#2F4F3E]/15 bg-[#FAF8F3]/95 px-3.5 py-2.5 text-xs leading-snug text-[#1F2D25] shadow-[0_14px_34px_-12px_rgba(47,79,62,0.3)] backdrop-blur-md dark:border-[#C6D8C5]/20 dark:bg-[#192D22]/95 dark:text-[#EFF4EE]"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowGreeting(false);
                    setIsOpen(true);
                  }}
                  className="text-left font-medium hover:text-[#2F4F3E] dark:hover:text-[#F5CCA8]"
                >
                  {greetingText}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGreeting(false)}
                  aria-label="Dismiss greeting"
                  className="mt-0.5 rounded p-0.5 text-[#5A6E61] hover:bg-[#EBF1EA] dark:text-[#B9CEB8] dark:hover:bg-[#264234]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col items-center gap-1">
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
              aria-label="Open Nexa AI Assistant"
              title="Ask Nexa (drag to reposition)"
              className="group relative flex h-[66px] w-[66px] cursor-grab items-center justify-center rounded-full border border-[#FAF8F3]/80 bg-[#244132]/92 p-0.5 shadow-[0_16px_40px_-10px_rgba(47,79,62,0.62)] backdrop-blur-md transition-transform duration-200 hover:scale-105 active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-[#3B624D] focus:ring-offset-2"
            >
              <NexaOrb state={orbState} size="fab" />
            </button>
            <span className="pointer-events-none select-none rounded-full border border-[#FAF8F3]/60 bg-[#2F4F3E]/95 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.18em] text-[#FBE6D4] shadow-sm">
              NEXA
            </span>
          </div>
        </div>
      )}

      {/* ================================================================
          EXPANDED GLASSMORPHIC NEXA ASSISTANT PANEL (Centered Hero Orb)
          ================================================================ */}
      {isOpen && (
        <aside
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label="Nexa AI Assistant"
          className="nexa-glass-panel animate-ml-pop fixed bottom-3 right-3 z-50 flex h-[min(86vh,720px)] w-[calc(100vw-24px)] max-w-[445px] flex-col overflow-hidden rounded-[26px] text-[#1F2D25] shadow-[0_30px_80px_-20px_rgba(25,41,32,0.45)] sm:bottom-5 sm:right-5 dark:text-[#EFF4EE]"
        >
          {/* Compact Top Action Bar */}
          <div className="flex items-center justify-between bg-gradient-to-r from-[#344B3D] via-[#167C78] to-[#2D6764] px-4 py-2.5 text-[#F6F3EB] dark:from-[#162623] dark:to-[#1E3B39]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold tracking-[0.12em]">NEXA</span>
              <span className="rounded-full bg-[#E7CF83]/22 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#E7CF83]">
                MedLedger AI
              </span>
              {lastAnswerMode && (
                <span
                  data-testid="nexa-mode-badge"
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    lastAnswerMode === 'fast'
                      ? 'bg-[#DCE7DB]/20 text-[#DCE7DB]'
                      : 'bg-[#F5CCA8]/25 text-[#FDE6D2]'
                  }`}
                >
                  {lastAnswerMode === 'fast' ? <Zap className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
                  <span>
                    {lastAnswerMode === 'fast'
                      ? language === 'bn'
                        ? 'দ্রুত উত্তর'
                        : 'Quick Answer'
                      : language === 'bn'
                        ? 'বিস্তারিত বিশ্লেষণ'
                        : 'Detailed Analysis'}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-[#FAF8F3] transition hover:bg-white/20"
                title="Switch Nexa Language"
                aria-label="Switch Nexa Language"
              >
                <Globe className="h-3 w-3" />
                <span>{language === 'bn' ? 'বাংলা' : 'EN'}</span>
              </button>
              <button
                type="button"
                onClick={toggleVoiceOutput}
                className="rounded-lg p-1.5 text-[#FAF8F3]/90 transition hover:bg-white/20"
                title={voiceOutputEnabled ? 'Mute Nexa voice' : 'Enable Nexa voice'}
                aria-label={voiceOutputEnabled ? 'Mute Nexa voice' : 'Enable Nexa voice'}
              >
                {voiceOutputEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="rounded-lg p-1.5 text-[#FAF8F3]/80 transition hover:bg-white/20"
                  title="New conversation"
                  aria-label="Clear conversation"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-[#FAF8F3]/90 transition hover:bg-white/20"
                title="Minimize Nexa"
                aria-label="Minimize Nexa"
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
                className="rounded-lg p-1.5 text-[#FAF8F3]/90 transition hover:bg-white/20"
                title="Close Nexa"
                aria-label="Close Nexa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Prominently Centered Hero Orb Stage */}
          <div className="nexa-hero-stage relative flex shrink-0 flex-col items-center justify-center px-4 py-3 text-center text-[#FAF8F3]">
            <NexaOrb
              state={orbState}
              size={messages.length === 0 ? 'hero' : 'md'}
              audioLevel={micLevel}
            />
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold tracking-wide text-[#FBE6D4]">
              <span>{statusText}</span>
              {activeVoiceName && isSpeaking && (
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-medium text-[#FAF8F3]/90">
                  {activeVoiceName}
                </span>
              )}
            </div>
            {/* Real Microphone Amplitude Bars (strictly active only when mic is listening!) */}
            {isListening && (
              <div className="mt-1.5 flex h-4 items-center gap-1" aria-label="Live microphone waveform">
                {[0.5, 0.85, 1.0, 0.78, 0.45].map((w, i) => {
                  const h = Math.max(4, Math.round(4 + micLevel * 12 * w));
                  return (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className="w-1 rounded-full bg-[#FBE6D4] transition-all duration-75"
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Back to previous page banner after automated navigation */}
          {previousRoute && (
            <div className="flex items-center justify-between border-b border-[#2F4F3E]/12 bg-[#EBF1EA] px-4 py-1.5 text-[11px] dark:border-[#C6D8C5]/15 dark:bg-[#1E3629]">
              <span className="font-medium text-[#2F4F3E] dark:text-[#DCE7DB]">
                Navigated with Nexa
              </span>
              <button
                type="button"
                onClick={goBackToPreviousRoute}
                className="inline-flex items-center gap-1 font-bold text-[#2F4F3E] hover:underline dark:text-[#F5CCA8]"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Back</span>
              </button>
            </div>
          )}

          {/* Scrollable Message Area */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#2F4F3E]/12 bg-[#FFFFFF]/80 p-4 text-center shadow-sm dark:border-[#C6D8C5]/15 dark:bg-[#1B3126]/85">
                  <h2 className="text-sm font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">
                    {language === 'bn' ? 'নমস্কার, আমি নেক্সা' : "Hi, I'm Nexa"}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#425548] dark:text-[#D5E2D4]">
                    {welcomeMessage}
                  </p>
                  <p className="mt-2 text-[10px] font-medium text-[#6B7E70] dark:text-[#A6B8A5]">
                    {disclaimer}
                  </p>
                </div>

                {quickActions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5A6E61] dark:text-[#B9CEB8]">
                      <Sparkles className="h-3 w-3 text-[#C27848] dark:text-[#F5CCA8]" />
                      <span>{language === 'bn' ? 'প্রস্তাবিত প্রশ্ন' : 'Suggested for this page'}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {quickActions.map((qa) => (
                        <button
                          key={qa.id}
                          type="button"
                          onClick={() => void sendMessage(qa.query)}
                          className="rounded-xl border border-[#2F4F3E]/15 bg-[#FFFFFF]/90 px-3 py-1.5 text-left text-[11px] font-semibold text-[#2F4F3E] shadow-sm transition hover:-translate-y-0.5 hover:border-[#3B624D]/50 hover:bg-[#FDF5EE] dark:border-[#C6D8C5]/20 dark:bg-[#1E3629] dark:text-[#EFF4EE] dark:hover:bg-[#274636]"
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
                      ? 'bg-[#2F4F3E] text-[#FAF8F3] shadow-sm dark:bg-[#3B624D]'
                      : 'border border-[#2F4F3E]/12 bg-[#FFFFFF]/92 text-[#233329] shadow-sm dark:border-[#C6D8C5]/15 dark:bg-[#1C3327] dark:text-[#EFF4EE]'
                  }`}
                >
                  {msg.emergency_warning && (
                    <div className="mb-2 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-2 text-[11px] font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>Urgent symptom noticed: seek immediate emergency medical care if symptoms are severe.</span>
                    </div>
                  )}

                  <RichNexaText text={msg.text} isUser={msg.role === 'user'} />

                  {/* Structured Side-by-Side Comparison Table */}
                  {msg.comparison_table && msg.comparison_table.length > 0 && (
                    <div className="mt-2.5 overflow-x-auto rounded-xl border border-[#2F4F3E]/12 bg-[#FAF8F3] dark:border-[#C6D8C5]/15 dark:bg-[#14241C]">
                      <table className="w-full text-left text-[10px]">
                        <thead className="bg-[#EBF1EA] text-[#2F4F3E] dark:bg-[#213B2D] dark:text-[#DCE7DB]">
                          <tr>
                            <th className="px-2 py-1.5 font-bold">Parameter</th>
                            <th className="px-2 py-1.5 font-bold">Prev</th>
                            <th className="px-2 py-1.5 font-bold">Latest</th>
                            <th className="px-2 py-1.5 font-bold">Δ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {msg.comparison_table.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-t border-[#2F4F3E]/10 dark:border-[#C6D8C5]/10"
                            >
                              <td className="px-2 py-1 font-semibold">{row.parameter}</td>
                              <td className="px-2 py-1 opacity-80">{row.previous_value}</td>
                              <td className="px-2 py-1 font-bold">
                                {row.latest_value} {row.unit}
                              </td>
                              <td
                                className={`px-2 py-1 font-bold ${
                                  row.direction === 'up'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : row.direction === 'down'
                                      ? 'text-sky-700 dark:text-sky-300'
                                      : 'text-emerald-700 dark:text-emerald-300'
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
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#2F4F3E]/8 pt-1.5 text-[10px] text-[#5F7365] dark:border-[#C6D8C5]/10 dark:text-[#A8BFA7]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold">
                          {msg.answer_mode_label || (msg.answer_mode === 'intelligent' ? 'Detailed Analysis' : 'Quick Answer')}
                        </span>
                        {msg.timings_ms && (
                          <span className="opacity-70">{Math.round(msg.timings_ms.total_ms)}ms</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void speakText(msg.text, msg.language, msg.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#EBF1EA] px-2 py-0.5 font-bold text-[#2F4F3E] transition hover:bg-[#DCE7DB] dark:bg-[#244132] dark:text-[#FBE6D4]"
                        title="Listen with neural voice"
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
                  <div className="mt-1 max-w-[92%] rounded-lg bg-amber-50 px-2 py-1 text-[10px] text-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                    {msg.geniffy_mock_notice}
                  </div>
                )}

                {msg.conflicts && msg.conflicts.length > 0 && (
                  <div className="mt-2 w-full space-y-1">
                    {msg.conflicts.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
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
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#2F4F3E] dark:text-[#F5CCA8]">
                      {language === 'bn' ? 'আপনার ব্যক্তিগত রেকর্ড থেকে' : 'From Your Personal Records'}
                    </div>
                    {msg.personal_records.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-[#2F4F3E]/12 bg-[#FFFFFF]/95 p-3 text-xs shadow-sm dark:border-[#C6D8C5]/15 dark:bg-[#172C21]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div className="font-bold text-[#1F2D25] dark:text-white">{rec.title}</div>
                          <span className="rounded bg-[#EBF1EA] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#2F4F3E] dark:bg-[#264234] dark:text-[#DCE7DB]">
                            {rec.category}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#5F7365] dark:text-[#A6BFA7]">
                          {rec.date || 'Date unrecorded'}
                          {rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                          {rec.doctor_name ? ` • ${rec.doctor_name}` : ''}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#3D4F43] dark:text-[#D9E5D8]">
                          {rec.summary}
                        </p>
                        {rec.parameters && rec.parameters.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-1">
                            {rec.parameters.map((p, pi) => (
                              <div
                                key={pi}
                                className="rounded-lg border border-[#2F4F3E]/10 bg-[#FAF8F3] px-2 py-1 text-[10px] dark:border-[#C6D8C5]/10 dark:bg-[#14221B]"
                              >
                                <span className="font-semibold text-[#2F4F3E] dark:text-[#DCE7DB]">{p.parameter_name}: </span>
                                <span className="font-bold">{p.result_value}</span> {p.unit || ''}
                                {p.reference_range && (
                                  <span className="block text-[9px] text-[#5F7365]">Ref: {p.reference_range}</span>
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
                              {rec.verification_label}
                            </span>
                            {rec.is_synthetic_demo && (
                              <span className="rounded-full border border-[#E6B88F]/70 bg-[#FDF5EE] px-2 py-0.5 text-[9px] font-semibold text-[#8E4B23] dark:bg-[#3A271B] dark:text-[#F5CCA8]">
                                Demo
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
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EBF1EA] px-2 py-1 text-[10px] font-bold text-[#2F4F3E] hover:bg-[#DCE7DB] dark:bg-[#244132] dark:text-[#FBE6D4]"
                            >
                              <FileText className="h-3 w-3" />
                              <span>{previewLoading ? 'Loading...' : 'View Original'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* External General Medical Sources */}
                {msg.external_sources && msg.external_sources.length > 0 && (
                  <div className="mt-2 w-full space-y-2 rounded-xl border border-[#B9CEB8] bg-[#EBF1EA]/75 p-2.5 dark:border-[#3B624D] dark:bg-[#193025]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#2F4F3E] dark:text-[#DCE7DB]">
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
                        className="block rounded-lg border border-[#2F4F3E]/10 bg-white p-2 text-xs transition hover:border-[#3B624D]/40 dark:border-[#C6D8C5]/15 dark:bg-[#14241C]"
                      >
                        <div className="flex items-start justify-between gap-2 font-bold text-[#1F2D25] dark:text-white">
                          <span className="leading-snug">{src.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#2F4F3E] dark:text-[#F5CCA8]" />
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#3B624D] dark:text-[#98BBA5]">
                          {src.source_name}
                        </div>
                        <p className="mt-1 text-[10px] text-[#4C5E52] dark:text-[#C4D5C3]">
                          {src.snippet}
                        </p>
                      </a>
                    ))}
                  </div>
                )}

                {/* Confirmation Card for Persistent Memory Writes */}
                {msg.confirmation_payload?.type === 'save_memory' && (
                  <div className="mt-2 w-full rounded-xl border border-[#B9CEB8] bg-[#EBF1EA] p-3 text-xs dark:border-[#3B624D] dark:bg-[#1B3327]">
                    {msg.confirmation_status === 'confirmed' ? (
                      <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Saved as patient-reported entry.</span>
                      </div>
                    ) : msg.confirmation_status === 'cancelled' ? (
                      <div className="text-[#5F7365]">Cancelled — nothing was saved.</div>
                    ) : (
                      <div className="space-y-2">
                        <div className="font-bold text-[#2F4F3E] dark:text-[#FBE6D4]">
                          Confirm saving to medical memory?
                        </div>
                        <div className="rounded bg-white/90 p-2 text-[11px] dark:bg-[#13241B]">
                          {msg.confirmation_payload.content}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void confirmSaveMemory(msg.id)}
                            className="ml-btn-moss px-3 py-1.5 text-[11px]"
                          >
                            Confirm &amp; Save
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelConfirmation(msg.id)}
                            className="ml-btn-cream px-3 py-1.5 text-[11px]"
                          >
                            Cancel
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
                        className="inline-flex items-center gap-1 rounded-lg border border-[#3B624D]/35 bg-[#FDF5EE] px-2.5 py-1 text-[11px] font-semibold text-[#2F4F3E] transition hover:bg-[#FBE6D4] dark:border-[#F5CCA8]/30 dark:bg-[#2A2018] dark:text-[#FBE6D4]"
                      >
                        <span>{act.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Contextual Follow-up Prompt & Suggestion Chips */}
                {(msg.follow_up_prompt || (msg.follow_up_suggestions && msg.follow_up_suggestions.length > 0)) && (
                  <div className="mt-2 w-full rounded-xl border border-[#2F4F3E]/10 bg-[#FAF8F3]/80 p-2.5 text-[11px] dark:border-[#C6D8C5]/12 dark:bg-[#16261E]">
                    {msg.follow_up_prompt && (
                      <p className="font-medium text-[#2F4F3E] dark:text-[#DCE7DB]">{msg.follow_up_prompt}</p>
                    )}
                    {msg.follow_up_suggestions && msg.follow_up_suggestions.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {msg.follow_up_suggestions.map((fs, fsi) => (
                          <button
                            key={fsi}
                            type="button"
                            onClick={() => void sendMessage(fs.query)}
                            className="rounded-lg border border-[#2F4F3E]/15 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2F4F3E] hover:bg-[#EBF1EA] dark:bg-[#1E3629] dark:text-[#FBE6D4]"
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
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-[10px] font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              {voiceNotice}
            </div>
          )}

          {/* Audio Playback Bar (Play / Pause / Resume / Stop / Replay / Speed) */}
          {hasActiveAudio && (
            <div
              data-testid="nexa-playback-bar"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2F4F3E]/12 bg-[#EBF1EA] px-3.5 py-2 text-[11px] dark:border-[#C6D8C5]/15 dark:bg-[#193025]"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#2F4F3E] dark:text-[#FBE6D4]">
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
                    aria-label="Pause speech"
                    className="rounded-md bg-white/80 p-1 text-[#2F4F3E] hover:bg-white dark:bg-[#244132] dark:text-[#FAF8F3]"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                )}
                {isPaused && (
                  <button
                    type="button"
                    onClick={resumeSpeaking}
                    aria-label="Resume speech"
                    className="rounded-md bg-white/80 p-1 text-[#2F4F3E] hover:bg-white dark:bg-[#244132] dark:text-[#FAF8F3]"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={replaySpeaking}
                  aria-label="Replay speech"
                  className="rounded-md bg-white/80 p-1 text-[#2F4F3E] hover:bg-white dark:bg-[#244132] dark:text-[#FAF8F3]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stopSpeaking}
                  aria-label="Stop speech"
                  className="rounded-md bg-[#2F4F3E] px-1.5 py-1 text-[10px] font-bold text-[#FAF8F3]"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
                <select
                  aria-label="Playback speed"
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  className="rounded-md border border-[#2F4F3E]/20 bg-white/90 px-1 py-0.5 text-[10px] font-bold text-[#2F4F3E] dark:border-[#C6D8C5]/25 dark:bg-[#244132] dark:text-[#FAF8F3]"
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
            className="border-t border-[#2F4F3E]/12 bg-[#FAF8F3]/95 p-3 dark:border-[#C6D8C5]/15 dark:bg-[#14221B]"
          >
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={isListening ? stopListening : () => void startListening()}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={
                  isListening
                    ? isRecordingFallback
                      ? 'Stop recording & transcribe'
                      : 'Stop listening'
                    : `Speak in ${language === 'bn' ? 'Bengali' : 'English'}`
                }
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition ${
                  isListening
                    ? 'bg-red-600 text-white shadow-md ring-2 ring-red-300'
                    : 'border border-[#2F4F3E]/20 bg-[#EBF1EA] text-[#2F4F3E] hover:bg-[#DCE7DB] dark:border-[#C6D8C5]/20 dark:bg-[#1F382B] dark:text-[#FBE6D4]'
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
                className="max-h-24 min-h-[44px] flex-1 resize-none rounded-2xl border border-[#2F4F3E]/18 bg-white px-3.5 py-2.5 text-xs text-[#1F2D25] placeholder:text-[#7B8B80] focus:border-[#3B624D] focus:outline-none focus:ring-2 focus:ring-[#3B624D]/20 dark:border-[#C6D8C5]/20 dark:bg-[#1C3327] dark:text-[#EFF4EE]"
              />

              <button
                type="submit"
                disabled={!draftInput.trim() || orbState === 'thinking' || orbState === 'searching'}
                aria-label="Send message to Nexa"
                className="ml-btn-moss h-11 w-11 shrink-0 rounded-2xl p-0 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 text-center text-[9px] text-[#6B7E70] dark:text-[#98B097]">
              Nexa AI assistant — not a substitute for professional medical advice.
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
          aria-label="Secure Document Preview"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={closeDocumentPreview}
        >
          <div
            className="flex h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2F4F3E]/20 bg-[#FAF8F3] shadow-elevated dark:border-[#C6D8C5]/20 dark:bg-[#14221B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#2F4F3E]/12 px-4 py-3 dark:border-[#C6D8C5]/15">
              <div>
                <div className="text-sm font-bold text-[#2F4F3E] dark:text-[#FAF8F3]">
                  {previewDoc.fileName}
                </div>
                <div className="text-[10px] text-[#5F7365] dark:text-[#A6BFA7]">
                  {previewDoc.mode === 'signed'
                    ? `Short-lived Supabase signed URL (expires in ${Math.round((previewDoc.expiresIn || 300) / 60)} min)`
                    : 'Authenticated document stream'}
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
                  <span>Open Tab</span>
                </a>
                <button
                  type="button"
                  onClick={closeDocumentPreview}
                  aria-label="Close document preview"
                  className="rounded-lg p-1.5 text-[#5F7365] hover:bg-[#EBF1EA] dark:hover:bg-[#1F382B]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#EBF1EA] p-4 dark:bg-[#0E1913]">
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
