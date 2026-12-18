import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CalendarClock,
  FileText,
  Pill,
  PlusCircle,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

export const PatientDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest('/patients/me/dashboard')
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const isBn = i18n.language === 'bn';

  return (
    <AppShell>
      {loading ? (
        <div className="card-surface p-6 text-sm">{t('common.loading')}</div>
      ) : error ? (
        <div className="card-surface p-6 text-sm text-red-600">{error}</div>
      ) : (
        <div className="space-y-6">
          {/* Mock Mode Honest Disclosure */}
          {data.memory_status?.mode === 'mock' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {t('common.mockModeBanner')}
            </div>
          )}

          {/* Welcome Header */}
          <div className="card-surface flex flex-col justify-between gap-4 p-6 md:flex-row md:items-center">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                {t('patient.patientCode')}: {data.patient.medledger_patient_code}
              </div>
              <h1 className="mt-1 text-2xl font-bold text-[#102A43] dark:text-white">
                {t('patient.welcome')}, {data.patient.full_name}
              </h1>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {data.patient.district || t('common.notRecorded')} • Blood Group:{' '}
                {data.patient.blood_group || t('common.notRecorded')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/patient/add-record" className="btn-primary">
                <PlusCircle className="h-4 w-4" />
                <span>{t('patient.quickAdd')}</span>
              </Link>
              <Link to="/patient/passport" className="btn-secondary">
                <QrCode className="h-4 w-4 text-red-600" />
                <span>{t('patient.emergencyCard')}</span>
              </Link>
            </div>
          </div>

          {/* Next Important Action (Care Continuity Tracker) */}
          {data.next_important_action && (
            <Link
              to={data.next_important_action.link}
              className="card-surface flex items-center justify-between border-l-4 border-l-[#2563EB] p-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
            >
              <div>
                <div className="text-xs font-semibold uppercase text-[#2563EB]">{t('patient.nextAction')}</div>
                <div className="mt-0.5 text-sm font-medium">
                  {isBn ? data.next_important_action.title_bn : data.next_important_action.title_en}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          )}

          {/* Overview Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">{t('patient.recentVisits')}</div>
              <div className="mt-1 text-2xl font-bold">{data.stats.visits_count}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">{t('patient.activeMedicines')}</div>
              <div className="mt-1 text-2xl font-bold text-[#0D9488]">{data.stats.active_medicines_count}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">{t('patient.recordedAllergies')}</div>
              <div className="mt-1 text-2xl font-bold text-red-600">{data.stats.allergies_count}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">{t('patient.memoryStatus')}</div>
              <div className="mt-1 flex items-center gap-2">
                <Brain className="h-5 w-5 text-[#2563EB]" />
                <span className="text-sm font-semibold">
                  {data.memory_status.mode === 'live' ? t('common.liveModeBadge') : t('common.mockModeBadge')}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.memory_status.records_count} memories • {data.memory_status.space_id}
              </div>
            </div>
          </div>

          {/* Grid Panels */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Allergies */}
            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-red-700 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  <span>{t('patient.recordedAllergies')}</span>
                </h2>
                <Link to="/patient/allergies" className="text-xs text-[#2563EB] hover:underline">
                  Manage
                </Link>
              </div>
              {data.allergies.length === 0 ? (
                <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
              ) : (
                <ul className="space-y-2">
                  {data.allergies.map((a: any) => (
                    <li key={a.id} className="flex items-center justify-between rounded-lg bg-red-50/70 p-3 text-xs dark:bg-red-950/30">
                      <div>
                        <div className="font-semibold text-red-900 dark:text-red-200">{a.allergen}</div>
                        <div className="text-red-700 dark:text-red-300">{a.reaction || t('common.notRecorded')}</div>
                      </div>
                      <StatusBadge status={a.severity} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Active Medicines */}
            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Pill className="h-4 w-4 text-[#0D9488]" />
                  <span>{t('patient.activeMedicines')}</span>
                </h2>
                <Link to="/patient/medicines" className="text-xs text-[#2563EB] hover:underline">
                  View all
                </Link>
              </div>
              {data.current_medicines.length === 0 ? (
                <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
              ) : (
                <ul className="space-y-2">
                  {data.current_medicines.map((m: any) => (
                    <li key={m.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                      <div>
                        <div className="font-semibold">{m.name} {m.dosage}</div>
                        <div className="text-slate-500">{m.frequency} • {m.hospital_name || t('common.notRecorded')}</div>
                      </div>
                      <StatusBadge status={m.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recent Visits */}
            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                  <span>{t('patient.recentVisits')}</span>
                </h2>
                <Link to="/patient/journey" className="text-xs text-[#2563EB] hover:underline">
                  {t('nav.journey')}
                </Link>
              </div>
              {data.recent_visits.length === 0 ? (
                <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
              ) : (
                <ul className="space-y-2">
                  {data.recent_visits.map((v: any) => (
                    <li key={v.id} className="rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{v.hospital_name}</span>
                        <span className="text-slate-500">{v.visit_date}</span>
                      </div>
                      <div className="mt-1 text-slate-600 dark:text-slate-300">{v.reason_for_visit}</div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <StatusBadge status={v.verification_status} />
                        <span className="text-[11px] text-slate-400">{v.source_type}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Upcoming Follow-ups & Recent Documents */}
            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <CalendarClock className="h-4 w-4 text-amber-600" />
                  <span>{t('patient.upcomingFollowups')}</span>
                </h2>
                <Link to="/patient/followups" className="text-xs text-[#2563EB] hover:underline">
                  Manage
                </Link>
              </div>
              {data.upcoming_followups.length === 0 ? (
                <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
              ) : (
                <ul className="space-y-2">
                  {data.upcoming_followups.map((f: any) => (
                    <li key={f.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                      <div>
                        <div className="font-semibold">{f.title}</div>
                        <div className="text-slate-500">{f.due_date} • {f.hospital_name || t('common.notRecorded')}</div>
                      </div>
                      <StatusBadge status={f.status} />
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" />
                    Recent Documents
                  </span>
                  <Link to="/patient/documents" className="text-[#2563EB] hover:underline">
                    All Docs
                  </Link>
                </div>
                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {data.recent_documents.length === 0
                    ? t('common.noRecords')
                    : data.recent_documents.map((d: any) => (
                        <div key={d.id} className="flex justify-between">
                          <span className="truncate">{d.file_name}</span>
                          <span>{d.extraction_status}</span>
                        </div>
                      ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
