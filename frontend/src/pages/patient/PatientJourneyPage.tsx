import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Network, Search } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

export const PatientJourneyPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState<any[]>([]);
  const [graph, setGraph] = useState<any>(null);
  const [showGraph, setShowGraph] = useState(false);
  const [eventType, setEventType] = useState(searchParams.get('event_type') || 'all');
  const [hospitalFilter, setHospitalFilter] = useState(searchParams.get('hospital') || '');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const pq = searchParams.get('q');
    const pt = searchParams.get('event_type');
    const ph = searchParams.get('hospital');
    if (pq !== null) setQuery(pq);
    if (pt !== null) setEventType(pt);
    if (ph !== null) setHospitalFilter(ph);
  }, [searchParams]);

  const loadJourney = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (eventType !== 'all') params.set('event_type', eventType);
      if (hospitalFilter.trim()) params.set('hospital', hospitalFilter.trim());
      if (query.trim()) params.set('q', query.trim());
      const res = await apiRequest(`/patients/me/timeline?${params.toString()}`);
      setEvents(res.events || []);
    } finally {
      setLoading(false);
    }
  }, [eventType, hospitalFilter, query]);

  useEffect(() => {
    loadJourney();
  }, [loadJourney]);

  const toggleGraph = async () => {
    if (!showGraph && !graph) {
      const g = await apiRequest('/patients/me/graph');
      setGraph(g);
    }
    setShowGraph(!showGraph);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">{t('nav.journey')}</h1>
            <p className="text-xs text-slate-500">Chronological record across hospitals with source and verification status.</p>
          </div>
          <button type="button" onClick={toggleGraph} className="btn-secondary">
            <Network className="h-4 w-4 text-[#0D9488]" />
            <span>{showGraph ? 'Hide Medical Memory Graph' : 'Show Medical Memory Graph'}</span>
          </button>
        </div>

        {/* Filters */}
        <div className="card-surface grid gap-3 p-4 sm:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search condition, medicine, notes..."
              className="input-field pl-9"
            />
          </div>
          <input
            value={hospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
            placeholder="Filter by hospital..."
            className="input-field"
          />
          <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="input-field">
            <option value="all">{t('common.all')}</option>
            <option value="visit">Visits</option>
            <option value="diagnosis">Diagnoses</option>
            <option value="medicine">Medicines</option>
            <option value="allergy">Allergies</option>
            <option value="investigation">Investigations</option>
            <option value="outcome">Outcomes</option>
            <option value="followup">Follow-ups</option>
          </select>
          <button type="button" onClick={loadJourney} className="btn-primary">
            {t('common.filter')}
          </button>
        </div>

        {/* Optional Medical Memory Graph */}
        {showGraph && graph && (
          <div className="card-surface p-5">
            <h2 className="mb-3 text-sm font-bold">Medical Memory Graph ({graph.nodes.length} entities, {graph.edges.length} links)</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {graph.nodes.map((n: any) => (
                <div key={n.id} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-700">
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0D9488] dark:bg-slate-800">
                    {n.type}
                  </span>
                  <span className="font-medium">{n.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Timeline */}
        {loading ? (
          <div className="card-surface p-6 text-sm">{t('common.loading')}</div>
        ) : events.length === 0 ? (
          <div className="card-surface p-6 text-sm text-slate-500">{t('common.noRecords')}</div>
        ) : (
          <div className="space-y-3 border-l-2 border-[#0D9488]/40 pl-4">
            {events.map((ev) => (
              <div key={`${ev.event_type}-${ev.id}`} className="card-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#102A43] px-2 py-0.5 text-[10px] font-semibold uppercase text-white dark:bg-[#0D9488]">
                      {ev.event_type}
                    </span>
                    <span className="text-sm font-bold">{ev.title}</span>
                  </div>
                  <span className="text-xs font-medium text-slate-500">{ev.date}</span>
                </div>
                {ev.subtitle && <div className="mt-1 text-xs font-medium text-[#2563EB]">{ev.subtitle}</div>}
                {ev.details && <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{ev.details}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <StatusBadge status={ev.verification_status} />
                  <span>{t('common.source')}: {ev.source_type}</span>
                  {ev.hospital_name && <span>• {ev.hospital_name}</span>}
                  {ev.doctor_name && <span>• {ev.doctor_name}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
