/*
 * Hujjat amal qilish muddatini hisoblash moduli.
 * 30 kun ichida (warning), 7 kun ichida (critical) va muddati o'tgan (expired)
 * hujjatlarni aniqlash uchun ishlatiladi.
 */

import type { DocumentItem } from './types';

export type ExpiryLevel = 'none' | 'ok' | 'warning' | 'critical' | 'expired';

export interface ExpiryInfo {
  level: ExpiryLevel;
  daysRemaining: number | null;
  expiryDate: string | null;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseLocalMidnight(dateStr: string): number | null {
  if (!DATE_PATTERN.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

export function getExpiryInfo(expiryDate?: string, now = new Date()): ExpiryInfo {
  const clean = expiryDate?.trim() ?? '';
  if (!clean) {
    return { level: 'none', daysRemaining: null, expiryDate: null };
  }
  const targetMs = parseLocalMidnight(clean);
  if (targetMs === null) {
    return { level: 'none', daysRemaining: null, expiryDate: null };
  }
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const daysRemaining = Math.round((targetMs - todayMs) / DAY_MS);

  if (daysRemaining < 0) {
    return { level: 'expired', daysRemaining, expiryDate: clean };
  }
  if (daysRemaining <= 7) {
    return { level: 'critical', daysRemaining, expiryDate: clean };
  }
  if (daysRemaining <= 30) {
    return { level: 'warning', daysRemaining, expiryDate: clean };
  }
  return { level: 'ok', daysRemaining, expiryDate: clean };
}

export interface ExpiringDocumentEntry {
  doc: DocumentItem;
  info: ExpiryInfo;
}

export function collectExpiringDocuments(
  docs: DocumentItem[],
  now = new Date()
): ExpiringDocumentEntry[] {
  const results: ExpiringDocumentEntry[] = [];
  for (const doc of docs) {
    const info = getExpiryInfo(doc.expiryDate, now);
    if (info.level === 'expired' || info.level === 'critical' || info.level === 'warning') {
      results.push({ doc, info });
    }
  }
  results.sort((a, b) => (a.info.daysRemaining ?? 9999) - (b.info.daysRemaining ?? 9999));
  return results;
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsDate(dateStr: string): string | null {
  if (!DATE_PATTERN.test(dateStr)) return null;
  return dateStr.replace(/-/g, '');
}

/**
 * 100% bepul RFC-5545 .ics kalendar eslatmasini (30 kun va 7 kun oldin signal bilan)
 * qurilmada yaratib yuklab beradi. Google/Apple/Outlook Calendar bilan ishlaydi.
 */
export function downloadExpiryCalendarReminder(doc: DocumentItem): boolean {
  const cleanDate = doc.expiryDate?.trim() ?? '';
  const dtStart = formatIcsDate(cleanDate);
  if (!dtStart) return false;

  const [y, m, d] = cleanDate.split('-').map(Number);
  const nextDay = new Date(y, m - 1, d + 1);
  const dtEnd = `${nextDay.getFullYear()}${String(nextDay.getMonth() + 1).padStart(2, '0')}${String(
    nextDay.getDate()
  ).padStart(2, '0')}`;

  const now = new Date();
  const dtStamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(
    now.getUTCDate()
  ).padStart(2, '0')}T${String(now.getUTCHours()).padStart(2, '0')}${String(
    now.getUTCMinutes()
  ).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}Z`;

  const descriptionParts = ['Hujjatlarim — hujjat amal qilish muddati'];
  if (doc.docNumber?.trim()) descriptionParts.push(`№: ${doc.docNumber.trim()}`);
  if (doc.pinfl?.trim()) descriptionParts.push(`PINFL: ${doc.pinfl.trim()}`);
  if (doc.note?.trim()) descriptionParts.push(doc.note.trim());

  const uid = `${doc.id}-expiry@hujjatlarim.app`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hujjatlarim//Document Expiry Reminder//UZ',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(doc.title)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-P30D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(doc.title)} (30d)`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(doc.title)} (7d)`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName =
    doc.title
      .trim()
      .replace(/[^\p{L}\p{N}\s_-]+/gu, '')
      .replace(/\s+/g, '_')
      .slice(0, 50) || 'hujjat';
  link.href = url;
  link.download = `${safeName}_eslatma.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
