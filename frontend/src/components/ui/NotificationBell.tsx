import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  CalendarClock,
  Check,
  FileText,
  Pill,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { apiRequest } from '../../services/api';

interface NotificationItem {
  id: string;
  notification_type: string;
  title_en: string;
  title_bn: string;
  message_en: string;
  message_bn: string;
  is_read: boolean;
  link_path?: string | null;
  created_at: string;
}

function getNotifMeta(type: string, isBn: boolean) {
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const t = (type || '').toLowerCase();
  if (t.includes('consent')) {
    return {
      icon: <ShieldCheck className="h-4 w-4 text-moss-700 dark:text-peach-100" />,
      label: tr('Consent Access', 'অনুমতি অ্যাক্সেস'),
    };
  }
  if (t.includes('follow')) {
    return {
      icon: <CalendarClock className="h-4 w-4 text-[#625749] dark:text-peach-100" />,
      label: tr('Follow-up', 'ফলো-আপ'),
    };
  }
  if (t.includes('doc') || t.includes('upload') || t.includes('ocr')) {
    return {
      icon: <FileText className="h-4 w-4 text-moss-600 dark:text-sage-200" />,
      label: tr('Medical Document', 'চিকিৎসা নথি'),
    };
  }
  if (t.includes('med')) {
    return {
      icon: <Pill className="h-4 w-4 text-moss-700 dark:text-sage-200" />,
      label: tr('Medicines', 'ওষুধসমূহ'),
    };
  }
  if (t.includes('doctor')) {
    return {
      icon: <Stethoscope className="h-4 w-4 text-moss-700 dark:text-peach-100" />,
      label: tr('Verification', 'যাচাইকরণ'),
    };
  }
  return {
    icon: <Bell className="h-4 w-4 text-moss-600 dark:text-sage-200" />,
    label: tr('Activity', 'কার্যক্রম'),
  };
}

/**
 * Real persisted notification center wired directly to GET /patients/me/notifications
 * and POST /notifications/:id/read. Zero fabricated notifications.
 */
export const NotificationBell: React.FC = () => {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setHasError(false);
    try {
      const rows = await apiRequest<NotificationItem[]>('/patients/me/notifications');
      setItems(Array.isArray(rows) ? rows : []);
    } catch {
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const unreadCount = items.filter((n) => !n.is_read).length;
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.is_read) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, is_read: true } : x)));
      try {
        await apiRequest(`/notifications/${item.id}/read`, { method: 'POST' });
      } catch {
        // leave read optimistically for this view
      }
    }
    setOpen(false);
    if (item.link_path) navigate(item.link_path);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchNotifications();
        }}
        aria-label={tr('Notifications', 'বিজ্ঞপ্তি')}
        aria-expanded={open}
        aria-haspopup="true"
        className="ml-nav-chip relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-moss-800 dark:text-ivory"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#494035] px-1 text-[9px] font-bold text-white shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tr('Notifications panel', 'বিজ্ঞপ্তি প্যানেল')}
          className="ml-editorial-glass animate-ml-pop absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-moss-700/15 bg-[#EDE5D8]/95 shadow-elevated dark:border-sage-200/15 dark:bg-[#111D16]/95"
        >
          <div className="flex items-center justify-between border-b border-moss-700/10 px-4 py-3 dark:border-sage-200/10">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-moss-900 dark:text-ivory">
              {tr('Notifications', 'বিজ্ঞপ্তি')}
            </span>
            <span className="rounded-full bg-sage-200/80 px-2 py-0.5 text-[10px] font-bold text-moss-800 dark:bg-moss-800 dark:text-peach-100">
              {tr(`${unreadCount} unread`, `${unreadCount}টি অপঠিত`)}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {loading && items.length === 0 ? (
              <div className="p-4 text-center text-xs text-moss-700/75 dark:text-sage-200/75">
                {tr('Loading notifications...', 'বিজ্ঞপ্তি লোড হচ্ছে...')}
              </div>
            ) : hasError ? (
              <div className="p-4 text-center text-xs text-[#332C24] dark:text-[#D8C8B4]">
                {tr(
                  'Unable to load notifications right now.',
                  'এই মুহূর্তে বিজ্ঞপ্তি লোড করা যাচ্ছে না।'
                )}
              </div>
            ) : items.length === 0 ? (
              <div className="p-5 text-center text-xs text-moss-700/75 dark:text-sage-200/75">
                {tr(
                  'No notifications yet. Consent requests, follow-ups, documents, and medicine updates appear here.',
                  'এখনো কোনো বিজ্ঞপ্তি নেই। অনুমতির অনুরোধ, ফলো-আপ, নথিপত্র এবং ওষুধের আপডেট এখানে দেখা যাবে।'
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {items.map((n) => {
                  const meta = getNotifMeta(n.notification_type, isBn);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => void handleOpenItem(n)}
                      className={`flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition hover:bg-sage-100/80 dark:hover:bg-moss-800/70 ${
                        n.is_read ? 'opacity-70' : 'bg-white/65 dark:bg-moss-800/45'
                      }`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sage-100 dark:bg-moss-900">
                        {meta.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-moss-600 dark:text-peach-100">
                            {meta.label}
                          </span>
                          {n.is_read && <Check className="h-3 w-3 text-moss-600/70" />}
                        </div>
                        <div className="mt-0.5 text-xs font-semibold leading-snug text-moss-900 dark:text-ivory">
                          {isBn ? n.title_bn : n.title_en}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[11px] text-moss-800/75 dark:text-sage-200/80">
                          {isBn ? n.message_bn : n.message_en}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
