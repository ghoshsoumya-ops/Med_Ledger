import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Brain, FlaskConical, Pill, ShieldAlert, Stethoscope } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

type Tab = 'briefing' | 'journey' | 'medicines' | 'consultation';

const EVENT_TYPE_BN: Record<string, string> = {
  visit: 'ভিজিট',
  consultation: 'পরামর্শ',
  medicine: 'ওষুধ',
  allergy: 'অ্যালার্জি',
  investigation: 'পরীক্ষা',
  followup: 'ফলো-আপ',
  outcome: 'ফলাফল',
  diagnosis: 'রোগ নির্ণয়',
  document: 'নথিপত্র',
};

function eventCategoryClass(eventType: string): string {
  switch ((eventType || '').toLowerCase()) {
    case 'allergy':
      return 'ml-cat-allergy';
    case 'medicine':
    case 'medication':
      return 'ml-cat-medicine';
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

export const DoctorPatientWorkspacePage: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  const [tab, setTab] = useState<Tab>('briefing');
  const [workspace, setWorkspace] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Briefing state
  const [reason, setReason] = useState(() =>
    i18n.language === 'bn'
      ? 'রোগী বারবার জ্বরের সমস্যা নিয়ে এসেছেন'
      : 'Patient presents with recurring fever'
  );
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
      setSaveSuccess(
        tr(
          'Consultation saved to PostgreSQL and Geniffy patient memory.',
          'পরামর্শ PostgreSQL এবং Geniffy রোগীর মেমরিতে সংরক্ষিত হয়েছে।'
        )
      );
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
        <div className="card-surface ml-cat-allergy border-l-4 border-l-[#494035] p-6 text-sm text-[#332C24] dark:text-[#D8C8B4]">
          <div className="font-bold">{tr('Access Denied or Unavailable', 'অ্যাক্সেস প্রত্যাখ্যাত বা অনুপলব্ধ')}</div>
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
        <div className="card-surface ml-cat-consultation flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-xs font-semibold uppercase text-[#6E7C61] dark:text-[#D8C8B4]">
              {workspace.patient.medledger_patient_code} • {tr('Active Consent until', 'সক্রিয় অনুমতির মেয়াদ')} {workspace.consent_grant.expires_at.slice(0, 16).replace('T', ' ')}
            </div>
            <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{workspace.patient.full_name}</h1>
            <div className="text-xs text-[#625749] dark:text-[#C5B39C]">
              {workspace.patient.gender || t('common.notRecorded')} • {tr('Blood:', 'রক্তের গ্রুপ:')} {workspace.patient.blood_group || t('common.notRecorded')} • {workspace.patient.district || tr('West Bengal', 'পশ্চিমবঙ্গ')}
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
                    ? 'bg-[#2F4A3A] text-white dark:bg-[#6E7C61]'
                    : 'bg-[#EDE5D8] text-[#494035] dark:bg-[#1D3025] dark:text-[#D8C8B4]'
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
            <form onSubmit={handleGenerateBriefing} className="card-surface ml-cat-consultation flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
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
                  <div className="rounded-xl border border-[#9B8D7A] bg-[#EDE5D8] p-3 text-xs text-[#494035] dark:border-[#625749] dark:bg-[#332C24]/40 dark:text-[#D8C8B4]">
                    {briefing.memory_retrieval.mock_notice}
                  </div>
                )}

                {/* Bilingual Summary Banner */}
                <div className="card-surface ml-cat-share border-l-4 border-l-[#6E7C61] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#625749] dark:text-[#C5B39C]">
                    <span className="font-bold uppercase text-[#6E7C61] dark:text-[#D8C8B4]">{t('briefing.bilingualRecap')}</span>
                    <span>
                      {tr('Memory:', 'মেমরি:')} <strong>{briefing.memory_retrieval.mode}</strong> • {tr('Retrieved:', 'সংগ্রহের সময়:')} {briefing.memory_retrieval.retrieved_at.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium">{briefing.bilingual_briefing.en}</p>
                  <p className="mt-1.5 text-sm text-[#494035] dark:text-[#D8C8B4]">{briefing.bilingual_briefing.bn}</p>
                </div>

                {/* Critical Allergies & Conflicts Side by Side */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface ml-cat-allergy border-2 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#332C24] dark:text-[#D8C8B4]">
                      <ShieldAlert className="h-4 w-4" /> {t('briefing.allergies')}
                    </h3>
                    {briefing.critical_allergies.length === 0 ? (
                      <p className="mt-2 text-xs text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-2 text-xs">
                        {briefing.critical_allergies.map((a: any) => (
                          <li key={a.id} className="rounded bg-[#F5EFE4]/75 p-2.5 dark:bg-[#26211B]/50">
                            <div className="font-bold text-[#332C24] dark:text-[#D8C8B4]">{a.allergen} ({a.severity})</div>
                            <div>{tr('Reaction:', 'প্রতিক্রিয়া:')} {a.reaction}</div>
                            <div className="text-[11px] text-[#625749] dark:text-[#C5B39C]">{a.recorded_date} • {a.author_name} ({a.source_type})</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="card-surface ml-cat-followup border-2 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#494035] dark:text-[#D8C8B4]">
                      <AlertTriangle className="h-4 w-4" /> {t('briefing.conflicts')}
                    </h3>
                    {briefing.conflicts_and_uncertainties.length === 0 ? (
                      <p className="mt-2 text-xs text-[#625749] dark:text-[#C5B39C]">{tr('No conflicts detected.', 'কোনো অসঙ্গতি পাওয়া যায়নি।')}</p>
                    ) : (
                      <ul className="mt-2 space-y-2 text-xs">
                        {briefing.conflicts_and_uncertainties.map((c: any) => (
                          <li key={c.id} className="rounded bg-[#F5EFE4]/75 p-2.5 dark:bg-[#332C24]/40">
                            <div className="font-bold">{c.title}</div>
                            <div>{c.description}</div>
                            <div className="mt-1 text-[11px] italic text-[#494035] dark:text-[#C5B39C]">
                              {tr('Review:', 'পর্যালোচনা:')} {c.recommended_review}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Medicines & Conditions */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface ml-cat-medicine p-4 text-xs">
                    <h3 className="text-sm font-bold">{t('briefing.currentMeds')}</h3>
                    {briefing.current_medicines.length === 0 ? (
                      <p className="mt-2 text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {briefing.current_medicines.map((m: any) => (
                          <li key={m.id} className="flex justify-between rounded border border-[#D2C7B8] bg-[#F5EFE4]/55 p-2 dark:border-[#9B8D7A]/30 dark:bg-[#16251C]/50">
                            <span><strong>{m.name}</strong> {m.dosage} • {m.frequency}</span>
                            <StatusBadge status={m.status} />
                          </li>
                        ))}
                      </ul>
                    )}

                    <h3 className="mt-4 text-sm font-bold">{t('briefing.previousMeds')}</h3>
                    {briefing.previous_medicines.length === 0 ? (
                      <p className="mt-1 text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {briefing.previous_medicines.map((m: any) => (
                          <li key={m.id} className="rounded border border-[#D2C7B8] bg-[#F5EFE4]/55 p-2 dark:border-[#9B8D7A]/30 dark:bg-[#16251C]/50">
                            <div className="flex justify-between">
                              <strong>{m.name} {m.dosage}</strong>
                              <StatusBadge status={m.status} />
                            </div>
                            {m.doctor_outcome && <div className="mt-1 text-[#625749] dark:text-[#C5B39C]">{m.doctor_outcome}</div>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="card-surface ml-cat-followup p-4 text-xs">
                    <h3 className="text-sm font-bold">{t('briefing.ongoingConditions')}</h3>
                    {briefing.ongoing_conditions.length === 0 ? (
                      <p className="mt-2 text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {briefing.ongoing_conditions.map((d: any) => (
                          <li key={d.id}>• <strong>{d.condition_name}</strong> ({d.diagnosed_date})</li>
                        ))}
                      </ul>
                    )}

                    <h3 className="mt-4 text-sm font-bold">{t('briefing.outcomes')}</h3>
                    {briefing.treatment_outcomes.length === 0 ? (
                      <p className="mt-1 text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {briefing.treatment_outcomes.map((o: any) => (
                          <li key={o.id}>• <strong>{o.treatment_name}</strong>: {o.outcome_status} ({o.recorded_date})</li>
                        ))}
                      </ul>
                    )}

                    <h3 className="mt-4 text-sm font-bold">{t('briefing.followups')}</h3>
                    {briefing.pending_followups.length === 0 ? (
                      <p className="mt-1 text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {briefing.pending_followups.map((f: any) => (
                          <li key={f.id}>• {f.title} ({tr('Due:', 'নির্ধারিত তারিখ:')} {f.due_date})</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Recent Investigations */}
                <div className="card-surface ml-cat-investigation p-4 text-xs">
                  <h3 className="text-sm font-bold">{t('briefing.investigations')}</h3>
                  {briefing.recent_investigations.length === 0 ? (
                    <p className="mt-2 text-[#625749] dark:text-[#C5B39C]">{t('common.notRecorded')}</p>
                  ) : (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {briefing.recent_investigations.map((inv: any) => (
                        <div key={inv.id} className="rounded border border-[#D2C7B8] bg-[#F5EFE4]/60 p-2.5 dark:border-[#9B8D7A]/30 dark:bg-[#16251C]/50">
                          <div className="font-bold">{inv.test_name} ({inv.ordered_date})</div>
                          <div className="text-[#625749] dark:text-[#C5B39C]">{inv.hospital_or_lab}</div>
                          {inv.results?.map((r: any, idx: number) => (
                            <div key={idx}>{r.parameter_name}: <strong>{r.result_value}</strong> {r.unit} ({r.abnormal_flag || tr('normal', 'স্বাভাবিক')})</div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Geniffy Memory Context */}
                <div className="card-surface ml-cat-share p-4 text-xs">
                  <h3 className="text-sm font-bold">{t('briefing.memoryContext')}</h3>
                  <pre className="mt-2 whitespace-pre-wrap rounded bg-[#F7F3EC] p-3 font-sans text-xs dark:bg-[#111D16]">
                    {briefing.memory_retrieval.briefing_text}
                  </pre>
                  <p className="mt-2 text-[11px] text-[#625749] dark:text-[#C5B39C]">{briefing.clinical_responsibility_notice}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: JOURNEY */}
        {tab === 'journey' && (
          <div className="space-y-3">
            {workspace.journey.map((ev: any) => {
              const typeLabel = isBn
                ? EVENT_TYPE_BN[(ev.event_type || '').toLowerCase()] || ev.event_type.toUpperCase()
                : ev.event_type.toUpperCase();
              return (
                <div key={`${ev.event_type}-${ev.id}`} className={`card-surface ${eventCategoryClass(ev.event_type)} p-4 text-xs`}>
                  <div className="flex justify-between font-bold">
                    <span>[{typeLabel}] {ev.title}</span>
                    <span>{ev.date}</span>
                  </div>
                  <p className="mt-1 text-[#494035] dark:text-[#D8C8B4]">{ev.details}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: MEDICINES */}
        {tab === 'medicines' && (
          <div className="space-y-3">
            {workspace.medicines.map((m: any) => (
              <div key={m.id} className="card-surface ml-cat-medicine flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="text-sm font-bold">{m.name} {m.dosage}</div>
                  <div className="text-[#625749] dark:text-[#C5B39C]">{m.frequency} • {m.hospital_name} • {m.prescribed_date}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.status} />
                  {m.status === 'active' && (
                    <button type="button" onClick={() => handleDiscontinueMed(m.id)} className="btn-danger py-1 text-xs">
                      {tr('Discontinue', 'বন্ধ করুন')}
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
              <div className="card-surface ml-cat-allergy space-y-2 p-4">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Pill className="h-4 w-4 text-[#332C24] dark:text-[#D8C8B4]" />
                  <span>{t('doctor.allergyCheck')}</span>
                </div>
                <div className="flex gap-2">
                  <input placeholder={tr('e.g. Amoxicillin 500 mg', 'যেমন: Amoxicillin 500 mg')} value={proposedMed} onChange={(e) => setProposedMed(e.target.value)} className="input-field" />
                  <button type="button" onClick={handleCheckAllergy} className="btn-secondary text-xs">{tr('Check', 'যাচাই করুন')}</button>
                </div>
                {allergyCheckRes && (
                  <div className={`rounded p-2.5 text-xs ${allergyCheckRes.has_alerts ? 'bg-[#E2D4C2] text-[#332C24] dark:bg-[#26211B]/50 dark:text-[#D8C8B4]' : 'bg-[#EEF1EA] text-[#2F4A3A] dark:bg-[#1D3025]/40 dark:text-[#D8C8B4]'}`}>
                    {allergyCheckRes.has_alerts
                      ? allergyCheckRes.alerts.map((a: any) => <div key={a.allergy_id}><strong>{tr('ALERT:', 'সতর্কতা:')}</strong> {a.reason}</div>)
                      : tr('No allergy match found in recorded history.', 'নথিভুক্ত ইতিহাসে কোনো অ্যালার্জির মিল পাওয়া যায়নি।')}
                  </div>
                )}
              </div>

              <div className="card-surface ml-cat-investigation space-y-2 p-4">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <FlaskConical className="h-4 w-4 text-[#494035] dark:text-[#D8C8B4]" />
                  <span>{t('doctor.investigationCheck')}</span>
                </div>
                <div className="flex gap-2">
                  <input placeholder={tr('e.g. CBC', 'যেমন: CBC')} value={proposedTest} onChange={(e) => setProposedTest(e.target.value)} className="input-field" />
                  <button type="button" onClick={handleCheckInvestigation} className="btn-secondary text-xs">{tr('Check', 'যাচাই করুন')}</button>
                </div>
                {invCheckRes && (
                  <div className={`rounded p-2.5 text-xs ${invCheckRes.has_warnings ? 'bg-[#EDE5D8] text-[#494035] dark:bg-[#332C24]/40 dark:text-[#D8C8B4]' : 'bg-[#EEF1EA] text-[#2F4A3A] dark:bg-[#1D3025]/40 dark:text-[#D8C8B4]'}`}>
                    {invCheckRes.has_warnings
                      ? invCheckRes.warnings.map((w: any) => <div key={w.investigation_id}><strong>{tr('WARNING:', 'সতর্কবার্তা:')}</strong> {w.reason}</div>)
                      : tr('No recent equivalent investigation found within lookback period.', 'সাম্প্রতিক পর্যবেক্ষণ সময়ে সমতুল্য কোনো পরীক্ষা পাওয়া যায়নি।')}
                  </div>
                )}
              </div>
            </div>

            {saveSuccess && <div className="rounded-xl bg-[#EEF1EA] p-3 text-xs text-[#2F4A3A] dark:bg-[#1D3025]/50 dark:text-[#D8C8B4]">{saveSuccess}</div>}

            <form onSubmit={handleSaveConsultation} className="card-surface ml-cat-consultation space-y-4 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Stethoscope className="h-4 w-4 text-[#6E7C61] dark:text-[#D8C8B4]" /> {tr('Record New Consultation (PostgreSQL + Geniffy)', 'নতুন পরামর্শ নথিভুক্ত করুন (PostgreSQL + Geniffy)')}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="input-field" />
                <input required placeholder={tr('Reason for consultation', 'পরামর্শের কারণ')} value={reason} onChange={(e) => setReason(e.target.value)} className="input-field" />
                <input placeholder={tr('Diagnosis', 'রোগ নির্ণয়')} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="input-field" />
                <input placeholder={tr('Order Investigation (optional)', 'পরীক্ষার নির্দেশ দিন (ঐচ্ছিক)')} value={newTestName} onChange={(e) => setNewTestName(e.target.value)} className="input-field" />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input placeholder={tr('Prescribe Medicine', 'ওষুধ লিখুন')} value={newMedName} onChange={(e) => setNewMedName(e.target.value)} className="input-field" />
                <input placeholder={tr('Dosage', 'মাত্রা (Dosage)')} value={newMedDose} onChange={(e) => setNewMedDose(e.target.value)} className="input-field" />
                <input placeholder={tr('Frequency', 'সেবনবিধি (Frequency)')} value={newMedFreq} onChange={(e) => setNewMedFreq(e.target.value)} className="input-field" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input placeholder={tr('Follow-up Title (optional)', 'ফলো-আপ শিরোনাম (ঐচ্ছিক)')} value={followupTitle} onChange={(e) => setFollowupTitle(e.target.value)} className="input-field" />
                <input type="date" value={followupDate} onChange={(e) => setFollowupDate(e.target.value)} className="input-field" />
              </div>
              <textarea rows={3} placeholder={tr('Clinical Notes', 'ক্লিনিকাল নোট')} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
              <button type="submit" className="btn-primary w-full">{tr('Save Verified Consultation', 'যাচাইকৃত পরামর্শ সংরক্ষণ করুন')}</button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
};
