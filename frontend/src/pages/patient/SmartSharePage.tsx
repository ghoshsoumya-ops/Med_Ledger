import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Loader2,
  Mail,
  MessageCircle,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { apiRequest, getAuthToken, getSmartSharePdfUrl } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

interface ShareParam {
  parameter_name: string;
  result_value: string;
  unit?: string;
  reference_range?: string;
  abnormal_flag?: string;
}

interface ShareRecord {
  id: string;
  record_id: string;
  category: string;
  title: string;
  date: string;
  hospital_or_lab?: string | null;
  doctor_name?: string | null;
  summary: string;
  verification_code: string;
  verification_label: string;
  is_synthetic_demo?: boolean;
  document_id?: string | null;
  document_name?: string | null;
  parameters?: ShareParam[];
}

interface FilterOptions {
  categories: string[];
  hospitals: string[];
  specialties: string[];
}

const DEFAULT_SHARE_MSG = {
  en: 'Hello Doctor, I am sharing my selected medical history and reports for your reference. Please review the attached medical summary.',
  bn: 'নমস্কার ডাক্তারবাবু, আপনার পর্যালোচনার জন্য আমার নির্বাচিত চিকিৎসা ইতিহাস ও রিপোর্টগুলো শেয়ার করছি। অনুগ্রহ করে সংযুক্ত মেডিকেল সারসংক্ষেপটি দেখুন।',
};

const CATEGORY_TITLES: Record<string, { en: string; bn: string }> = {
  visit: { en: 'Medical History & Visits', bn: 'চিকিৎসা ইতিহাস ও ভিজিট' },
  diagnosis: { en: 'Recorded Diagnoses', bn: 'নথিভুক্ত রোগ নির্ণয়' },
  investigation: { en: 'Investigations & Lab Reports', bn: 'পরীক্ষা-নিরীক্ষা ও ল্যাব রিপোর্ট' },
  medicine: { en: 'Prescriptions & Medicines', bn: 'প্রেসক্রিপশন ও ওষুধসমূহ' },
  allergy: { en: 'Recorded Allergies', bn: 'নথিভুক্ত অ্যালার্জি' },
  outcome: { en: 'Treatment Outcomes', bn: 'চিকিৎসার ফলাফল' },
  followup: { en: 'Follow-ups', bn: 'ফলো-আপ নির্দেশনা' },
  document: { en: 'Original Documents', bn: 'মূল নথিপত্র' },
};

const BADGE_CLASS: Record<string, string> = {
  doctor_verified: 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200',
  original_document: 'bg-[#EBF1EA] text-[#2F4F3E] border-[#B9CEB8] dark:bg-[#1E3B2E] dark:text-[#DCE7DB]',
  ai_extracted_unverified: 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200',
  patient_reported: 'bg-[#F7F3EA] text-[#4C473C] border-[#DDD3C1] dark:bg-slate-800 dark:text-slate-200',
  geniffy_memory_only: 'bg-[#FDF5EE] text-[#8E4B23] border-[#ECCBAE] dark:bg-[#3A271B] dark:text-[#F5CCA8]',
};

export const SmartSharePage: React.FC = () => {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const lang: 'en' | 'bn' = i18n.language === 'bn' ? 'bn' : 'en';

  const [mode, setMode] = useState<'search' | 'nexa'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    categories: [],
    hospitals: [],
    specialties: [],
  });

  const [nexaQuery, setNexaQuery] = useState('');
  const [nexaSummary, setNexaSummary] = useState<string | null>(null);
  const [loadingResults, setLoadingResults] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<ShareRecord[]>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, ShareRecord>>({});

  // Optional Recipient Info
  const [recipientName, setRecipientName] = useState('');
  const [recipientHospital, setRecipientHospital] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientNote, setRecipientNote] = useState('');
  const [shareMessage, setShareMessage] = useState(DEFAULT_SHARE_MSG[lang]);
  const [patientConfirmed, setPatientConfirmed] = useState(false);

  // PDF Export & Share State
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFilename, setPdfFilename] = useState<string>('MedLedger_Medical_Summary.pdf');
  const [exporting, setExporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ kind: 'info' | 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [showFallbackShare, setShowFallbackShare] = useState(false);

  const previewSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShareMessage(DEFAULT_SHARE_MSG[lang]);
  }, [lang]);

  // Load filter options without fetching all patient medical records by default
  useEffect(() => {
    apiRequest('/smart-share/search')
      .then((res) => {
        if (res.filter_options) setFilterOptions(res.filter_options);
      })
      .catch(() => {});
  }, []);

  // Revoke object URLs on unmount/update
  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  // Hydrate records handed off directly from Nexa AI (zero redundant broad DB search!)
  useEffect(() => {
    const state = location.state as {
      smartSharePreselect?: {
        smart_share_items?: { category: string; record_id: string; title?: string }[];
        query?: string;
      };
    } | null;
    const pre = state?.smartSharePreselect;
    if (!pre?.smart_share_items?.length) return;

    setLoadingResults(true);
    setHasSearched(true);
    if (pre.query) {
      setNexaQuery(pre.query);
      setMode('nexa');
    }
    apiRequest('/smart-share/resolve-records', {
      method: 'POST',
      body: JSON.stringify({
        items: pre.smart_share_items.map((x) => ({ category: x.category, record_id: x.record_id })),
      }),
    })
      .then((res) => {
        const recs: ShareRecord[] = res.records || [];
        setResults(recs);
        const map: Record<string, ShareRecord> = {};
        recs.forEach((r) => {
          map[r.id] = r;
        });
        setSelectedMap(map);
        setStatusNotice({
          kind: 'info',
          text:
            lang === 'bn'
              ? `নেক্সা ${recs.length}টি প্রাসঙ্গিক রেকর্ড নির্বাচন করেছে। PDF তৈরির আগে যাচাই করে নিন।`
              : `Nexa preselected ${recs.length} matching record(s). Please review before generating or sharing a PDF.`,
        });
      })
      .catch((err: any) => {
        setStatusNotice({ kind: 'error', text: err?.message || 'Unable to load preselected records.' });
      })
      .finally(() => setLoadingResults(false));
  }, [location.state, lang]);

  const runSearch = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (![searchQuery, categoryFilter, hospitalFilter, specialtyFilter, dateFrom, dateTo].some(Boolean)) {
        setStatusNotice({
          kind: 'warning',
          text: lang === 'bn' ? 'অনুগ্রহ করে একটি সার্চ শব্দ বা ফিল্টার নির্বাচন করুন।' : 'Enter a search term or choose a filter to find specific records.',
        });
        return;
      }
      setLoadingResults(true);
      setHasSearched(true);
      setNexaSummary(null);
      setStatusNotice(null);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (categoryFilter) params.set('category', categoryFilter);
        if (hospitalFilter) params.set('hospital', hospitalFilter);
        if (specialtyFilter) params.set('specialty', specialtyFilter);
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        const res = await apiRequest(`/smart-share/search?${params.toString()}`);
        setResults(res.records || []);
        if (res.filter_options) setFilterOptions(res.filter_options);
      } catch (err: any) {
        setStatusNotice({ kind: 'error', text: err?.message || 'Search failed.' });
      } finally {
        setLoadingResults(false);
      }
    },
    [searchQuery, categoryFilter, hospitalFilter, specialtyFilter, dateFrom, dateTo, lang]
  );

  const runNexaAsk = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!nexaQuery.trim()) return;
      setLoadingResults(true);
      setHasSearched(true);
      setStatusNotice(null);
      try {
        const res = await apiRequest('/nexa/chat', {
          method: 'POST',
          body: JSON.stringify({
            message: nexaQuery.trim(),
            current_page: '/patient/smart-share',
            language: lang,
          }),
        });
        setNexaSummary(res.answer || null);
        const shareable: ShareRecord[] = (res.personal_records || []).filter(
          (r: any) => r.source_type !== 'geniffy_memory'
        );
        setResults(shareable);
        if (shareable.length > 0) {
          const map: Record<string, ShareRecord> = {};
          shareable.forEach((r) => {
            map[r.id] = r;
          });
          setSelectedMap(map);
        } else {
          setStatusNotice({
            kind: 'info',
            text: res.answer || 'No matching personal records found.',
          });
        }
      } catch (err: any) {
        setStatusNotice({ kind: 'error', text: err?.message || 'Nexa search failed.' });
      } finally {
        setLoadingResults(false);
      }
    },
    [nexaQuery, lang]
  );

  const selectedRecords = useMemo(() => Object.values(selectedMap), [selectedMap]);

  const groupedSelected = useMemo(() => {
    const g: Record<string, ShareRecord[]> = {};
    for (const r of selectedRecords) {
      if (!g[r.category]) g[r.category] = [];
      g[r.category].push(r);
    }
    return g;
  }, [selectedRecords]);

  const toggleRecord = (rec: ShareRecord) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[rec.id]) delete next[rec.id];
      else next[rec.id] = rec;
      return next;
    });
    setPdfBlob(null);
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
  };

  const selectAllMatching = () => {
    const next = { ...selectedMap };
    results.forEach((r) => {
      next[r.id] = r;
    });
    setSelectedMap(next);
  };

  const clearSelection = () => {
    setSelectedMap({});
    setPdfBlob(null);
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
  };

  const logShareEvent = async (channel: string, outcome: string) => {
    try {
      await apiRequest('/smart-share/log-share-attempt', {
        method: 'POST',
        body: JSON.stringify({
          channel,
          record_count: selectedRecords.length,
          outcome,
        }),
      });
    } catch {
      // non-blocking audit call
    }
  };

  const handleExportPdf = async (): Promise<{ blob: Blob; filename: string } | null> => {
    if (selectedRecords.length === 0) {
      setStatusNotice({ kind: 'warning', text: 'Select at least one medical record first.' });
      return null;
    }
    if (!patientConfirmed) {
      setStatusNotice({
        kind: 'warning',
        text:
          lang === 'bn'
            ? 'PDF তৈরি করার আগে অনুগ্রহ করে নিশ্চিতকরণ বক্সে টিক দিন।'
            : 'Please confirm that you reviewed the selected records before generating the PDF.',
      });
      return null;
    }

    setExporting(true);
    setStatusNotice(null);
    try {
      const token = getAuthToken();
      const res = await fetch(getSmartSharePdfUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          items: selectedRecords.map((r) => ({ category: r.category, record_id: r.record_id })),
          language: lang,
          recipient_name: recipientName.trim() || null,
          recipient_hospital: recipientHospital.trim() || null,
          recipient_email: recipientEmail.trim() || null,
          recipient_note: recipientNote.trim() || null,
          confirmed_by_patient: true,
        }),
      });
      if (!res.ok) {
        let detail = `PDF export failed (${res.status})`;
        try {
          const j = await res.json();
          if (j?.detail) detail = j.detail;
        } catch {
          // ignore
        }
        throw new Error(detail);
      }

      const hdrName = res.headers.get('X-Smart-Share-Filename');
      const nowStamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      const fname = hdrName || `MedLedger_Medical_Summary_${nowStamp}.pdf`;
      const blob = await res.blob();

      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      const url = URL.createObjectURL(blob);
      setPdfBlob(blob);
      setPdfUrl(url);
      setPdfFilename(fname);
      setStatusNotice({
        kind: 'success',
        text:
          lang === 'bn'
            ? `PDF প্রস্তুত (${fname})। নিচে দেখে নিন, তারপর ডাউনলোড, প্রিন্ট বা শেয়ার করুন।`
            : `PDF ready (${fname}). Review it below, then Download, Print, or Share with Doctor.`,
      });
      window.setTimeout(() => previewSectionRef.current?.scrollIntoView?.({ behavior: 'smooth' }), 150);
      return { blob, filename: fname };
    } catch (err: any) {
      setStatusNotice({ kind: 'error', text: err?.message || 'Unable to generate PDF.' });
      return null;
    } finally {
      setExporting(false);
    }
  };

  const triggerDownload = (blob: Blob, fname: string) => {
    const a = document.createElement('a');
    const tempUrl = URL.createObjectURL(blob);
    a.href = tempUrl;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(tempUrl), 10000);
  };

  const handleDownloadPdf = async () => {
    const target = pdfBlob ? { blob: pdfBlob, filename: pdfFilename } : await handleExportPdf();
    if (!target) return;
    triggerDownload(target.blob, target.filename);
    void logShareEvent('download', 'downloaded');
    setStatusNotice({
      kind: 'info',
      text: `Downloaded ${target.filename}. The file is now stored on your device; further handling depends on your device and how you share it.`,
    });
  };

  const handlePrint = () => {
    if (selectedRecords.length === 0) {
      setStatusNotice({ kind: 'warning', text: 'Select at least one record before printing.' });
      return;
    }
    void logShareEvent('print', 'printed');
    window.print();
  };

  const handleShareWithDoctor = async () => {
    const target = pdfBlob ? { blob: pdfBlob, filename: pdfFilename } : await handleExportPdf();
    if (!target) return;

    const pdfFile = new File([target.blob], target.filename, { type: 'application/pdf' });
    const navAny = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    if (typeof navAny.share === 'function' && (!navAny.canShare || navAny.canShare({ files: [pdfFile] }))) {
      try {
        await navAny.share({
          title: 'MedLedger — Patient Medical Summary',
          text: shareMessage,
          files: [pdfFile],
        });
        void logShareEvent('native_share', 'initiated');
        setStatusNotice({
          kind: 'info',
          text: 'Your device share sheet was opened. Please confirm sending inside your chosen app (MedLedger cannot verify external delivery).',
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          void logShareEvent('native_share', 'cancelled');
          setStatusNotice({
            kind: 'warning',
            text:
              lang === 'bn'
                ? 'শেয়ার বাতিল করা হয়েছে — কোনো নথি পাঠানো হয়নি।'
                : 'Sharing was cancelled — no document was sent.',
          });
          return;
        }
        // fall through to reliable fallback
      }
    }

    // Reliable fallback when native file sharing isn't supported by browser/OS
    triggerDownload(target.blob, target.filename);
    setShowFallbackShare(true);
    void logShareEvent('fallback', 'fallback');
    setStatusNotice({
      kind: 'info',
      text: `Direct PDF sharing is not supported in this browser. ${target.filename} has been downloaded — please attach it manually in WhatsApp, Gmail, or your email app.`,
    });
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setStatusNotice({ kind: 'success', text: 'Share message copied to clipboard.' });
    } catch {
      setStatusNotice({ kind: 'warning', text: 'Copy failed — please select and copy the message text manually.' });
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipientEmail)}&su=${encodeURIComponent('MedLedger — Patient Medical Summary')}&body=${encodeURIComponent(shareMessage)}`;

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header (hidden on print) */}
        <div className="no-print relative overflow-hidden rounded-3xl border border-[#2F4F3E]/15 bg-gradient-to-r from-[#2F4F3E] via-[#3B624D] to-[#284435] p-6 text-[#FAF8F3] shadow-elevated">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FBE6D4]/20 px-3 py-1 text-[11px] font-bold text-[#FBE6D4]">
                <Share2 className="h-3.5 w-3.5" />
                <span>Your Medical History. The Right Details. Shared Securely.</span>
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                MedLedger Smart Share
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-[#DCE7DB] sm:text-sm">
                Find the exact medical records you want to share, generate a customised PDF, and share it with any doctor — no MedLedger account, QR scan, or login required for the receiving doctor.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs backdrop-blur">
              <div className="text-[#DCE7DB]">Selected Records</div>
              <div className="text-2xl font-extrabold text-[#FBE6D4]">{selectedRecords.length}</div>
            </div>
          </div>
        </div>

        {/* Status / Honest Feedback Notice */}
        {statusNotice && (
          <div
            role="status"
            className={`no-print flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              statusNotice.kind === 'error'
                ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
                : statusNotice.kind === 'warning'
                  ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                  : statusNotice.kind === 'success'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-[#B9CEB8] bg-[#EBF1EA] text-[#2F4F3E] dark:border-[#3B624D] dark:bg-[#193025] dark:text-[#DCE7DB]'
            }`}
          >
            <span>{statusNotice.text}</span>
            <button type="button" onClick={() => setStatusNotice(null)} aria-label="Dismiss notice">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Option A (Search) & Option B (Ask Nexa AI) */}
        <div className="no-print rounded-3xl border border-[#2F4F3E]/12 bg-[#FAF8F3] p-5 shadow-soft dark:border-[#C6D8C5]/15 dark:bg-[#14221B]">
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                mode === 'search'
                  ? 'bg-[#2F4F3E] text-[#FAF8F3]'
                  : 'border border-[#2F4F3E]/15 bg-white text-[#2F4F3E] hover:bg-[#EBF1EA] dark:bg-[#1C3327] dark:text-[#DCE7DB]'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search My Medical History</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('nexa')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                mode === 'nexa'
                  ? 'bg-[#2F4F3E] text-[#FAF8F3]'
                  : 'border border-[#2F4F3E]/15 bg-white text-[#2F4F3E] hover:bg-[#EBF1EA] dark:bg-[#1C3327] dark:text-[#DCE7DB]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#C27848]" />
              <span>Ask Nexa AI</span>
            </button>
          </div>

          {mode === 'search' ? (
            <form onSubmit={runSearch} className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your medical history, reports, conditions or investigations..."
                  className="input-field flex-1"
                />
                <button type="submit" disabled={loadingResults} className="ml-btn-moss px-5 py-2.5 text-xs">
                  {loadingResults ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  <span>Find Records</span>
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-field text-xs">
                  <option value="">All Categories</option>
                  {filterOptions.categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)} className="input-field text-xs">
                  <option value="">Any Specialty</option>
                  {filterOptions.specialties.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select value={hospitalFilter} onChange={(e) => setHospitalFilter(e.target.value)} className="input-field text-xs">
                  <option value="">Any Hospital / Lab</option>
                  {filterOptions.hospitals.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field text-xs" aria-label="From date" />
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field text-xs" aria-label="To date" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5F7365]">
                <Filter className="h-3 w-3" />
                <span>Try:</span>
                {['Knee pain history', 'CBC report', 'Kidney function test', 'CT scan', 'Allergies', 'All blood reports'].map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setSearchQuery(ex)}
                    className="rounded-full border border-[#2F4F3E]/15 bg-white px-2.5 py-0.5 font-medium text-[#2F4F3E] hover:bg-[#EBF1EA] dark:bg-[#1C3327] dark:text-[#DCE7DB]"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </form>
          ) : (
            <form onSubmit={runNexaAsk} className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={nexaQuery}
                  onChange={(e) => setNexaQuery(e.target.value)}
                  placeholder="Tell Nexa which medical history you want to share..."
                  className="input-field flex-1"
                />
                <button type="submit" disabled={loadingResults} className="ml-btn-moss px-5 py-2.5 text-xs">
                  {loadingResults ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>Ask Nexa</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  'Find my previous knee pain history.',
                  'Find my kidney function test reports.',
                  'Compare my last two CBC reports.',
                  'Prepare my previous fever-related medical history.',
                ].map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setNexaQuery(ex)}
                    className="rounded-full border border-[#E6B88F]/70 bg-[#FDF5EE] px-2.5 py-0.5 font-medium text-[#8E4B23] hover:bg-[#FBE6D4] dark:bg-[#3A271B] dark:text-[#F5CCA8]"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              {nexaSummary && (
                <div className="rounded-xl border border-[#B9CEB8] bg-white p-3 text-xs whitespace-pre-line text-[#233329] dark:border-[#3B624D] dark:bg-[#1C3327] dark:text-[#EFF4EE]">
                  {nexaSummary.replace(/\*\*/g, '')}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Matching Records + Selection Controls */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Matching Search Results */}
          <div className="no-print space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">
                Matching Records {hasSearched ? `(${results.length})` : ''}
              </h2>
              {results.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <button type="button" onClick={selectAllMatching} className="font-semibold text-[#2F4F3E] hover:underline dark:text-[#F5CCA8]">
                    Select all matching
                  </button>
                  <button type="button" onClick={clearSelection} className="text-[#5F7365] hover:underline">
                    Clear selected
                  </button>
                </div>
              )}
            </div>

            {!hasSearched ? (
              <div className="rounded-2xl border border-dashed border-[#2F4F3E]/20 bg-[#FAF8F3]/70 p-8 text-center text-xs text-[#5F7365] dark:border-[#C6D8C5]/20 dark:bg-[#14221B]">
                <Search className="mx-auto mb-2 h-6 w-6 opacity-60" />
                <p>No records are shown by default to keep sharing focused.</p>
                <p className="mt-1">Search above or ask Nexa AI to locate the exact history you want to share.</p>
              </div>
            ) : loadingResults ? (
              <div className="rounded-2xl border border-[#2F4F3E]/12 bg-white p-8 text-center text-xs text-[#5F7365]">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#2F4F3E]" />
                Searching your authorized MedLedger records...
              </div>
            ) : results.length === 0 ? (
              <div className="rounded-2xl border border-[#2F4F3E]/12 bg-white p-6 text-center text-xs text-[#5F7365] dark:bg-[#14221B]">
                No matching records found for that query. Try a different term or filter.
              </div>
            ) : (
              <div className="space-y-2.5">
                {results.map((rec) => {
                  const isSel = Boolean(selectedMap[rec.id]);
                  return (
                    <label
                      key={rec.id}
                      className={`block cursor-pointer rounded-2xl border p-4 text-xs transition ${
                        isSel
                          ? 'border-[#2F4F3E] bg-[#EBF1EA]/80 shadow-sm dark:border-[#F5CCA8] dark:bg-[#1D3528]'
                          : 'border-[#2F4F3E]/12 bg-white hover:border-[#3B624D]/40 dark:border-[#C6D8C5]/15 dark:bg-[#16261E]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => toggleRecord(rec)}
                          className="mt-0.5 h-4 w-4 rounded accent-[#2F4F3E]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#1F2D25] dark:text-white">{rec.title}</span>
                            <span className="rounded bg-[#EBF1EA] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#2F4F3E] dark:bg-[#264234] dark:text-[#DCE7DB]">
                              {rec.category}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5F7365] dark:text-[#A6BFA7]">
                            {rec.date || 'Date unrecorded'}
                            {rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                            {rec.doctor_name ? ` • ${rec.doctor_name}` : ''}
                          </div>
                          <p className="text-[11px] text-[#3D4F43] dark:text-[#D9E5D8]">{rec.summary}</p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${BADGE_CLASS[rec.verification_code] || BADGE_CLASS.patient_reported}`}>
                              {rec.verification_label}
                            </span>
                            {rec.is_synthetic_demo && (
                              <span className="rounded-full border border-[#E6B88F]/70 bg-[#FDF5EE] px-2 py-0.5 text-[9px] font-semibold text-[#8E4B23]">
                                Synthetic demo data
                              </span>
                            )}
                            {rec.document_name && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#2F4F3E] dark:text-[#F5CCA8]">
                                <FileText className="h-3 w-3" /> {rec.document_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Selected Summary + Recipient + Export/Share Controls */}
          <div className="space-y-4 lg:col-span-5">
            {/* Printable Clean Medical Summary Area */}
            <div className="smart-share-print-area rounded-3xl border border-[#2F4F3E]/15 bg-white p-5 shadow-soft dark:border-[#C6D8C5]/15 dark:bg-[#16261E]">
              <div className="border-b border-[#2F4F3E]/12 pb-3">
                <div className="text-base font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">
                  MedLedger — Patient Medical Summary
                </div>
                <div className="mt-0.5 text-[11px] text-[#5F7365] dark:text-[#A6BFA7]">
                  Patient: <strong>{user?.full_name}</strong> • Selected: <strong>{selectedRecords.length}</strong> record(s)
                </div>
                {recipientName && (
                  <div className="mt-0.5 text-[11px] text-[#2F4F3E] dark:text-[#DCE7DB]">
                    Prepared for: {recipientName} {recipientHospital ? `(${recipientHospital})` : ''}
                  </div>
                )}
              </div>

              {selectedRecords.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#5F7365]">
                  Select matching records on the left to build your customised summary PDF.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {Object.entries(groupedSelected).map(([cat, list]) => (
                    <div key={cat} className="space-y-1.5">
                      <div className="rounded-lg bg-[#EBF1EA] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#2F4F3E] dark:bg-[#244132] dark:text-[#DCE7DB]">
                        {CATEGORY_TITLES[cat]?.[lang] || cat}
                      </div>
                      {list.map((rec) => (
                        <div key={rec.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#2F4F3E]/10 bg-[#FAF8F3]/60 p-2.5 text-[11px] dark:border-[#C6D8C5]/10 dark:bg-[#14221B]">
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-[#1F2D25] dark:text-white">{rec.title}</div>
                            <div className="text-[10px] text-[#5F7365]">
                              {rec.date}{rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                            </div>
                            {rec.parameters && rec.parameters.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {rec.parameters.map((p, i) => (
                                  <span key={i} className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#2F4F3E] border border-[#2F4F3E]/10 dark:bg-[#1E3629] dark:text-[#EFF4EE]">
                                    {p.parameter_name}: <strong>{p.result_value}</strong> {p.unit || ''}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleRecord(rec)}
                            aria-label={`Remove ${rec.title}`}
                            className="no-print rounded p-1 text-[#7B8B80] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                  <p className="pt-2 text-[9px] text-[#6B7E70]">
                    AI-assisted summaries and exported records reflect stored entries at export time and are not medical diagnoses.
                  </p>
                </div>
              )}
            </div>

            {/* Optional Recipient Fields & Confirmation (hidden on print) */}
            <div className="no-print space-y-3 rounded-3xl border border-[#2F4F3E]/12 bg-[#FAF8F3] p-5 dark:border-[#C6D8C5]/15 dark:bg-[#14221B]">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#2F4F3E] dark:text-[#FBE6D4]">
                <ShieldCheck className="h-4 w-4 text-[#3B624D]" />
                <span>Optional Recipient Details</span>
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Doctor's name (optional)"
                  className="input-field text-xs"
                />
                <input
                  value={recipientHospital}
                  onChange={(e) => setRecipientHospital(e.target.value)}
                  placeholder="Hospital / clinic (optional)"
                  className="input-field text-xs"
                />
              </div>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="Recipient email (optional)"
                className="input-field text-xs"
              />
              <textarea
                rows={2}
                value={recipientNote}
                onChange={(e) => setRecipientNote(e.target.value)}
                placeholder="Optional note to include inside the PDF..."
                className="input-field text-xs"
              />
              <textarea
                rows={2}
                value={shareMessage}
                onChange={(e) => setShareMessage(e.target.value)}
                aria-label="Share message"
                className="input-field text-xs"
              />

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#2F4F3E]/15 bg-white p-2.5 text-[11px] text-[#2F4F3E] dark:bg-[#1C3327] dark:text-[#DCE7DB]">
                <input
                  type="checkbox"
                  checked={patientConfirmed}
                  onChange={(e) => setPatientConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#2F4F3E]"
                />
                <span>
                  I reviewed the <strong>{selectedRecords.length}</strong> selected record(s) and confirm I want to generate this medical summary PDF.
                </span>
              </label>

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void handleExportPdf()}
                  disabled={exporting || selectedRecords.length === 0}
                  className="ml-btn-moss py-2.5 text-xs disabled:opacity-40"
                >
                  {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                  <span>Export as PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareWithDoctor()}
                  disabled={exporting || selectedRecords.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#98644A] px-4 py-2.5 text-xs font-bold text-[#FAF8F3] shadow-sm transition hover:bg-[#82533D] disabled:opacity-40"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Share with Doctor</span>
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={selectedRecords.length === 0}
                  className="ml-btn-cream py-2 text-xs disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={selectedRecords.length === 0}
                  className="ml-btn-cream py-2 text-xs disabled:opacity-40"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
              </div>

              {/* Reliable Fallback Sharing Panel (WhatsApp / Gmail / Copy) */}
              {(showFallbackShare || pdfBlob) && (
                <div className="space-y-2 rounded-2xl border border-[#E6B88F]/70 bg-[#FDF5EE] p-3 text-[11px] text-[#6B4229] dark:bg-[#2C2017] dark:text-[#F5CCA8]">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Manual sharing options (attach downloaded PDF)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => void handleCopyMessage()} className="inline-flex items-center gap-1 rounded-lg border border-[#D8A880] bg-white px-2.5 py-1 text-[10px] font-bold text-[#6B4229]">
                      <Copy className="h-3 w-3" /> Copy Message
                    </button>
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-900">
                      <MessageCircle className="h-3 w-3" /> WhatsApp Draft <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <a href={gmailUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-900">
                      <Mail className="h-3 w-3" /> Gmail Draft <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                  <p className="text-[10px] opacity-85">
                    MedLedger does not send messages automatically. Please attach <strong>{pdfFilename}</strong> inside your chosen app.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Inline PDF Preview */}
        {pdfUrl && (
          <div ref={previewSectionRef} className="no-print overflow-hidden rounded-3xl border border-[#2F4F3E]/15 bg-white shadow-soft dark:border-[#C6D8C5]/15 dark:bg-[#16261E]">
            <div className="flex items-center justify-between border-b border-[#2F4F3E]/10 px-5 py-3">
              <div className="text-sm font-bold text-[#2F4F3E] dark:text-[#FBE6D4]">
                Generated PDF Preview — {pdfFilename}
              </div>
              <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="ml-btn-cream px-3 py-1.5 text-xs">
                <ExternalLink className="h-3.5 w-3.5" /> Open Full Tab
              </a>
            </div>
            <iframe src={pdfUrl} title="Generated Medical Summary PDF" className="h-[520px] w-full bg-slate-100" />
          </div>
        )}
      </div>
    </AppShell>
  );
};
