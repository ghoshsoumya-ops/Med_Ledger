import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { MedLedgerHeartbeatLoader } from '../../components/common/MedLedgerHeartbeatLoader';
import { apiRequest, getAuthToken } from '../../services/api';

export const AdminDashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const [overview, setOverview] = useState<any>(null);

  useEffect(() => {
    apiRequest('/admin/overview').then(setOverview);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#192920] via-[#2F4F3E] to-[#496E58] p-6 text-ivory shadow-elevated">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-peach-100">Governance &amp; Audit</div>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{t('admin.title')}</h1>
        </div>
        <div className="rounded-2xl border border-moss-700/15 bg-sage-100/80 p-4 text-xs text-moss-800 dark:border-sage-200/15 dark:bg-moss-900/60 dark:text-sage-200">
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
      if (!res.ok) throw new Error('Unable to retrieve verification document.');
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
      setEvidenceNotice(err?.message || 'Unable to open uploaded evidence.');
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#344B3D] dark:text-white">{t('nav.doctorVerification')}</h1>
        {evidenceNotice && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{evidenceNotice}</div>
        )}
        {loading ? (
          <MedLedgerHeartbeatLoader variant="card" message="Loading doctor verification queue..." />
        ) : (
          <div className="space-y-3">
            {doctors.map((d) => (
              <div key={d.id} className="card-surface space-y-3 p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-[#344B3D] dark:text-white">{d.full_name}</div>
                    <div className="text-slate-600 dark:text-slate-300">{d.email}{d.phone ? ` • ${d.phone}` : ''}</div>
                    <div className="text-slate-500">
                      {d.hospital_name}{d.district || d.state ? ` (${[d.district, d.state].filter(Boolean).join(', ')})` : ''} • {d.speciality}
                    </div>
                    <div className="font-mono text-[11px] text-[#2F4F3E] dark:text-[#F5CCA8]">
                      Reg. No: {d.medical_registration_number}
                    </div>
                  </div>
                  <StatusBadge status={d.verification_status} />
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <input
                    placeholder="Admin review note (optional)..."
                    value={notesMap[d.id] ?? d.verification_notes ?? ''}
                    onChange={(e) => setNotesMap((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    className="input-field max-w-xs py-1.5 text-xs"
                  />
                  {d.has_evidence && (
                    <button type="button" onClick={() => void viewEvidence(d.id)} className="btn-secondary py-1 text-xs">
                      View Evidence ({d.evidence_file_name || 'Document'})
                    </button>
                  )}
                  <button type="button" onClick={() => void setStatus(d.id, 'verified')} className="btn-primary py-1 text-xs">
                    {t('admin.verifyDoctor')}
                  </button>
                  <button type="button" onClick={() => void setStatus(d.id, 'more_info_requested')} className="btn-secondary py-1 text-xs">
                    Request Info
                  </button>
                  <button type="button" onClick={() => void setStatus(d.id, 'rejected')} className="btn-danger py-1 text-xs">
                    {t('admin.rejectDoctor')}
                  </button>
                  <button type="button" onClick={() => void setStatus(d.id, 'suspended')} className="btn-secondary py-1 text-xs text-red-600">
                    Suspend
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
  const { t } = useTranslation();
  const [data, setData] = useState<{ access_logs: any[]; audit_events: any[] }>({ access_logs: [], audit_events: [] });

  useEffect(() => {
    apiRequest('/admin/audit-logs').then(setData);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#344B3D] dark:text-white">{t('nav.auditOverview')}</h1>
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
          <h1 className="text-2xl font-bold text-[#344B3D] dark:text-white">{t('nav.demoData')}</h1>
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
