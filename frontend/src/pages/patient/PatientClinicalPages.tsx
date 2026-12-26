import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, FileText, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest, getAuthToken, getDocumentFileUrl } from '../../services/api';

export const MedicinesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [searchParams] = useSearchParams();
  const [meds, setMeds] = useState<any[]>([]);
  const [filterQuery, setFilterQuery] = useState(searchParams.get('q') || '');
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('');
  const [feedbackId, setFeedbackId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState('stopped_by_patient');
  const [reason, setReason] = useState('');
  const [sideEffects, setSideEffects] = useState('');

  useEffect(() => {
    const pq = searchParams.get('q');
    if (pq !== null) setFilterQuery(pq);
  }, [searchParams]);

  const load = useCallback(() => {
    apiRequest('/patients/me/medicines').then(setMeds);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleMeds = meds.filter((m) => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return true;
    return [m.name, m.generic_name, m.dosage, m.hospital_name, m.status].some((v) =>
      String(v || '').toLowerCase().includes(q)
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/medicines', {
      method: 'POST',
      body: JSON.stringify({ name, dosage, frequency, status: 'patient_reported' }),
    });
    setName('');
    setDosage('');
    setFrequency('');
    load();
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackId) return;
    await apiRequest(`/medicines/${feedbackId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, reason, side_effects: sideEffects || null }),
    });
    setFeedbackId(null);
    setReason('');
    setSideEffects('');
    load();
  };

  const translateEventType = (eventType: string) => {
    if (!isBn) return eventType.replace(/_/g, ' ');
    const map: Record<string, string> = {
      added: 'যোগ করা হয়েছে',
      created: 'তৈরি হয়েছে',
      started: 'শুরু করা হয়েছে',
      updated: 'হালনাগাদ',
      status_changed: 'অবস্থা পরিবর্তিত',
      status_change: 'অবস্থা পরিবর্তিত',
      dose_changed: 'মাত্রা পরিবর্তন',
      stopped: 'বন্ধ',
      stopped_by_patient: 'রোগী কর্তৃক বন্ধ',
      discontinued: 'বন্ধ করা হয়েছে',
      discontinued_by_doctor: 'চিকিৎসক কর্তৃক বন্ধ',
      side_effect: 'পার্শ্বপ্রতিক্রিয়া',
    };
    return map[eventType] || eventType.replace(/_/g, ' ');
  };

  const translateMedStatus = (status: string) => {
    if (!isBn) return status;
    const map: Record<string, string> = {
      active: 'সক্রিয়',
      patient_reported: 'রোগী কর্তৃক নথিভুক্ত',
      stopped_by_patient: 'রোগী কর্তৃক বন্ধ',
      discontinued_by_doctor: 'চিকিৎসক কর্তৃক বন্ধ',
      completed: 'সম্পন্ন',
    };
    return map[status] || status;
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.medicines')}</h1>

        <form onSubmit={handleAdd} className="card-surface ml-cat-medicine grid gap-3 p-4 sm:grid-cols-4">
          <input required placeholder={tr('Medicine name', 'ওষুধের নাম')} value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          <input placeholder={tr('Dosage (e.g. 500 mg)', 'মাত্রা (যেমন 500 mg)')} value={dosage} onChange={(e) => setDosage(e.target.value)} className="input-field" />
          <input placeholder={tr('Frequency', 'সেবনবিধি')} value={frequency} onChange={(e) => setFrequency(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">{tr('Add Medicine', 'ওষুধ যোগ করুন')}</button>
        </form>

        <input
          placeholder={tr('Search medicines by name, hospital, or status...', 'নাম, হাসপাতাল বা অবস্থা অনুযায়ী ওষুধ খুঁজুন...')}
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          className="input-field max-w-sm"
        />

        <div className="space-y-3">
          {visibleMeds.length === 0 ? (
            <div className="card-surface ml-cat-medicine p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            visibleMeds.map((m) => (
              <div key={m.id} className="card-surface ml-cat-medicine space-y-2 border-l-4 border-l-[#566A42] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{m.name}</span>{' '}
                    <span className="text-sm text-[#414D2F] dark:text-[#D8C8B4]">{m.dosage} {m.frequency}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.status} />
                    <StatusBadge status={m.verification_status} />
                  </div>
                </div>
                <div className="text-xs text-[#414D2F] dark:text-[#C5B39C]">
                  {tr('Prescribed:', 'প্রেসক্রাইব করা হয়েছে:')} {m.prescribed_date} • {m.prescribing_doctor || tr('Self-reported', 'নিজে নথিভুক্ত')} • {m.hospital_name || t('common.notRecorded')}
                </div>
                {m.side_effects && <div className="text-xs text-[#5E3528] dark:text-[#E7C6B9]">{tr('Side effects:', 'পার্শ্বপ্রতিক্রিয়া:')} {m.side_effects}</div>}
                {m.doctor_outcome && <div className="text-xs text-[#414D2F] dark:text-[#D8C8B4]">{tr('Outcome:', 'ফলাফল:')} {m.doctor_outcome}</div>}

                {m.events?.length > 0 && (
                  <div className="rounded-lg bg-[#F5EFE4]/80 p-2.5 text-[11px] dark:bg-[#1D3025]/60">
                    <div className="mb-1 font-semibold">{tr('Medication History Events:', 'ওষুধের ইতিহাসের ঘটনা:')}</div>
                    {m.events.map((ev: any) => (
                      <div key={ev.id}>
                        {ev.event_date}: {translateEventType(ev.event_type)} ({translateMedStatus(ev.new_status)}) — {ev.reason || ev.recorded_by_name}
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    onClick={() => setFeedbackId(feedbackId === m.id ? null : m.id)}
                    className="text-xs font-semibold text-[#2F4A3A] hover:underline dark:text-[#D6B878]"
                  >
                    {tr('Record dose change / stop / side effect', 'মাত্রা পরিবর্তন / বন্ধ / পার্শ্বপ্রতিক্রিয়া নথিভুক্ত করুন')}
                  </button>
                </div>

                {feedbackId === m.id && (
                  <form onSubmit={handleStatusUpdate} className="grid gap-2 border-t border-[#566A42]/30 pt-3 sm:grid-cols-4 dark:border-[#9B8D7A]/30">
                    <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="input-field">
                      <option value="active">{tr('Active', 'সক্রিয়')}</option>
                      <option value="stopped_by_patient">{tr('Stopped by patient', 'রোগী কর্তৃক বন্ধ')}</option>
                      <option value="discontinued_by_doctor">{tr('Discontinued by doctor', 'চিকিৎসক কর্তৃক বন্ধ')}</option>
                    </select>
                    <input placeholder={tr('Reason / response', 'কারণ / প্রতিক্রিয়া')} value={reason} onChange={(e) => setReason(e.target.value)} className="input-field" />
                    <input placeholder={tr('Side effects (if any)', 'পার্শ্বপ্রতিক্রিয়া (যদি থাকে)')} value={sideEffects} onChange={(e) => setSideEffects(e.target.value)} className="input-field" />
                    <button type="submit" className="btn-primary">{tr('Save Event', 'তথ্য সংরক্ষণ করুন')}</button>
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

export const AllergiesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [searchParams] = useSearchParams();
  const [allergies, setAllergies] = useState<any[]>([]);
  const [filterQuery, setFilterQuery] = useState(searchParams.get('q') || '');
  const [allergen, setAllergen] = useState('');
  const [reaction, setReaction] = useState('');
  const [severity, setSeverity] = useState('unknown');

  useEffect(() => {
    const pq = searchParams.get('q');
    if (pq !== null) setFilterQuery(pq);
  }, [searchParams]);

  const load = useCallback(() => {
    apiRequest('/patients/me/allergies').then(setAllergies);
  }, []);
  useEffect(() => { load(); }, [load]);

  const visibleAllergies = allergies.filter((a) => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return true;
    return [a.allergen, a.reaction, a.severity].some((v) =>
      String(v || '').toLowerCase().includes(q)
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/allergies', {
      method: 'POST',
      body: JSON.stringify({ allergen, reaction: reaction || null, severity }),
    });
    setAllergen('');
    setReaction('');
    setSeverity('unknown');
    load();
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

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.allergies')}</h1>
        <form onSubmit={handleAdd} className="card-surface ml-cat-allergy grid gap-3 p-4 sm:grid-cols-4">
          <input required placeholder={tr('Allergen (e.g. Penicillin)', 'অ্যালার্জেন (যেমন Penicillin)')} value={allergen} onChange={(e) => setAllergen(e.target.value)} className="input-field" />
          <input placeholder={tr('Reaction (if known)', 'প্রতিক্রিয়া (জানা থাকলে)')} value={reaction} onChange={(e) => setReaction(e.target.value)} className="input-field" />
          <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="input-field">
            <option value="unknown">{tr('Severity: Unknown', 'তীব্রতা: অজানা')}</option>
            <option value="mild">{tr('Mild', 'মৃদু')}</option>
            <option value="moderate">{tr('Moderate', 'মাঝারি')}</option>
            <option value="severe">{tr('Severe', 'গুরুতর')}</option>
          </select>
          <button type="submit" className="btn-primary">{tr('Add Allergy', 'অ্যালার্জি যোগ করুন')}</button>
        </form>

        <div className="space-y-3">
          {visibleAllergies.length === 0 ? (
            <div className="card-surface ml-cat-allergy p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            visibleAllergies.map((a) => (
              <div key={a.id} className="card-surface ml-cat-allergy flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-[#B87962] p-4">
                <div>
                  <div className="font-bold text-[#5E3528] dark:text-[#E7C6B9]">{a.allergen}</div>
                  <div className="text-xs text-[#494035] dark:text-[#D8C8B4]">
                    {tr('Reaction:', 'প্রতিক্রিয়া:')} {a.reaction || t('common.notRecorded')} • {tr('Date:', 'তারিখ:')} {a.recorded_date} • {tr('Source:', 'উৎস:')} {a.author_name} ({translateSource(a.source_type)})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.severity} />
                  <StatusBadge status={a.verification_status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const InvestigationsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<any[]>([]);
  const [filterQuery, setFilterQuery] = useState(searchParams.get('q') || '');
  const [testName, setTestName] = useState('');
  const [lab, setLab] = useState('');
  const [paramName, setParamName] = useState('');
  const [paramVal, setParamVal] = useState('');

  useEffect(() => {
    const pq = searchParams.get('q');
    if (pq !== null) setFilterQuery(pq);
  }, [searchParams]);

  const load = useCallback(() => {
    apiRequest('/patients/me/investigations').then(setItems);
  }, []);
  useEffect(() => { load(); }, [load]);

  const visibleItems = items.filter((inv) => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return true;
    return [inv.test_name, inv.test_category, inv.hospital_or_lab, inv.notes].some((v) =>
      String(v || '').toLowerCase().includes(q)
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/investigations', {
      method: 'POST',
      body: JSON.stringify({
        test_name: testName,
        hospital_or_lab: lab || null,
        status: paramVal ? 'completed' : 'pending',
        results: paramName && paramVal ? [{ parameter_name: paramName, result_value: paramVal }] : [],
      }),
    });
    setTestName('');
    setLab('');
    setParamName('');
    setParamVal('');
    load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.investigations')}</h1>
        <form onSubmit={handleAdd} className="card-surface ml-cat-investigation grid gap-3 p-4 sm:grid-cols-5">
          <input required placeholder={tr('Test name (e.g. CBC)', 'পরীক্ষার নাম (যেমন CBC)')} value={testName} onChange={(e) => setTestName(e.target.value)} className="input-field" />
          <input placeholder={tr('Hospital / Lab', 'হাসপাতাল / ল্যাব')} value={lab} onChange={(e) => setLab(e.target.value)} className="input-field" />
          <input placeholder={tr('Parameter (e.g. Hb)', 'প্যারামিটার (যেমন Hb)')} value={paramName} onChange={(e) => setParamName(e.target.value)} className="input-field" />
          <input placeholder={tr('Result (e.g. 12.1 g/dL)', 'ফলাফল (যেমন 12.1 g/dL)')} value={paramVal} onChange={(e) => setParamVal(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">{tr('Add Investigation', 'পরীক্ষা যোগ করুন')}</button>
        </form>

        <input
          placeholder={tr('Search investigations by test or lab...', 'পরীক্ষা বা ল্যাব অনুযায়ী খুঁজুন...')}
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          className="input-field max-w-sm"
        />

        <div className="space-y-3">
          {visibleItems.length === 0 ? (
            <div className="card-surface ml-cat-investigation p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            visibleItems.map((inv) => (
              <div key={inv.id} className="card-surface ml-cat-investigation space-y-2 border-l-4 border-l-[#B89555] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{inv.test_name}</div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    <StatusBadge status={inv.verification_status} />
                  </div>
                </div>
                <div className="text-xs text-[#5C4B2D] dark:text-[#D8C8B4]">
                  {tr('Date:', 'তারিখ:')} {inv.ordered_date} • {tr('Lab:', 'ল্যাব:')} {inv.hospital_or_lab || t('common.notRecorded')}
                </div>
                {inv.results?.length > 0 && (
                  <div className="grid gap-2 pt-2 sm:grid-cols-3">
                    {inv.results.map((r: any) => (
                      <div key={r.id} className="rounded border border-[#B89555]/35 bg-[#F5EFE4]/85 p-2 text-xs dark:bg-[#1D3025]">
                        <div className="font-semibold text-[#2F4A3A] dark:text-[#D6B878]">{r.parameter_name}</div>
                        <div>{r.result_value} {r.unit || ''}</div>
                        {r.reference_range && <div className="text-[11px] text-[#625749] dark:text-[#C5B39C]">{tr('Ref:', 'রেফারেন্স:')} {r.reference_range}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const TreatmentOutcomesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [items, setItems] = useState<any[]>([]);
  const [treatmentName, setTreatmentName] = useState('');
  const [outcomeStatus, setOutcomeStatus] = useState('improved');
  const [sideEffects, setSideEffects] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(() => {
    apiRequest('/patients/me/treatment-outcomes').then(setItems);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/treatment-outcomes', {
      method: 'POST',
      body: JSON.stringify({
        treatment_name: treatmentName,
        outcome_status: outcomeStatus,
        side_effects: sideEffects || null,
        patient_feedback: feedback || null,
      }),
    });
    setTreatmentName('');
    setSideEffects('');
    setFeedback('');
    load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.outcomes')}</h1>
        <form onSubmit={handleAdd} className="card-surface ml-cat-followup grid gap-3 p-4 sm:grid-cols-5">
          <input required placeholder={tr('Treatment / Medicine', 'চিকিৎসা / ওষুধ')} value={treatmentName} onChange={(e) => setTreatmentName(e.target.value)} className="input-field" />
          <select value={outcomeStatus} onChange={(e) => setOutcomeStatus(e.target.value)} className="input-field">
            <option value="improved">{tr('Improved', 'উন্নতি হয়েছে')}</option>
            <option value="no_change">{tr('No Change', 'কোনো পরিবর্তন নেই')}</option>
            <option value="worsened">{tr('Worsened', 'অবনতি হয়েছে')}</option>
            <option value="adverse_reaction">{tr('Adverse Reaction', 'বিরূপ প্রতিক্রিয়া')}</option>
            <option value="unknown">{tr('Unknown', 'অজানা')}</option>
          </select>
          <input placeholder={tr('Side effects', 'পার্শ্বপ্রতিক্রিয়া')} value={sideEffects} onChange={(e) => setSideEffects(e.target.value)} className="input-field" />
          <input placeholder={tr('Your feedback', 'আপনার মতামত')} value={feedback} onChange={(e) => setFeedback(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">{tr('Record Outcome', 'ফলাফল নথিভুক্ত করুন')}</button>
        </form>

        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="card-surface ml-cat-followup p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            items.map((o) => (
              <div key={o.id} className="card-surface ml-cat-followup border-l-4 border-l-[#B89555] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{o.treatment_name}</div>
                  <StatusBadge status={o.outcome_status} />
                </div>
                <div className="mt-1 text-xs text-[#625749] dark:text-[#C5B39C]">{o.recorded_date} • {tr('By', 'লিখেছেন:')} {o.recorded_by_name}</div>
                {o.patient_feedback && <p className="mt-2 text-xs">{tr('Patient feedback:', 'রোগীর মতামত:')} {o.patient_feedback}</p>}
                {o.doctor_notes && <p className="mt-1 text-xs">{tr('Doctor notes:', 'চিকিৎসকের মন্তব্য:')} {o.doctor_notes}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const FollowupsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [hospital, setHospital] = useState('');

  const load = useCallback(() => {
    apiRequest('/patients/me/followups').then(setItems);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/followups', {
      method: 'POST',
      body: JSON.stringify({ title, due_date: dueDate, hospital_name: hospital || null }),
    });
    setTitle('');
    setHospital('');
    load();
  };

  const markComplete = async (id: string) => {
    await apiRequest(`/followups/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' }),
    });
    load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.followups')}</h1>
        <form onSubmit={handleAdd} className="card-surface ml-cat-followup grid gap-3 p-4 sm:grid-cols-4">
          <input required placeholder={tr('Follow-up title', 'ফলো-আপের শিরোনাম')} value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" />
          <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field" />
          <input placeholder={tr('Hospital / Specialist', 'হাসপাতাল / বিশেষজ্ঞ')} value={hospital} onChange={(e) => setHospital(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">{tr('Add Follow-up', 'ফলো-আপ যোগ করুন')}</button>
        </form>

        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="card-surface ml-cat-followup p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            items.map((f) => (
              <div key={f.id} className="card-surface ml-cat-followup flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-[#B89555] p-4">
                <div>
                  <div className="font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{f.title}</div>
                  <div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Due:', 'নির্ধারিত তারিখ:')} {f.due_date} • {f.hospital_name || t('common.notRecorded')}</div>
                  {f.instructions && <div className="mt-1 text-xs">{f.instructions}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={f.status} />
                  {f.status === 'pending' && (
                    <button type="button" onClick={() => markComplete(f.id)} className="btn-secondary py-1 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#566A42]" /> {tr('Complete', 'সম্পন্ন করুন')}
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

export const DocumentsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [searchParams] = useSearchParams();
  const [docs, setDocs] = useState<any[]>([]);
  const [query, setQuery] = useState(searchParams.get('q') || '');

  useEffect(() => {
    const pq = searchParams.get('q');
    if (pq !== null) setQuery(pq);
  }, [searchParams]);

  const load = useCallback(() => {
    apiRequest('/documents').then(setDocs);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: string) => {
    await apiRequest(`/documents/${id}`, { method: 'DELETE' });
    load();
  };

  const handleOpenFile = async (docId: string, fileName: string) => {
    const token = getAuthToken();
    const res = await fetch(getDocumentFileUrl(docId), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    void fileName;
  };

  const filtered = docs.filter((d) => d.file_name.toLowerCase().includes(query.toLowerCase()));

  const translateDocType = (docType: string) => {
    if (!isBn) return docType;
    const map: Record<string, string> = {
      prescription: 'প্রেসক্রিপশন',
      lab_report: 'ল্যাব রিপোর্ট',
      discharge_summary: 'ডিসচার্জ সারসংক্ষেপ',
      diagnostic_report: 'ডায়াগনস্টিক রিপোর্ট',
      medical_certificate: 'চিকিৎসা সনদ',
      other: 'অন্যান্য',
    };
    return map[docType] || docType;
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.documents')}</h1>
          <Link to="/patient/add-record/photo" className="btn-primary">
            {tr('Upload Prescription / Report', 'প্রেসক্রিপশন / রিপোর্ট আপলোড করুন')}
          </Link>
        </div>

        <input
          placeholder={tr('Search uploaded documents...', 'আপলোড করা নথি খুঁজুন...')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input-field max-w-sm"
        />

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="card-surface ml-cat-consultation p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
          ) : (
            filtered.map((d) => (
              <div key={d.id} className="card-surface ml-cat-consultation flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-[#2F4A3A] p-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-[#2F4A3A] dark:text-[#D6B878]" />
                  <div>
                    <div className="font-semibold text-[#2F4A3A] dark:text-[#F5EFE4]">{d.file_name}</div>
                    <div className="text-xs text-[#625749] dark:text-[#C5B39C]">
                      {translateDocType(d.document_type)} • {(d.file_size_bytes / 1024).toFixed(1)} KB • {d.created_at.slice(0, 10)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={d.extraction_status} />
                  <button type="button" onClick={() => handleOpenFile(d.id, d.file_name)} className="btn-secondary py-1 text-xs">
                    {tr('Preview', 'পূর্বরূপ দেখুন')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(d.id)}
                    aria-label={tr('Delete document', 'নথি মুছে ফেলুন')}
                    className="btn-secondary py-1 text-xs text-[#5E3528]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};
