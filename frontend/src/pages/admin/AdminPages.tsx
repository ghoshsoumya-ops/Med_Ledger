import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

export const AdminDashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const [overview, setOverview] = useState<any>(null);

  useEffect(() => {
    apiRequest('/admin/overview').then(setOverview);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('admin.title')}</h1>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
          {t('admin.restrictedNotice')}
        </div>

        {overview && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card-surface p-4"><div className="text-xs text-slate-500">Patients</div><div className="mt-1 text-2xl font-bold">{overview.patients_count}</div></div>
            <div className="card-surface p-4"><div className="text-xs text-slate-500">Pending Doctors</div><div className="mt-1 text-2xl font-bold text-amber-600">{overview.doctors_pending}</div></div>
            <div className="card-surface p-4"><div className="text-xs text-slate-500">Verified Doctors</div><div className="mt-1 text-2xl font-bold text-emerald-600">{overview.doctors_verified}</div></div>
            <div className="card-surface p-4"><div className="text-xs text-slate-500">Active Consents</div><div className="mt-1 text-2xl font-bold">{overview.active_consent_grants}</div></div>
            <div className="card-surface p-4"><div className="text-xs text-slate-500">Denied Attempts</div><div className="mt-1 text-2xl font-bold text-red-600">{overview.denied_access_attempts}</div></div>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AdminDoctorsPage: React.FC = () => {
  const { t } = useTranslation();
  const [doctors, setDoctors] = useState<any[]>([]);

  const load = useCallback(() => {
    apiRequest('/admin/doctors').then(setDoctors);
  }, []);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (doctorId: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/admin/doctors/${doctorId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ doctor_id: doctorId, status }),
    });
    load();
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.doctorVerification')}</h1>
        <div className="space-y-3">
          {doctors.map((d) => (
            <div key={d.id} className="card-surface flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <div>
                <div className="text-sm font-bold">{d.full_name}</div>
                <div className="text-slate-500">
                  {d.hospital_name} • {d.speciality} • Reg: {d.medical_registration_number}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={d.verification_status} />
                <button type="button" onClick={() => setStatus(d.id, 'verified')} className="btn-primary py-1 text-xs">
                  {t('admin.verifyDoctor')}
                </button>
                <button type="button" onClick={() => setStatus(d.id, 'rejected')} className="btn-danger py-1 text-xs">
                  {t('admin.rejectDoctor')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};

export const AdminAuditPage: React.FC = () => {
  const { t } = useTranslation();
  const [data, setData] = useState<{ access_logs: any[]; audit_events: any[] }>({ access_logs: [], audit_events: [] });

  useEffect(() => {
    apiRequest('/admin/audit-logs').then(setData);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.auditOverview')}</h1>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Hospital</th>
                <th className="p-3">Endpoint</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.access_logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3">{l.accessed_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="p-3">{l.actor_name} ({l.actor_role})</td>
                  <td className="p-3">{l.hospital_name || '—'}</td>
                  <td className="p-3 font-mono">{l.endpoint}</td>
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

export const AdminDemoHealthPage: React.FC = () => {
  const { t } = useTranslation();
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
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.demoData')}</h1>
          <button type="button" onClick={loadHealth} className="btn-secondary text-xs">
            Re-verify Live Connections
          </button>
        </div>

        {loadingHealth ? (
          <div className="card-surface p-5 text-sm">{t('common.loading')}</div>
        ) : health ? (
          <div className="card-surface space-y-4 p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500">Application Mode</div>
                <div className={`text-lg font-bold ${health.application_mode === 'LIVE' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {health.application_mode}
                </div>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div>Database: <strong>{health.database_dialect}</strong> ({health.database_connected ? 'Connected' : 'Error'})</div>
                <div>Storage Backend: <strong>{health.storage_backend}</strong></div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="text-xs text-slate-500">Geniffy</div>
                <div className="mt-1 font-bold">{health.integrations?.geniffy?.status}</div>
                <div className="mt-1 text-[11px] text-slate-500">{health.integrations?.geniffy?.detail}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="text-xs text-slate-500">Gemini</div>
                <div className="mt-1 font-bold">{health.integrations?.gemini?.status}</div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {health.integrations?.gemini?.model} — {health.integrations?.gemini?.detail}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="text-xs text-slate-500">Supabase</div>
                <div className="mt-1 font-bold">{health.integrations?.supabase?.status}</div>
                <div className="mt-1 text-[11px] text-slate-500">{health.integrations?.supabase?.detail}</div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="card-surface space-y-3 p-5">
          <button type="button" onClick={handleSeed} className="btn-primary">{t('admin.seedDemo')}</button>
          {seedRes && <pre className="rounded bg-slate-100 p-3 text-xs dark:bg-slate-800">{JSON.stringify(seedRes, null, 2)}</pre>}
        </div>
      </div>
    </AppShell>
  );
};
