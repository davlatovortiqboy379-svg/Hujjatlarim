/*
 * Bosh ekranda amal qilish muddati tugagan yoki 30/7 kun qolgan hujjatlar haqida
 * ogohlantiruvchi ixcham banner komponenti (bepul .ics kalendar eslatmasi bilan).
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  CalendarPlus,
} from 'lucide-react';
import {
  collectExpiringDocuments,
  downloadExpiryCalendarReminder,
} from '../expiryUtils';
import type { DocumentItem } from '../types';
import { useLanguage } from '../i18n';

interface ExpiryAlertsBannerProps {
  documents: DocumentItem[];
  onOpenDocument: (doc: DocumentItem) => void;
  onToast?: (msg: string) => void;
}

export function ExpiryAlertsBanner({
  documents,
  onOpenDocument,
  onToast,
}: ExpiryAlertsBannerProps) {
  const { t, formatDateLocalized } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  const alerts = collectExpiringDocuments(documents);
  if (alerts.length === 0) return null;

  const expiredCount = alerts.filter((a) => a.info.level === 'expired').length;
  const soonCount = alerts.length - expiredCount;
  const hasUrgent = expiredCount > 0 || alerts.some((a) => a.info.level === 'critical');

  const visibleAlerts = expanded ? alerts : alerts.slice(0, 3);

  return (
    <section
      aria-label={t.expiryAlertsTitle}
      className={`mb-4 overflow-hidden rounded-2xl border p-3.5 shadow-sm sm:p-4 ${
        hasUrgent
          ? 'border-[#FDA4AF] bg-gradient-to-r from-[#FFF1F2] via-[#FFF5F5] to-[#FFF7ED] dark:border-[#9F1239] dark:from-[#4A2034] dark:via-[#3E2036] dark:to-[#452822]'
          : 'border-[#FCD34D] bg-gradient-to-r from-[#FFFBEB] via-[#FEF9C3]/60 to-[#FFF7ED] dark:border-[#92400E] dark:from-[#44321D] dark:via-[#3E2F1B] dark:to-[#452B1E]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
              hasUrgent
                ? 'bg-gradient-to-br from-[#F43F5E] to-[#E11D48]'
                : 'bg-gradient-to-br from-[#F59E0B] to-[#EA580C]'
            }`}
            aria-hidden="true"
          >
            {hasUrgent ? <AlertTriangle className="h-4.5 w-4.5" /> : <Clock className="h-4.5 w-4.5" />}
          </span>
          <div className="min-w-0">
            <h2
              className={`truncate text-[14px] font-bold ${
                hasUrgent
                  ? 'text-[#881337] dark:text-[#FFE4E6]'
                  : 'text-[#78350F] dark:text-[#FEF3C7]'
              }`}
            >
              {t.expiryAlertsTitle}
            </h2>
            <p
              className={`text-[12px] font-medium ${
                hasUrgent
                  ? 'text-[#BE123C] dark:text-[#FDA4AF]'
                  : 'text-[#B45309] dark:text-[#FCD34D]'
              }`}
            >
              {t.expiryAlertsSummary(expiredCount, soonCount)}
            </p>
          </div>
        </div>

        {alerts.length > 3 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl px-3 text-[12px] font-semibold transition-colors ${
              hasUrgent
                ? 'bg-white/80 text-[#9F1239] hover:bg-white dark:bg-[#5E2840] dark:text-[#FFE4E6]'
                : 'bg-white/80 text-[#92400E] hover:bg-white dark:bg-[#5A4021] dark:text-[#FEF3C7]'
            }`}
          >
            <span>{expanded ? t.expiryCollapseBtn : t.expiryShowAllBtn(alerts.length)}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {visibleAlerts.map(({ doc, info }) => {
          const isExpired = info.level === 'expired';
          const isCritical = info.level === 'critical';
          const days = info.daysRemaining ?? 0;
          const badgeText = isExpired
            ? t.expiryExpiredDaysAgo(Math.abs(days))
            : t.expiryDaysLeftBadge(days);

          return (
            <div
              key={doc.id}
              className="flex min-h-[54px] items-center gap-1.5 rounded-xl border border-white/80 bg-white/90 px-2.5 py-1.5 transition-all hover:bg-white hover:shadow-sm dark:border-white/10 dark:bg-[#232952]/85"
            >
              <button
                type="button"
                onClick={() => onOpenDocument(doc)}
                aria-label={t.expiryOpenDocAria(doc.title)}
                className="group flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-[#1A1D38] dark:text-white">
                    {doc.title}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11.5px]">
                    <span
                      className={`font-bold tabular-nums ${
                        isExpired
                          ? 'text-[#E11D48] dark:text-[#FDA4AF]'
                          : isCritical
                            ? 'text-[#EA580C] dark:text-[#FDBA74]'
                            : 'text-[#D97706] dark:text-[#FCD34D]'
                      }`}
                    >
                      {badgeText}
                    </span>
                    {info.expiryDate && (
                      <>
                        <span className="text-[#94A3B8]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                          {formatDateLocalized(info.expiryDate)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-[#646B8E] transition-transform group-hover:translate-x-0.5 dark:text-[#B1BAE0]"
                  aria-hidden="true"
                />
              </button>

              {!isExpired && (
                <button
                  type="button"
                  onClick={() => {
                    if (downloadExpiryCalendarReminder(doc)) {
                      onToast?.(t.calendarExportSuccess);
                    }
                  }}
                  title={t.addToCalendarBtn}
                  aria-label={t.addToCalendarBtn}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5] hover:bg-[#E0E7FF] dark:bg-[#313A73] dark:text-[#C7D2FE]"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
