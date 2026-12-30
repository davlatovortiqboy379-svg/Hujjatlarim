/*
 * Yangi hujjat qo'shish oynasi.
 * Ko'p sahifali hujjatlar (12 tagacha), kamera skaneri (DocumentScannerModal) va
 * ixtiyoriy tuzilgan maydonlar (seriya/raqam, JSHSHIR, berilgan va amal qilish muddati).
 */

import { useEffect, useId, useRef, useState } from 'react';
import {
  Upload,
  X,
  AlertTriangle,
  Loader2,
  ScanLine,
  Plus,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_THEMES,
  MAX_DOCUMENT_PAGES,
  type CategoryId,
  type DocumentItem,
} from '../types';
import {
  compressImageToJpeg,
  formatBytes,
  type CompressedImageResult,
} from '../imageUtils';
import { DocumentScannerModal } from './DocumentScannerModal';
import { useLanguage } from '../i18n';

interface AddDocumentModalProps {
  isOpen: boolean;
  ownerId: string;
  defaultCategoryId: CategoryId;
  initialScannedPage?: CompressedImageResult | null;
  onClose: () => void;
  onSave: (doc: DocumentItem) => Promise<{ ok: boolean; errorMessage?: string }>;
}

function createDocumentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `doc_${hex}`;
}

export function AddDocumentModal({
  isOpen,
  ownerId,
  defaultCategoryId,
  initialScannedPage = null,
  onClose,
  onSave,
}: AddDocumentModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const categoryInputId = useId();
  const nameInputId = useId();
  const dateInputId = useId();
  const docNumberInputId = useId();
  const pinflInputId = useId();
  const issuedDateInputId = useId();
  const expiryDateInputId = useId();
  const noteInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [categoryId, setCategoryId] = useState<CategoryId>(defaultCategoryId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [pinfl, setPinfl] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [showDetails, setShowDetails] = useState(false);

  const [pages, setPages] = useState<CompressedImageResult[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeTheme = CATEGORY_THEMES[categoryId];

  useEffect(() => {
    if (!isOpen) return;
    setCategoryId(defaultCategoryId);
    setTitle('');
    setDate('');
    setNote('');
    setDocNumber('');
    setPinfl('');
    setIssuedDate('');
    setExpiryDate('');
    setShowDetails(
      defaultCategoryId === 'passports' ||
        defaultCategoryId === 'birth_certs' ||
        defaultCategoryId === 'marriage_certs' ||
        defaultCategoryId === 'other'
    );
    setPages(initialScannedPage ? [initialScannedPage] : []);
    setScannerOpen(false);
    setProcessing(false);
    setSaving(false);
    setIsDragging(false);
    setFormError(null);
    const focusTimer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, defaultCategoryId, initialScannedPage]);

  useEffect(() => {
    if (!isOpen || scannerOpen) return;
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
  }, [isOpen, scannerOpen, onClose]);

  if (!isOpen) return null;

  const processFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remaining = MAX_DOCUMENT_PAGES - pages.length;
    if (remaining <= 0) {
      setFormError(t.addPageLimitHint(MAX_DOCUMENT_PAGES));
      return;
    }

    setFormError(null);
    setProcessing(true);
    try {
      const slice = incoming.slice(0, remaining);
      const results: CompressedImageResult[] = [];
      for (const file of slice) {
        const compressed = await compressImageToJpeg(file);
        results.push(compressed);
      }
      setPages((prev) => [...prev, ...results].slice(0, MAX_DOCUMENT_PAGES));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.errProcessImage);
    } finally {
      setProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleMovePage = (idx: number, delta: -1 | 1) => {
    setPages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleRemovePage = (idx: number) => {
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(t.errTitleRequired);
      nameInputRef.current?.focus();
      return;
    }
    if (pages.length === 0) {
      setFormError(t.errImageRequired);
      return;
    }

    const first = pages[0];
    const extraPages = pages.slice(1).map((p) => p.dataUrl);
    const totalSizeBytes = pages.reduce((sum, p) => sum + p.sizeBytes, 0);
    const totalOriginalBytes = pages.reduce((sum, p) => sum + p.originalSizeBytes, 0);

    const newDoc: DocumentItem = {
      id: createDocumentId(),
      ownerId,
      categoryId,
      title: cleanTitle,
      date: date.trim() || issuedDate.trim() || undefined,
      issuedDate: issuedDate.trim() || undefined,
      expiryDate: expiryDate.trim() || undefined,
      docNumber: docNumber.trim() || undefined,
      pinfl: pinfl.trim() || undefined,
      pageCount: pages.length,
      note: note.trim() || undefined,
      imageDataUrl: first.dataUrl,
      imageWidth: first.width,
      imageHeight: first.height,
      sizeBytes: Math.min(1000000, totalSizeBytes),
      originalSizeBytes: totalOriginalBytes,
      extraPages,
      createdAt: new Date().toISOString(),
    };

    setSaving(true);
    setFormError(null);
    try {
      const result = await onSave(newDoc);
      if (!result.ok) {
        setFormError(result.errorMessage ?? t.errSaveFailed);
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const totalCompressed = pages.reduce((sum, p) => sum + p.sizeBytes, 0);
  const totalOriginal = pages.reduce((sum, p) => sum + p.originalSizeBytes, 0);
  const savedPercent =
    totalOriginal > totalCompressed && totalOriginal > 0
      ? Math.round((1 - totalCompressed / totalOriginal) * 100)
      : 0;

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="animate-vault-fade fixed inset-0 z-50 flex items-end justify-center bg-[#1E293B]/55 p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
      >
        <div className="animate-vault-scale flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-2xl dark:border-[#34445E] dark:bg-[#222D42]">
          <div className={`h-1.5 w-full ${activeTheme.topStripe}`} aria-hidden="true" />

          {/* Sarlavha */}
          <div className="flex items-center justify-between border-b border-[#E5EBF3] px-5 py-4 sm:px-6 dark:border-[#31405A]">
            <h2
              id={titleId}
              className="text-[17px] font-semibold tracking-[-0.015em] text-[#132033] dark:text-[#F1F5FB]"
            >
              {t.addModalTitle}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeModalAria}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#5B6B82] transition-colors hover:bg-[#EFF3F9] hover:text-[#132033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#A3B3CB] dark:hover:bg-[#2E3C56] dark:hover:text-[#F1F5FB]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            {/* Bo'lim */}
            <div>
              <label
                htmlFor={categoryInputId}
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.fieldCategory}
              </label>
              <select
                id={categoryInputId}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value as CategoryId)}
                className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] font-medium text-[#132033] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {t.categories[cat.id].title}
                  </option>
                ))}
              </select>
            </div>

            {/* Hujjat nomi */}
            <div>
              <label
                htmlFor={nameInputId}
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.fieldDocTitle} <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
              </label>
              <input
                ref={nameInputRef}
                id={nameInputId}
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={t.docTitlePlaceholder}
                className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
              />
            </div>

            {/* Amal qilish muddati va qo'shimcha maydonlar */}
            <div className="rounded-xl border border-[#DCE3EE] bg-[#F6F8FF]/80 p-3 dark:border-[#34445E] dark:bg-[#1B2436]/75">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-[13px] font-semibold text-[#334155] dark:text-[#D1DCF0]"
              >
                <span>{t.detailsSectionToggle}</span>
                {showDetails ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                )}
              </button>

              {showDetails && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={docNumberInputId}
                      className="mb-1 block text-[12px] font-medium text-[#475569] dark:text-[#B6C5DC]"
                    >
                      {t.fieldDocNumber}
                    </label>
                    <input
                      id={docNumberInputId}
                      type="text"
                      maxLength={40}
                      value={docNumber}
                      onChange={(e) => setDocNumber(e.target.value)}
                      placeholder={t.docNumberPlaceholder}
                      className="min-h-[40px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 font-mono text-[13.5px] text-[#132033] placeholder:text-[#8292A8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#151D2D] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor={pinflInputId}
                        className="text-[12px] font-medium text-[#475569] dark:text-[#B6C5DC]"
                      >
                        {t.fieldPinfl}
                      </label>
                      {pinfl.replace(/\D/g, '').length > 0 && (
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums ${
                            pinfl.replace(/\D/g, '').length === 14
                              ? 'text-[#059669] dark:text-[#6EE7B7]'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {t.pinflCounter(pinfl.replace(/\D/g, '').length)}
                        </span>
                      )}
                    </div>
                    <input
                      id={pinflInputId}
                      type="text"
                      inputMode="numeric"
                      maxLength={20}
                      value={pinfl}
                      onChange={(e) => setPinfl(e.target.value.replace(/[^0-9A-Za-z\s-]/g, ''))}
                      placeholder={t.pinflPlaceholder}
                      className="min-h-[40px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 font-mono text-[13.5px] text-[#132033] placeholder:text-[#8292A8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#151D2D] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={issuedDateInputId}
                      className="mb-1 block text-[12px] font-medium text-[#475569] dark:text-[#B6C5DC]"
                    >
                      {t.fieldIssuedDate}
                    </label>
                    <input
                      id={issuedDateInputId}
                      type="date"
                      value={issuedDate}
                      onChange={(e) => {
                        setIssuedDate(e.target.value);
                        if (!date) setDate(e.target.value);
                      }}
                      className="min-h-[40px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 font-mono text-[13px] text-[#132033] tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#151D2D] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={expiryDateInputId}
                      className="mb-1 block text-[12px] font-medium text-[#475569] dark:text-[#B6C5DC]"
                    >
                      {t.expiryFieldLabel}
                    </label>
                    <input
                      id={expiryDateInputId}
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 font-mono text-[13px] text-[#132033] tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#151D2D] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Sana (ixtiyoriy, agar kengaytirilmagan bo'lsa) */}
            {!showDetails && (
              <div>
                <label
                  htmlFor={dateInputId}
                  className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.fieldDate}{' '}
                  <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                    {t.optionalTag}
                  </span>
                </label>
                <input
                  id={dateInputId}
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 font-mono text-[14px] text-[#132033] tabular-nums transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
                />
              </div>
            )}

            {/* Izoh */}
            <div>
              <label
                htmlFor={noteInputId}
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.fieldNote}{' '}
                <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                  {t.optionalTag}
                </span>
              </label>
              <textarea
                id={noteInputId}
                rows={2}
                maxLength={320}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.notePlaceholder}
                className="w-full resize-none rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 py-2.5 text-[14.5px] leading-relaxed text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44] dark:focus:ring-[#60A5FA]/20"
              />
            </div>

            {/* Sahifalar + Skaner */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]">
                  {t.fieldImage} <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
                  {pages.length > 0 && (
                    <span className="ml-1.5 font-mono text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                      ({pages.length}/{MAX_DOCUMENT_PAGES})
                    </span>
                  )}
                </span>

                {pages.length < MAX_DOCUMENT_PAGES && (
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-2.5 text-[12px] font-semibold text-white shadow-sm"
                  >
                    <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.scanDocBtn}</span>
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
                aria-label={t.fieldImage}
              />

              {pages.length === 0 ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#60A5FA] ${
                    isDragging ? activeTheme.softBg : activeTheme.emptySurface
                  }`}
                >
                  {processing ? (
                    <>
                      <Loader2 className={`h-6 w-6 animate-spin ${activeTheme.iconText}`} />
                      <p className="mt-2.5 text-[14px] font-medium text-[#334155] dark:text-[#E2E8F0]">
                        {t.processingImage}
                      </p>
                    </>
                  ) : (
                    <>
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl ${activeTheme.iconBg} ${activeTheme.iconText}`}
                      >
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-[14px] font-semibold text-[#132033] dark:text-[#F1F5FB]">
                        {t.pickImageTitle}
                      </p>
                      <p className="mt-1 text-[12px] text-[#56647A] dark:text-[#A3B3CB]">
                        {t.pickImageSub} · {t.addPageLimitHint(MAX_DOCUMENT_PAGES)}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 rounded-xl border border-[#DCE3EE] bg-[#F8FAFD] p-3 dark:border-[#34445E] dark:bg-[#1B2436]">
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {pages.map((pg, idx) => (
                      <div
                        key={idx}
                        className="group relative overflow-hidden rounded-xl border border-[#CBD5E1] bg-white dark:border-[#3A4B69] dark:bg-[#222D42]"
                      >
                        <div className="aspect-[3/4] w-full overflow-hidden">
                          <img
                            src={pg.dataUrl}
                            alt={`${t.pagesLabel} ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="absolute top-1 left-1 rounded-md bg-[#1F2D47]/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePage(idx)}
                          aria-label={t.removePageAria(idx + 1)}
                          className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#E11D48]/90 text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        {pages.length > 1 && (
                          <div className="absolute right-1 bottom-1 left-1 flex items-center justify-between gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMovePage(idx, -1)}
                              aria-label={t.movePageLeftAria}
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#1F2D47]/75 text-white disabled:opacity-35"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === pages.length - 1}
                              onClick={() => handleMovePage(idx, 1)}
                              aria-label={t.movePageRightAria}
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#1F2D47]/75 text-white disabled:opacity-35"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}

                    {pages.length < MAX_DOCUMENT_PAGES && (
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#94A3B8] bg-white/70 p-2 text-center text-[11.5px] font-semibold text-[#475569] hover:border-[#4F46E5] hover:text-[#4F46E5] disabled:opacity-50 dark:border-[#4B589B] dark:bg-[#222D42]/60 dark:text-[#B6C5DC]"
                      >
                        {processing ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <>
                            <Plus className="h-5 w-5" />
                            <span>{t.addPageBtn}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <p className="font-mono text-[11.5px] text-[#56647A] tabular-nums dark:text-[#A3B3CB]">
                    {t.pagesCountBadge(pages.length)} · {formatBytes(totalOriginal)} →{' '}
                    {formatBytes(totalCompressed)}
                    {savedPercent > 0 ? ` (−${savedPercent}%)` : ''} · JPEG
                  </p>
                </div>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-[13.5px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A1D2C] dark:text-[#FECDD3]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] transition-colors hover:bg-[#EFF3F9] hover:text-[#132033] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94A3B8]/40 dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56] dark:hover:text-[#F1F5FB]"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={processing || saving}
                className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg px-5 text-[14px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#222D42] ${activeTheme.button}`}
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{saving ? t.uploadingBtn : t.saveBtn}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <DocumentScannerModal
        isOpen={scannerOpen}
        addAsPageMode={pages.length > 0}
        onClose={() => setScannerOpen(false)}
        onComplete={(result) => {
          setPages((prev) => [...prev, result].slice(0, MAX_DOCUMENT_PAGES));
          setFormError(null);
        }}
      />
    </>
  );
}
