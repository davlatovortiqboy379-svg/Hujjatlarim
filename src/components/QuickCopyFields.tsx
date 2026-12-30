/*
 * Hujjatning tuzilgan maydonlarini (seriya/raqam, JSHSHIR, berilgan va amal qilish sanasi)
 * bir bosishda nusxalash (Quick Copy), hammasini nusxalash va kalendar (.ics) eslatmasi komponenti.
 */

import { useState } from 'react';
import { Check, Copy, CalendarPlus } from 'lucide-react';
import type { DocumentItem } from '../types';
import { downloadExpiryCalendarReminder } from '../expiryUtils';
import { useLanguage } from '../i18n';

interface QuickCopyFieldsProps {
  doc: DocumentItem;
  variant?: 'inspector' | 'lightbox';
  onToast?: (msg: string) => void;
}

interface CopyRow {
  key: string;
  label: string;
  displayValue: string;
  copyValue: string;
  mono?: boolean;
}

async function copyTextFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function QuickCopyFields({
  doc,
  variant = 'inspector',
  onToast,
}: QuickCopyFieldsProps) {
  const { t, formatDateLocalized } = useLanguage();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const rows: CopyRow[] = [];

  if (doc.docNumber?.trim()) {
    rows.push({
      key: 'docNumber',
      label: t.fieldDocNumber,
      displayValue: doc.docNumber.trim(),
      copyValue: doc.docNumber.trim(),
      mono: true,
    });
  }
  if (doc.pinfl?.trim()) {
    rows.push({
      key: 'pinfl',
      label: t.fieldPinfl,
      displayValue: doc.pinfl.trim(),
      copyValue: doc.pinfl.trim().replace(/\s+/g, ''),
      mono: true,
    });
  }
  if (doc.issuedDate?.trim()) {
    const formatted = formatDateLocalized(doc.issuedDate) ?? doc.issuedDate;
    rows.push({
      key: 'issuedDate',
      label: t.fieldIssuedDate,
      displayValue: formatted,
      copyValue: doc.issuedDate.trim(),
    });
  }
  if (doc.expiryDate?.trim()) {
    const formatted = formatDateLocalized(doc.expiryDate) ?? doc.expiryDate;
    rows.push({
      key: 'expiryDate',
      label: t.expiryFieldLabel,
      displayValue: formatted,
      copyValue: doc.expiryDate.trim(),
    });
  }

  if (rows.length === 0) return null;

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyTextFallback(value);
    if (!ok) return;
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCopyAll = async () => {
    const lines = [doc.title, ...rows.map((r) => `${r.label}: ${r.copyValue}`)];
    await handleCopy('all', lines.join('\n'));
  };

  const handleCalendar = () => {
    if (downloadExpiryCalendarReminder(doc)) {
      onToast?.(t.calendarExportSuccess);
    }
  };

  if (variant === 'lightbox') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {rows.map((row) => {
          const isCopied = copiedKey === row.key;
          return (
            <button
              key={row.key}
              type="button"
              onClick={() => void handleCopy(row.key, row.copyValue)}
              aria-label={t.copyFieldAria(row.label)}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[12px] transition-colors backdrop-blur-sm ${
                isCopied
                  ? 'border-[#34D399]/60 bg-[#059669]/35 text-[#D1FAE5]'
                  : 'border-white/20 bg-white/12 text-white hover:bg-white/22'
              }`}
            >
              <span className="text-white/70">{row.label}:</span>
              <span className={`font-semibold ${row.mono ? 'font-mono tracking-wide' : ''}`}>
                {row.displayValue}
              </span>
              {isCopied ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-white/75" aria-hidden="true" />
              )}
            </button>
          );
        })}

        {rows.length > 1 && (
          <button
            type="button"
            onClick={() => void handleCopyAll()}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl border border-white/25 bg-white/18 px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-white/28"
          >
            {copiedKey === 'all' ? (
              <Check className="h-3.5 w-3.5 text-[#6EE7B7]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedKey === 'all' ? t.fieldCopied : t.copyAllBtn}</span>
          </button>
        )}

        {doc.expiryDate?.trim() && (
          <button
            type="button"
            onClick={handleCalendar}
            title={t.addToCalendarBtn}
            aria-label={t.addToCalendarBtn}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl border border-[#7DD3FC]/40 bg-[#0284C7]/30 px-2.5 py-1 text-[11.5px] font-semibold text-[#E0F2FE] hover:bg-[#0284C7]/45"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>.ics</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-[0.06em] text-[#7E86AA] uppercase dark:text-[#A4B0DA]">
          {t.quickCopyHeading}
        </p>
        {rows.length > 1 && (
          <button
            type="button"
            onClick={() => void handleCopyAll()}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#4F46E5] hover:underline dark:text-[#A5B4FC]"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="h-3 w-3 text-[#059669]" />
                <span>{t.fieldCopied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{t.copyAllBtn}</span>
              </>
            )}
          </button>
        )}
      </div>

      {rows.map((row) => {
        const isCopied = copiedKey === row.key;
        return (
          <div
            key={row.key}
            className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E9FA] bg-[#F6F8FF] px-2.5 py-2 dark:border-[#3D477A] dark:bg-[#232952]"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-medium text-[#7E86AA] dark:text-[#A4B0DA]">
                {row.label}
              </p>
              <p
                className={`truncate text-[12.5px] font-semibold text-[#1A1D38] tabular-nums dark:text-white ${
                  row.mono ? 'font-mono tracking-wide' : ''
                }`}
              >
                {row.displayValue}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(row.key, row.copyValue)}
              aria-label={t.copyFieldAria(row.label)}
              title={isCopied ? t.fieldCopied : t.copyFieldAria(row.label)}
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                isCopied
                  ? 'bg-[#D1FAE5] text-[#047857] dark:bg-[#195046] dark:text-[#6EE7B7]'
                  : 'bg-white text-[#4F46E5] shadow-sm hover:bg-[#EEF2FF] dark:bg-[#313A73] dark:text-[#C7D2FE] dark:hover:bg-[#3B4588]'
              }`}
            >
              {isCopied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.fieldCopied}</span>
                </>
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        );
      })}

      {doc.expiryDate?.trim() && (
        <button
          type="button"
          onClick={handleCalendar}
          className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 text-[11.5px] font-semibold text-[#3730A3] hover:bg-[#E0E7FF] dark:border-[#4955A0] dark:bg-[#2F3872] dark:text-[#E0E7FF]"
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.addToCalendarBtn}</span>
        </button>
      )}
    </div>
  );
}
