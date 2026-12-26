import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, QrCode, Search, ShieldCheck, Stethoscope } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

export const DoctorDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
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
            <div className="ml-cat-followup rounded-xl border p-4 text-sm text-[#494035] dark:text-[#D8C8B4]">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-5 w-5" />
                <span>{t('doctor.pendingVerification')}</span>
              </div>
              <p className="mt-1 text-xs">{t('doctor.pendingVerificationDesc')}</p>
            </div>
          )}

          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#16251C] via-[#2F4A3A] to-[#625749] p-6 text-ivory shadow-elevated sm:p-7">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-peach-100">
                    <Stethoscope className="h-3.5 w-3.5" />
                    <span>{doctor.speciality}</span>
                  </span>
                  <StatusBadge status={doctor.verification_status} />
                </div>
                <h1 className="mt-2.5 font-display text-2xl font-extrabold sm:text-3xl">{doctor.full_name}</h1>
                <p className="mt-1 text-xs text-sage-200">
                  {doctor.hospital_name} • {tr('Reg:', 'নিবন্ধন:')} <strong className="text-ivory">{doctor.medical_registration_number}</strong>
                </p>
              </div>
              <Link
                to="/doctor/search"
                className="ml-nav-chip inline-flex items-center gap-2 rounded-xl !bg-ivory !bg-none px-4 py-2.5 text-xs font-bold !text-moss-900 shadow-sm"
              >
                <Search className="h-4 w-4 text-moss-700" />
                <span>{t('nav.patientSearch')}</span>
              </Link>
            </div>
          </div>

          {doctor.verification_status === 'verified' && (
            <form onSubmit={handleClaimQr} className="card-surface ml-cat-share flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
              <QrCode className="h-5 w-5 shrink-0 text-[#6E7C61]" />
              <input
                required
                placeholder={t('doctor.claimQr')}
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="input-field flex-1"
              />
              <button type="submit" className="btn-primary">{tr('Claim & Open Workspace', 'টোকেন ব্যবহার করে ওয়ার্কস্পেস খুলুন')}</button>
              {qrMsg && <span className="text-xs text-[#332C24] dark:text-[#D8C8B4]">{qrMsg}</span>}
            </form>
          )}

          <div className="card-surface ml-cat-consultation space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="h-4 w-4 text-[#2F4A3A] dark:text-[#D8C8B4]" />
              <span>
                {isBn
                  ? `সক্রিয় অনুমোদিত রোগী অ্যাক্সেস (${activeGrants.length})`
                  : `Active Authorized Patient Grants (${activeGrants.length})`}
              </span>
            </h2>
            {activeGrants.length === 0 ? (
              <p className="text-xs text-[#625749] dark:text-[#C5B39C]">
                {tr(
                  'No active patient consent grants yet. Search for a patient and request consent to begin.',
                  'এখনো কোনো সক্রিয় রোগী অনুমতি নেই। শুরু করতে একজন রোগী খুঁজুন এবং অনুমতির অনুরোধ পাঠান।'
                )}
              </p>
            ) : (
              <div className="space-y-2">
                {activeGrants.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D2C7B8] bg-[#F5EFE4]/55 p-3 dark:border-[#9B8D7A]/30 dark:bg-[#16251C]/50">
                    <div className="text-xs">
                      <div className="font-bold">{g.patient_name} ({g.patient_code})</div>
                      <div className="text-[#625749] dark:text-[#C5B39C]">
                        {tr('Reason:', 'কারণ:')} {g.reason_for_access} • {tr('Expires:', 'মেয়াদ শেষ:')} {g.expires_at.slice(0, 16).replace('T', ' ')}
                      </div>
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
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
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
      setMsg(
        isBn
          ? `${selectedPatient.full_name} (${selectedPatient.medledger_patient_code})-এর কাছে অনুমতির অনুরোধ পাঠানো হয়েছে।`
          : `Consent request sent to ${selectedPatient.full_name} (${selectedPatient.medledger_patient_code}).`
      );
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
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.patientSearch')}</h1>

        {err && <div className="rounded-xl bg-[#E2D4C2] p-3 text-xs text-[#332C24] dark:bg-[#26211B]/50 dark:text-[#D8C8B4]">{err}</div>}
        {msg && <div className="rounded-xl bg-[#EEF1EA] p-3 text-xs text-[#2F4A3A] dark:bg-[#1D3025]/50 dark:text-[#D8C8B4]">{msg}</div>}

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
          <div className="card-surface ml-cat-consultation space-y-2 p-4">
            {results.map((p) => (
              <div key={p.patient_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D2C7B8] bg-[#F5EFE4]/55 p-3 text-xs dark:border-[#9B8D7A]/30 dark:bg-[#16251C]/50">
                <div>
                  <div className="font-bold">{p.full_name}</div>
                  <div className="text-[#625749] dark:text-[#C5B39C]">{p.medledger_patient_code} • {p.district || tr('West Bengal', 'পশ্চিমবঙ্গ')}</div>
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
          <form onSubmit={handleRequestConsent} className="card-surface ml-cat-share space-y-3 border-2 p-5">
            <h2 className="text-sm font-bold">
              {isBn
                ? `${selectedPatient.full_name}-এর কাছ থেকে অনুমতি চান`
                : `Request Consent from ${selectedPatient.full_name}`}
            </h2>
            <input
              required
              placeholder={tr(
                'Reason for consultation / access (e.g. Recurring fever referral)',
                'পরামর্শ বা অ্যাক্সেসের কারণ (যেমন: বারবার জ্বরের রেফারেল)'
              )}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field"
            />
            <div className="flex items-center gap-3 text-xs">
              <label>{tr('Duration (hours):', 'মেয়াদ (ঘণ্টা):')}</label>
              <input type="number" min={1} max={168} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="input-field w-24" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary text-xs">{tr('Send Request', 'অনুরোধ পাঠান')}</button>
              <button type="button" onClick={() => setSelectedPatient(null)} className="btn-secondary text-xs">{t('common.cancel')}</button>
            </div>
          </form>
        )}

        <div className="card-surface ml-cat-followup space-y-3 p-5">
          <h2 className="text-sm font-bold">{t('nav.consentRequests')}</h2>
          {requests.length === 0 ? (
            <p className="text-xs text-[#625749] dark:text-[#C5B39C]">{t('common.noRecords')}</p>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D2C7B8] bg-[#F5EFE4]/55 p-3 text-xs dark:border-[#9B8D7A]/30 dark:bg-[#16251C]/50">
                <div>
                  <div className="font-bold">{r.patient_name} ({r.patient_code})</div>
                  <div className="text-[#625749] dark:text-[#C5B39C]">{r.reason_for_access}</div>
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
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => {
    apiRequest('/doctors/access-history').then(setLogs);
  }, []);
  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.accessHistory')}</h1>
        <div className="card-surface ml-cat-consultation overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D2C7B8] bg-[#F7F3EC] dark:border-[#9B8D7A]/30 dark:bg-[#1D3025]/50">
              <tr>
                <th className="p-3">{tr('Time', 'সময়')}</th>
                <th className="p-3">{tr('Patient ID', 'রোগী আইডি')}</th>
                <th className="p-3">{tr('Reason', 'কারণ')}</th>
                <th className="p-3">{tr('Consent Status', 'অনুমতির অবস্থা')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D2C7B8]/70 dark:divide-[#9B8D7A]/25">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-[#625749] dark:text-[#C5B39C]">
                    {tr('No access records yet.', 'এখনো কোনো অ্যাক্সেস রেকর্ড নেই।')}
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3">{l.accessed_at.slice(0, 16).replace('T', ' ')}</td>
                    <td className="p-3 font-mono">{l.patient_id.slice(0, 8)}...</td>
                    <td className="p-3">{l.reason_for_access}</td>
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

export const DoctorProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const [doc, setDoc] = useState<any>(null);
  useEffect(() => {
    apiRequest('/doctors/me').then(setDoc);
  }, []);
  return (
    <AppShell>
      {doc && (
        <div className="card-surface ml-cat-consultation max-w-xl space-y-3 p-6">
          <h1 className="text-xl font-bold">{t('nav.doctorProfile')}</h1>
          <div className="text-sm"><strong>{tr('Name:', 'নাম:')}</strong> {doc.full_name}</div>
          <div className="text-sm"><strong>{tr('Email:', 'ইমেইল:')}</strong> {doc.email}</div>
          <div className="text-sm"><strong>{tr('Hospital:', 'হাসপাতাল:')}</strong> {doc.hospital_name}</div>
          <div className="text-sm"><strong>{tr('Speciality:', 'বিশেষত্ব:')}</strong> {doc.speciality}</div>
          <div className="text-sm"><strong>{tr('Registration No.:', 'নিবন্ধন নম্বর:')}</strong> {doc.medical_registration_number}</div>
          <div className="flex items-center gap-2 text-sm">
            <strong>{tr('Verification:', 'যাচাইকরণ:')}</strong> <StatusBadge status={doc.verification_status} />
          </div>
        </div>
      )}
    </AppShell>
  );
};
