import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Brain, FlaskConical, Pill, ShieldAlert, Stethoscope } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

type Tab = 'briefing' | 'journey' | 'medicines' | 'consultation';

export const DoctorPatientWorkspacePage: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const { t, i18n } = useTranslation();

  const [tab, setTab] = useState<Tab>('briefing');
  const [workspace, setWorkspace] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Briefing state
  const [reason, setReason] = useState('Patient presents with recurring fever');
  const [briefing, setBriefing] = useState<any>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);

  // Clinical Safety Engine live checks
  const [proposedMed, setProposedMed] = useState('');
  const [allergyCheckRes, setAllergyCheckRes] = useState<any>(null);
  const [proposedTest, setProposedTest] = useState('');
  const [invCheckRes, setInvCheckRes] = useState<any>(null);

  // Add consultation state
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [newMedName, setNewMedName] = useState('');
  const [newMedDose, setNewMedDose] = useState('');
  const [newMedFreq, setNewMedFreq] = useState('');
  const [newTestName, setNewTestName] = useState('');
  const [followupTitle, setFollowupTitle] = useState('');
  const [followupDate, setFollowupDate] = useState('');
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const loadWorkspace = useCallback(() => {
    if (!patientId) return;
    apiRequest(`/doctors/patients/${patientId}/workspace`)
      .then(setWorkspace)
      .catch((e) => setError(e.message));
  }, [patientId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleGenerateBriefing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return;
    setBriefingLoading(true);
    setError(null);
    try {
      const res = await apiRequest('/briefing', {
        method: 'POST',
        body: JSON.stringify({ patient_id: patientId, reason_for_consultation: reason }),
      });
      setBriefing(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBriefingLoading(false);
    }
  };

  const handleCheckAllergy = async () => {
    if (!patientId || !proposedMed.trim()) return;
    const res = await apiRequest('/clinical/check-allergy', {
      method: 'POST',
      body: JSON.stringify({ patient_id: patientId, proposed_medicine: proposedMed }),
    });
    setAllergyCheckRes(res);
  };

  const handleCheckInvestigation = async () => {
    if (!patientId || !proposedTest.trim()) return;
    const res = await apiRequest('/clinical/check-investigation', {
      method: 'POST',
      body: JSON.stringify({ patient_id: patientId, test_name: proposedTest }),
    });
    setInvCheckRes(res);
  };

  const handleSaveConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !workspace) return;
    setSaveSuccess(null);
    try {
      await apiRequest('/visits', {
        method: 'POST',
        body: JSON.stringify({
          patient_id: patientId,
          hospital_name: 'Referral Hospital Consultation',
          visit_date: visitDate,
          reason_for_visit: reason,
          diagnosis: diagnosis || null,
          clinical_notes: notes || null,
          language: i18n.language === 'bn' ? 'bn' : 'en',
          medicines: newMedName.trim()
            ? [{ name: newMedName.trim(), dosage: newMedDose || null, frequency: newMedFreq || null, status: 'active' }]
            : [],
          investigations: newTestName.trim()
            ? [{ test_name: newTestName.trim(), ordered_date: visitDate, status: 'pending' }]
            : [],
          followup_title: followupTitle || null,
          followup_due_date: followupDate || null,
        }),
      });
      setSaveSuccess('Consultation saved to PostgreSQL and Geniffy patient memory.');
      setDiagnosis('');
      setNotes('');
      setNewMedName('');
      setNewMedDose('');
      setNewMedFreq('');
      setNewTestName('');
      loadWorkspace();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDiscontinueMed = async (medId: string) => {
    await apiRequest(`/medicines/${medId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'discontinued_by_doctor',
        reason: 'Discontinued during doctor consultation',
      }),
    });
    loadWorkspace();
  };

  if (error) {
    return (
      <AppShell>
        <div className="card-surface border-l-4 border-l-red-600 p-6 text-sm text-red-700 dark:text-red-300">
          <div className="font-bold">Access Denied or Unavailable</div>
          <p className="mt-1">{error}</p>
        </div>
      </AppShell>
    );
  }

  if (!workspace) {
    return (
      <AppShell>
        <div className="card-surface p-6 text-sm">{t('common.loading')}</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Patient Banner */}
        <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-xs font-semibold uppercase text-[#0D9488]">
              {workspace.patient.medledger_patient_code} • Active Consent until {workspace.consent_grant.expires_at.slice(0, 16).replace('T', ' ')}
            </div>
            <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{workspace.patient.full_name}</h1>
            <div className="text-xs text-slate-500">
              {workspace.patient.gender || t('common.notRecorded')} • Blood: {workspace.patient.blood_group || t('common.notRecorded')} • {workspace.patient.district || 'West Bengal'}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              ['briefing', t('nav.briefing')],
              ['journey', t('nav.journey')],
              ['medicines', t('nav.medicines')],
              ['consultation', t('nav.addConsultation')],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  tab === key
                    ? 'bg-[#102A43] text-white dark:bg-[#0D9488]'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: <30s MEDICAL BRIEFING */}
        {tab === 'briefing' && (
          <div className="space-y-5">
            <form onSubmit={handleGenerateBriefing} className="card-surface flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-semibold">{t('doctor.reasonForConsultation')}</label>
                <input
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={briefingLoading} className="btn-primary">
                <Brain className="h-4 w-4" />
                <span>{briefingLoading ? t('common.loading') : t('doctor.generateBriefing')}</span>
              </button>
            </form>

            {briefing && (
              <div className="space-y-4">
                {briefing.memory_retrieval?.mock_notice && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {briefing.memory_retrieval.mock_notice}
                  </div>
                )}

                {/* Bilingual Summary Banner */}
                <div className="card-surface border-l-4 border-l-[#0D9488] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold uppercase text-[#0D9488]">{t('briefing.bilingualRecap')}</span>
                    <span>
                      Memory: <strong>{briefing.memory_retrieval.mode}</strong> • Retrieved: {briefing.memory_retrieval.retrieved_at.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium">{briefing.bilingual_briefing.en}</p>
                  <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">{briefing.bilingual_briefing.bn}</p>
                </div>

                {/* Critical Allergies & Conflicts Side by Side */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface border-2 border-red-300 p-4 dark:border-red-900">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-red-700 dark:text-red-400">
                      <ShieldAlert className="h-4 w-4" /> {t('briefing.allergies')}
                    </h3>
                    {briefing.critical_allergies.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-2 text-xs">
                        {briefing.critical_allergies.map((a: any) => (
                          <li key={a.id} className="rounded bg-red-50 p-2.5 dark:bg-red-950/40">
                            <div className="font-bold text-red-900 dark:text-red-200">{a.allergen} ({a.severity})</div>
                            <div>Reaction: {a.reaction}</div>
                            <div className="text-[11px] text-slate-500">{a.recorded_date} • {a.author_name} ({a.source_type})</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="card-surface border-2 border-amber-300 p-4 dark:border-amber-900">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="h-4 w-4" /> {t('briefing.conflicts')}
                    </h3>
                    {briefing.conflicts_and_uncertainties.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No conflicts detected.</p>
                    ) : (
                      <ul className="mt-2 space-y-2 text-xs">
                        {briefing.conflicts_and_uncertainties.map((c: any) => (
                          <li key={c.id} className="rounded bg-amber-50 p-2.5 dark:bg-amber-950/30">
                            <div className="font-bold">{c.title}</div>
                            <div>{c.description}</div>
                            <div className="mt-1 text-[11px] italic text-slate-600 dark:text-slate-400">
                              Review: {c.recommended_review}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Medicines & Conditions */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface p-4 text-xs">
                    <h3 className="text-sm font-bold">{t('briefing.currentMeds')}</h3>
                    {briefing.current_medicines.length === 0 ? (
                      <p className="mt-2 text-slate-500">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {briefing.current_medicines.map((m: any) => (
                          <li key={m.id} className="flex justify-between rounded border border-slate-100 p-2 dark:border-slate-800">
                            <span><strong>{m.name}</strong> {m.dosage} • {m.frequency}</span>
                            <StatusBadge status={m.status} />
                          </li>
                        ))}
                      </ul>
                    )}

                    <h3 className="mt-4 text-sm font-bold">{t('briefing.previousMeds')}</h3>
                    {briefing.previous_medicines.length === 0 ? (
                      <p className="mt-1 text-slate-500">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {briefing.previous_medicines.map((m: any) => (
                          <li key={m.id} className="rounded border border-slate-100 p-2 dark:border-slate-800">
                            <div className="flex justify-between">
                              <strong>{m.name} {m.dosage}</strong>
                              <StatusBadge status={m.status} />
                            </div>
                            {m.doctor_outcome && <div className="mt-1 text-slate-500">{m.doctor_outcome}</div>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="card-surface p-4 text-xs">
                    <h3 className="text-sm font-bold">{t('briefing.ongoingConditions')}</h3>
                    {briefing.ongoing_conditions.length === 0 ? (
                      <p className="mt-2 text-slate-500">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {briefing.ongoing_conditions.map((d: any) => (
                          <li key={d.id}>• <strong>{d.condition_name}</strong> ({d.diagnosed_date})</li>
                        ))}
                      </ul>
                    )}

                    <h3 className="mt-4 text-sm font-bold">{t('briefing.outcomes')}</h3>
                    {briefing.treatment_outcomes.length === 0 ? (
                      <p className="mt-1 text-slate-500">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {briefing.treatment_outcomes.map((o: any) => (
                          <li key={o.id}>• <strong>{o.treatment_name}</strong>: {o.outcome_status} ({o.recorded_date})</li>
                        ))}
                      </ul>
                    )}

                    <h3 className="mt-4 text-sm font-bold">{t('briefing.followups')}</h3>
                    {briefing.pending_followups.length === 0 ? (
                      <p className="mt-1 text-slate-500">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {briefing.pending_followups.map((f: any) => (
                          <li key={f.id}>• {f.title} (Due: {f.due_date})</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Recent Investigations */}
                <div className="card-surface p-4 text-xs">
                  <h3 className="text-sm font-bold">{t('briefing.investigations')}</h3>
                  {briefing.recent_investigations.length === 0 ? (
                    <p className="mt-2 text-slate-500">{t('common.notRecorded')}</p>
                  ) : (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {briefing.recent_investigations.map((inv: any) => (
                        <div key={inv.id} className="rounded border border-slate-100 p-2.5 dark:border-slate-800">
                          <div className="font-bold">{inv.test_name} ({inv.ordered_date})</div>
                          <div className="text-slate-500">{inv.hospital_or_lab}</div>
                          {inv.results?.map((r: any, idx: number) => (
                            <div key={idx}>{r.parameter_name}: <strong>{r.result_value}</strong> {r.unit} ({r.abnormal_flag || 'normal'})</div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Geniffy Memory Context */}
                <div className="card-surface p-4 text-xs">
                  <h3 className="text-sm font-bold">{t('briefing.memoryContext')}</h3>
                  <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3 font-sans text-xs dark:bg-slate-950">
                    {briefing.memory_retrieval.briefing_text}
                  </pre>
                  <p className="mt-2 text-[11px] text-slate-500">{briefing.clinical_responsibility_notice}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: JOURNEY */}
        {tab === 'journey' && (
          <div className="space-y-3">
            {workspace.journey.map((ev: any) => (
              <div key={`${ev.event_type}-${ev.id}`} className="card-surface p-4 text-xs">
                <div className="flex justify-between font-bold">
                  <span>[{ev.event_type.toUpperCase()}] {ev.title}</span>
                  <span>{ev.date}</span>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{ev.details}</p>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: MEDICINES */}
        {tab === 'medicines' && (
          <div className="space-y-3">
            {workspace.medicines.map((m: any) => (
              <div key={m.id} className="card-surface flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="text-sm font-bold">{m.name} {m.dosage}</div>
                  <div className="text-slate-500">{m.frequency} • {m.hospital_name} • {m.prescribed_date}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.status} />
                  {m.status === 'active' && (
                    <button type="button" onClick={() => handleDiscontinueMed(m.id)} className="btn-danger py-1 text-xs">
                      Discontinue
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: ADD CONSULTATION + CLINICAL SAFETY ENGINE */}
        {tab === 'consultation' && (
          <div className="space-y-6">
            {/* Deterministic Safety Engine Checks */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="card-surface space-y-2 p-4">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Pill className="h-4 w-4 text-red-600" />
                  <span>{t('doctor.allergyCheck')}</span>
                </div>
                <div className="flex gap-2">
                  <input placeholder="e.g. Amoxicillin 500 mg" value={proposedMed} onChange={(e) => setProposedMed(e.target.value)} className="input-field" />
                  <button type="button" onClick={handleCheckAllergy} className="btn-secondary text-xs">Check</button>
                </div>
                {allergyCheckRes && (
                  <div className={`rounded p-2.5 text-xs ${allergyCheckRes.has_alerts ? 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'}`}>
                    {allergyCheckRes.has_alerts
                      ? allergyCheckRes.alerts.map((a: any) => <div key={a.allergy_id}><strong>ALERT:</strong> {a.reason}</div>)
                      : 'No allergy match found in recorded history.'}
                  </div>
                )}
              </div>

              <div className="card-surface space-y-2 p-4">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <FlaskConical className="h-4 w-4 text-amber-600" />
                  <span>{t('doctor.investigationCheck')}</span>
                </div>
                <div className="flex gap-2">
                  <input placeholder="e.g. CBC" value={proposedTest} onChange={(e) => setProposedTest(e.target.value)} className="input-field" />
                  <button type="button" onClick={handleCheckInvestigation} className="btn-secondary text-xs">Check</button>
                </div>
                {invCheckRes && (
                  <div className={`rounded p-2.5 text-xs ${invCheckRes.has_warnings ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'}`}>
                    {invCheckRes.has_warnings
                      ? invCheckRes.warnings.map((w: any) => <div key={w.investigation_id}><strong>WARNING:</strong> {w.reason}</div>)
                      : 'No recent equivalent investigation found within lookback period.'}
                  </div>
                )}
              </div>
            </div>

            {saveSuccess && <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">{saveSuccess}</div>}

            <form onSubmit={handleSaveConsultation} className="card-surface space-y-4 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Stethoscope className="h-4 w-4 text-[#0D9488]" /> Record New Consultation (PostgreSQL + Geniffy)
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="input-field" />
                <input required placeholder="Reason for consultation" value={reason} onChange={(e) => setReason(e.target.value)} className="input-field" />
                <input placeholder="Diagnosis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="input-field" />
                <input placeholder="Order Investigation (optional)" value={newTestName} onChange={(e) => setNewTestName(e.target.value)} className="input-field" />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input placeholder="Prescribe Medicine" value={newMedName} onChange={(e) => setNewMedName(e.target.value)} className="input-field" />
                <input placeholder="Dosage" value={newMedDose} onChange={(e) => setNewMedDose(e.target.value)} className="input-field" />
                <input placeholder="Frequency" value={newMedFreq} onChange={(e) => setNewMedFreq(e.target.value)} className="input-field" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input placeholder="Follow-up Title (optional)" value={followupTitle} onChange={(e) => setFollowupTitle(e.target.value)} className="input-field" />
                <input type="date" value={followupDate} onChange={(e) => setFollowupDate(e.target.value)} className="input-field" />
              </div>
              <textarea rows={3} placeholder="Clinical Notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
              <button type="submit" className="btn-primary w-full">Save Verified Consultation</button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
};
