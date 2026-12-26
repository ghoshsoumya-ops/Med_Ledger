import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Brain, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/api';

export const ConsentManagementPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [data, setData] = useState<{ requests: any[]; grants: any[] }>({ requests: [], grants: [] });
  const [qrData, setQrData] = useState<any>(null);

  const load = useCallback(() => {
    apiRequest('/consent/requests').then(setData);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (requestId: string) => {
    await apiRequest('/consent/approve', { method: 'POST', body: JSON.stringify({ request_id: requestId }) });
    load();
  };

  const handleReject = async (requestId: string) => {
    await apiRequest('/consent/reject', { method: 'POST', body: JSON.stringify({ request_id: requestId }) });
    load();
  };

  const handleRevoke = async (grantId: string) => {
    await apiRequest('/consent/revoke', { method: 'POST', body: JSON.stringify({ grant_id: grantId }) });
    load();
  };

  const handleGenerateQr = async () => {
    const res = await apiRequest('/consent/qr', {
      method: 'POST',
      body: JSON.stringify({ allowed_categories: ['all'], duration_minutes: 30 }),
    });
    setQrData(res);
    load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.consent')}</h1>
          <button type="button" onClick={handleGenerateQr} className="btn-primary">
            <QrCode className="h-4 w-4" />
            <span>{t('patient.generateConsentQr')}</span>
          </button>
        </div>

        {qrData && (
          <div className="card-surface ml-cat-share flex flex-col items-center gap-4 border-2 border-[#B89555] p-6 sm:flex-row">
            <div className="rounded-lg bg-white p-3">
              <QRCodeSVG value={qrData.qr_token} size={132} />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="text-sm font-bold text-[#414D2F] dark:text-[#D6B878]">
                {tr('Single-Use Consent QR Token Ready', 'একবার ব্যবহারযোগ্য সম্মতি QR টোকেন প্রস্তুত')}
              </div>
              <div>{tr('Expires at:', 'মেয়াদ শেষ হবে:')} {qrData.expires_at}</div>
              <div className="break-all rounded bg-[#F5EFE4] p-2 font-mono text-[11px] dark:bg-[#1D3025]">
                {qrData.qr_token}
              </div>
              <p className="text-[#625749] dark:text-[#D8C8B4]">
                {tr(
                  'This token is single-use, time-limited, hashed in the database, and never embeds medical records.',
                  'এই টোকেনটি একবার ব্যবহারযোগ্য, সময়সীমাবদ্ধ, ডেটাবেসে হ্যাশ করে সংরক্ষিত এবং এতে কখনো চিকিৎসা নথি সরাসরি থাকে না।'
                )}
              </p>
            </div>
          </div>
        )}

        {/* Pending Requests */}
        <div className="card-surface ml-cat-followup space-y-3 p-5">
          <h2 className="text-sm font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{t('patient.pendingRequests')}</h2>
          {data.requests.length === 0 ? (
            <p className="text-xs text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</p>
          ) : (
            data.requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#B89555]/40 bg-[#F5EFE4]/75 p-3 dark:border-[#9B8D7A]/30 dark:bg-[#26211B]/40">
                <div className="text-xs">
                  <div className="font-bold">{tr('Dr. ', 'ডা. ')}{r.doctor_name} ({r.doctor_speciality})</div>
                  <div className="text-[#625749] dark:text-[#C5B39C]">{r.hospital_name} • {tr('Duration:', 'সময়কাল:')} {r.requested_duration_hours}{tr('h', ' ঘণ্টা')}</div>
                  <div className="mt-1">{tr('Reason:', 'কারণ:')} {r.reason_for_access}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {r.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => handleApprove(r.id)} className="btn-primary py-1 text-xs">
                        {t('common.approve')}
                      </button>
                      <button type="button" onClick={() => handleReject(r.id)} className="btn-danger py-1 text-xs">
                        {t('common.reject')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Active Grants */}
        <div className="card-surface ml-cat-consultation space-y-3 p-5">
          <h2 className="text-sm font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{t('patient.activeGrants')}</h2>
          {data.grants.length === 0 ? (
            <p className="text-xs text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</p>
          ) : (
            data.grants.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2F4A3A]/25 bg-[#F5EFE4]/75 p-3 dark:border-[#9B8D7A]/30 dark:bg-[#1D3025]/50">
                <div className="text-xs">
                  <div className="font-bold">{g.doctor_name ? `${tr('Dr. ', 'ডা. ')}${g.doctor_name}` : tr('Unclaimed Single-Use QR', 'অব্যবহৃত একবার ব্যবহারযোগ্য QR')} • {g.hospital_name}</div>
                  <div className="text-[#625749] dark:text-[#C5B39C]">{tr('Expires:', 'মেয়াদ শেষ:')} {g.expires_at.slice(0, 16).replace('T', ' ')}</div>
                  <div>{tr('Reason:', 'কারণ:')} {g.reason_for_access}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={g.status} />
                  {g.status === 'active' && (
                    <button type="button" onClick={() => handleRevoke(g.id)} className="btn-danger py-1 text-xs">
                      {t('common.revoke')}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const MemoryCentrePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [query, setQuery] = useState('');
  const [recallRes, setRecallRes] = useState<any>(null);
  const [correctTargetId, setCorrectTargetId] = useState<string | null>(null);
  const [correctedText, setCorrectedText] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  const runRecall = useCallback(async (q = '') => {
    const res = await apiRequest('/memory/recall', {
      method: 'POST',
      body: JSON.stringify({ query: q, limit: 30 }),
    });
    setRecallRes(res);
  }, []);

  useEffect(() => {
    runRecall('');
  }, [runRecall]);

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/memory/correct', {
      method: 'POST',
      body: JSON.stringify({
        original_record_id: correctTargetId,
        corrected_text: correctedText,
        correction_reason: correctionReason,
      }),
    });
    setCorrectTargetId(null);
    setCorrectedText('');
    setCorrectionReason('');
    runRecall(query);
  };

  const getCatSurface = (cat: string) => {
    const key = String(cat || '').toLowerCase();
    if (key.includes('med')) return 'ml-cat-medicine';
    if (key.includes('allerg')) return 'ml-cat-allergy';
    if (key.includes('invest') || key.includes('lab')) return 'ml-cat-investigation';
    if (key.includes('visit') || key.includes('diag') || key.includes('consult')) return 'ml-cat-consultation';
    return 'ml-cat-followup';
  };

  const getCatBadge = (cat: string) => {
    const key = String(cat || '').toLowerCase();
    if (key.includes('med')) return 'bg-[#566A42] text-[#F5EFE4]';
    if (key.includes('allerg')) return 'bg-[#B87962] text-[#F5EFE4]';
    if (key.includes('invest') || key.includes('lab')) return 'bg-[#B89555] text-[#F5EFE4]';
    return 'bg-[#2F4A3A] text-[#F5EFE4] dark:bg-[#566A42]';
  };

  const translateSource = (src: string) => {
    if (!isBn) return src;
    const map: Record<string, string> = {
      text: 'লেখা',
      photo: 'ছবি',
      document: 'নথি',
      audio: 'অডিও',
      voice: 'ভয়েস',
      doctor: 'চিকিৎসক',
      patient: 'রোগী',
      self: 'রোগী',
      hospital: 'হাসপাতাল',
      ai_extracted: 'AI উদ্ধৃত',
    };
    return map[String(src || '').toLowerCase()] || src;
  };

  const translateCat = (cat: string) => {
    if (!isBn) return cat;
    const map: Record<string, string> = {
      medicine: 'ওষুধ',
      allergy: 'অ্যালার্জি',
      investigation: 'পরীক্ষা-নিরীক্ষা',
      visit: 'ভিজিট',
      diagnosis: 'রোগ নির্ণয়',
      followup: 'ফলো-আপ',
      outcome: 'চিকিৎসার ফলাফল',
      document: 'নথি',
    };
    return map[String(cat || '').toLowerCase()] || cat;
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="ml-cat-investigation rounded-3xl border border-[#B89555]/45 p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-[#2F4A3A] dark:text-white">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F4A3A] to-[#B89555] text-[#F5EFE4]">
                  <Brain className="h-5 w-5" />
                </span>
                <span>{t('patient.whatDoYouRemember')}</span>
              </h1>
              {recallRes && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#494035] dark:text-[#D8C8B4]">
                  <span>{tr('Space:', 'স্পেস:')} <code className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] dark:bg-[#111D16]">{recallRes.space_id}</code></span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${recallRes.mode === 'live' ? 'bg-[#DCE2D6] text-[#2F4A3A] ring-1 ring-[#566A42]/50 dark:bg-[#1D3025]/60 dark:text-[#D6B878]' : 'bg-[#F5EFE4] text-[#6B542D] ring-1 ring-[#B89555] dark:bg-[#332C24]/60 dark:text-[#D6B878]'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${recallRes.mode === 'live' ? 'bg-[#566A42]' : 'bg-[#B89555]'}`} />
                    {recallRes.mode === 'live' ? tr('live', 'লাইভ') : tr('mock', 'মক')}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        {recallRes?.mock_notice && (
          <div className="rounded-xl border border-[#B89555]/50 bg-[#F5EFE4] p-3 text-xs text-[#5C4B2D] dark:border-[#B89555]/40 dark:bg-[#332C24]/40 dark:text-[#D8C8B4]">
            {recallRes.mock_notice}
          </div>
        )}

        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              'Ask your medical memory (e.g. Penicillin, Azithromycin, CBC)...',
              'আপনার চিকিৎসা স্মৃতিতে খুঁজুন (যেমন Penicillin, Azithromycin, CBC)...'
            )}
            className="input-field max-w-md"
          />
          <button type="button" onClick={() => runRecall(query)} className="btn-primary">
            {t('common.search')}
          </button>
        </div>

        <div className="space-y-3">
          {!recallRes?.provenance_records?.length ? (
            <div className="card-surface p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            recallRes.provenance_records.map((r: any) => (
              <div key={r.id} className={`card-surface space-y-2 p-4 ${getCatSurface(r.category)}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${getCatBadge(r.category)}`}>
                    {translateCat(r.category)}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <StatusBadge status={r.verification_status} />
                    <StatusBadge status={r.sync_status} />
                  </div>
                </div>
                <p className="text-sm text-[#2F4A3A] dark:text-[#F5EFE4]">{r.content}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#625749] dark:text-[#C5B39C]">
                  <span>
                    {tr('Date:', 'তারিখ:')} {r.event_date} • {tr('Author:', 'লেখক:')} {r.author_name} • {tr('Source:', 'উৎস:')} {translateSource(r.source_type)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectTargetId(r.id);
                      setCorrectedText(r.content);
                    }}
                    className="font-semibold text-[#2F4A3A] hover:underline dark:text-[#D6B878]"
                  >
                    {t('patient.correctMemory')}
                  </button>
                </div>

                {correctTargetId === r.id && (
                  <form onSubmit={handleCorrect} className="space-y-2 border-t border-[#B89555]/35 pt-3 dark:border-[#9B8D7A]/30">
                    <textarea required rows={2} value={correctedText} onChange={(e) => setCorrectedText(e.target.value)} className="input-field" />
                    <input required placeholder={tr('Reason for correction', 'সংশোধনের কারণ')} value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} className="input-field" />
                    <div className="flex gap-2">
                      <button type="submit" className="btn-primary text-xs">{tr('Save Correction', 'সংশোধন সংরক্ষণ করুন')}</button>
                      <button type="button" onClick={() => setCorrectTargetId(null)} className="btn-secondary text-xs">{t('common.cancel')}</button>
                    </div>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const EmergencyPassportPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [passport, setPassport] = useState<any>(null);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [shareAllergies, setShareAllergies] = useState(true);
  const [shareMedicines, setShareMedicines] = useState(true);
  const [shareConditions, setShareConditions] = useState(true);
  const [shareBloodGroup, setShareBloodGroup] = useState(false);
  const [shareContact, setShareContact] = useState(true);

  const load = useCallback(() => {
    apiRequest('/patients/me/emergency-passport').then((res) => {
      setPassport(res);
      setNotes(res.settings.emergency_notes || '');
      setShareAllergies(res.settings.share_allergies);
      setShareMedicines(res.settings.share_medicines);
      setShareConditions(res.settings.share_conditions);
      setShareBloodGroup(res.settings.share_blood_group);
      setShareContact(res.settings.share_emergency_contact);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    const res = await apiRequest('/patients/me/emergency-passport', {
      method: 'PUT',
      body: JSON.stringify({
        share_allergies: shareAllergies,
        share_medicines: shareMedicines,
        share_conditions: shareConditions,
        share_blood_group: shareBloodGroup,
        share_emergency_contact: shareContact,
        emergency_notes: notes,
        is_active: true,
      }),
    });
    setPassport(res);
  };

  const handleGenerateQr = async () => {
    const res = await apiRequest('/patients/me/emergency-passport/qr', { method: 'POST' });
    setQrToken(res.emergency_token);
    load();
  };

  const publicUrl = qrToken ? `${window.location.origin}/emergency/${qrToken}` : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.passport')}</h1>

        <div className="card-surface ml-cat-allergy space-y-4 border-t-4 border-t-[#B87962] p-6">
          <p className="text-xs text-[#494035] dark:text-[#D8C8B4]">
            {tr(
              'Control which limited emergency fields are exposed via your revocable Emergency QR. Full medical history is NEVER exposed.',
              'আপনার বাতিলযোগ্য জরুরি QR-এর মাধ্যমে কোন সীমিত জরুরি তথ্য দেখানো হবে তা নিয়ন্ত্রণ করুন। সম্পূর্ণ চিকিৎসা ইতিহাস কখনোই প্রকাশ করা হয় না।'
            )}
          </p>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareAllergies} onChange={(e) => setShareAllergies(e.target.checked)} className="accent-[#B87962]" /> {tr('Share Critical Allergies', 'গুরুত্বপূর্ণ অ্যালার্জি শেয়ার করুন')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareMedicines} onChange={(e) => setShareMedicines(e.target.checked)} className="accent-[#566A42]" /> {tr('Share Current Medicines', 'বর্তমান ওষুধ শেয়ার করুন')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareConditions} onChange={(e) => setShareConditions(e.target.checked)} className="accent-[#2F4A3A]" /> {tr('Share Major Conditions', 'প্রধান রোগসমূহ শেয়ার করুন')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareBloodGroup} onChange={(e) => setShareBloodGroup(e.target.checked)} className="accent-[#B89555]" /> {tr('Share Confirmed Blood Group', 'নিশ্চিতকৃত রক্তের গ্রুপ শেয়ার করুন')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareContact} onChange={(e) => setShareContact(e.target.checked)} className="accent-[#414D2F]" /> {tr('Share Emergency Contact', 'জরুরি যোগাযোগের নম্বর শেয়ার করুন')}</label>
          </div>
          <textarea rows={2} placeholder={tr('Emergency notes...', 'জরুরি নোট...')} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={handleSave} className="btn-secondary">{tr('Save Visibility Settings', 'দৃশ্যমানতা সেটিংস সংরক্ষণ করুন')}</button>
            <button type="button" onClick={handleGenerateQr} className="btn-primary">
              <QrCode className="h-4 w-4" /> {tr('Generate / Rotate Emergency QR', 'জরুরি QR তৈরি / পরিবর্তন করুন')}
            </button>
          </div>

          {publicUrl && (
            <div className="ml-cat-share mt-4 flex flex-col items-center gap-4 rounded-xl border border-[#B89555] p-4 sm:flex-row">
              <div className="rounded bg-white p-2">
                <QRCodeSVG value={publicUrl} size={128} />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-[#2F4A3A] dark:text-[#D6B878]">{tr('Active Limited Emergency Passport Link', 'সক্রিয় সীমিত জরুরি পাসপোর্ট লিংক')}</div>
                <a href={publicUrl} target="_blank" rel="noreferrer" className="break-all text-[#414D2F] underline dark:text-[#E7D3A3]">
                  {publicUrl}
                </a>
              </div>
            </div>
          )}
        </div>

        {passport && (
          <div className="card-surface ml-cat-investigation space-y-1 p-5 text-xs">
            <div className="mb-2 font-bold text-[#2F4A3A] dark:text-[#D6B878]">{tr('Preview of Exposed Emergency Fields', 'প্রকাশিত জরুরি তথ্যের পূর্বরূপ')}</div>
            <div>{tr('Allergies:', 'অ্যালার্জি:')} {passport.critical_allergies.map((a: any) => a.allergen).join(', ') || tr('None', 'কোনোটি নয়')}</div>
            <div>{tr('Medicines:', 'ওষুধ:')} {passport.current_medicines.map((m: any) => m.name).join(', ') || tr('None', 'কোনোটি নয়')}</div>
            <div>{tr('Blood Group:', 'রক্তের গ্রুপ:')} {passport.blood_group || tr('Hidden or Not recorded', 'লুকানো বা নথিভুক্ত নয়')}</div>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AccessHistoryPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    apiRequest('/patients/me/access-history').then(setLogs);
  }, []);

  const translateRole = (role: string) => {
    if (!isBn) return role;
    const map: Record<string, string> = {
      doctor: 'চিকিৎসক',
      patient: 'রোগী',
      admin: 'অ্যাডমিন',
      hospital: 'হাসপাতাল',
      staff: 'কর্মী',
    };
    return map[String(role || '').toLowerCase()] || role;
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.accessHistory')}</h1>
        <div className="card-surface ml-cat-consultation overflow-x-auto border-t-4 border-t-[#414D2F]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#B89555]/35 bg-[#F5EFE4]/80 dark:border-[#9B8D7A]/30 dark:bg-[#1D3025]/60">
              <tr>
                <th className="p-3">{tr('Time', 'সময়')}</th>
                <th className="p-3">{tr('Actor', 'ব্যবহারকারী')}</th>
                <th className="p-3">{tr('Hospital', 'হাসপাতাল')}</th>
                <th className="p-3">{tr('Reason', 'কারণ')}</th>
                <th className="p-3">{tr('Status', 'অবস্থা')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D2C7B8]/70 dark:divide-[#9B8D7A]/25">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 whitespace-nowrap">{l.accessed_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="p-3 font-medium">{l.actor_name} ({translateRole(l.actor_role)})</td>
                  <td className="p-3">{l.hospital_name || '—'}</td>
                  <td className="p-3">{l.reason_for_access}</td>
                  <td className="p-3"><StatusBadge status={l.consent_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
};

export const SettingsForgetMePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<any>(null);
  const [district, setDistrict] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [bloodConfirmed, setBloodConfirmed] = useState(false);
  const [emName, setEmName] = useState('');
  const [emPhone, setEmPhone] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [forgetPhrase, setForgetPhrase] = useState('');
  const [forgetErr, setForgetErr] = useState<string | null>(null);

  useEffect(() => {
    apiRequest('/patients/me').then((p) => {
      setProfile(p);
      setDistrict(p.district || '');
      setBloodGroup(p.blood_group || '');
      setBloodConfirmed(!!p.blood_group_confirmed);
      setEmName(p.emergency_contact_name || '');
      setEmPhone(p.emergency_contact_phone || '');
    });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/patients/me', {
      method: 'PATCH',
      body: JSON.stringify({
        district,
        blood_group: bloodGroup || null,
        blood_group_confirmed: bloodConfirmed,
        emergency_contact_name: emName || null,
        emergency_contact_phone: emPhone || null,
      }),
    });
    setSavedMsg(tr('Profile settings saved.', 'প্রোফাইল সেটিংস সংরক্ষিত হয়েছে।'));
  };

  const handleForgetMe = async () => {
    setForgetErr(null);
    try {
      await apiRequest('/memory/forget', {
        method: 'DELETE',
        body: JSON.stringify({ confirmation_phrase: forgetPhrase }),
      });
      logout();
      navigate('/');
    } catch (err: any) {
      setForgetErr(err.message);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.settings')}</h1>

        {profile && (
          <form onSubmit={handleSaveProfile} className="card-surface ml-cat-consultation space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">
              <ShieldCheck className="h-4 w-4 text-[#566A42]" /> {tr('Profile & Emergency Contact', 'প্রোফাইল ও জরুরি যোগাযোগ')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder={tr('District', 'জেলা')} value={district} onChange={(e) => setDistrict(e.target.value)} className="input-field" />
              <input placeholder={tr('Blood Group (e.g. O+)', 'রক্তের গ্রুপ (যেমন O+)')} value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="input-field" />
              <input placeholder={tr('Emergency Contact Name', 'জরুরি যোগাযোগকারীর নাম')} value={emName} onChange={(e) => setEmName(e.target.value)} className="input-field" />
              <input placeholder={tr('Emergency Contact Phone', 'জরুরি যোগাযোগকারীর ফোন নম্বর')} value={emPhone} onChange={(e) => setEmPhone(e.target.value)} className="input-field" />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={bloodConfirmed} onChange={(e) => setBloodConfirmed(e.target.checked)} className="accent-[#566A42]" />
              {tr('Blood group has been clinically confirmed', 'রক্তের গ্রুপটি চিকিৎসকীয়ভাবে নিশ্চিত করা হয়েছে')}
            </label>
            <button type="submit" className="btn-primary">{t('common.save')}</button>
            {savedMsg && <span className="ml-3 text-xs font-semibold text-[#566A42] dark:text-[#D6B878]">{savedMsg}</span>}
          </form>
        )}

        {/* Forget Me Danger Zone */}
        <div className="card-surface ml-cat-allergy space-y-3 border-2 border-[#B87962] p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#5E3528] dark:text-[#E7C6B9]">
            <Trash2 className="h-5 w-5 text-[#B87962]" /> {t('patient.forgetMeTitle')}
          </h2>
          <p className="text-xs text-[#494035] dark:text-[#D8C8B4]">{t('patient.forgetMeWarning')}</p>
          <input
            placeholder={t('patient.forgetMePhrase')}
            value={forgetPhrase}
            onChange={(e) => setForgetPhrase(e.target.value)}
            className="input-field"
          />
          {forgetErr && <div className="text-xs text-[#5E3528] dark:text-[#E7C6B9]">{forgetErr}</div>}
          <button type="button" onClick={handleForgetMe} className="btn-danger">
            {tr('Permanently Erase My Medical Memory', 'আমার চিকিৎসা স্মৃতি স্থায়ীভাবে মুছে ফেলুন')}
          </button>
        </div>
      </div>
    </AppShell>
  );
};
