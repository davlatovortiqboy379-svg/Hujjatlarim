/*
 * To'liq ekranli hujjat ko'rish oynasi (lightbox).
 * Qora fon o'rniga chuqur shifer-ko'k yarim shaffof fon ishlatiladi.
 * Escape tugmasi yoki tashqariga bosish bilan yopiladi.
 */

import { useEffect, useState } from 'react';
import { X, Trash2, AlertCircle } from 'lucide-react';
import { CATEGORIES, CATEGORY_THEMES, type DocumentItem } from '../types';
import { formatBytes, formatUzbekDate } from '../imageUtils';

interface DocumentLightboxProps {
  doc: DocumentItem | null;
  canDelete: boolean;
  ownerName?: string;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export function DocumentLightbox({
  doc,
  canDelete,
  ownerName,
  onClose,
  onDelete,
}: DocumentLightboxProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setConfirmingDelete(false);
  }, [doc?.id]);

  useEffect(() => {
    if (!confirmingDelete) return;
    const timer = window.setTimeout(() => setConfirmingDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingDelete]);

  useEffect(() => {
    if (!doc) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [doc, onClose]);

  if (!doc) return null;

  const category = CATEGORIES.find((c) => c.id === doc.categoryId);
  const theme = CATEGORY_THEMES[doc.categoryId];
  const formattedDate = formatUzbekDate(doc.date);

  const handleDeleteClick = () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    onDelete(doc.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="animate-vault-fade fixed inset-0 z-50 flex flex-col bg-[#1F2D47]/88 p-4 backdrop-blur-md sm:p-6"
    >
      {/* Yuqori hujjat rangi chizig'i */}
      <div className={`fixed top-0 right-0 left-0 h-1 ${theme.topStripe}`} aria-hidden="true" />

      {/* Yuqori panel */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 pb-3"
      >
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold text-white sm:text-[18px]">
            {doc.title}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-[#CBD5E1]">
            {ownerName && (
              <>
                <span className="font-medium text-white/95">{ownerName}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            {category && <span className="font-medium text-white/95">{category.title}</span>}
            {formattedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formattedDate}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[12px] tabular-nums">
              {doc.imageWidth}×{doc.imageHeight} · {formatBytes(doc.sizeBytes)}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {canDelete && (
            <button
              type="button"
              onClick={handleDeleteClick}
              onBlur={() => setConfirmingDelete(false)}
              className={`inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                confirmingDelete
                  ? 'bg-[#EF4444] text-white hover:bg-[#DC2626] focus-visible:ring-white/70'
                  : 'bg-white/14 text-white hover:bg-[#E11D48] focus-visible:ring-white/60'
              }`}
            >
              {confirmingDelete ? (
                <>
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Yana bosing</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">O'chirish</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="To'liq ekranni yopish"
            className="flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-lg bg-white/14 text-white transition-colors hover:bg-white/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Markazdagi katta rasm */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="flex min-h-0 flex-1 items-center justify-center"
      >
        <img
          src={doc.imageDataUrl}
          alt={doc.title}
          referrerPolicy="no-referrer"
          className="animate-vault-scale max-h-[76vh] max-w-full rounded-xl bg-white/95 object-contain shadow-2xl"
        />
      </div>

      {/* Pastki izoh */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="mx-auto w-full max-w-3xl pt-3 text-center"
      >
        {doc.note ? (
          <p className="text-[13.5px] leading-relaxed text-[#E2E8F0]">{doc.note}</p>
        ) : (
          <p className="text-[12.5px] text-[#CBD5E1]/80">
            Yopish uchun Esc tugmasini bosing yoki tashqariga chertsangiz bo‘ladi
          </p>
        )}
      </div>
    </div>
  );
}
