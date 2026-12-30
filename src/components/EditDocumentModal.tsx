/*
 * Mavjud hujjat ma'lumotlarini tahrirlash oynasi.
 * Eski yuklangan pasport/ID/guvohnomalarga amal qilish muddati, seriya/raqam,
 * JSHSHIR (PINFL), berilgan sana va izoh qo'shish yoki yangilash uchun.
 */

import { useEffect, useId, useRef, useState } from 'react';
import { X, AlertTriangle, Loader2, CalendarPlus, Check } from 'lucide-react';
import { CATEGORY_THEMES, type DocumentItem } from '../types';
import { downloadExpiryCalendarReminder } from '../expiryUtils';
import { useLanguage } from '../i18n';

interface EditDocumentModalProps {
  doc: DocumentItem | null;
  onClose: () => void;
  onSave: (
    docItem: DocumentItem,
    patch: {
      title: string;
      date?: string;
      issuedDate?: string;
      expiryDate?: string;
      docNumber?: string;
      pinfl?: string;
      note?: string;
    }
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onToast?: (msg: string) => void;
}

export function EditDocumentModal({
  doc,
  onClose,
  onSave,
  onToast,
}: EditDocumentModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [pinfl, setPinfl] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!doc) return;
    setTitle(doc.title);
    setDocNumber(doc.docNumber ?? '');
    setPinfl(doc.pinfl ?? '');
    setIssuedDate(doc.issuedDate ?? doc.date ?? '');
    setExpiryDate(doc.expiryDate ?? '');
    setNote(doc.note ?? '');
    setSaving(false);
    setError(null);
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [doc, onClose]);

  if (!doc) return null;

  const theme = CATEGORY_THEMES[doc.categoryId];
  const pinflDigits = pinfl.replace(/\D/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(t.errTitleRequired);
      nameInputRef.current?.focus();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const result = await onSave(doc, {
        title: cleanTitle,
        date: issuedDate.trim() || doc.date || '',
        issuedDate: issuedDate.trim(),
        expiryDate: expiryDate.trim(),
        docNumber: docNumber.trim(),
        pinfl: pinfl.trim(),
        note: note.trim(),
      });
      if (!result.ok) {
        setError(result.errorMessage ?? t.errSaveFailed);
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCalendar = () => {
    if (!expiryDate.trim()) return;
    const ok = downloadExpiryCalendarReminder({
      ...doc,
      title: title.trim() || doc.title,
      docNumber: docNumber.trim() || undefined,
      pinfl: pinfl.trim() || undefined,
      expiryDate: expiryDate.trim(),
      note: note.trim() || undefined,
    });
    if (ok) onToast?.(t.calendarExportSuccess);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-[65] flex items-end justify-center bg-[#1E293B]/60 p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
    >
      <div className="animate-vault-scale flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-2xl dark:border-[#34445E] dark:bg-[#222D42]">
        <div className={`h-1.5 w-full ${theme.topStripe}`} aria-hidden="true" />

        <div className="flex items-center justify-between border-b border-[#E5EBF3] px-5 py-4 dark:border-[#31405A]">
          <h2 id={titleId} className="text-[17px] font-semibold text-[#132033] dark:text-[#F1F5FB]">
            {t.editModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#5B6B82] hover:bg-[#EFF3F9] dark:text-[#A3B3CB] dark:hover:bg-[#2E3C56]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <div>
            <label
              htmlFor="edit-doc-title"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              {t.fieldDocTitle} <span className="text-[#E11D48]">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="edit-doc-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-doc-number"
                className="mb-1 block text-[12.5px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.fieldDocNumber}
              </label>
              <input
                id="edit-doc-number"
                type="text"
                maxLength={40}
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder={t.docNumberPlaceholder}
                className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 font-mono text-[13.5px] text-[#132033] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="edit-doc-pinfl"
                  className="text-[12.5px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.fieldPinfl}
                </label>
                {pinflDigits.length > 0 && (
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold ${
                      pinflDigits.length === 14
                        ? 'text-[#059669] dark:text-[#6EE7B7]'
                        : 'text-[#D97706] dark:text-[#FCD34D]'
                    }`}
                  >
                    {pinflDigits.length === 14 && <Check className="h-3 w-3" />}
                    {t.pinflCounter(pinflDigits.length)}
                  </span>
                )}
              </div>
              <input
                id="edit-doc-pinfl"
                type="text"
                inputMode="numeric"
                maxLength={20}
                value={pinfl}
                onChange={(e) => setPinfl(e.target.value.replace(/[^0-9A-Za-z\s-]/g, ''))}
                placeholder={t.pinflPlaceholder}
                className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 font-mono text-[13.5px] text-[#132033] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-doc-issued"
                className="mb-1 block text-[12.5px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.fieldIssuedDate}
              </label>
              <input
                id="edit-doc-issued"
                type="date"
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 font-mono text-[13.5px] text-[#132033] tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-doc-expiry"
                className="mb-1 block text-[12.5px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.expiryFieldLabel}
              </label>
              <input
                id="edit-doc-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 font-mono text-[13.5px] text-[#132033] tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
              />
            </div>
          </div>

          {expiryDate.trim() && (
            <button
              type="button"
              onClick={handleCalendar}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-3 text-[12.5px] font-semibold text-[#3730A3] hover:bg-[#E0E7FF] dark:border-[#4955A0] dark:bg-[#2F3872] dark:text-[#E0E7FF]"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t.addToCalendarBtn}</span>
            </button>
          )}

          <div>
            <label
              htmlFor="edit-doc-note"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              {t.fieldNote}
            </label>
            <textarea
              id="edit-doc-note"
              rows={2}
              maxLength={320}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.notePlaceholder}
              className="w-full resize-none rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 py-2.5 text-[14px] text-[#132033] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-[13px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A1D2C] dark:text-[#FECDD3]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] hover:bg-[#EFF3F9] dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56]"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg px-5 text-[14px] font-semibold text-white disabled:opacity-60 ${theme.button}`}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{saving ? t.uploadingBtn : t.saveBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
