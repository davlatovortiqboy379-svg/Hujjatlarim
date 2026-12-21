/*
 * Yangi hujjat qo'shish oynasi.
 * Tanlangan bo'limga qarab aksent rangi jonli ravishda moslashadi.
 */

import { useEffect, useId, useRef, useState } from 'react';
import { Upload, X, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_THEMES,
  type CategoryId,
  type DocumentItem,
} from '../types';
import {
  compressImageToJpeg,
  formatBytes,
  type CompressedImageResult,
} from '../imageUtils';

interface AddDocumentModalProps {
  isOpen: boolean;
  ownerId: string;
  defaultCategoryId: CategoryId;
  onClose: () => void;
  onSave: (doc: DocumentItem) => { ok: boolean; errorMessage?: string };
}

function createDocumentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function AddDocumentModal({
  isOpen,
  ownerId,
  defaultCategoryId,
  onClose,
  onSave,
}: AddDocumentModalProps) {
  const titleId = useId();
  const categoryInputId = useId();
  const nameInputId = useId();
  const dateInputId = useId();
  const noteInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [categoryId, setCategoryId] = useState<CategoryId>(defaultCategoryId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [image, setImage] = useState<CompressedImageResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeTheme = CATEGORY_THEMES[categoryId];

  // Oyna ochilganda formani tozalash va joriy bo'limni tanlash
  useEffect(() => {
    if (!isOpen) return;
    setCategoryId(defaultCategoryId);
    setTitle('');
    setDate('');
    setNote('');
    setImage(null);
    setProcessing(false);
    setIsDragging(false);
    setFormError(null);
    const focusTimer = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, defaultCategoryId]);

  // Escape tugmasi bilan yopish
  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const processFile = async (file: File) => {
    setFormError(null);
    setProcessing(true);
    try {
      const compressed = await compressImageToJpeg(file);
      setImage(compressed);
    } catch (err) {
      setImage(null);
      setFormError(
        err instanceof Error ? err.message : "Rasmni qayta ishlashda xatolik yuz berdi."
      );
    } finally {
      setProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Iltimos, hujjat nomini kiriting.');
      nameInputRef.current?.focus();
      return;
    }
    if (!image) {
      setFormError('Iltimos, hujjat rasmini (JPG, PNG yoki WebP) tanlang.');
      return;
    }

    const newDoc: DocumentItem = {
      id: createDocumentId(),
      ownerId,
      categoryId,
      title: cleanTitle,
      date: date.trim() || undefined,
      note: note.trim() || undefined,
      imageDataUrl: image.dataUrl,
      imageWidth: image.width,
      imageHeight: image.height,
      sizeBytes: image.sizeBytes,
      originalSizeBytes: image.originalSizeBytes,
      createdAt: new Date().toISOString(),
    };

    const result = onSave(newDoc);
    if (!result.ok) {
      setFormError(result.errorMessage ?? "Hujjatni saqlab bo'lmadi.");
      return;
    }
    onClose();
  };

  const savedPercent =
    image && image.originalSizeBytes > image.sizeBytes
      ? Math.round((1 - image.sizeBytes / image.originalSizeBytes) * 100)
      : 0;

  return (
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
        {/* Yuqori rangli chiziq */}
        <div className={`h-1.5 w-full ${activeTheme.topStripe}`} aria-hidden="true" />

        {/* Sarlavha */}
        <div className="flex items-center justify-between border-b border-[#E5EBF3] px-5 py-4 sm:px-6 dark:border-[#31405A]">
          <h2
            id={titleId}
            className="text-[17px] font-semibold tracking-[-0.015em] text-[#132033] dark:text-[#F1F5FB]"
          >
            Yangi hujjat qo'shish
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Oynani yopish"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#5B6B82] transition-colors hover:bg-[#EFF3F9] hover:text-[#132033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#A3B3CB] dark:hover:bg-[#2E3C56] dark:hover:text-[#F1F5FB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Forma */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Bo'lim tanlash */}
          <div>
            <label
              htmlFor={categoryInputId}
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Bo'lim
            </label>
            <select
              id={categoryInputId}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value as CategoryId)}
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] font-medium text-[#132033] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:ring-[#60A5FA]/20"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          {/* Hujjat nomi (majburiy) */}
          <div>
            <label
              htmlFor={nameInputId}
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Hujjat nomi <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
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
              placeholder="Masalan: ID-karta old tomoni"
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:ring-[#60A5FA]/20"
            />
          </div>

          {/* Sana (ixtiyoriy) */}
          <div>
            <label
              htmlFor={dateInputId}
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Sana <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">(ixtiyoriy)</span>
            </label>
            <input
              id={dateInputId}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 font-mono text-[14px] text-[#132033] tabular-nums transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:ring-[#60A5FA]/20"
            />
          </div>

          {/* Izoh (ixtiyoriy) */}
          <div>
            <label
              htmlFor={noteInputId}
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Izoh <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">(ixtiyoriy)</span>
            </label>
            <textarea
              id={noteInputId}
              rows={2}
              maxLength={320}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Amal qilish muddati, seriya raqami yoki qisqa eslatma..."
              className="w-full resize-none rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 py-2.5 text-[14.5px] leading-relaxed text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:ring-[#60A5FA]/20"
            />
          </div>

          {/* Rasm tanlash va avtomatik siqish natijasi */}
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]">
              Hujjat rasmi <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Hujjat rasmini tanlash"
            />

            {!image ? (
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
                className={`flex min-h-[144px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#60A5FA] ${
                  isDragging ? activeTheme.softBg : activeTheme.emptySurface
                }`}
              >
                {processing ? (
                  <>
                    <Loader2 className={`h-6 w-6 animate-spin ${activeTheme.iconText}`} />
                    <p className="mt-2.5 text-[14px] font-medium text-[#334155] dark:text-[#E2E8F0]">
                      Rasm kichraytirilmoqda...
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
                      Rasm tanlang yoki shu yerga tashlang
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#56647A] dark:text-[#A3B3CB]">
                      JPG, PNG yoki WebP · avtomatik JPEG ga kichraytiriladi
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#DCE3EE] bg-[#F8FAFD] dark:border-[#34445E] dark:bg-[#1B2436]">
                <div className={`relative aspect-[16/10] w-full overflow-hidden ${activeTheme.cardMat}`}>
                  <img
                    src={image.dataUrl}
                    alt="Tanlangan hujjat rasmi"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                  <p className="font-mono text-[12px] text-[#56647A] tabular-nums dark:text-[#A3B3CB]">
                    {formatBytes(image.originalSizeBytes)} → {formatBytes(image.sizeBytes)}
                    {savedPercent > 0 ? ` (−${savedPercent}%)` : ''} · JPEG
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={processing}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-[13px] font-semibold hover:underline whitespace-nowrap shrink-0 ${activeTheme.text}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Almashtirish
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Xatolik xabari */}
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-[13.5px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A1D2C] dark:text-[#FECDD3]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Tugmalar */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] transition-colors hover:bg-[#EFF3F9] hover:text-[#132033] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94A3B8]/40 dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56] dark:hover:text-[#F1F5FB]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={processing}
              className={`min-h-[44px] cursor-pointer rounded-lg px-5 text-[14px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#222D42] ${activeTheme.button}`}
            >
              Saqlash
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
