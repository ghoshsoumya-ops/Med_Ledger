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
  doctor_verified: 'bg-[#EEF1EA] text-[#2F4A3A] border-[#A4B297] dark:bg-[#1D3025]/60 dark:text-[#D8C8B4]',
  original_document: 'bg-[#DCE2D6] text-[#2F4A3A] border-[#A4B297] dark:bg-[#1D3025] dark:text-[#DCE2D6]',
  ai_extracted_unverified: 'bg-[#EDE5D8] text-[#494035] border-[#9B8D7A] dark:bg-[#332C24]/60 dark:text-[#D8C8B4]',
  patient_reported: 'bg-[#EDE5D8] text-[#494035] border-[#D2C7B8] dark:bg-[#1D3025] dark:text-[#D8C8B4]',
  geniffy_memory_only: 'bg-[#EDE5D8] text-[#494035] border-[#D8C8B4] dark:bg-[#332C24] dark:text-[#D8C8B4]',
};

export const SmartSharePage: React.FC = () => {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const isBn = i18n.language === 'bn';
  const lang: 'en' | 'bn' = isBn ? 'bn' : 'en';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  const getCatSurface = (cat: string) => {
    const key = String(cat || '').toLowerCase();
    if (key === 'medicine') return 'ml-cat-medicine';
    if (key === 'allergy') return 'ml-cat-allergy';
    if (key === 'investigation') return 'ml-cat-investigation';
    if (key === 'visit' || key === 'diagnosis' || key === 'document') return 'ml-cat-consultation';
    return 'ml-cat-followup';
  };

  const getCatShortLabel = (cat: string) => {
    if (!isBn) return cat;
    const map: Record<string, string> = {
      visit: 'ভিজিট',
      diagnosis: 'রোগ নির্ণয়',
      investigation: 'পরীক্ষা-নিরীক্ষা',
      medicine: 'ওষুধ',
      allergy: 'অ্যালার্জি',
      outcome: 'ফলাফল',
      followup: 'ফলো-আপ',
      document: 'নথি',
    };
    return map[cat] || cat;
  };

  const getVerificationLabel = (rec: ShareRecord) => {
    if (!isBn) return rec.verification_label;
    const map: Record<string, string> = {
      doctor_verified: 'চিকিৎসক কর্তৃক যাচাইকৃত',
      original_document: 'মূল নথি',
      ai_extracted_unverified: 'AI উদ্ধৃত (অযাচাইকৃত)',
      patient_reported: 'রোগী কর্তৃক নথিভুক্ত',
      geniffy_memory_only: 'শুধুমাত্র Geniffy স্মৃতি',
    };
    return map[rec.verification_code] || rec.verification_label;
  };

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
              ? `Nexa ${recs.length}টি প্রাসঙ্গিক রেকর্ড নির্বাচন করেছে। PDF তৈরির আগে যাচাই করে নিন।`
              : `Nexa preselected ${recs.length} matching record(s). Please review before generating or sharing a PDF.`,
        });
      })
      .catch((err: any) => {
        setStatusNotice({
          kind: 'error',
          text: err?.message || tr('Unable to load preselected records.', 'পূর্বনির্বাচিত নথি লোড করা যায়নি।'),
        });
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
        setStatusNotice({ kind: 'error', text: err?.message || tr('Search failed.', 'অনুসন্ধান ব্যর্থ হয়েছে।') });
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
            text: res.answer || tr('No matching personal records found.', 'কোনো মিলযুক্ত ব্যক্তিগত নথি পাওয়া যায়নি।'),
          });
        }
      } catch (err: any) {
        setStatusNotice({ kind: 'error', text: err?.message || tr('Nexa search failed.', 'Nexa অনুসন্ধান ব্যর্থ হয়েছে।') });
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
      setStatusNotice({
        kind: 'warning',
        text: tr('Select at least one medical record first.', 'প্রথমে অন্তত একটি চিকিৎসা নথি নির্বাচন করুন।'),
      });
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
        let detail = tr(`PDF export failed (${res.status})`, `PDF তৈরি ব্যর্থ হয়েছে (${res.status})`);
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
      setStatusNotice({ kind: 'error', text: err?.message || tr('Unable to generate PDF.', 'PDF তৈরি করা যায়নি।') });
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
      text: tr(
        `Downloaded ${target.filename}. The file is now stored on your device; further handling depends on your device and how you share it.`,
        `${target.filename} ডাউনলোড হয়েছে। ফাইলটি এখন আপনার ডিভাইসে সংরক্ষিত আছে; পরবর্তী ব্যবহার ও শেয়ার করা আপনার ডিভাইসের ওপর নির্ভর করবে।`
      ),
    });
  };

  const handlePrint = () => {
    if (selectedRecords.length === 0) {
      setStatusNotice({
        kind: 'warning',
        text: tr('Select at least one record before printing.', 'প্রিন্ট করার আগে অন্তত একটি নথি নির্বাচন করুন।'),
      });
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
          title: tr('MedLedger — Patient Medical Summary', 'MedLedger — রোগীর চিকিৎসা সারসংক্ষেপ'),
          text: shareMessage,
          files: [pdfFile],
        });
        void logShareEvent('native_share', 'initiated');
        setStatusNotice({
          kind: 'info',
          text: tr(
            'Your device share sheet was opened. Please confirm sending inside your chosen app (MedLedger cannot verify external delivery).',
            'আপনার ডিভাইসের শেয়ার অপশন খোলা হয়েছে। অনুগ্রহ করে নির্বাচিত অ্যাপের ভেতর থেকে পাঠানো নিশ্চিত করুন (MedLedger বাইরের ডেলিভারি যাচাই করতে পারে না)।'
          ),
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
      text: tr(
        `Direct PDF sharing is not supported in this browser. ${target.filename} has been downloaded — please attach it manually in WhatsApp, Gmail, or your email app.`,
        `এই ব্রাউজারে সরাসরি PDF শেয়ার সমর্থিত নয়। ${target.filename} ডাউনলোড করা হয়েছে — অনুগ্রহ করে WhatsApp, Gmail বা আপনার ইমেইল অ্যাপে নিজে ফাইলটি সংযুক্ত করুন।`
      ),
    });
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setStatusNotice({ kind: 'success', text: tr('Share message copied to clipboard.', 'শেয়ার বার্তা ক্লিপবোর্ডে কপি করা হয়েছে।') });
    } catch {
      setStatusNotice({
        kind: 'warning',
        text: tr(
          'Copy failed — please select and copy the message text manually.',
          'কপি ব্যর্থ হয়েছে — অনুগ্রহ করে বার্তাটি নিজে সিলেক্ট করে কপি করুন।'
        ),
      });
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipientEmail)}&su=${encodeURIComponent(tr('MedLedger — Patient Medical Summary', 'MedLedger — রোগীর চিকিৎসা সারসংক্ষেপ'))}&body=${encodeURIComponent(shareMessage)}`;

  const searchExamples = [
    { q: 'Knee pain history', bn: 'হাঁটু ব্যথার ইতিহাস' },
    { q: 'CBC report', bn: 'CBC রিপোর্ট' },
    { q: 'Kidney function test', bn: 'কিডনি ফাংশন টেস্ট' },
    { q: 'CT scan', bn: 'CT স্ক্যান' },
    { q: 'Allergies', bn: 'অ্যালার্জি' },
    { q: 'All blood reports', bn: 'সব রক্তের রিপোর্ট' },
  ];

  const nexaExamples = [
    { q: 'Find my previous knee pain history.', bn: 'আমার আগের হাঁটু ব্যথার ইতিহাস খুঁজুন।' },
    { q: 'Find my kidney function test reports.', bn: 'আমার কিডনি ফাংশন টেস্টের রিপোর্ট খুঁজুন।' },
    { q: 'Compare my last two CBC reports.', bn: 'আমার শেষ দুটি CBC রিপোর্ট তুলনা করুন।' },
    { q: 'Prepare my previous fever-related medical history.', bn: 'আমার আগের জ্বর সংক্রান্ত চিকিৎসা ইতিহাস প্রস্তুত করুন।' },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header (hidden on print) */}
        <div className="no-print relative overflow-hidden rounded-3xl border border-[#D6B878]/40 bg-gradient-to-r from-[#1D3025] via-[#2F4A3A] to-[#414D2F] p-6 text-[#F5EFE4] shadow-elevated">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#D6B878]/25 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D6B878]/40 bg-[#D6B878]/20 px-3 py-1 text-[11px] font-bold text-[#D6B878]">
                <Share2 className="h-3.5 w-3.5" />
                <span>
                  {tr(
                    'Your Medical History. The Right Details. Shared Securely.',
                    'আপনার চিকিৎসা ইতিহাস। সঠিক তথ্য। নিরাপদে শেয়ার করুন।'
                  )}
                </span>
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {tr('MedLedger Smart Share', 'MedLedger স্মার্ট শেয়ার')}
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-[#DCE2D6] sm:text-sm">
                {tr(
                  'Find the exact medical records you want to share, generate a customised PDF, and share it with any doctor — no MedLedger account, QR scan, or login required for the receiving doctor.',
                  'আপনি যে নির্দিষ্ট চিকিৎসা নথিগুলো শেয়ার করতে চান তা খুঁজুন, কাস্টমাইজড PDF তৈরি করুন এবং যেকোনো চিকিৎসকের সাথে শেয়ার করুন — প্রাপক চিকিৎসকের কোনো MedLedger অ্যাকাউন্ট, QR স্ক্যান বা লগইনের প্রয়োজন নেই।'
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-[#D6B878]/35 bg-white/10 px-4 py-2.5 text-xs backdrop-blur">
              <div className="text-[#DCE2D6]">{tr('Selected Records', 'নির্বাচিত নথি')}</div>
              <div className="text-2xl font-extrabold text-[#D6B878]">{selectedRecords.length}</div>
            </div>
          </div>
        </div>

        {/* Status / Honest Feedback Notice */}
        {statusNotice && (
          <div
            role="status"
            className={`no-print flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              statusNotice.kind === 'error'
                ? 'ml-cat-allergy border-[#B87962]/55 text-[#5E3528] dark:text-[#E7C6B9]'
                : statusNotice.kind === 'warning'
                  ? 'ml-cat-investigation border-[#B89555]/55 text-[#5C4B2D] dark:text-[#E7D3A3]'
                  : statusNotice.kind === 'success'
                    ? 'ml-cat-medicine border-[#566A42]/50 text-[#2F4A3A] dark:text-[#F5EFE4]'
                    : 'ml-cat-consultation border-[#2F4A3A]/30 text-[#2F4A3A] dark:text-[#DCE2D6]'
            }`}
          >
            <span>{statusNotice.text}</span>
            <button type="button" onClick={() => setStatusNotice(null)} aria-label={tr('Dismiss notice', 'বিজ্ঞপ্তি বন্ধ করুন')}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Option A (Search) & Option B (Ask Nexa AI) */}
        <div className="no-print ml-cat-share rounded-3xl border p-5 shadow-soft">
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                mode === 'search'
                  ? 'bg-[#2F4A3A] text-[#F5EFE4] ring-1 ring-[#D6B878]/50'
                  : 'border border-[#2F4A3A]/15 bg-[#F5EFE4] text-[#2F4A3A] hover:bg-[#DCE2D6] dark:bg-[#1D3025] dark:text-[#DCE2D6]'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>{tr('Search My Medical History', 'আমার চিকিৎসা ইতিহাস খুঁজুন')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('nexa')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                mode === 'nexa'
                  ? 'bg-[#2F4A3A] text-[#F5EFE4] ring-1 ring-[#D6B878]/50'
                  : 'border border-[#2F4A3A]/15 bg-[#F5EFE4] text-[#2F4A3A] hover:bg-[#DCE2D6] dark:bg-[#1D3025] dark:text-[#DCE2D6]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#B89555]" />
              <span>{tr('Ask Nexa AI', 'Nexa AI-কে জিজ্ঞাসা করুন')}</span>
            </button>
          </div>

          {mode === 'search' ? (
            <form onSubmit={runSearch} className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr(
                    'Search your medical history, reports, conditions or investigations...',
                    'আপনার চিকিৎসা ইতিহাস, রিপোর্ট, রোগ বা পরীক্ষা-নিরীক্ষা খুঁজুন...'
                  )}
                  className="input-field flex-1"
                />
                <button type="submit" disabled={loadingResults} className="ml-btn-moss px-5 py-2.5 text-xs">
                  {loadingResults ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  <span>{tr('Find Records', 'নথি খুঁজুন')}</span>
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-field text-xs">
                  <option value="">{tr('All Categories', 'সব বিভাগ')}</option>
                  {filterOptions.categories.map((c) => (
                    <option key={c} value={c}>{getCatShortLabel(c)}</option>
                  ))}
                </select>
                <select value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)} className="input-field text-xs">
                  <option value="">{tr('Any Specialty', 'যেকোনো স্পেশালিটি')}</option>
                  {filterOptions.specialties.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select value={hospitalFilter} onChange={(e) => setHospitalFilter(e.target.value)} className="input-field text-xs">
                  <option value="">{tr('Any Hospital / Lab', 'যেকোনো হাসপাতাল / ল্যাব')}</option>
                  {filterOptions.hospitals.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field text-xs" aria-label={tr('From date', 'শুরুর তারিখ')} />
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field text-xs" aria-label={tr('To date', 'শেষ তারিখ')} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#414D2F] dark:text-[#D8C8B4]">
                <Filter className="h-3 w-3" />
                <span>{tr('Try:', 'চেষ্টা করুন:')}</span>
                {searchExamples.map((ex) => (
                  <button
                    key={ex.q}
                    type="button"
                    onClick={() => setSearchQuery(ex.q)}
                    className="rounded-full border border-[#B89555]/45 bg-[#F5EFE4] px-2.5 py-0.5 font-medium text-[#2F4A3A] hover:bg-[#DCE2D6] dark:bg-[#1D3025] dark:text-[#D8C8B4]"
                  >
                    {isBn ? ex.bn : ex.q}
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
                  placeholder={tr(
                    'Tell Nexa which medical history you want to share...',
                    'আপনি কোন চিকিৎসা ইতিহাস শেয়ার করতে চান তা Nexa-কে বলুন...'
                  )}
                  className="input-field flex-1"
                />
                <button type="submit" disabled={loadingResults} className="ml-btn-moss px-5 py-2.5 text-xs">
                  {loadingResults ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>{tr('Ask Nexa', 'Nexa-কে জিজ্ঞাসা করুন')}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {nexaExamples.map((ex) => (
                  <button
                    key={ex.q}
                    type="button"
                    onClick={() => setNexaQuery(ex.q)}
                    className="rounded-full border border-[#B89555]/60 bg-[#F5EFE4] px-2.5 py-0.5 font-medium text-[#414D2F] hover:bg-[#D6B878]/35 dark:bg-[#332C24] dark:text-[#D6B878]"
                  >
                    {isBn ? ex.bn : ex.q}
                  </button>
                ))}
              </div>
              {nexaSummary && (
                <div className="rounded-xl border border-[#B89555]/45 bg-[#F5EFE4] p-3 text-xs whitespace-pre-line text-[#21362A] dark:border-[#4B6756] dark:bg-[#1D3025] dark:text-[#EDE5D8]">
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
              <h2 className="text-sm font-extrabold text-[#2F4A3A] dark:text-[#D6B878]">
                {tr('Matching Records', 'মিলে যাওয়া নথিসমূহ')} {hasSearched ? `(${results.length})` : ''}
              </h2>
              {results.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <button type="button" onClick={selectAllMatching} className="font-semibold text-[#2F4A3A] hover:underline dark:text-[#D6B878]">
                    {tr('Select all matching', 'সব মিলযুক্ত নির্বাচন করুন')}
                  </button>
                  <button type="button" onClick={clearSelection} className="text-[#625749] hover:underline dark:text-[#C5B39C]">
                    {tr('Clear selected', 'নির্বাচন মুছুন')}
                  </button>
                </div>
              )}
            </div>

            {!hasSearched ? (
              <div className="ml-cat-investigation rounded-2xl border border-dashed border-[#B89555]/50 p-8 text-center text-xs text-[#5C4B2D] dark:text-[#D8C8B4]">
                <Search className="mx-auto mb-2 h-6 w-6 text-[#B89555]" />
                <p>{tr('No records are shown by default to keep sharing focused.', 'শেয়ারিং সুনির্দিষ্ট রাখতে ডিফল্টভাবে কোনো নথি দেখানো হয় না।')}</p>
                <p className="mt-1">{tr('Search above or ask Nexa AI to locate the exact history you want to share.', 'আপনি যে নির্দিষ্ট ইতিহাস শেয়ার করতে চান তা খুঁজে পেতে উপরে অনুসন্ধান করুন বা Nexa AI-কে জিজ্ঞাসা করুন।')}</p>
              </div>
            ) : loadingResults ? (
              <div className="rounded-2xl border border-[#B89555]/30 bg-[#F5EFE4] p-8 text-center text-xs text-[#625749]">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#2F4A3A]" />
                {tr('Searching your authorized MedLedger records...', 'আপনার অনুমোদিত MedLedger নথি অনুসন্ধান করা হচ্ছে...')}
              </div>
            ) : results.length === 0 ? (
              <div className="rounded-2xl border border-[#B89555]/30 bg-[#F5EFE4] p-6 text-center text-xs text-[#625749] dark:bg-[#111D16] dark:text-[#D8C8B4]">
                {tr(
                  'No matching records found for that query. Try a different term or filter.',
                  'এই অনুসন্ধানের জন্য কোনো মিলযুক্ত নথি পাওয়া যায়নি। অন্য শব্দ বা ফিল্টার চেষ্টা করুন।'
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {results.map((rec) => {
                  const isSel = Boolean(selectedMap[rec.id]);
                  return (
                    <label
                      key={rec.id}
                      className={`block cursor-pointer rounded-2xl border p-4 text-xs transition ${getCatSurface(rec.category)} ${
                        isSel
                          ? 'ring-2 ring-[#B89555] shadow-md'
                          : 'hover:ring-1 hover:ring-[#566A42]/50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => toggleRecord(rec)}
                          className="mt-0.5 h-4 w-4 rounded accent-[#2F4A3A]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#2F4A3A] dark:text-white">{rec.title}</span>
                            <span className="rounded bg-[#2F4A3A] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#F5EFE4] dark:bg-[#566A42]">
                              {getCatShortLabel(rec.category)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5C4B2D] dark:text-[#D8C8B4]">
                            {rec.date || tr('Date unrecorded', 'তারিখ নথিভুক্ত নয়')}
                            {rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                            {rec.doctor_name ? ` • ${rec.doctor_name}` : ''}
                          </div>
                          <p className="text-[11px] text-[#414D2F] dark:text-[#DCE2D6]">{rec.summary}</p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${BADGE_CLASS[rec.verification_code] || BADGE_CLASS.patient_reported}`}>
                              {getVerificationLabel(rec)}
                            </span>
                            {rec.is_synthetic_demo && (
                              <span className="rounded-full border border-[#B89555]/70 bg-[#F5EFE4] px-2 py-0.5 text-[9px] font-semibold text-[#5C4B2D]">
                                {tr('Synthetic demo data', 'নমুনা ডেমো তথ্য')}
                              </span>
                            )}
                            {rec.document_name && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#2F4A3A] dark:text-[#D6B878]">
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
            <div className="smart-share-print-area rounded-3xl border border-[#B89555]/40 bg-[#F5EFE4]/95 p-5 shadow-soft dark:border-[#D6B878]/25 dark:bg-[#16251C]">
              <div className="border-b border-[#B89555]/30 pb-3">
                <div className="text-base font-extrabold text-[#2F4A3A] dark:text-[#D6B878]">
                  {tr('MedLedger — Patient Medical Summary', 'MedLedger — রোগীর চিকিৎসা সারসংক্ষেপ')}
                </div>
                <div className="mt-0.5 text-[11px] text-[#625749] dark:text-[#D8C8B4]">
                  {tr('Patient:', 'রোগী:')} <strong>{user?.full_name}</strong> • {tr('Selected:', 'নির্বাচিত:')} <strong>{selectedRecords.length}</strong> {tr('record(s)', 'টি নথি')}
                </div>
                {recipientName && (
                  <div className="mt-0.5 text-[11px] text-[#2F4A3A] dark:text-[#DCE2D6]">
                    {tr('Prepared for:', 'প্রাপক:')} {recipientName} {recipientHospital ? `(${recipientHospital})` : ''}
                  </div>
                )}
              </div>

              {selectedRecords.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#625749] dark:text-[#D8C8B4]">
                  {tr(
                    'Select matching records on the left to build your customised summary PDF.',
                    'কাস্টমাইজড সারসংক্ষেপ PDF তৈরি করতে বাম দিক থেকে মিলযুক্ত নথি নির্বাচন করুন।'
                  )}
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {Object.entries(groupedSelected).map(([cat, list]) => (
                    <div key={cat} className="space-y-1.5">
                      <div className="rounded-lg bg-[#2F4A3A]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#2F4A3A] dark:bg-[#253C2E] dark:text-[#D6B878]">
                        {CATEGORY_TITLES[cat]?.[lang] || cat}
                      </div>
                      {list.map((rec) => (
                        <div key={rec.id} className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-[11px] ${getCatSurface(rec.category)}`}>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-[#2F4A3A] dark:text-white">{rec.title}</div>
                            <div className="text-[10px] text-[#5C4B2D] dark:text-[#D8C8B4]">
                              {rec.date}{rec.hospital_or_lab ? ` • ${rec.hospital_or_lab}` : ''}
                            </div>
                            {rec.parameters && rec.parameters.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {rec.parameters.map((p, i) => (
                                  <span key={i} className="rounded border border-[#B89555]/30 bg-white/90 px-1.5 py-0.5 text-[10px] text-[#2F4A3A] dark:bg-[#1D3025] dark:text-[#EDE5D8]">
                                    {p.parameter_name}: <strong>{p.result_value}</strong> {p.unit || ''}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleRecord(rec)}
                            aria-label={tr(`Remove ${rec.title}`, `${rec.title} সরান`)}
                            className="no-print rounded p-1 text-[#5E3528] hover:bg-[#E2D4C2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                  <p className="pt-2 text-[9px] text-[#566A42] dark:text-[#C5B39C]">
                    {tr(
                      'AI-assisted summaries and exported records reflect stored entries at export time and are not medical diagnoses.',
                      'AI-সহায়তায় তৈরি সারসংক্ষেপ ও এক্সপোর্ট করা নথিগুলো এক্সপোর্টের সময়ের সংরক্ষিত তথ্য প্রতিফলিত করে এবং এগুলো চিকিৎসকীয় রোগ নির্ণয় নয়।'
                    )}
                  </p>
                </div>
              )}
            </div>

            {/* Optional Recipient Fields & Confirmation (hidden on print) */}
            <div className="no-print ml-cat-followup space-y-3 rounded-3xl border p-5">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#2F4A3A] dark:text-[#D6B878]">
                <ShieldCheck className="h-4 w-4 text-[#566A42]" />
                <span>{tr('Optional Recipient Details', 'ঐচ্ছিক প্রাপকের বিবরণ')}</span>
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder={tr("Doctor's name (optional)", 'চিকিৎসকের নাম (ঐচ্ছিক)')}
                  className="input-field text-xs"
                />
                <input
                  value={recipientHospital}
                  onChange={(e) => setRecipientHospital(e.target.value)}
                  placeholder={tr('Hospital / clinic (optional)', 'হাসপাতাল / ক্লিনিক (ঐচ্ছিক)')}
                  className="input-field text-xs"
                />
              </div>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder={tr('Recipient email (optional)', 'প্রাপকের ইমেইল (ঐচ্ছিক)')}
                className="input-field text-xs"
              />
              <textarea
                rows={2}
                value={recipientNote}
                onChange={(e) => setRecipientNote(e.target.value)}
                placeholder={tr('Optional note to include inside the PDF...', 'PDF-এর ভেতরে যুক্ত করার জন্য ঐচ্ছিক নোট...')}
                className="input-field text-xs"
              />
              <textarea
                rows={2}
                value={shareMessage}
                onChange={(e) => setShareMessage(e.target.value)}
                aria-label={tr('Share message', 'শেয়ার বার্তা')}
                className="input-field text-xs"
              />

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#B89555]/45 bg-[#F5EFE4] p-2.5 text-[11px] text-[#2F4A3A] dark:bg-[#1D3025] dark:text-[#DCE2D6]">
                <input
                  type="checkbox"
                  checked={patientConfirmed}
                  onChange={(e) => setPatientConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#2F4A3A]"
                />
                <span>
                  {isBn ? (
                    <>
                      আমি নির্বাচিত <strong>{selectedRecords.length}</strong>টি নথি পর্যালোচনা করেছি এবং এই চিকিৎসা সারসংক্ষেপ PDF তৈরি করতে সম্মত আছি।
                    </>
                  ) : (
                    <>
                      I reviewed the <strong>{selectedRecords.length}</strong> selected record(s) and confirm I want to generate this medical summary PDF.
                    </>
                  )}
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
                  <span>{tr('Export as PDF', 'PDF হিসেবে এক্সপোর্ট করুন')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareWithDoctor()}
                  disabled={exporting || selectedRecords.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B89555] px-4 py-2.5 text-xs font-bold text-[#1D3025] shadow-sm transition hover:bg-[#D6B878] disabled:opacity-40"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{tr('Share with Doctor', 'চিকিৎসকের সাথে শেয়ার করুন')}</span>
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
                  <span>{tr('Download PDF', 'PDF ডাউনলোড করুন')}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={selectedRecords.length === 0}
                  className="ml-btn-cream py-2 text-xs disabled:opacity-40"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{tr('Print', 'প্রিন্ট করুন')}</span>
                </button>
              </div>

              {/* Reliable Fallback Sharing Panel (WhatsApp / Gmail / Copy) */}
              {(showFallbackShare || pdfBlob) && (
                <div className="ml-cat-investigation space-y-2 rounded-2xl border p-3 text-[11px] text-[#414D2F] dark:text-[#D8C8B4]">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#566A42]" />
                    <span>{tr('Manual sharing options (attach downloaded PDF)', 'ম্যানুয়াল শেয়ারিং অপশন (ডাউনলোড করা PDF সংযুক্ত করুন)')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => void handleCopyMessage()} className="inline-flex items-center gap-1 rounded-lg border border-[#B89555]/50 bg-[#F5EFE4] px-2.5 py-1 text-[10px] font-bold text-[#414D2F]">
                      <Copy className="h-3 w-3" /> {tr('Copy Message', 'বার্তা কপি করুন')}
                    </button>
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-[#566A42]/45 bg-[#DCE2D6] px-2.5 py-1 text-[10px] font-bold text-[#2F4A3A]">
                      <MessageCircle className="h-3 w-3" /> {tr('WhatsApp Draft', 'WhatsApp খসড়া')} <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <a href={gmailUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-[#B89555]/45 bg-[#F5EFE4] px-2.5 py-1 text-[10px] font-bold text-[#2F4A3A]">
                      <Mail className="h-3 w-3" /> {tr('Gmail Draft', 'Gmail খসড়া')} <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                  <p className="text-[10px] opacity-85">
                    {isBn ? (
                      <>
                        MedLedger স্বয়ংক্রিয়ভাবে বার্তা পাঠায় না। অনুগ্রহ করে আপনার নির্বাচিত অ্যাপে <strong>{pdfFilename}</strong> ফাইলটি সংযুক্ত করুন।
                      </>
                    ) : (
                      <>
                        MedLedger does not send messages automatically. Please attach <strong>{pdfFilename}</strong> inside your chosen app.
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Inline PDF Preview */}
        {pdfUrl && (
          <div ref={previewSectionRef} className="no-print overflow-hidden rounded-3xl border border-[#B89555]/45 bg-[#F5EFE4] shadow-soft dark:border-[#D6B878]/25 dark:bg-[#16251C]">
            <div className="flex items-center justify-between border-b border-[#B89555]/30 px-5 py-3">
              <div className="text-sm font-bold text-[#2F4A3A] dark:text-[#D6B878]">
                {tr('Generated PDF Preview', 'তৈরিকৃত PDF পূর্বরূপ')} — {pdfFilename}
              </div>
              <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="ml-btn-cream px-3 py-1.5 text-xs">
                <ExternalLink className="h-3.5 w-3.5" /> {tr('Open Full Tab', 'নতুন ট্যাবে খুলুন')}
              </a>
            </div>
            <iframe src={pdfUrl} title={tr('Generated Medical Summary PDF', 'তৈরিকৃত চিকিৎসা সারসংক্ষেপ PDF')} className="h-[520px] w-full bg-[#EDE5D8]" />
          </div>
        )}
      </div>
    </AppShell>
  );
};
