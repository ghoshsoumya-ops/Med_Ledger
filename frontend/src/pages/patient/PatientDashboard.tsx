import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CalendarClock,
  FileText,
  FlaskConical,
  Pill,
  PlusCircle,
  QrCode,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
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

  if (loading) {
    return (
      <AppShell>
        <MedLedgerHeartbeatLoader variant="card" message="Retrieving your medical records..." />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell>
        <div className="card-surface border-l-4 border-l-red-600 p-6 text-sm text-red-700 dark:text-red-300">
          {error || 'Unable to load dashboard.'}
        </div>
      </AppShell>
    );
  }

  const categoryData = [
    { name: 'Visits', count: data.stats.visits_count || 0, color: '#2563EB' },
    { name: 'Medicines', count: data.stats.active_medicines_count || 0, color: '#0D9488' },
    { name: 'Allergies', count: data.stats.allergies_count || 0, color: '#DC2626' },
    { name: 'Follow-ups', count: data.stats.pending_followups_count || 0, color: '#D97706' },
    { name: 'Pending Labs', count: data.stats.pending_reports_count || 0, color: '#102A43' },
  ];
  const hasCategoryData = categoryData.some((d) => d.count > 0);

  const medStatusCounts: Record<string, number> = {};
  for (const m of data.current_medicines || []) {
    const key = m.status || 'unknown';
    medStatusCounts[key] = (medStatusCounts[key] || 0) + 1;
  }
  const medChartData = Object.entries(medStatusCounts).map(([status, value]) => ({
    name: status.replace(/_/g, ' '),
    value,
    color: status === 'active' ? '#0D9488' : status === 'patient_reported' ? '#2563EB' : '#D97706',
  }));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Honest Mock Mode Banner */}
        {data.memory_status?.mode === 'mock' && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {t('common.mockModeBanner')}
          </div>
        )}

        {/* Welcome Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#102A43] via-[#173E66] to-[#0D9488] p-6 text-white shadow-elevated sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-[#5EEAD4] backdrop-blur">
                <span>{t('patient.patientCode')}: {data.patient.medledger_patient_code}</span>
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {t('patient.welcome')}, {data.patient.full_name}
              </h1>
              <p className="mt-1 text-xs text-blue-100">
                {data.patient.district || t('common.notRecorded')} • Blood Group:{' '}
                <strong className="text-white">{data.patient.blood_group || t('common.notRecorded')}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/patient/add-record"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#102A43] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#EFF6FF]"
              >
                <PlusCircle className="h-4 w-4 text-[#2563EB]" />
                <span>{t('patient.quickAdd')}</span>
              </Link>
              <Link
                to="/patient/passport"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                <QrCode className="h-4 w-4 text-[#5EEAD4]" />
                <span>{t('patient.emergencyCard')}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* MedLedger Smart Share — Prominent Patient-Controlled Sharing Shortcut */}
        <Link
          to="/patient/smart-share"
          className="group relative flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border border-[#2F4F3E]/15 bg-gradient-to-r from-[#FAF8F3] via-[#EBF1EA] to-[#FDF5EE] p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3B624D]/35 hover:shadow-elevated sm:flex-row sm:items-center dark:border-[#C6D8C5]/20 dark:from-[#16261E] dark:via-[#1C3327] dark:to-[#27201A]"
        >
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#2F4F3E] text-[#FBE6D4] shadow-sm transition-transform duration-200 group-hover:scale-105">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#2F4F3E] dark:text-[#FBE6D4]">
                  MedLedger Smart Share
                </h2>
                <span className="rounded-full border border-[#E6B88F]/70 bg-[#FDF5EE] px-2 py-0.5 text-[10px] font-bold text-[#8E4B23] dark:bg-[#3A271B] dark:text-[#F5CCA8]">
                  No doctor login needed
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#425548] dark:text-[#D5E2D4]">
                {t('smartShare.dashboardSubtitle', 'Find, prepare and securely share the medical records your doctor needs.')}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2F4F3E] px-4 py-2.5 text-xs font-bold text-[#FAF8F3] transition group-hover:bg-[#233C2F] dark:bg-[#3B624D]">
            <span>{t('smartShare.openBtn', 'Share Your Medical History')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        {/* Next Important Action */}
        {data.next_important_action && (
          <Link
            to={data.next_important_action.link}
            className="card-interactive flex items-center justify-between border-l-4 border-l-[#2563EB] p-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-[#13263B] dark:text-[#60A5FA]">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                  {t('patient.nextAction')}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[#102A43] dark:text-white">
                  {isBn ? data.next_important_action.title_bn : data.next_important_action.title_en}
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>
        )}

        {/* KPI Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-interactive p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('patient.recentVisits')}</span>
              <span className="rounded-lg bg-[#EFF6FF] p-2 text-[#2563EB] dark:bg-[#13263B] dark:text-[#60A5FA]">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#102A43] dark:text-white">{data.stats.visits_count}</div>
          </div>

          <div className="card-interactive p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('patient.activeMedicines')}</span>
              <span className="rounded-lg bg-[#F0FDFA] p-2 text-[#0D9488] dark:bg-[#0D2627] dark:text-[#2DD4BF]">
                <Pill className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#0D9488] dark:text-[#2DD4BF]">{data.stats.active_medicines_count}</div>
          </div>

          <div className="card-interactive p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('patient.recordedAllergies')}</span>
              <span className="rounded-lg bg-red-50 p-2 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-red-600 dark:text-red-400">{data.stats.allergies_count}</div>
          </div>

          <Link to="/patient/memory" className="card-interactive p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('patient.memoryStatus')}</span>
              <span className="rounded-lg bg-[#EFF6FF] p-2 text-[#1D4ED8] dark:bg-[#13263B] dark:text-[#60A5FA]">
                <Brain className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${data.memory_status.mode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span className="text-sm font-bold text-[#102A43] dark:text-white">
                {data.memory_status.mode === 'live' ? t('common.liveModeBadge') : t('common.mockModeBadge')}
              </span>
            </div>
            <div className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {data.memory_status.records_count} memories • {data.memory_status.space_id}
            </div>
          </Link>
        </div>

        {/* Real-Data Visualizations (Recharts) */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#102A43] dark:text-white">Medical Record Overview</h2>
                <p className="text-[11px] text-slate-500">Live counts from your persisted patient ledger</p>
              </div>
              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#1D4ED8] dark:bg-[#13263B] dark:text-[#60A5FA]">
                Actual Data
              </span>
            </div>
            {hasCategoryData ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                      {categoryData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-48 flex-col items-center justify-center rounded-xl bg-slate-50 text-center text-xs text-slate-500 dark:bg-[#0B1928]">
                <FlaskConical className="mb-2 h-6 w-6 text-slate-400" />
                <p>No medical records yet to visualize.</p>
                <Link to="/patient/add-record" className="mt-2 font-semibold text-[#2563EB] hover:underline">
                  Add your first medical record →
                </Link>
              </div>
            )}
          </div>

          <div className="card-surface p-5 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#102A43] dark:text-white">Medication Status Breakdown</h2>
                <p className="text-[11px] text-slate-500">Current medicines by verification/status</p>
              </div>
            </div>
            {medChartData.length > 0 ? (
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <div className="h-44 w-44 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={medChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={42}
                        outerRadius={68}
                        paddingAngle={3}
                      >
                        {medChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {medChartData.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="capitalize text-slate-600 dark:text-slate-300">{item.name}</span>
                      <span className="font-bold text-[#102A43] dark:text-white">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded-xl bg-slate-50 text-center text-xs text-slate-500 dark:bg-[#0B1928]">
                <Pill className="mb-2 h-6 w-6 text-slate-400" />
                <p>No active medicines recorded yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Clinical Detail Panels */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Allergies */}
          <div className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-red-700 dark:text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span>{t('patient.recordedAllergies')}</span>
              </h2>
              <Link to="/patient/allergies" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Manage
              </Link>
            </div>
            {data.allergies.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-[#0B1928]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2">
                {data.allergies.map((a: any) => (
                  <li key={a.id} className="flex items-center justify-between rounded-xl border border-red-100 bg-red-50/70 p-3 text-xs dark:border-red-900/50 dark:bg-red-950/30">
                    <div>
                      <div className="font-bold text-red-900 dark:text-red-200">{a.allergen}</div>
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
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#102A43] dark:text-white">
                <Pill className="h-4 w-4 text-[#0D9488]" />
                <span>{t('patient.activeMedicines')}</span>
              </h2>
              <Link to="/patient/medicines" className="text-xs font-semibold text-[#2563EB] hover:underline">
                View all
              </Link>
            </div>
            {data.current_medicines.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-[#0B1928]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2">
                {data.current_medicines.map((m: any) => (
                  <li key={m.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs transition hover:border-blue-200 hover:bg-[#F8FAFC] dark:border-[#1E3248] dark:hover:bg-[#13263B]">
                    <div>
                      <div className="font-bold text-[#102A43] dark:text-white">{m.name} {m.dosage}</div>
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
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#102A43] dark:text-white">
                <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                <span>{t('patient.recentVisits')}</span>
              </h2>
              <Link to="/patient/journey" className="text-xs font-semibold text-[#2563EB] hover:underline">
                {t('nav.journey')}
              </Link>
            </div>
            {data.recent_visits.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-[#0B1928]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2.5 border-l-2 border-[#BFDBFE] pl-3 dark:border-[#1E3248]">
                {data.recent_visits.map((v: any) => (
                  <li key={v.id} className="rounded-xl border border-slate-100 p-3 text-xs transition hover:border-blue-200 hover:bg-[#F8FAFC] dark:border-[#1E3248] dark:hover:bg-[#13263B]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#102A43] dark:text-white">{v.hospital_name}</span>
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
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#102A43] dark:text-white">
                <CalendarClock className="h-4 w-4 text-amber-600" />
                <span>{t('patient.upcomingFollowups')}</span>
              </h2>
              <Link to="/patient/followups" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Manage
              </Link>
            </div>
            {data.upcoming_followups.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-[#0B1928]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2">
                {data.upcoming_followups.map((f: any) => (
                  <li key={f.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs transition hover:border-amber-200 dark:border-[#1E3248]">
                    <div>
                      <div className="font-bold text-[#102A43] dark:text-white">{f.title}</div>
                      <div className="text-slate-500">{f.due_date} • {f.hospital_name || t('common.notRecorded')}</div>
                    </div>
                    <StatusBadge status={f.status} />
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-[#1E3248]">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#102A43] dark:text-white">
                <span className="flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                  Recent Documents
                </span>
                <Link to="/patient/documents" className="font-semibold text-[#2563EB] hover:underline">
                  All Docs
                </Link>
              </div>
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {data.recent_documents.length === 0
                  ? t('common.noRecords')
                  : data.recent_documents.map((d: any) => (
                      <div key={d.id} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-[#0B1928]">
                        <span className="truncate">{d.file_name}</span>
                        <span className="ml-2 shrink-0 font-medium text-[#0D9488]">{d.extraction_status}</span>
                      </div>
                    ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
