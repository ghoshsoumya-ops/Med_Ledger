import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Brain, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/api';

export const ConsentManagementPage: React.FC = () => {
  const { t } = useTranslation();
  const [data, setData] = useState<{ requests: any[]; grants: any[] }>({ requests: [], grants: [] });
  const [qrData, setQrData] = useState<any>(null);

  const load = useCallback(() => {
    apiRequest('/consent/requests').then(setData);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (requestId: string) => {
    await apiRequest('/consent/approve', { method: 'POST', body: JSON.stringify({ request_id: requestId }) });
    load();
  };

  const handleReject = async (requestId: string) => {
    await apiRequest('/consent/reject', { method: 'POST', body: JSON.stringify({ request_id: requestId }) });
    load();
  };

  const handleRevoke = async (grantId: string) => {
    await apiRequest('/consent/revoke', { method: 'POST', body: JSON.stringify({ grant_id: grantId }) });
    load();
  };

  const handleGenerateQr = async () => {
    const res = await apiRequest('/consent/qr', {
      method: 'POST',
      body: JSON.stringify({ allowed_categories: ['all'], duration_minutes: 30 }),
    });
    setQrData(res);
    load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.consent')}</h1>
          <button type="button" onClick={handleGenerateQr} className="btn-primary">
            <QrCode className="h-4 w-4" />
            <span>{t('patient.generateConsentQr')}</span>
          </button>
        </div>

        {qrData && (
          <div className="card-surface flex flex-col items-center gap-4 border-2 border-[#0D9488] p-6 sm:flex-row">
            <div className="rounded-lg bg-white p-3">
              <QRCodeSVG value={qrData.qr_token} size={132} />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="text-sm font-bold text-[#0D9488]">Single-Use Consent QR Token Ready</div>
              <div>Expires at: {qrData.expires_at}</div>
              <div className="break-all rounded bg-slate-100 p-2 font-mono text-[11px] dark:bg-slate-800">
                {qrData.qr_token}
              </div>
              <p className="text-slate-500">
                This token is single-use, time-limited, hashed in the database, and never embeds medical records.
              </p>
            </div>
          </div>
        )}

        {/* Pending Requests */}
        <div className="card-surface space-y-3 p-5">
          <h2 className="text-sm font-bold">{t('patient.pendingRequests')}</h2>
          {data.requests.length === 0 ? (
            <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
          ) : (
            data.requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                <div className="text-xs">
                  <div className="font-bold">Dr. {r.doctor_name} ({r.doctor_speciality})</div>
                  <div className="text-slate-500">{r.hospital_name} • Duration: {r.requested_duration_hours}h</div>
                  <div className="mt-1">Reason: {r.reason_for_access}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {r.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => handleApprove(r.id)} className="btn-primary py-1 text-xs">
                        {t('common.approve')}
                      </button>
                      <button type="button" onClick={() => handleReject(r.id)} className="btn-danger py-1 text-xs">
                        {t('common.reject')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Active Grants */}
        <div className="card-surface space-y-3 p-5">
          <h2 className="text-sm font-bold">{t('patient.activeGrants')}</h2>
          {data.grants.length === 0 ? (
            <p className="text-xs text-slate-500">{t('common.noRecords')}</p>
          ) : (
            data.grants.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                <div className="text-xs">
                  <div className="font-bold">{g.doctor_name ? `Dr. ${g.doctor_name}` : 'Unclaimed Single-Use QR'} • {g.hospital_name}</div>
                  <div className="text-slate-500">Expires: {g.expires_at.slice(0, 16).replace('T', ' ')}</div>
                  <div>Reason: {g.reason_for_access}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={g.status} />
                  {g.status === 'active' && (
                    <button type="button" onClick={() => handleRevoke(g.id)} className="btn-danger py-1 text-xs">
                      {t('common.revoke')}
                    </button>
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

export const MemoryCentrePage: React.FC = () => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [recallRes, setRecallRes] = useState<any>(null);
  const [correctTargetId, setCorrectTargetId] = useState<string | null>(null);
  const [correctedText, setCorrectedText] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  const runRecall = useCallback(async (q = '') => {
    const res = await apiRequest('/memory/recall', {
      method: 'POST',
      body: JSON.stringify({ query: q, limit: 30 }),
    });
    setRecallRes(res);
  }, []);

  useEffect(() => {
    runRecall('');
  }, [runRecall]);

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/memory/correct', {
      method: 'POST',
      body: JSON.stringify({
        original_record_id: correctTargetId,
        corrected_text: correctedText,
        correction_reason: correctionReason,
      }),
    });
    setCorrectTargetId(null);
    setCorrectedText('');
    setCorrectionReason('');
    runRecall(query);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="rounded-3xl border border-blue-100 bg-gradient-to-r from-[#EFF6FF] via-white to-[#F0FDFA] p-6 shadow-soft dark:border-[#1E3248] dark:from-[#0F1E2E] dark:via-[#112438] dark:to-[#0D2627]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-[#102A43] dark:text-white">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#102A43] to-[#0D9488] text-white">
                  <Brain className="h-5 w-5" />
                </span>
                <span>{t('patient.whatDoYouRemember')}</span>
              </h1>
              {recallRes && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span>Space: <code className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] dark:bg-[#0A1624]">{recallRes.space_id}</code></span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${recallRes.mode === 'live' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${recallRes.mode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                    {recallRes.mode}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        {recallRes?.mock_notice && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {recallRes.mock_notice}
          </div>
        )}

        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask your medical memory (e.g. Penicillin, Azithromycin, CBC)..."
            className="input-field max-w-md"
          />
          <button type="button" onClick={() => runRecall(query)} className="btn-primary">
            {t('common.search')}
          </button>
        </div>

        <div className="space-y-3">
          {!recallRes?.provenance_records?.length ? (
            <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
          ) : (
            recallRes.provenance_records.map((r: any) => (
              <div key={r.id} className="card-surface space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-[#102A43] px-2 py-0.5 text-[10px] font-semibold uppercase text-white dark:bg-[#0D9488]">
                    {r.category}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <StatusBadge status={r.verification_status} />
                    <StatusBadge status={r.sync_status} />
                  </div>
                </div>
                <p className="text-sm">{r.content}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Date: {r.event_date} • Author: {r.author_name} • Source: {r.source_type}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectTargetId(r.id);
                      setCorrectedText(r.content);
                    }}
                    className="font-medium text-[#2563EB] hover:underline"
                  >
                    {t('patient.correctMemory')}
                  </button>
                </div>

                {correctTargetId === r.id && (
                  <form onSubmit={handleCorrect} className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <textarea required rows={2} value={correctedText} onChange={(e) => setCorrectedText(e.target.value)} className="input-field" />
                    <input required placeholder="Reason for correction" value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} className="input-field" />
                    <div className="flex gap-2">
                      <button type="submit" className="btn-primary text-xs">Save Correction</button>
                      <button type="button" onClick={() => setCorrectTargetId(null)} className="btn-secondary text-xs">{t('common.cancel')}</button>
                    </div>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};

export const EmergencyPassportPage: React.FC = () => {
  const { t } = useTranslation();
  const [passport, setPassport] = useState<any>(null);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [shareAllergies, setShareAllergies] = useState(true);
  const [shareMedicines, setShareMedicines] = useState(true);
  const [shareConditions, setShareConditions] = useState(true);
  const [shareBloodGroup, setShareBloodGroup] = useState(false);
  const [shareContact, setShareContact] = useState(true);

  const load = useCallback(() => {
    apiRequest('/patients/me/emergency-passport').then((res) => {
      setPassport(res);
      setNotes(res.settings.emergency_notes || '');
      setShareAllergies(res.settings.share_allergies);
      setShareMedicines(res.settings.share_medicines);
      setShareConditions(res.settings.share_conditions);
      setShareBloodGroup(res.settings.share_blood_group);
      setShareContact(res.settings.share_emergency_contact);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    const res = await apiRequest('/patients/me/emergency-passport', {
      method: 'PUT',
      body: JSON.stringify({
        share_allergies: shareAllergies,
        share_medicines: shareMedicines,
        share_conditions: shareConditions,
        share_blood_group: shareBloodGroup,
        share_emergency_contact: shareContact,
        emergency_notes: notes,
        is_active: true,
      }),
    });
    setPassport(res);
  };

  const handleGenerateQr = async () => {
    const res = await apiRequest('/patients/me/emergency-passport/qr', { method: 'POST' });
    setQrToken(res.emergency_token);
    load();
  };

  const publicUrl = qrToken ? `${window.location.origin}/emergency/${qrToken}` : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.passport')}</h1>

        <div className="card-surface space-y-4 p-6">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Control which limited emergency fields are exposed via your revocable Emergency QR. Full medical history is NEVER exposed.
          </p>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareAllergies} onChange={(e) => setShareAllergies(e.target.checked)} /> Share Critical Allergies</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareMedicines} onChange={(e) => setShareMedicines(e.target.checked)} /> Share Current Medicines</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareConditions} onChange={(e) => setShareConditions(e.target.checked)} /> Share Major Conditions</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareBloodGroup} onChange={(e) => setShareBloodGroup(e.target.checked)} /> Share Confirmed Blood Group</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shareContact} onChange={(e) => setShareContact(e.target.checked)} /> Share Emergency Contact</label>
          </div>
          <textarea rows={2} placeholder="Emergency notes..." value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={handleSave} className="btn-secondary">Save Visibility Settings</button>
            <button type="button" onClick={handleGenerateQr} className="btn-primary">
              <QrCode className="h-4 w-4" /> Generate / Rotate Emergency QR
            </button>
          </div>

          {publicUrl && (
            <div className="mt-4 flex flex-col items-center gap-4 rounded-xl border border-red-200 bg-red-50/40 p-4 sm:flex-row dark:border-red-900 dark:bg-red-950/20">
              <div className="rounded bg-white p-2">
                <QRCodeSVG value={publicUrl} size={128} />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-red-700 dark:text-red-300">Active Limited Emergency Passport Link</div>
                <a href={publicUrl} target="_blank" rel="noreferrer" className="break-all text-[#2563EB] underline">
                  {publicUrl}
                </a>
              </div>
            </div>
          )}
        </div>

        {passport && (
          <div className="card-surface p-5 text-xs">
            <div className="mb-2 font-bold">Preview of Exposed Emergency Fields</div>
            <div>Allergies: {passport.critical_allergies.map((a: any) => a.allergen).join(', ') || 'None'}</div>
            <div>Medicines: {passport.current_medicines.map((m: any) => m.name).join(', ') || 'None'}</div>
            <div>Blood Group: {passport.blood_group || 'Hidden or Not recorded'}</div>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const AccessHistoryPage: React.FC = () => {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    apiRequest('/patients/me/access-history').then(setLogs);
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.accessHistory')}</h1>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Hospital</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 whitespace-nowrap">{l.accessed_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="p-3 font-medium">{l.actor_name} ({l.actor_role})</td>
                  <td className="p-3">{l.hospital_name || '—'}</td>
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

export const SettingsForgetMePage: React.FC = () => {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<any>(null);
  const [district, setDistrict] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [bloodConfirmed, setBloodConfirmed] = useState(false);
  const [emName, setEmName] = useState('');
  const [emPhone, setEmPhone] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [forgetPhrase, setForgetPhrase] = useState('');
  const [forgetErr, setForgetErr] = useState<string | null>(null);

  useEffect(() => {
    apiRequest('/patients/me').then((p) => {
      setProfile(p);
      setDistrict(p.district || '');
      setBloodGroup(p.blood_group || '');
      setBloodConfirmed(!!p.blood_group_confirmed);
      setEmName(p.emergency_contact_name || '');
      setEmPhone(p.emergency_contact_phone || '');
    });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/patients/me', {
      method: 'PATCH',
      body: JSON.stringify({
        district,
        blood_group: bloodGroup || null,
        blood_group_confirmed: bloodConfirmed,
        emergency_contact_name: emName || null,
        emergency_contact_phone: emPhone || null,
      }),
    });
    setSavedMsg('Profile settings saved.');
  };

  const handleForgetMe = async () => {
    setForgetErr(null);
    try {
      await apiRequest('/memory/forget', {
        method: 'DELETE',
        body: JSON.stringify({ confirmation_phrase: forgetPhrase }),
      });
      logout();
      navigate('/');
    } catch (err: any) {
      setForgetErr(err.message);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.settings')}</h1>

        {profile && (
          <form onSubmit={handleSaveProfile} className="card-surface space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="h-4 w-4 text-[#0D9488]" /> Profile &amp; Emergency Contact
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder="District" value={district} onChange={(e) => setDistrict(e.target.value)} className="input-field" />
              <input placeholder="Blood Group (e.g. O+)" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="input-field" />
              <input placeholder="Emergency Contact Name" value={emName} onChange={(e) => setEmName(e.target.value)} className="input-field" />
              <input placeholder="Emergency Contact Phone" value={emPhone} onChange={(e) => setEmPhone(e.target.value)} className="input-field" />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={bloodConfirmed} onChange={(e) => setBloodConfirmed(e.target.checked)} />
              Blood group has been clinically confirmed
            </label>
            <button type="submit" className="btn-primary">{t('common.save')}</button>
            {savedMsg && <span className="ml-3 text-xs text-emerald-600">{savedMsg}</span>}
          </form>
        )}

        {/* Forget Me Danger Zone */}
        <div className="card-surface space-y-3 border-2 border-red-300 p-6 dark:border-red-900">
          <h2 className="flex items-center gap-2 text-base font-bold text-red-700 dark:text-red-400">
            <Trash2 className="h-5 w-5" /> {t('patient.forgetMeTitle')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">{t('patient.forgetMeWarning')}</p>
          <input
            placeholder={t('patient.forgetMePhrase')}
            value={forgetPhrase}
            onChange={(e) => setForgetPhrase(e.target.value)}
            className="input-field"
          />
          {forgetErr && <div className="text-xs text-red-600">{forgetErr}</div>}
          <button type="button" onClick={handleForgetMe} className="btn-danger">
            Permanently Erase My Medical Memory
          </button>
        </div>
      </div>
    </AppShell>
  );
};
