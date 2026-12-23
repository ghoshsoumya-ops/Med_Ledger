import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, FileText, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest, getAuthToken, getDocumentFileUrl } from '../../services/api';

export const MedicinesPage: React.FC = () => {
  const { t } = useTranslation();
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

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.medicines')}</h1>

        <form onSubmit={handleAdd} className="card-surface grid gap-3 p-4 sm:grid-cols-4">
          <input required placeholder="Medicine name" value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          <input placeholder="Dosage (e.g. 500 mg)" value={dosage} onChange={(e) => setDosage(e.target.value)} className="input-field" />
          <input placeholder="Frequency" value={frequency} onChange={(e) => setFrequency(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">Add Medicine</button>
        </form>

        <input
          placeholder="Search medicines by name, hospital, or status..."
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          className="input-field max-w-sm"
        />

        <div className="space-y-3">
          {visibleMeds.length === 0 ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            visibleMeds.map((m) => (
              <div key={m.id} className="card-surface space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-bold">{m.name}</span>{' '}
                    <span className="text-sm text-slate-500">{m.dosage} {m.frequency}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.status} />
                    <StatusBadge status={m.verification_status} />
                  </div>
                </div>
                <div className="text-xs text-slate-500">
                  Prescribed: {m.prescribed_date} • {m.prescribing_doctor || 'Self-reported'} • {m.hospital_name || t('common.notRecorded')}
                </div>
                {m.side_effects && <div className="text-xs text-amber-700 dark:text-amber-300">Side effects: {m.side_effects}</div>}
                {m.doctor_outcome && <div className="text-xs text-slate-600 dark:text-slate-300">Outcome: {m.doctor_outcome}</div>}

                {m.events?.length > 0 && (
                  <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/60">
                    <div className="mb-1 font-semibold">Medication History Events:</div>
                    {m.events.map((ev: any) => (
                      <div key={ev.id}>
                        {ev.event_date}: {ev.event_type.replace(/_/g, ' ')} ({ev.new_status}) — {ev.reason || ev.recorded_by_name}
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    onClick={() => setFeedbackId(feedbackId === m.id ? null : m.id)}
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Record dose change / stop / side effect
                  </button>
                </div>

                {feedbackId === m.id && (
                  <form onSubmit={handleStatusUpdate} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 dark:border-slate-800">
                    <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="input-field">
                      <option value="active">Active</option>
                      <option value="stopped_by_patient">Stopped by patient</option>
                      <option value="discontinued_by_doctor">Discontinued by doctor</option>
                    </select>
                    <input placeholder="Reason / response" value={reason} onChange={(e) => setReason(e.target.value)} className="input-field" />
                    <input placeholder="Side effects (if any)" value={sideEffects} onChange={(e) => setSideEffects(e.target.value)} className="input-field" />
                    <button type="submit" className="btn-primary">Save Event</button>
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
  const { t } = useTranslation();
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

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.allergies')}</h1>
        <form onSubmit={handleAdd} className="card-surface grid gap-3 p-4 sm:grid-cols-4">
          <input required placeholder="Allergen (e.g. Penicillin)" value={allergen} onChange={(e) => setAllergen(e.target.value)} className="input-field" />
          <input placeholder="Reaction (if known)" value={reaction} onChange={(e) => setReaction(e.target.value)} className="input-field" />
          <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="input-field">
            <option value="unknown">Severity: Unknown</option>
            <option value="mild">Mild</option>
            <option value="moderate">Moderate</option>
            <option value="severe">Severe</option>
          </select>
          <button type="submit" className="btn-primary">Add Allergy</button>
        </form>

        <div className="space-y-3">
          {visibleAllergies.length === 0 ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            visibleAllergies.map((a) => (
              <div key={a.id} className="card-surface flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-red-600 p-4">
                <div>
                  <div className="font-bold text-red-800 dark:text-red-300">{a.allergen}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Reaction: {a.reaction || t('common.notRecorded')} • Date: {a.recorded_date} • Source: {a.author_name} ({a.source_type})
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
  const { t } = useTranslation();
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
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.investigations')}</h1>
        <form onSubmit={handleAdd} className="card-surface grid gap-3 p-4 sm:grid-cols-5">
          <input required placeholder="Test name (e.g. CBC)" value={testName} onChange={(e) => setTestName(e.target.value)} className="input-field" />
          <input placeholder="Hospital / Lab" value={lab} onChange={(e) => setLab(e.target.value)} className="input-field" />
          <input placeholder="Parameter (e.g. Hb)" value={paramName} onChange={(e) => setParamName(e.target.value)} className="input-field" />
          <input placeholder="Result (e.g. 12.1 g/dL)" value={paramVal} onChange={(e) => setParamVal(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">Add Investigation</button>
        </form>

        <input
          placeholder="Search investigations by test or lab..."
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          className="input-field max-w-sm"
        />

        <div className="space-y-3">
          {visibleItems.length === 0 ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            visibleItems.map((inv) => (
              <div key={inv.id} className="card-surface space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold">{inv.test_name}</div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    <StatusBadge status={inv.verification_status} />
                  </div>
                </div>
                <div className="text-xs text-slate-500">
                  Date: {inv.ordered_date} • Lab: {inv.hospital_or_lab || t('common.notRecorded')}
                </div>
                {inv.results?.length > 0 && (
                  <div className="grid gap-2 pt-2 sm:grid-cols-3">
                    {inv.results.map((r: any) => (
                      <div key={r.id} className="rounded bg-slate-50 p-2 text-xs dark:bg-slate-800">
                        <div className="font-semibold">{r.parameter_name}</div>
                        <div>{r.result_value} {r.unit || ''}</div>
                        {r.reference_range && <div className="text-[11px] text-slate-500">Ref: {r.reference_range}</div>}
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
  const { t } = useTranslation();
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
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.outcomes')}</h1>
        <form onSubmit={handleAdd} className="card-surface grid gap-3 p-4 sm:grid-cols-5">
          <input required placeholder="Treatment / Medicine" value={treatmentName} onChange={(e) => setTreatmentName(e.target.value)} className="input-field" />
          <select value={outcomeStatus} onChange={(e) => setOutcomeStatus(e.target.value)} className="input-field">
            <option value="improved">Improved</option>
            <option value="no_change">No Change</option>
            <option value="worsened">Worsened</option>
            <option value="adverse_reaction">Adverse Reaction</option>
            <option value="unknown">Unknown</option>
          </select>
          <input placeholder="Side effects" value={sideEffects} onChange={(e) => setSideEffects(e.target.value)} className="input-field" />
          <input placeholder="Your feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">Record Outcome</button>
        </form>

        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            items.map((o) => (
              <div key={o.id} className="card-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold">{o.treatment_name}</div>
                  <StatusBadge status={o.outcome_status} />
                </div>
                <div className="mt-1 text-xs text-slate-500">{o.recorded_date} • By {o.recorded_by_name}</div>
                {o.patient_feedback && <p className="mt-2 text-xs">Patient feedback: {o.patient_feedback}</p>}
                {o.doctor_notes && <p className="mt-1 text-xs">Doctor notes: {o.doctor_notes}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const FollowupsPage: React.FC = () => {
  const { t } = useTranslation();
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
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.followups')}</h1>
        <form onSubmit={handleAdd} className="card-surface grid gap-3 p-4 sm:grid-cols-4">
          <input required placeholder="Follow-up title" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" />
          <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field" />
          <input placeholder="Hospital / Specialist" value={hospital} onChange={(e) => setHospital(e.target.value)} className="input-field" />
          <button type="submit" className="btn-primary">Add Follow-up</button>
        </form>

        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            items.map((f) => (
              <div key={f.id} className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="font-bold">{f.title}</div>
                  <div className="text-xs text-slate-500">Due: {f.due_date} • {f.hospital_name || t('common.notRecorded')}</div>
                  {f.instructions && <div className="mt-1 text-xs">{f.instructions}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={f.status} />
                  {f.status === 'pending' && (
                    <button type="button" onClick={() => markComplete(f.id)} className="btn-secondary py-1 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Complete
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
  const { t } = useTranslation();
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

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.documents')}</h1>
          <Link to="/patient/add-record/photo" className="btn-primary">Upload Prescription / Report</Link>
        </div>

        <input
          placeholder="Search uploaded documents..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input-field max-w-sm"
        />

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            filtered.map((d) => (
              <div key={d.id} className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-[#2563EB]" />
                  <div>
                    <div className="font-semibold">{d.file_name}</div>
                    <div className="text-xs text-slate-500">
                      {d.document_type} • {(d.file_size_bytes / 1024).toFixed(1)} KB • {d.created_at.slice(0, 10)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={d.extraction_status} />
                  <button type="button" onClick={() => handleOpenFile(d.id, d.file_name)} className="btn-secondary py-1 text-xs">
                    Preview
                  </button>
                  <button type="button" onClick={() => handleDelete(d.id)} className="btn-secondary py-1 text-xs text-red-600">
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
