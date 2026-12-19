import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, QrCode, Search, ShieldCheck, Stethoscope } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

export const DoctorDashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState<any>(null);
  const [consents, setConsents] = useState<{ requests: any[]; grants: any[] }>({ requests: [], grants: [] });
  const [qrInput, setQrInput] = useState('');
  const [qrMsg, setQrMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest('/doctors/me').then(setDoctor);
    apiRequest('/consent/requests').then(setConsents);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleClaimQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setQrMsg(null);
    try {
      const res = await apiRequest('/consent/qr/claim', {
        method: 'POST',
        body: JSON.stringify({ qr_token: qrInput }),
      });
      navigate(`/doctor/patients/${res.patient_id}`);
    } catch (err: any) {
      setQrMsg(err.message);
    }
  };

  const activeGrants = consents.grants.filter((g) => g.status === 'active');

  return (
    <AppShell>
      {!doctor ? (
        <div className="card-surface p-6 text-sm">{t('common.loading')}</div>
      ) : (
        <div className="space-y-6">
          {doctor.verification_status !== 'verified' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-5 w-5" />
                <span>{t('doctor.pendingVerification')}</span>
              </div>
              <p className="mt-1 text-xs">{t('doctor.pendingVerificationDesc')}</p>
            </div>
          )}

          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#102A43] via-[#173E66] to-[#0D9488] p-6 text-white shadow-elevated sm:p-7">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5EEAD4]">
                    <Stethoscope className="h-3.5 w-3.5" />
                    <span>{doctor.speciality}</span>
                  </span>
                  <StatusBadge status={doctor.verification_status} />
                </div>
                <h1 className="mt-2.5 text-2xl font-extrabold sm:text-3xl">{doctor.full_name}</h1>
                <p className="mt-1 text-xs text-blue-100">
                  {doctor.hospital_name} • Reg: <strong className="text-white">{doctor.medical_registration_number}</strong>
                </p>
              </div>
              <Link
                to="/doctor/search"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#102A43] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#EFF6FF]"
              >
                <Search className="h-4 w-4 text-[#2563EB]" />
                <span>{t('nav.patientSearch')}</span>
              </Link>
            </div>
          </div>

          {doctor.verification_status === 'verified' && (
            <form onSubmit={handleClaimQr} className="card-surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
              <QrCode className="h-5 w-5 shrink-0 text-[#0D9488]" />
              <input
                required
                placeholder={t('doctor.claimQr')}
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="input-field flex-1"
              />
              <button type="submit" className="btn-primary">Claim &amp; Open Workspace</button>
              {qrMsg && <span className="text-xs text-red-600">{qrMsg}</span>}
            </form>
          )}

          <div className="card-surface space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              <span>Active Authorized Patient Grants ({activeGrants.length})</span>
            </h2>
            {activeGrants.length === 0 ? (
              <p className="text-xs text-slate-500">
                No active patient consent grants yet. Search for a patient and request consent to begin.
              </p>
            ) : (
              <div className="space-y-2">
                {activeGrants.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                    <div className="text-xs">
                      <div className="font-bold">{g.patient_name} ({g.patient_code})</div>
                      <div className="text-slate-500">Reason: {g.reason_for_access} • Expires: {g.expires_at.slice(0, 16).replace('T', ' ')}</div>
                    </div>
                    <Link to={`/doctor/patients/${g.patient_id}`} className="btn-primary py-1.5 text-xs">
                      {t('doctor.openWorkspace')}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
};

export const DoctorSearchConsentPage: React.FC = () => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState(24);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadRequests = useCallback(() => {
    apiRequest('/consent/requests').then((res) => setRequests(res.requests || []));
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const res = await apiRequest(`/doctors/patients/search?q=${encodeURIComponent(query)}`);
      setResults(res);
    } catch (error: any) {
      setErr(error.message);
    }
  };

  const handleRequestConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    setErr(null);
    try {
      await apiRequest('/consent/request', {
        method: 'POST',
        body: JSON.stringify({
          patient_id: selectedPatient.patient_id,
          reason_for_access: reason,
          requested_categories: ['all'],
          requested_duration_hours: duration,
        }),
      });
      setMsg(`Consent request sent to ${selectedPatient.full_name} (${selectedPatient.medledger_patient_code}).`);
      setSelectedPatient(null);
      setReason('');
      loadRequests();
    } catch (error: any) {
      setErr(error.message);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.patientSearch')}</h1>

        {err && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">{err}</div>}
        {msg && <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">{msg}</div>}

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            required
            minLength={2}
            placeholder={t('doctor.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field max-w-lg"
          />
          <button type="submit" className="btn-primary">{t('common.search')}</button>
        </form>

        {results.length > 0 && (
          <div className="card-surface space-y-2 p-4">
            {results.map((p) => (
              <div key={p.patient_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{p.full_name}</div>
                  <div className="text-slate-500">{p.medledger_patient_code} • {p.district || 'West Bengal'}</div>
                </div>
                {p.has_active_consent ? (
                  <Link to={`/doctor/patients/${p.patient_id}`} className="btn-primary py-1.5 text-xs">
                    {t('doctor.openWorkspace')}
                  </Link>
                ) : (
                  <button type="button" onClick={() => setSelectedPatient(p)} className="btn-secondary py-1.5 text-xs">
                    {t('doctor.requestAccess')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {selectedPatient && (
          <form onSubmit={handleRequestConsent} className="card-surface space-y-3 border-2 border-[#2563EB] p-5">
            <h2 className="text-sm font-bold">Request Consent from {selectedPatient.full_name}</h2>
            <input
              required
              placeholder="Reason for consultation / access (e.g. Recurring fever referral)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field"
            />
            <div className="flex items-center gap-3 text-xs">
              <label>Duration (hours):</label>
              <input type="number" min={1} max={168} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="input-field w-24" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary text-xs">Send Request</button>
              <button type="button" onClick={() => setSelectedPatient(null)} className="btn-secondary text-xs">{t('common.cancel')}</button>
            </div>
          </form>
        )}

        <div className="card-surface space-y-3 p-5">
          <h2 className="text-sm font-bold">{t('nav.consentRequests')}</h2>
          {requests.length === 0 ? (
            <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                <div>
                  <div className="font-bold">{r.patient_name} ({r.patient_code})</div>
                  <div className="text-slate-500">{r.reason_for_access}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {r.status === 'approved' && (
                    <Link to={`/doctor/patients/${r.patient_id}`} className="btn-primary py-1 text-xs">
                      {t('doctor.openWorkspace')}
                    </Link>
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

export const DoctorAccessHistoryPage: React.FC = () => {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => {
    apiRequest('/doctors/access-history').then(setLogs);
  }, []);
  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.accessHistory')}</h1>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Patient ID</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Consent Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3">{l.accessed_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="p-3 font-mono">{l.patient_id.slice(0, 8)}...</td>
                  <td className="p-3">{l.reason_for_access}</td>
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

export const DoctorProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const [doc, setDoc] = useState<any>(null);
  useEffect(() => {
    apiRequest('/doctors/me').then(setDoc);
  }, []);
  return (
    <AppShell>
      {doc && (
        <div className="card-surface max-w-xl space-y-3 p-6">
          <h1 className="text-xl font-bold">{t('nav.doctorProfile')}</h1>
          <div className="text-sm"><strong>Name:</strong> {doc.full_name}</div>
          <div className="text-sm"><strong>Email:</strong> {doc.email}</div>
          <div className="text-sm"><strong>Hospital:</strong> {doc.hospital_name}</div>
          <div className="text-sm"><strong>Speciality:</strong> {doc.speciality}</div>
          <div className="text-sm"><strong>Registration No.:</strong> {doc.medical_registration_number}</div>
          <div className="flex items-center gap-2 text-sm">
            <strong>Verification:</strong> <StatusBadge status={doc.verification_status} />
          </div>
        </div>
      )}
    </AppShell>
  );
};
