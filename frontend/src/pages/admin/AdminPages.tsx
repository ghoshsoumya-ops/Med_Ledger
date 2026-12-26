import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { apiRequest, getAuthToken } from '../../services/api';

export const AdminDashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [overview, setOverview] = useState<any>(null);

  useEffect(() => {
    apiRequest('/admin/overview').then(setOverview);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#16251C] via-[#2F4A3A] to-[#6E7C61] p-6 text-ivory shadow-elevated">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-peach-100">{tr('Governance & Audit', 'পরিচালনা ও অডিট')}</div>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{t('admin.title')}</h1>
        </div>
        <div className="rounded-2xl border border-moss-700/15 bg-sage-100/80 p-4 text-xs text-moss-800 dark:border-sage-200/15 dark:bg-moss-900/60 dark:text-sage-200">
          {t('admin.restrictedNotice')}
        </div>

        {overview && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card-surface ml-cat-consultation p-4"><div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Patients', 'মোট রোগী')}</div><div className="mt-1 text-2xl font-bold">{overview.patients_count}</div></div>
            <div className="card-surface ml-cat-followup p-4"><div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Pending Doctors', 'যাচাই বাকি ডাক্তার')}</div><div className="mt-1 text-2xl font-bold text-[#494035] dark:text-[#D8C8B4]">{overview.doctors_pending}</div></div>
            <div className="card-surface ml-cat-medicine p-4"><div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Verified Doctors', 'যাচাইকৃত ডাক্তার')}</div><div className="mt-1 text-2xl font-bold text-[#2F4A3A] dark:text-[#D8C8B4]">{overview.doctors_verified}</div></div>
            <div className="card-surface ml-cat-share p-4"><div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Active Consents', 'সক্রিয় অনুমতি')}</div><div className="mt-1 text-2xl font-bold">{overview.active_consent_grants}</div></div>
            <div className="card-surface ml-cat-allergy p-4"><div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Denied Attempts', 'প্রত্যাখ্যাত প্রচেষ্টা')}</div><div className="mt-1 text-2xl font-bold text-[#332C24] dark:text-[#D8C8B4]">{overview.denied_access_attempts}</div></div>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AdminDoctorsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [evidenceNotice, setEvidenceNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    apiRequest('/admin/doctors')
      .then(setDoctors)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (doctorId: string, status: 'verified' | 'rejected' | 'more_info_requested' | 'suspended') => {
    setEvidenceNotice(null);
    await apiRequest(`/admin/doctors/${doctorId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ doctor_id: doctorId, status, notes: notesMap[doctorId] || null }),
    });
    load();
  };

  const viewEvidence = async (doctorId: string) => {
    setEvidenceNotice(null);
    try {
      const token = getAuthToken();
      const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');
      const urlPath = base.endsWith('/api/v1') ? `${base}/admin/doctors/${doctorId}/evidence` : `${base}/api/v1/admin/doctors/${doctorId}/evidence`;
      const res = await fetch(urlPath, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error(tr('Unable to retrieve verification document.', 'যাচাইকরণের নথি সংগ্রহ করা যায়নি।'));
      const ctype = res.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        const j = await res.json();
        if (j.url) window.open(j.url, '_blank', 'noopener,noreferrer');
      } else {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      }
    } catch (err: any) {
      setEvidenceNotice(err?.message || tr('Unable to open uploaded evidence.', 'আপলোড করা প্রমাণপত্র খোলা যায়নি।'));
    }
  };

  const doctorCardAccent = (status: string) => {
    if (status === 'verified') return 'ml-cat-medicine';
    if (status === 'rejected' || status === 'suspended') return 'ml-cat-allergy';
    if (status === 'pending' || status === 'more_info_requested') return 'ml-cat-investigation';
    return 'ml-cat-consultation';
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.doctorVerification')}</h1>
        {evidenceNotice && (
          <div className="ml-cat-followup rounded-xl border p-3 text-xs text-[#494035] dark:text-[#D8C8B4]">{evidenceNotice}</div>
        )}
        {loading ? (
          <MedLedgerHeartbeatLoader variant="card" message={tr('Loading doctor verification queue...', 'ডাক্তার যাচাইকরণ তালিকা লোড হচ্ছে...')} />
        ) : (
          <div className="space-y-3">
            {doctors.map((d) => (
              <div key={d.id} className={`card-surface ${doctorCardAccent(d.verification_status)} space-y-3 p-4 text-xs`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-[#2F4A3A] dark:text-white">{d.full_name}</div>
                    <div className="text-[#494035] dark:text-[#D8C8B4]">{d.email}{d.phone ? ` • ${d.phone}` : ''}</div>
                    <div className="text-[#625749] dark:text-[#C5B39C]">
                      {d.hospital_name}{d.district || d.state ? ` (${[d.district, d.state].filter(Boolean).join(', ')})` : ''} • {d.speciality}
                    </div>
                    <div className="font-mono text-[11px] text-[#2F4A3A] dark:text-[#D8C8B4]">
                      {tr('Reg. No:', 'নিবন্ধন নম্বর:')} {d.medical_registration_number}
                    </div>
                  </div>
                  <StatusBadge status={d.verification_status} />
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#D2C7B8] pt-2.5 dark:border-[#9B8D7A]/30">
                  <input
                    placeholder={tr('Admin review note (optional)...', 'অ্যাডমিন পর্যালোচনা নোট (ঐচ্ছিক)...')}
                    value={notesMap[d.id] ?? d.verification_notes ?? ''}
                    onChange={(e) => setNotesMap((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    className="input-field max-w-xs py-1.5 text-xs"
                  />
                  {d.has_evidence && (
                    <button type="button" onClick={() => void viewEvidence(d.id)} className="btn-secondary py-1 text-xs">
                      {tr('View Evidence', 'প্রমাণপত্র দেখুন')} ({d.evidence_file_name || tr('Document', 'নথি')})
                    </button>
                  )}
                  <button type="button" onClick={() => void setStatus(d.id, 'verified')} className="btn-primary py-1 text-xs">
                    {t('admin.verifyDoctor')}
                  </button>
                  <button type="button" onClick={() => void setStatus(d.id, 'more_info_requested')} className="btn-secondary py-1 text-xs">
                    {tr('Request Info', 'তথ্য চান')}
                  </button>
                  <button type="button" onClick={() => void setStatus(d.id, 'rejected')} className="btn-danger py-1 text-xs">
                    {t('admin.rejectDoctor')}
                  </button>
                  <button type="button" onClick={() => void setStatus(d.id, 'suspended')} className="btn-secondary py-1 text-xs text-[#332C24]">
                    {tr('Suspend', 'স্থগিত করুন')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AdminAuditPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [data, setData] = useState<{ access_logs: any[]; audit_events: any[] }>({ access_logs: [], audit_events: [] });

  useEffect(() => {
    apiRequest('/admin/audit-logs').then(setData);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.auditOverview')}</h1>
        <div className="card-surface ml-cat-consultation overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D2C7B8] bg-[#F7F3EC] dark:border-[#9B8D7A]/30 dark:bg-[#1D3025]/50">
              <tr>
                <th className="p-3">{tr('Time', 'সময়')}</th>
                <th className="p-3">{tr('Actor', 'ব্যবহারকারী')}</th>
                <th className="p-3">{tr('Hospital', 'হাসপাতাল')}</th>
                <th className="p-3">{tr('Endpoint', 'এন্ডপয়েন্ট')}</th>
                <th className="p-3">{tr('Status', 'অবস্থা')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D2C7B8]/70 dark:divide-[#9B8D7A]/25">
              {data.access_logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-[#625749] dark:text-[#C5B39C]">
                    {tr('No audit logs recorded yet.', 'এখনো কোনো অডিট লগ নথিভুক্ত হয়নি।')}
                  </td>
                </tr>
              ) : (
                data.access_logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3">{l.accessed_at.slice(0, 16).replace('T', ' ')}</td>
                    <td className="p-3">{l.actor_name} ({l.actor_role})</td>
                    <td className="p-3">{l.hospital_name || '—'}</td>
                    <td className="p-3 font-mono">{l.endpoint}</td>
                    <td className="p-3"><StatusBadge status={l.consent_status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
};

export const AdminDemoHealthPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [health, setHealth] = useState<any>(null);
  const [seedRes, setSeedRes] = useState<any>(null);
  const [loadingHealth, setLoadingHealth] = useState(true);

  const loadHealth = useCallback(() => {
    setLoadingHealth(true);
    apiRequest('/admin/integrations/status')
      .then(setHealth)
      .finally(() => setLoadingHealth(false));
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const handleSeed = async () => {
    const res = await apiRequest('/admin/demo/seed', { method: 'POST' });
    setSeedRes(res);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.demoData')}</h1>
          <button type="button" onClick={loadHealth} className="btn-secondary text-xs">
            {tr('Re-verify Live Connections', 'লাইভ সংযোগ পুনরায় যাচাই করুন')}
          </button>
        </div>

        {loadingHealth ? (
          <div className="card-surface p-5 text-sm">{t('common.loading')}</div>
        ) : health ? (
          <div className="card-surface ml-cat-share space-y-4 p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D2C7B8] pb-3 dark:border-[#9B8D7A]/30">
              <div>
                <div className="text-xs text-[#625749] dark:text-[#C5B39C]">{tr('Application Mode', 'অ্যাপ্লিকেশন মোড')}</div>
                <div className={`text-lg font-bold ${health.application_mode === 'LIVE' ? 'text-[#2F4A3A] dark:text-[#D8C8B4]' : 'text-[#494035] dark:text-[#D8C8B4]'}`}>
                  {health.application_mode}
                </div>
              </div>
              <div className="text-right text-xs text-[#625749] dark:text-[#C5B39C]">
                <div>{tr('Database:', 'ডেটাবেস:')} <strong>{health.database_dialect}</strong> ({health.database_connected ? tr('Connected', 'সংযুক্ত') : tr('Error', 'ত্রুটি')})</div>
                <div>{tr('Storage Backend:', 'স্টোরেজ ব্যাকএন্ড:')} <strong>{health.storage_backend}</strong></div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="card-surface ml-cat-share rounded-lg border p-3">
                <div className="text-xs text-[#625749] dark:text-[#C5B39C]">Geniffy</div>
                <div className="mt-1 font-bold">{health.integrations?.geniffy?.status}</div>
                <div className="mt-1 text-[11px] text-[#625749] dark:text-[#C5B39C]">{health.integrations?.geniffy?.detail}</div>
              </div>
              <div className="card-surface ml-cat-investigation rounded-lg border p-3">
                <div className="text-xs text-[#625749] dark:text-[#C5B39C]">Gemini</div>
                <div className="mt-1 font-bold">{health.integrations?.gemini?.status}</div>
                <div className="mt-1 text-[11px] text-[#625749] dark:text-[#C5B39C]">
                  {health.integrations?.gemini?.model} — {health.integrations?.gemini?.detail}
                </div>
              </div>
              <div className="card-surface ml-cat-medicine rounded-lg border p-3">
                <div className="text-xs text-[#625749] dark:text-[#C5B39C]">Supabase</div>
                <div className="mt-1 font-bold">{health.integrations?.supabase?.status}</div>
                <div className="mt-1 text-[11px] text-[#625749] dark:text-[#C5B39C]">{health.integrations?.supabase?.detail}</div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="card-surface ml-cat-followup space-y-3 p-5">
          <button type="button" onClick={handleSeed} className="btn-primary">{t('admin.seedDemo')}</button>
          {seedRes && <pre className="rounded bg-[#EDE5D8] p-3 text-xs dark:bg-[#1D3025]">{JSON.stringify(seedRes, null, 2)}</pre>}
        </div>
      </div>
    </AppShell>
  );
};
