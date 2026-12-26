import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Network, Search } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

export const PatientJourneyPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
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

  const getCatSurface = (type: string) => {
    const key = String(type || '').toLowerCase();
    if (key.includes('med')) return 'ml-cat-medicine';
    if (key.includes('allerg')) return 'ml-cat-allergy';
    if (key.includes('invest') || key.includes('lab')) return 'ml-cat-investigation';
    if (key.includes('visit') || key.includes('diag') || key.includes('consult')) return 'ml-cat-consultation';
    if (key.includes('follow') || key.includes('outcome')) return 'ml-cat-followup';
    return '';
  };

  const getCatBadgeClass = (type: string) => {
    const key = String(type || '').toLowerCase();
    if (key.includes('med')) return 'bg-[#566A42] text-[#F5EFE4]';
    if (key.includes('allerg')) return 'bg-[#B87962] text-[#F5EFE4]';
    if (key.includes('invest') || key.includes('lab')) return 'bg-[#B89555] text-[#F5EFE4]';
    if (key.includes('follow') || key.includes('outcome')) return 'bg-[#414D2F] text-[#D6B878]';
    return 'bg-[#2F4A3A] text-[#F5EFE4] dark:bg-[#566A42]';
  };

  const translateType = (type: string) => {
    if (!isBn) return type;
    const map: Record<string, string> = {
      visit: 'ভিজিট',
      diagnosis: 'রোগ নির্ণয়',
      medicine: 'ওষুধ',
      allergy: 'অ্যালার্জি',
      investigation: 'পরীক্ষা-নিরীক্ষা',
      outcome: 'চিকিৎসার ফলাফল',
      followup: 'ফলো-আপ',
      document: 'নথি',
      hospital: 'হাসপাতাল',
      doctor: 'চিকিৎসক',
      patient: 'রোগী',
    };
    return map[String(type || '').toLowerCase()] || type;
  };

  const translateSource = (src: string) => {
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
    return map[String(src || '').toLowerCase()] || src;
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.journey')}</h1>
            <p className="text-xs text-[#625749] dark:text-[#D8C8B4]">
              {tr(
                'Chronological record across hospitals with source and verification status.',
                'উৎস ও যাচাইকরণের অবস্থা সহ বিভিন্ন হাসপাতালের ধারাবাহিক চিকিৎসা নথি।'
              )}
            </p>
          </div>
          <button type="button" onClick={toggleGraph} className="btn-secondary">
            <Network className="h-4 w-4 text-[#566A42]" />
            <span>
              {showGraph
                ? tr('Hide Medical Memory Graph', 'চিকিৎসা স্মৃতি গ্রাফ লুকান')
                : tr('Show Medical Memory Graph', 'চিকিৎসা স্মৃতি গ্রাফ দেখান')}
            </span>
          </button>
        </div>

        {/* Filters */}
        <div className="card-surface ml-cat-investigation grid gap-3 p-4 sm:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#B89555]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('Search condition, medicine, notes...', 'রোগ, ওষুধ বা নোট খুঁজুন...')}
              className="input-field pl-9"
            />
          </div>
          <input
            value={hospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
            placeholder={tr('Filter by hospital...', 'হাসপাতাল অনুযায়ী খুঁজুন...')}
            className="input-field"
          />
          <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="input-field">
            <option value="all">{t('common.all')}</option>
            <option value="visit">{tr('Visits', 'ভিজিট')}</option>
            <option value="diagnosis">{tr('Diagnoses', 'রোগ নির্ণয়')}</option>
            <option value="medicine">{tr('Medicines', 'ওষুধ')}</option>
            <option value="allergy">{tr('Allergies', 'অ্যালার্জি')}</option>
            <option value="investigation">{tr('Investigations', 'পরীক্ষা-নিরীক্ষা')}</option>
            <option value="outcome">{tr('Outcomes', 'চিকিৎসার ফলাফল')}</option>
            <option value="followup">{tr('Follow-ups', 'ফলো-আপ')}</option>
          </select>
          <button type="button" onClick={loadJourney} className="btn-primary">
            {t('common.filter')}
          </button>
        </div>

        {/* Optional Medical Memory Graph */}
        {showGraph && graph && (
          <div className="card-surface ml-cat-share p-5">
            <h2 className="mb-3 text-sm font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">
              {tr('Medical Memory Graph', 'চিকিৎসা স্মৃতি গ্রাফ')} ({graph.nodes.length}{' '}
              {tr('entities', 'উপাদান')}, {graph.edges.length} {tr('links', 'সংযোগ')})
            </h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {graph.nodes.map((n: any) => (
                <div
                  key={n.id}
                  className={`rounded-lg border border-[#B89555]/35 bg-[#F5EFE4]/80 p-2.5 text-xs dark:border-[#9B8D7A]/30 ${getCatSurface(n.type)}`}
                >
                  <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${getCatBadgeClass(n.type)}`}>
                    {translateType(n.type)}
                  </span>
                  <span className="font-medium text-[#2F4A3A] dark:text-[#F5EFE4]">{n.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Timeline */}
        {loading ? (
          <div className="card-surface p-6 text-sm">{t('common.loading')}</div>
        ) : events.length === 0 ? (
          <div className="card-surface p-6 text-sm text-[#625749] dark:text-[#D8C8B4]">{t('common.noRecords')}</div>
        ) : (
          <div className="space-y-3 border-l-2 border-[#B89555]/55 pl-4">
            {events.map((ev) => (
              <div key={`${ev.event_type}-${ev.id}`} className={`card-surface p-4 ${getCatSurface(ev.event_type)}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${getCatBadgeClass(ev.event_type)}`}>
                      {translateType(ev.event_type)}
                    </span>
                    <span className="text-sm font-bold text-[#2F4A3A] dark:text-[#F5EFE4]">{ev.title}</span>
                  </div>
                  <span className="text-xs font-medium text-[#625749] dark:text-[#D6B878]">{ev.date}</span>
                </div>
                {ev.subtitle && <div className="mt-1 text-xs font-medium text-[#2F4A3A] dark:text-[#E7D3A3]">{ev.subtitle}</div>}
                {ev.details && <p className="mt-1.5 text-xs text-[#494035] dark:text-[#D8C8B4]">{ev.details}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#625749] dark:text-[#C5B39C]">
                  <StatusBadge status={ev.verification_status} />
                  <span>{t('common.source')}: {translateSource(ev.source_type)}</span>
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
