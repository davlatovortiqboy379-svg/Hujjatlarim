/*
 * To'liq ekranli hujjat ko'rish oynasi (lightbox).
 * Ko'p sahifali ko'rish (1 / N), bir tugmada PDF eksport, yangi sahifa qo'shish,
 * va bir bosishda nusxa olish (QuickCopyFields) imkoniyatlari bilan.
 */

import { useEffect, useRef, useState } from 'react';
import {
  X,
  Trash2,
  AlertCircle,
  Loader2,
  FileDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Share2,
  ImageDown,
  ZoomIn,
  ZoomOut,
  ScanLine,
  Pencil,
} from 'lucide-react';
import { CATEGORY_THEMES, MAX_DOCUMENT_PAGES, type DocumentItem } from '../types';
import { compressImageToJpeg, formatBytes, type CompressedImageResult } from '../imageUtils';
import { addDocumentPageCloud, fetchDocumentPagesCloud } from '../cloudService';
import { downloadDataUrlImage, exportDocumentToPdf, shareDocumentPdf } from '../pdfExport';
import { DocumentScannerModal } from './DocumentScannerModal';
import { QuickCopyFields } from './QuickCopyFields';
import { useLanguage } from '../i18n';

interface DocumentLightboxProps {
  doc: DocumentItem | null;
  canDelete: boolean;
  ownerName?: string;
  onClose: () => void;
  onDelete: (id: string) => void;
  onEdit?: (doc: DocumentItem) => void;
  onToast?: (message: string) => void;
}

export function DocumentLightbox({
  doc,
  canDelete,
  ownerName,
  onClose,
  onDelete,
  onEdit,
  onToast,
}: DocumentLightboxProps) {
  const { t, formatDateLocalized } = useLanguage();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [extraPages, setExtraPages] = useState<string[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoom, setZoom] = useState<1 | 2 | 3>(1);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);
  const [addingPage, setAddingPage] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const addPageInputRef = useRef<HTMLInputElement>(null);

  const pageCount = doc?.pageCount ?? 1;

  useEffect(() => {
    setConfirmingDelete(false);
    setActiveIndex(0);
    setExtraPages([]);
    setZoom(1);
    setScannerOpen(false);
  }, [doc?.id]);

  useEffect(() => {
    setZoom(1);
  }, [activeIndex]);

  // Qo'shimcha sahifalarni (2..pageCount) bulutdan yoki keshdan yuklash (mavjud sahifalarni yo'qotmasdan birlashtirish)
  useEffect(() => {
    if (!doc || pageCount <= 1) {
      setExtraPages([]);
      return;
    }
    let cancelled = false;
    setLoadingPages(true);
    void fetchDocumentPagesCloud(doc.ownerId, doc.categoryId, doc.id, pageCount)
      .then((loaded) => {
        if (!cancelled) {
          setExtraPages((prev) => loaded.map((u, i) => u || prev[i] || ''));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doc?.id, doc?.ownerId, doc?.categoryId, pageCount]);

  useEffect(() => {
    if (!confirmingDelete) return;
    const timer = window.setTimeout(() => setConfirmingDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingDelete]);

  useEffect(() => {
    if (!doc || scannerOpen) return;
    const total = Math.max(pageCount, 1 + extraPages.length);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && total > 1) {
        setActiveIndex((prev) => (prev + 1) % total);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        setActiveIndex((prev) => (prev - 1 + total) % total);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [doc, scannerOpen, onClose, pageCount, extraPages.length]);

  if (!doc) return null;

  const categoryCopy = t.categories[doc.categoryId];
  const theme = CATEGORY_THEMES[doc.categoryId];
  const formattedDate = formatDateLocalized(doc.date);

  const allPages = [doc.imageDataUrl, ...extraPages];
  const totalPages = Math.max(pageCount, allPages.length);
  const clampedIdx = Math.min(activeIndex, totalPages - 1);
  const activeUrl = allPages[clampedIdx] ?? '';

  const handleDeleteClick = () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    onDelete(doc.id);
    onClose();
  };

  const collectAllPagesForExport = async (): Promise<string[]> => {
    let pagesToExport = [doc.imageDataUrl, ...extraPages];
    if (pageCount > 1 && extraPages.length < pageCount - 1) {
      const fetched = await fetchDocumentPagesCloud(doc.ownerId, doc.categoryId, doc.id, pageCount);
      pagesToExport = [doc.imageDataUrl, ...fetched];
      setExtraPages((prev) => fetched.map((u, i) => u || prev[i] || ''));
    }
    return pagesToExport;
  };

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const pagesToExport = await collectAllPagesForExport();
      await exportDocumentToPdf(doc, pagesToExport);
      onToast?.(t.pdfExportSuccess);
    } catch {
      onToast?.(t.pdfExportError);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSharePdf = async () => {
    if (sharingPdf) return;
    setSharingPdf(true);
    try {
      const pagesToExport = await collectAllPagesForExport();
      const outcome = await shareDocumentPdf(doc, pagesToExport);
      if (outcome === 'downloaded') {
        onToast?.(t.pdfExportSuccess);
      }
    } catch {
      onToast?.(t.pdfExportError);
    } finally {
      setSharingPdf(false);
    }
  };

  const handleDownloadCurrentImage = () => {
    if (!activeUrl) return;
    downloadDataUrlImage(activeUrl, doc.title, totalPages > 1 ? clampedIdx + 1 : undefined);
  };

  const appendPageDataUrl = async (dataUrl: string) => {
    if (!canDelete) return;
    setAddingPage(true);
    try {
      const newCount = await addDocumentPageCloud(doc.ownerId, doc, dataUrl);
      setExtraPages((prev) => [...prev, dataUrl]);
      setActiveIndex(newCount - 1);
      onToast?.(t.toastSavedCloud(doc.title));
    } catch {
      onToast?.(t.errSaveFailed);
    } finally {
      setAddingPage(false);
    }
  };

  const handleAddExtraPageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (addPageInputRef.current) addPageInputRef.current.value = '';
    if (!file || !canDelete) return;
    setAddingPage(true);
    try {
      const compressed = await compressImageToJpeg(file);
      await appendPageDataUrl(compressed.dataUrl);
    } catch {
      onToast?.(t.errSaveFailed);
      setAddingPage(false);
    }
  };

  const handleScannedPageComplete = (result: CompressedImageResult) => {
    void appendPageDataUrl(result.dataUrl);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-50 flex flex-col bg-[#1F2D47]/90 p-3 backdrop-blur-md sm:p-6"
    >
      <div className={`fixed top-0 right-0 left-0 h-1 ${theme.topStripe}`} aria-hidden="true" />

      <input
        ref={addPageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleAddExtraPageFile(e)}
        className="sr-only"
      />

      {/* Yuqori panel */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 pb-3"
      >
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold text-white sm:text-[18px]">
            {doc.title}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-[#CBD5E1]">
            {ownerName && (
              <>
                <span className="font-medium text-white/95">{ownerName}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            {categoryCopy && (
              <span className="font-medium text-white/95">{categoryCopy.title}</span>
            )}
            {formattedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formattedDate}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11.5px] tabular-nums">
              {totalPages > 1 ? `${t.pagesCountBadge(totalPages)} · ` : ''}
              {formatBytes(doc.sizeBytes)}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={exportingPdf || !doc.imageDataUrl}
            onClick={() => void handleExportPdf()}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-3 text-[12.5px] font-semibold text-white shadow-sm whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {exportingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {exportingPdf ? t.exportingPdfBtn : t.exportPdfBtn}
            </span>
            <span className="sm:hidden">PDF</span>
          </button>

          <button
            type="button"
            disabled={sharingPdf || !doc.imageDataUrl}
            onClick={() => void handleSharePdf()}
            aria-label={t.sharePdfBtn}
            title={t.sharePdfBtn}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/24 disabled:opacity-50"
          >
            {sharingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            disabled={!activeUrl}
            onClick={handleDownloadCurrentImage}
            aria-label={t.downloadImageBtn}
            title={t.downloadImageBtn}
            className="hidden min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/24 disabled:opacity-50 sm:inline-flex"
          >
            <ImageDown className="h-4 w-4" aria-hidden="true" />
          </button>

          {canDelete && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(doc)}
              aria-label={t.editDocBtn}
              title={t.editDocBtn}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/24"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {canDelete && totalPages < MAX_DOCUMENT_PAGES && (
            <>
              <button
                type="button"
                disabled={addingPage}
                onClick={() => setScannerOpen(true)}
                aria-label={t.scanNextPageBtn}
                title={t.scanNextPageBtn}
                className="hidden min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/24 disabled:opacity-50 sm:inline-flex"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={addingPage}
                onClick={() => addPageInputRef.current?.click()}
                aria-label={t.addPageBtn}
                title={t.addPageBtn}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2.5 text-[12.5px] font-medium text-white hover:bg-white/24 disabled:opacity-50"
              >
                {addingPage ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden lg:inline">{t.addPageBtn}</span>
              </button>
            </>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={handleDeleteClick}
              onBlur={() => setConfirmingDelete(false)}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                confirmingDelete
                  ? 'bg-[#EF4444] text-white hover:bg-[#DC2626] focus-visible:ring-white/70'
                  : 'bg-white/14 text-white hover:bg-[#E11D48] focus-visible:ring-white/60'
              }`}
            >
              {confirmingDelete ? (
                <>
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{t.confirmDeleteBtn}</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.deleteBtn}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeFullscreenAria}
            className="flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-lg bg-white/14 text-white transition-colors hover:bg-white/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Markazdagi katta rasm va sahifa tugmalari */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="relative flex min-h-0 flex-1 items-center justify-center"
      >
        {totalPages > 1 && (
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev - 1 + totalPages) % totalPages)}
            aria-label={t.prevPageAria}
            className="absolute left-1 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1F2D47]/70 text-white backdrop-blur-sm hover:bg-[#1F2D47]/95 sm:left-3"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {activeUrl ? (
          <div
            className={`relative flex max-h-[66vh] max-w-full items-center justify-center rounded-xl ${
              zoom > 1 ? 'overflow-auto' : 'overflow-hidden'
            }`}
          >
            <img
              src={activeUrl}
              alt={`${doc.title} — ${clampedIdx + 1}`}
              referrerPolicy="no-referrer"
              onDoubleClick={() => setZoom((z) => (z === 1 ? 2 : z === 2 ? 3 : 1))}
              style={
                zoom > 1
                  ? { width: `${zoom * 100}%`, maxWidth: 'none', maxHeight: 'none' }
                  : undefined
              }
              className={`animate-vault-scale rounded-xl bg-white/95 object-contain shadow-2xl transition-all duration-150 ${
                zoom === 1 ? 'max-h-[66vh] max-w-full cursor-zoom-in' : 'cursor-zoom-out'
              }`}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-white/90">
            <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
            <span className="text-[13.5px]">
              {loadingPages || clampedIdx > 0 ? t.pageLoadingText : t.imageLoading}
            </span>
          </div>
        )}

        {/* Masshtab boshqaruvi (1x / 2x / 3x) */}
        {activeUrl && (
          <div className="absolute right-2 bottom-2 z-10 flex items-center gap-1 rounded-full bg-[#1F2D47]/80 px-1.5 py-1 text-white backdrop-blur-sm sm:right-4">
            <button
              type="button"
              disabled={zoom === 1}
              onClick={() => setZoom((z) => (z === 3 ? 2 : 1))}
              aria-label={t.zoomOutAria}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-white/20 disabled:opacity-35"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label={t.zoomResetAria}
              className="min-w-[32px] cursor-pointer font-mono text-[11px] font-semibold tabular-nums hover:text-[#7DD3FC]"
            >
              {zoom}×
            </button>
            <button
              type="button"
              disabled={zoom === 3}
              onClick={() => setZoom((z) => (z === 1 ? 2 : 3))}
              aria-label={t.zoomInAria}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-white/20 disabled:opacity-35"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {totalPages > 1 && (
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % totalPages)}
            aria-label={t.nextPageAria}
            className="absolute right-1 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#1F2D47]/70 text-white backdrop-blur-sm hover:bg-[#1F2D47]/95 sm:right-3"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Sahifalar almashtirgichi */}
      {totalPages > 1 && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5 overflow-x-auto pb-0.5">
          {Array.from({ length: totalPages }).map((_, idx) => {
            const thumb = allPages[idx] ?? '';
            const active = idx === clampedIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative h-12 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition-all ${
                  active
                    ? 'scale-105 border-[#38BDF8] shadow-md'
                    : 'border-white/25 opacity-70 hover:opacity-100'
                }`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-white/15 text-[10px] font-bold text-white">
                    {idx + 1}
                  </div>
                )}
              </button>
            );
          })}
          <span className="ml-1.5 font-mono text-[12px] font-semibold text-white/85 tabular-nums">
            {t.pageCounter(clampedIdx + 1, totalPages)}
          </span>
        </div>
      )}

      {/* Pastki qism: tez nusxa olish maydonlari + izoh */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="mx-auto mt-2.5 w-full max-w-3xl space-y-2 text-center"
      >
        <QuickCopyFields doc={doc} variant="lightbox" onToast={onToast} />
        {doc.note ? (
          <p className="text-[13px] leading-relaxed text-[#E2E8F0]">{doc.note}</p>
        ) : (
          <p className="text-[12px] text-[#CBD5E1]/75">{t.lightboxCloseHint}</p>
        )}
      </div>

      <DocumentScannerModal
        isOpen={scannerOpen}
        addAsPageMode={true}
        onClose={() => setScannerOpen(false)}
        onComplete={handleScannedPageComplete}
      />
    </div>
  );
}
