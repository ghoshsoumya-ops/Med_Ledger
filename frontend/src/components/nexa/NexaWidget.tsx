import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Mic,
  MicOff,
  Minimize2,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useNexa, type NexaRecordCard } from '../../contexts/NexaContext';
import { NexaOrb } from './NexaOrb';

const STATUS_LABEL: Record<string, { en: string; bn: string }> = {
  idle: { en: 'Ready to help', bn: 'সহায়তার জন্য প্রস্তুত' },
  listening: { en: 'Listening...', bn: 'শুনছি...' },
  thinking: { en: 'Thinking...', bn: 'ভাবছি...' },
  searching: { en: 'Searching records...', bn: 'রেকর্ড খুঁজছি...' },
  speaking: { en: 'Speaking...', bn: 'বলছি...' },
  error: { en: 'Needs attention', bn: 'সমস্যা হয়েছে' },
};

const VERIFICATION_STYLE: Record<NexaRecordCard['verification_code'], string> = {
  doctor_verified: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
  original_document: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
  ai_extracted_unverified: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  patient_reported: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  geniffy_memory_only: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-800',
};

interface FabPosition {
  x: number;
  y: number;
}

const FAB_SIZE = 64;
const FAB_MARGIN = 18;

export const NexaWidget: React.FC = () => {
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
    if (e.pointerType === 'touch' && window.innerWidth < 640) {
      return; // Keep reliable consistent right-side placement on small touch phones
    }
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
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      st.moved = true;
    }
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
      setIsOpen(true);
      return;
    }
    if (st.moved && fabPos) {
      try {
        localStorage.setItem('nexa-fab-pos', JSON.stringify(fabPos));
      } catch {
        // ignore
      }
      return; // Dragging never accidentally opens the panel
    }
    e.preventDefault();
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftInput.trim()) return;
    sendMessage();
  };

  const statusText = STATUS_LABEL[orbState]?.[language] || STATUS_LABEL.idle.en;

  return (
    <>
      {/* ================================================================
          FLOATING DRAGGABLE NEXA ORB BUTTON (Default: Bottom-Right)
          ================================================================ */}
      {!isOpen && (
        <div
          className="fixed z-50 flex flex-col items-center gap-1"
          style={
            fabPos
              ? { left: `${fabPos.x}px`, top: `${fabPos.y}px` }
              : { right: '20px', bottom: '20px' }
          }
        >
          <button
            type="button"
            onPointerDown={handleFabPointerDown}
            onPointerMove={handleFabPointerMove}
            onPointerUp={handleFabPointerUp}
            onClick={(e) => {
              // Ensure keyboard/testing clicks work even without pointer drag events
              if (e.detail === 0) setIsOpen(true);
            }}
            aria-label="Open Nexa AI Assistant"
            title="Ask Nexa (drag to reposition)"
            className="group relative flex h-16 w-16 cursor-grab items-center justify-center rounded-full border border-white/60 bg-slate-950/90 p-0.5 shadow-[0_14px_38px_-10px_rgba(13,148,136,0.65)] backdrop-blur-md transition-transform duration-200 hover:scale-105 active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:ring-offset-2"
          >
            <NexaOrb state={orbState} size="fab" />
          </button>
          <span className="pointer-events-none select-none rounded-full border border-white/50 bg-[#102A43]/90 px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#5EEAD4] shadow-sm backdrop-blur-sm">
            NEXA
          </span>
        </div>
      )}

      {/* ================================================================
          EXPANDED NEXA CONVERSATIONAL PANEL
          ================================================================ */}
      {isOpen && (
        <aside
          role="dialog"
          aria-modal="false"
          aria-label="Nexa AI Assistant"
          className="animate-ml-pop fixed bottom-3 right-3 z-50 flex h-[min(82vh,670px)] w-[calc(100vw-24px)] max-w-[430px] flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white/96 text-slate-900 shadow-[0_24px_70px_-18px_rgba(16,42,67,0.42)] backdrop-blur-xl sm:bottom-5 sm:right-5 dark:border-[#1E3248] dark:bg-[#0B1928]/96 dark:text-slate-100"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-[#0F2940] via-[#103A4F] to-[#0F5D59] px-4 py-3 text-white dark:border-[#1E3248]">
            <div className="flex items-center gap-3">
              <NexaOrb state={orbState} size="sm" />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold tracking-wide">NEXA</span>
                  <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#99F6E4]">
                    MedLedger AI
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-teal-100/90">{statusText}</div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-white transition hover:bg-white/20"
                title="Switch Nexa Language"
                aria-label="Switch Nexa Language"
              >
                <Globe className="h-3 w-3" />
                <span>{language === 'bn' ? 'বাংলা' : 'EN'}</span>
              </button>
              <button
                type="button"
                onClick={toggleVoiceOutput}
                className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/20"
                title={voiceOutputEnabled ? 'Mute Nexa voice' : 'Enable Nexa voice'}
                aria-label={voiceOutputEnabled ? 'Mute Nexa voice' : 'Enable Nexa voice'}
              >
                {voiceOutputEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/20"
                  title="New conversation"
                  aria-label="Clear conversation"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/20"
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
                className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/20"
                title="Close Nexa"
                aria-label="Close Nexa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Back to previous page banner after automated navigation */}
          {previousRoute && (
            <div className="flex items-center justify-between border-b border-slate-200/70 bg-teal-50/90 px-4 py-1.5 text-[11px] dark:border-[#1E3248] dark:bg-[#0E2B2E]">
              <span className="font-medium text-teal-900 dark:text-teal-200">
                Navigated with Nexa
              </span>
              <button
                type="button"
                onClick={goBackToPreviousRoute}
                className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:underline dark:text-[#5EEAD4]"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Back</span>
              </button>
            </div>
          )}

          {/* Scrollable Message Area */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {/* Welcome Card */}
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="flex flex-col items-center rounded-2xl border border-teal-100 bg-gradient-to-b from-teal-50/70 to-slate-50/50 p-4 text-center dark:border-[#1E3248] dark:from-[#0F2734] dark:to-[#0B1928]">
                  <NexaOrb state={orbState} size="lg" />
                  <h2 className="mt-2 text-sm font-extrabold text-[#102A43] dark:text-white">
                    {language === 'bn' ? 'নমস্কার, আমি নেক্সা' : "Hi, I'm Nexa"}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {welcomeMessage}
                  </p>
                  <p className="mt-2 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {disclaimer}
                  </p>
                </div>

                {quickActions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <Sparkles className="h-3 w-3 text-[#0D9488]" />
                      <span>{language === 'bn' ? 'দ্রুত সহায়তা' : 'Quick Actions'}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {quickActions.map((qa) => (
                        <button
                          key={qa.id}
                          type="button"
                          onClick={() => sendMessage(qa.query)}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#102A43] shadow-sm transition hover:-translate-y-0.5 hover:border-[#0D9488]/50 hover:bg-teal-50/70 dark:border-[#1E3248] dark:bg-[#13263B] dark:text-slate-100 dark:hover:bg-[#17364A]"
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
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#102A43] to-[#0F766E] text-white'
                      : 'border border-slate-200/80 bg-slate-50 text-slate-800 dark:border-[#1E3248] dark:bg-[#13263B] dark:text-slate-100'
                  }`}
                >
                  {msg.emergency_warning && (
                    <div className="mb-2 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-2 text-[11px] font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>Urgent symptom noticed: seek immediate emergency medical care if symptoms are severe.</span>
                    </div>
                  )}

                  <div className="whitespace-pre-line">{msg.text}</div>

                  {msg.role === 'assistant' && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span>{msg.intent ? msg.intent.replace(/_/g, ' ') : 'Nexa'}</span>
                      <button
                        type="button"
                        onClick={() => speakText(msg.text, msg.language)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-[#0F766E] hover:bg-teal-100/70 dark:text-[#5EEAD4] dark:hover:bg-slate-800"
                        title="Replay spoken answer"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{language === 'bn' ? 'শুনুন' : 'Listen'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Geniffy mock/fallback honest label */}
                {msg.geniffy_mock_notice && (
                  <div className="mt-1 max-w-[92%] rounded-lg bg-amber-50 px-2 py-1 text-[10px] text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                    {msg.geniffy_mock_notice}
                  </div>
                )}

                {/* Record Conflicts Warning */}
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
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                      {language === 'bn' ? 'আপনার ব্যক্তিগত রেকর্ড থেকে' : 'From Your Personal Records'}
                    </div>
                    {msg.personal_records.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm dark:border-[#1E3248] dark:bg-[#0F1E2E]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div className="font-bold text-[#102A43] dark:text-white">{rec.title}</div>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {rec.category}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          {rec.date || 'Date unrecorded'}
                          {rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                          {rec.doctor_name ? ` • ${rec.doctor_name}` : ''}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {rec.summary}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${
                              VERIFICATION_STYLE[rec.verification_code]
                            }`}
                          >
                            {rec.verification_label}
                          </span>
                          {rec.document_id && (
                            <button
                              type="button"
                              onClick={() =>
                                openDocumentPreview(
                                  rec.document_id!,
                                  rec.document_name || rec.title,
                                  rec.document_mime
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] px-2 py-1 text-[10px] font-bold text-[#1D4ED8] hover:bg-blue-100 dark:bg-[#13263B] dark:text-[#60A5FA]"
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

                {/* External General Medical Sources (Strictly Separated!) */}
                {msg.external_sources && msg.external_sources.length > 0 && (
                  <div className="mt-2 w-full space-y-2 rounded-xl border border-blue-200/80 bg-blue-50/60 p-2.5 dark:border-blue-900/60 dark:bg-blue-950/30">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-300">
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
                        className="block rounded-lg border border-blue-100 bg-white p-2 text-xs transition hover:border-blue-300 dark:border-slate-700 dark:bg-[#0F1E2E]"
                      >
                        <div className="flex items-start justify-between gap-2 font-bold text-[#102A43] dark:text-white">
                          <span className="leading-snug">{src.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#2563EB]" />
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                          {src.source_name}
                        </div>
                        <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">
                          {src.snippet}
                        </p>
                      </a>
                    ))}
                  </div>
                )}

                {/* Confirmation Card for Persistent Memory Writes */}
                {msg.confirmation_payload?.type === 'save_memory' && (
                  <div className="mt-2 w-full rounded-xl border border-teal-200 bg-teal-50/80 p-3 text-xs dark:border-teal-900 dark:bg-[#0E2B2E]">
                    {msg.confirmation_status === 'confirmed' ? (
                      <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Saved as patient-reported entry.</span>
                      </div>
                    ) : msg.confirmation_status === 'cancelled' ? (
                      <div className="text-slate-500">Cancelled — nothing was saved.</div>
                    ) : (
                      <div className="space-y-2">
                        <div className="font-bold text-[#102A43] dark:text-white">
                          Confirm saving to medical memory?
                        </div>
                        <div className="rounded bg-white/80 p-2 text-[11px] dark:bg-slate-900/50">
                          {msg.confirmation_payload.content}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => confirmSaveMemory(msg.id)}
                            className="btn-primary py-1.5 text-[11px]"
                          >
                            Confirm &amp; Save
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelConfirmation(msg.id)}
                            className="btn-secondary py-1.5 text-[11px]"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0D9488]/40 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] transition hover:bg-teal-100 dark:border-[#2DD4BF]/30 dark:bg-[#0E2B2E] dark:text-[#5EEAD4]"
                      >
                        <span>{act.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            <div ref={messagesEndRef} />
          </div>

          {/* Voice notice / fallback alert */}
          {voiceNotice && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-[10px] font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              {voiceNotice}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200/80 bg-white p-3 dark:border-[#1E3248] dark:bg-[#0B1928]"
          >
            {isSpeaking && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] dark:bg-[#0E2B2E] dark:text-[#5EEAD4]">
                <span>{language === 'bn' ? 'নেক্সা কথা বলছে...' : 'Nexa is speaking...'}</span>
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="inline-flex items-center gap-1 font-bold hover:underline"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={isListening ? stopListening : startListening}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={
                  isListening
                    ? isRecordingFallback
                      ? 'Stop recording & transcribe'
                      : 'Stop listening'
                    : `Speak in ${language === 'bn' ? 'Bengali' : 'English'}`
                }
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                  isListening
                    ? 'bg-red-500 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-[#0F766E] hover:bg-teal-50 dark:border-[#1E3248] dark:bg-[#13263B] dark:text-[#5EEAD4]'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <textarea
                rows={1}
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (draftInput.trim()) sendMessage();
                  }
                }}
                placeholder={
                  language === 'bn'
                    ? 'আপনার মেডিকেল রেকর্ড খুঁজুন বা প্রশ্ন করুন...'
                    : 'Ask Nexa about your records or health...'
                }
                className="max-h-24 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 dark:border-[#1E3248] dark:bg-[#13263B] dark:text-slate-100"
              />

              <button
                type="submit"
                disabled={!draftInput.trim() || orbState === 'thinking' || orbState === 'searching'}
                aria-label="Send message to Nexa"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#102A43] to-[#0D9488] text-white transition hover:opacity-95 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 text-center text-[9px] text-slate-400">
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
            className="flex h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated dark:border-[#1E3248] dark:bg-[#0B1928]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E3248]">
              <div>
                <div className="text-sm font-bold text-[#102A43] dark:text-white">
                  {previewDoc.fileName}
                </div>
                <div className="text-[10px] text-slate-500">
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
                  className="btn-secondary py-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Tab</span>
                </a>
                <button
                  type="button"
                  onClick={closeDocumentPreview}
                  aria-label="Close document preview"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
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
