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
import { TiltGlassCard } from '../../components/ui/TiltGlassCard';
import { OdometerNumber } from '../../components/ui/OdometerNumber';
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
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  if (loading) {
    return (
      <AppShell>
        <MedLedgerHeartbeatLoader
          variant="card"
          message={tr('Retrieving your medical records...', 'আপনার চিকিৎসা সংক্রান্ত নথি আনা হচ্ছে...')}
        />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell>
        <div className="card-surface ml-cat-allergy border-l-4 border-l-[#B87962] p-6 text-sm text-[#332C24] dark:text-[#D8C8B4]">
          {error || tr('Unable to load dashboard.', 'ড্যাশবোর্ড লোড করা যায়নি।')}
        </div>
      </AppShell>
    );
  }

  const translateMedStatus = (status: string) => {
    if (!isBn) return status.replace(/_/g, ' ');
    const map: Record<string, string> = {
      active: 'সক্রিয়',
      patient_reported: 'রোগী কর্তৃক নথিভুক্ত',
      stopped_by_patient: 'রোগী কর্তৃক বন্ধ',
      discontinued_by_doctor: 'চিকিৎসক কর্তৃক বন্ধ',
      completed: 'সম্পন্ন',
      pending: 'অপেক্ষমাণ',
      unknown: 'অজানা',
    };
    return map[status] || status.replace(/_/g, ' ');
  };

  const translateSourceType = (src: string) => {
    if (!isBn) return src;
    const map: Record<string, string> = {
      text: 'লেখা',
      photo: 'ছবি',
      document: 'নথি',
      audio: 'অডিও',
      voice: 'ভয়েস',
      doctor: 'চিকিৎসক',
      patient: 'রোগী',
      hospital: 'হাসপাতাল',
    };
    return map[src] || src;
  };

  const translateExtractionStatus = (status: string) => {
    if (!isBn) return status;
    const map: Record<string, string> = {
      pending: 'অপেক্ষমাণ',
      extracted: 'উদ্ধৃত',
      confirmed: 'নিশ্চিতকৃত',
      completed: 'সম্পন্ন',
      failed: 'ব্যর্থ',
      ai_extracted_pending: 'AI উদ্ধৃত (যাচাই অপেক্ষমাণ)',
    };
    return map[status] || status;
  };

  const categoryData = [
    { name: tr('Visits', 'ভিজিট'), count: data.stats.visits_count || 0, color: '#2F4A3A' },
    { name: tr('Medicines', 'ওষুধ'), count: data.stats.active_medicines_count || 0, color: '#566A42' },
    { name: tr('Allergies', 'অ্যালার্জি'), count: data.stats.allergies_count || 0, color: '#B87962' },
    { name: tr('Follow-ups', 'ফলো-আপ'), count: data.stats.pending_followups_count || 0, color: '#B89555' },
    { name: tr('Pending Labs', 'অপেক্ষমাণ ল্যাব'), count: data.stats.pending_reports_count || 0, color: '#414D2F' },
  ];
  const hasCategoryData = categoryData.some((d) => d.count > 0);

  const medStatusCounts: Record<string, number> = {};
  for (const m of data.current_medicines || []) {
    const key = m.status || 'unknown';
    medStatusCounts[key] = (medStatusCounts[key] || 0) + 1;
  }
  const medChartData = Object.entries(medStatusCounts).map(([status, value]) => ({
    name: translateMedStatus(status),
    value,
    color: status === 'active' ? '#566A42' : status === 'patient_reported' ? '#B89555' : status === 'stopped_by_patient' ? '#B87962' : '#414D2F',
  }));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Honest Mock Mode Banner */}
        {data.memory_status?.mode === 'mock' && (
          <div className="rounded-2xl border border-[#9B8D7A] bg-[#EDE5D8] px-4 py-3 text-xs font-medium text-[#494035] dark:border-[#625749] dark:bg-[#332C24]/40 dark:text-[#D8C8B4]">
            {t('common.mockModeBanner')}
          </div>
        )}

        {/* Welcome Banner (Rich Forest / Deep Olive / Champagne Gold Identity) */}
        <div className="relative overflow-hidden rounded-3xl border border-[#D6B878]/35 bg-gradient-to-r from-[#16251C] via-[#2F4A3A] to-[#566A42] p-6 text-ivory shadow-elevated sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#D6B878]/30 blur-2xl" />
          <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D6B878]/40 bg-white/15 px-3 py-1 text-[11px] font-semibold text-[#F5EFE4] backdrop-blur">
                <span>{t('patient.patientCode')}: {data.patient.medledger_patient_code}</span>
              </div>
              <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                {t('patient.welcome')}, {data.patient.full_name}
              </h1>
              <p className="mt-1 text-xs text-sage-200">
                {data.patient.district || t('common.notRecorded')} • {tr('Blood Group:', 'রক্তের গ্রুপ:')}{' '}
                <strong className="text-[#D6B878]">{data.patient.blood_group || t('common.notRecorded')}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/patient/add-record"
                className="ml-nav-chip inline-flex items-center gap-2 rounded-xl !border-[#D6B878]/60 !bg-ivory !bg-none px-4 py-2.5 text-xs font-bold !text-moss-900 shadow-sm"
              >
                <PlusCircle className="h-4 w-4 text-[#566A42]" />
                <span>{t('patient.quickAdd')}</span>
              </Link>
              <Link
                to="/patient/passport"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D6B878]/50 bg-white/10 px-4 py-2.5 text-xs font-bold text-ivory backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                <QrCode className="h-4 w-4 text-[#D6B878]" />
                <span>{t('patient.emergencyCard')}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* MedLedger Smart Share — Prominent Patient-Controlled Sharing Shortcut */}
        <Link
          to="/patient/smart-share"
          className="ml-cat-share group relative flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#D6B878]/50 bg-[#2F4A3A] text-[#D6B878] shadow-sm transition-transform duration-200 group-hover:scale-105">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#2F4A3A] dark:text-[#F5EFE4]">
                  {tr('MedLedger Smart Share', 'MedLedger স্মার্ট শেয়ার')}
                </h2>
                <span className="rounded-full border border-[#B89555]/60 bg-[#F5EFE4] px-2 py-0.5 text-[10px] font-bold text-[#414D2F] dark:bg-[#332C24] dark:text-[#D6B878]">
                  {tr('No doctor login needed', 'চিকিৎসকের লগইনের প্রয়োজন নেই')}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#414D2F] dark:text-[#D8C8B4]">
                {isBn
                  ? 'আপনার চিকিৎসকের প্রয়োজনীয় চিকিৎসা নথি খুঁজুন, প্রস্তুত করুন এবং নিরাপদে শেয়ার করুন।'
                  : t('smartShare.dashboardSubtitle', 'Find, prepare and securely share the medical records your doctor needs.')}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#D6B878]/45 bg-[#2F4A3A] px-4 py-2.5 text-xs font-bold text-[#F5EFE4] transition group-hover:bg-[#414D2F] dark:bg-[#566A42]">
            <span>{isBn ? 'নথি শেয়ার করুন' : t('smartShare.openBtn', 'Share Your Medical History')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        {/* Next Important Action */}
        {data.next_important_action && (
          <Link
            to={data.next_important_action.link}
            className="card-interactive ml-cat-followup flex items-center justify-between border-l-4 border-l-[#B89555] p-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D6B878]/30 text-[#414D2F] dark:bg-[#3A301F] dark:text-[#D6B878]">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#B89555] dark:text-[#D6B878]">
                  {t('patient.nextAction')}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[#2F4A3A] dark:text-white">
                  {isBn ? data.next_important_action.title_bn : data.next_important_action.title_en}
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#B89555]" />
          </Link>
        )}

        {/* 3D Tilt KPI Summary Cards with Odometer Numbers */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TiltGlassCard maxTilt={6} className="card-surface ml-cat-consultation rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#2F4A3A]/85 dark:text-sage-200/90">{t('patient.recentVisits')}</span>
              <span className="rounded-xl bg-[#2F4A3A] p-2 text-[#D6B878] shadow-sm">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-[#2F4A3A] dark:text-ivory">
              <OdometerNumber value={data.stats.visits_count || 0} />
            </div>
          </TiltGlassCard>

          <TiltGlassCard maxTilt={6} className="card-surface ml-cat-medicine rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#414D2F] dark:text-sage-200/90">{t('patient.activeMedicines')}</span>
              <span className="rounded-xl bg-[#566A42] p-2 text-[#F5EFE4] shadow-sm">
                <Pill className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-[#414D2F] dark:text-[#D6B878]">
              <OdometerNumber value={data.stats.active_medicines_count || 0} />
            </div>
          </TiltGlassCard>

          <TiltGlassCard maxTilt={6} className="card-surface ml-cat-allergy rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6F4131] dark:text-[#E7C6B9]">{t('patient.recordedAllergies')}</span>
              <span className="rounded-xl bg-[#B87962] p-2 text-[#F5EFE4] shadow-sm">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-[#5E3528] dark:text-[#E7C6B9]">
              <OdometerNumber value={data.stats.allergies_count || 0} />
            </div>
          </TiltGlassCard>

          <Link to="/patient/memory" className="block">
            <TiltGlassCard maxTilt={6} className="card-surface ml-cat-investigation h-full rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6B542D] dark:text-[#E7D3A3]">{t('patient.memoryStatus')}</span>
                <span className="rounded-xl bg-[#B89555] p-2 text-[#F5EFE4] shadow-sm">
                  <Brain className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${data.memory_status.mode === 'live' ? 'bg-[#566A42]' : 'bg-[#B89555]'}`} />
                <span className="font-display text-sm font-bold text-[#2F4A3A] dark:text-ivory">
                  {data.memory_status.mode === 'live' ? t('common.liveModeBadge') : t('common.mockModeBadge')}
                </span>
              </div>
              <div className="mt-1 truncate text-[11px] text-[#5C4B2D] dark:text-[#D8C8B4]">
                {data.memory_status.records_count} {tr('memories', 'স্মৃতি')} • {data.memory_status.space_id}
              </div>
            </TiltGlassCard>
          </Link>
        </div>

        {/* Animated Real-Data Visualizations (3D Depth Gradients + Smooth Growing Entry) */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="card-surface ml-cat-investigation p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-bold text-[#2F4A3A] dark:text-ivory">
                  {tr('Medical Record Overview', 'চিকিৎসা নথির সারসংক্ষেপ')}
                </h2>
                <p className="text-[11px] text-[#5C4B2D] dark:text-[#D8C8B4]">
                  {tr('Live counts from your persisted patient ledger', 'আপনার সংরক্ষিত রোগী লেজারের বর্তমান সংখ্যা')}
                </p>
              </div>
              <span className="rounded-full border border-[#B89555]/50 bg-[#D6B878]/35 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#414D2F] dark:bg-[#414D2F] dark:text-[#D6B878]">
                {tr('Actual Data', 'প্রকৃত তথ্য')}
              </span>
            </div>
            {hasCategoryData ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 14, right: 14, left: -18, bottom: 0 }}>
                    <defs>
                      <filter id="ml-bar-shadow" x="-20%" y="-20%" width="140%" height="150%">
                        <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#2F4A3A" floodOpacity="0.18" />
                      </filter>
                    </defs>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#414D2F' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#414D2F' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(214, 184, 120, 0.22)', radius: 8 }}
                      contentStyle={{
                        borderRadius: '14px',
                        border: '1px solid rgba(184, 149, 85, 0.4)',
                        background: 'rgba(245, 239, 228, 0.96)',
                        backdropFilter: 'blur(10px)',
                        fontSize: '12px',
                        color: '#16251C',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      radius={[10, 10, 4, 4]}
                      isAnimationActive
                      animationDuration={1100}
                      animationEasing="ease-out"
                      style={{ filter: 'url(#ml-bar-shadow)' }}
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-48 flex-col items-center justify-center rounded-xl bg-[#F5EFE4]/70 text-center text-xs text-[#5C4B2D] dark:bg-moss-900/50 dark:text-[#D8C8B4]">
                <FlaskConical className="mb-2 h-6 w-6 text-[#B89555]" />
                <p>{tr('No medical records yet to visualize.', 'প্রদর্শনের জন্য এখনো কোনো চিকিৎসা নথি নেই।')}</p>
                <Link to="/patient/add-record" className="mt-2 font-semibold text-[#2F4A3A] hover:underline dark:text-[#D6B878]">
                  {tr('Add your first medical record →', 'আপনার প্রথম চিকিৎসা নথি যোগ করুন →')}
                </Link>
              </div>
            )}
          </div>

          <div className="card-surface ml-cat-medicine p-5 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-bold text-[#2F4A3A] dark:text-ivory">
                  {tr('Medication Status Breakdown', 'ওষুধের অবস্থার বিবরণ')}
                </h2>
                <p className="text-[11px] text-[#414D2F]/80 dark:text-[#D8C8B4]">
                  {tr('Current medicines by verification/status', 'যাচাইকরণ ও অবস্থা অনুযায়ী বর্তমান ওষুধ')}
                </p>
              </div>
            </div>
            {medChartData.length > 0 ? (
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <div className="h-48 w-48 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <defs>
                        <filter id="ml-pie-depth" x="-20%" y="-20%" width="140%" height="150%">
                          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#2F4A3A" floodOpacity="0.22" />
                        </filter>
                      </defs>
                      <Pie
                        data={medChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={44}
                        outerRadius={72}
                        paddingAngle={4}
                        cornerRadius={6}
                        isAnimationActive
                        animationDuration={1150}
                        animationEasing="ease-out"
                        style={{ filter: 'url(#ml-pie-depth)' }}
                      >
                        {medChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} stroke="rgba(245,239,228,0.8)" strokeWidth={1.5} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: '14px',
                          border: '1px solid rgba(184, 149, 85, 0.35)',
                          background: 'rgba(245, 239, 228, 0.96)',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {medChartData.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                      <span className="capitalize text-[#414D2F] dark:text-[#D8C8B4]">{item.name}</span>
                      <span className="font-bold text-[#2F4A3A] dark:text-ivory">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded-xl bg-[#F5EFE4]/70 text-center text-xs text-[#414D2F] dark:bg-moss-900/50 dark:text-[#D8C8B4]">
                <Pill className="mb-2 h-6 w-6 text-[#566A42]" />
                <p>{tr('No active medicines recorded yet.', 'এখনো কোনো সক্রিয় ওষুধ নথিভুক্ত নেই।')}</p>
              </div>
            )}
          </div>
        </div>

        {/* Clinical Detail Panels */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Allergies */}
          <div className="card-surface ml-cat-allergy p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#5E3528] dark:text-[#E7C6B9]">
                <AlertTriangle className="h-4 w-4 text-[#B87962]" />
                <span>{t('patient.recordedAllergies')}</span>
              </h2>
              <Link to="/patient/allergies" className="text-xs font-semibold text-[#5E3528] hover:underline dark:text-[#D6B878]">
                {tr('Manage', 'পরিচালনা করুন')}
              </Link>
            </div>
            {data.allergies.length === 0 ? (
              <p className="rounded-xl bg-[#F5EFE4]/70 p-4 text-xs text-[#625749] dark:bg-[#16251C] dark:text-[#D8C8B4]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2">
                {data.allergies.map((a: any) => (
                  <li key={a.id} className="flex items-center justify-between rounded-xl border border-[#B87962]/45 bg-[#F5EFE4]/80 p-3 text-xs dark:border-[#B87962]/40 dark:bg-[#26211B]/50">
                    <div>
                      <div className="font-bold text-[#5E3528] dark:text-[#E7C6B9]">{a.allergen}</div>
                      <div className="text-[#494035] dark:text-[#D8C8B4]">{a.reaction || t('common.notRecorded')}</div>
                    </div>
                    <StatusBadge status={a.severity} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Active Medicines */}
          <div className="card-surface ml-cat-medicine p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#2F4A3A] dark:text-white">
                <Pill className="h-4 w-4 text-[#566A42]" />
                <span>{t('patient.activeMedicines')}</span>
              </h2>
              <Link to="/patient/medicines" className="text-xs font-semibold text-[#414D2F] hover:underline dark:text-[#D6B878]">
                {tr('View all', 'সব দেখুন')}
              </Link>
            </div>
            {data.current_medicines.length === 0 ? (
              <p className="rounded-xl bg-[#F5EFE4]/70 p-4 text-xs text-[#625749] dark:bg-[#16251C] dark:text-[#D8C8B4]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2">
                {data.current_medicines.map((m: any) => (
                  <li key={m.id} className="flex items-center justify-between rounded-xl border border-[#566A42]/30 bg-[#F5EFE4]/75 p-3 text-xs transition hover:border-[#566A42]/55 dark:border-[#566A42]/35 dark:bg-[#1D3025]/70">
                    <div>
                      <div className="font-bold text-[#2F4A3A] dark:text-white">{m.name} {m.dosage}</div>
                      <div className="text-[#414D2F] dark:text-[#D8C8B4]">{m.frequency} • {m.hospital_name || t('common.notRecorded')}</div>
                    </div>
                    <StatusBadge status={m.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent Visits */}
          <div className="card-surface ml-cat-consultation p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#2F4A3A] dark:text-white">
                <ShieldCheck className="h-4 w-4 text-[#2F4A3A] dark:text-[#D6B878]" />
                <span>{t('patient.recentVisits')}</span>
              </h2>
              <Link to="/patient/journey" className="text-xs font-semibold text-[#2F4A3A] hover:underline dark:text-[#D6B878]">
                {t('nav.journey')}
              </Link>
            </div>
            {data.recent_visits.length === 0 ? (
              <p className="rounded-xl bg-[#F5EFE4]/70 p-4 text-xs text-[#625749] dark:bg-[#16251C] dark:text-[#D8C8B4]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2.5 border-l-2 border-[#566A42]/50 pl-3 dark:border-[#D6B878]/40">
                {data.recent_visits.map((v: any) => (
                  <li key={v.id} className="rounded-xl border border-[#2F4A3A]/20 bg-[#F5EFE4]/75 p-3 text-xs transition hover:border-[#2F4A3A]/45 dark:border-[#364439] dark:bg-[#1E3226]/70">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#2F4A3A] dark:text-white">{v.hospital_name}</span>
                      <span className="text-[#414D2F] dark:text-[#D6B878]">{v.visit_date}</span>
                    </div>
                    <div className="mt-1 text-[#494035] dark:text-[#D8C8B4]">{v.reason_for_visit}</div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <StatusBadge status={v.verification_status} />
                      <span className="text-[11px] text-[#625749] dark:text-[#C5B39C]">{translateSourceType(v.source_type)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Upcoming Follow-ups & Recent Documents */}
          <div className="card-surface ml-cat-followup p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#2F4A3A] dark:text-white">
                <CalendarClock className="h-4 w-4 text-[#B89555]" />
                <span>{t('patient.upcomingFollowups')}</span>
              </h2>
              <Link to="/patient/followups" className="text-xs font-semibold text-[#6B542D] hover:underline dark:text-[#D6B878]">
                {tr('Manage', 'পরিচালনা করুন')}
              </Link>
            </div>
            {data.upcoming_followups.length === 0 ? (
              <p className="rounded-xl bg-[#F5EFE4]/70 p-4 text-xs text-[#625749] dark:bg-[#16251C] dark:text-[#D8C8B4]">{t('common.noRecords')}</p>
            ) : (
              <ul className="space-y-2">
                {data.upcoming_followups.map((f: any) => (
                  <li key={f.id} className="flex items-center justify-between rounded-xl border border-[#B89555]/35 bg-[#F5EFE4]/75 p-3 text-xs transition hover:border-[#B89555]/65 dark:border-[#B89555]/30 dark:bg-[#26211B]/50">
                    <div>
                      <div className="font-bold text-[#2F4A3A] dark:text-white">{f.title}</div>
                      <div className="text-[#625749] dark:text-[#D8C8B4]">{f.due_date} • {f.hospital_name || t('common.notRecorded')}</div>
                    </div>
                    <StatusBadge status={f.status} />
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 border-t border-[#B89555]/30 pt-3 dark:border-[#364439]">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#2F4A3A] dark:text-white">
                <span className="flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#566A42]" />
                  {tr('Recent Documents', 'সাম্প্রতিক নথিপত্র')}
                </span>
                <Link to="/patient/documents" className="font-semibold text-[#6B542D] hover:underline dark:text-[#D6B878]">
                  {tr('All Docs', 'সব নথি')}
                </Link>
              </div>
              <div className="space-y-1.5 text-xs text-[#494035] dark:text-[#D8C8B4]">
                {data.recent_documents.length === 0
                  ? t('common.noRecords')
                  : data.recent_documents.map((d: any) => (
                      <div key={d.id} className="flex justify-between rounded-lg bg-[#F5EFE4]/80 px-2.5 py-1.5 dark:bg-[#16251C]">
                        <span className="truncate">{d.file_name}</span>
                        <span className="ml-2 shrink-0 font-semibold text-[#566A42] dark:text-[#D6B878]">
                          {translateExtractionStatus(d.extraction_status)}
                        </span>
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
