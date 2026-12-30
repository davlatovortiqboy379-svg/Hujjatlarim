/*
 * Hujjat kartasi: screenshotlardagi kabi yorqin gradient ramka, yumaloq burchaklar,
 * Grid va List ko'rinishlari hamda brauzer confirm() oynasisiz ikki bosqichli o'chirish.
 */

import { useEffect, useState } from 'react';
import { Trash2, Maximize2, AlertCircle, Share2, Loader2, Clock, AlertTriangle, Layers } from 'lucide-react';
import { CATEGORY_THEMES, type DocumentItem } from '../types';
import { formatBytes } from '../imageUtils';
import { getExpiryInfo } from '../expiryUtils';
import { useLanguage } from '../i18n';

interface DocumentCardProps {
  doc: DocumentItem;
  isOwner: boolean;
  isSelected?: boolean;
  layout?: 'grid' | 'list';
  sharedCount?: number;
  expiryText?: string | null;
  ownerName?: string | null;
  onSelect?: (doc: DocumentItem) => void;
  onOpen: (doc: DocumentItem) => void;
  onDelete: (id: string) => void;
  onShare?: (doc: DocumentItem) => void;
}

const CONFIRM_RESET_MS = 4000;

export function DocumentCard({
  doc,
  isOwner,
  isSelected = false,
  layout = 'grid',
  sharedCount = 0,
  expiryText = null,
  ownerName = null,
  onSelect,
  onOpen,
  onDelete,
  onShare,
}: DocumentCardProps) {
  const { t, formatDateLocalized } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const theme = CATEGORY_THEMES[doc.categoryId];

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), CONFIRM_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    onDelete(doc.id);
  };

  const formattedDate = formatDateLocalized(doc.date);
  const formattedSize = formatBytes(doc.sizeBytes);
  const pageCount = doc.pageCount ?? 1;
  const expiryInfo = getExpiryInfo(doc.expiryDate);
  const showExpiryBadge =
    expiryInfo.level === 'expired' ||
    expiryInfo.level === 'critical' ||
    expiryInfo.level === 'warning';
  const expiryBadgeLabel =
    expiryInfo.level === 'expired'
      ? t.expiryExpiredBadge
      : t.expiryDaysLeftBadge(expiryInfo.daysRemaining ?? 0);

  if (layout === 'list') {
    return (
      <article
        onClick={() => onSelect?.(doc)}
        className={`group flex cursor-pointer items-center gap-3 rounded-2xl border bg-white/95 p-2.5 shadow-[0_2px_10px_rgba(79,70,229,0.05)] transition-colors duration-150 dark:bg-[#2A3260]/95 ${
          isSelected
            ? theme.activeRing
            : `border-[#E3E7F7] dark:border-[#3D477A] ${theme.borderAccent}`
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(doc);
          }}
          aria-label={t.openFullscreenAria(doc.title)}
          className={`relative h-14 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl ${theme.cardMat}`}
        >
          {doc.imageDataUrl ? (
            <img
              src={doc.imageDataUrl}
              alt={doc.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Loader2 className={`h-4 w-4 animate-spin ${theme.iconText}`} aria-hidden="true" />
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(doc);
            }}
            className="block max-w-full cursor-pointer text-left"
          >
            <h3 className="truncate text-[14.5px] font-semibold text-[#1A1D38] dark:text-[#F4F6FF]">
              {doc.title}
            </h3>
          </button>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
            {ownerName && (
              <>
                <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  {ownerName}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            {formattedDate && (
              <>
                <span className="tabular-nums">{formattedDate}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-mono tabular-nums">{formattedSize}</span>
            {pageCount > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#4F46E5] dark:text-[#A5B4FC]">
                  <Layers className="h-3 w-3" aria-hidden="true" />
                  {t.pagesCountBadge(pageCount)}
                </span>
              </>
            )}
            {showExpiryBadge && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`inline-flex items-center gap-0.5 font-bold ${
                    expiryInfo.level === 'expired'
                      ? 'text-[#E11D48] dark:text-[#FDA4AF]'
                      : expiryInfo.level === 'critical'
                        ? 'text-[#EA580C] dark:text-[#FDBA74]'
                        : 'text-[#D97706] dark:text-[#FCD34D]'
                  }`}
                >
                  {expiryInfo.level === 'expired' ? (
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3 w-3" aria-hidden="true" />
                  )}
                  {expiryBadgeLabel}
                </span>
              </>
            )}
            {isOwner && sharedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold tabular-nums ${theme.text}`}>
                  {t.sharedWithCount(sharedCount)}
                </span>
              </>
            )}
            {!isOwner && expiryText && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${theme.text}`}>{expiryText}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isOwner && onShare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShare(doc);
              }}
              aria-label={t.shareAria(doc.title)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#5D6588] transition-colors hover:bg-[#F0F3FF] hover:text-[#1A1D38] dark:text-[#BCC6EE] dark:hover:bg-[#38417A]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {isOwner && (
            <button
              type="button"
              onClick={handleDeleteClick}
              onBlur={() => setConfirming(false)}
              aria-label={confirming ? t.confirmDeleteAria(doc.title) : t.deleteAria(doc.title)}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                confirming
                  ? 'bg-[#EF4444] text-white'
                  : 'text-[#6D7496] hover:bg-[#FFE4E6] hover:text-[#E11D48] dark:text-[#B1BAE0] dark:hover:bg-[#57263D] dark:hover:text-[#FDA4AF]'
              }`}
            >
              {confirming ? (
                <>
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.confirmDeleteBtn}</span>
                </>
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={() => onSelect?.(doc)}
      className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white/95 shadow-[0_6px_22px_-8px_rgba(79,70,229,0.14)] transition-all duration-150 dark:bg-[#2A3260]/95 dark:shadow-[0_6px_22px_-8px_rgba(15,18,45,0.45)] ${
        isSelected
          ? theme.activeRing
          : `border-[#E5E8F8] dark:border-[#3D477A] ${theme.borderAccent}`
      }`}
    >
      {/* Miniatyura qismi — yorqin gradient ramka va pastda shaffof nom paneli */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpen(doc);
        }}
        aria-label={t.openFullscreenAria(doc.title)}
        className={`relative aspect-[4/3] w-full cursor-pointer overflow-hidden p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4F46E5] ${theme.cardMat}`}
      >
        <div className="relative h-full w-full overflow-hidden rounded-xl shadow-sm">
          {doc.imageDataUrl ? (
            <img
              src={doc.imageDataUrl}
              alt={doc.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/55 dark:bg-[#242B54]/60">
              <Loader2 className={`h-6 w-6 animate-spin ${theme.iconText}`} aria-hidden="true" />
            </div>
          )}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[#2B2F63]/70 text-white opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover:opacity-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </span>
          {pageCount > 1 && (
            <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg bg-[#1F2D47]/80 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {t.pagesCountBadge(pageCount)}
            </span>
          )}
          {showExpiryBadge && (
            <span
              className={`pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-white shadow-sm ${
                expiryInfo.level === 'expired'
                  ? 'bg-[#E11D48]'
                  : expiryInfo.level === 'critical'
                    ? 'bg-[#EA580C]'
                    : 'bg-[#D97706]'
              }`}
            >
              {expiryInfo.level === 'expired' ? (
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Clock className="h-3 w-3" aria-hidden="true" />
              )}
              {expiryBadgeLabel}
            </span>
          )}
        </div>
      </button>

      {/* Ma'lumotlar va tugmalar */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className={`mb-2 h-1 w-9 rounded-full ${theme.topStripe}`} aria-hidden="true" />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(doc);
          }}
          className="cursor-pointer text-left focus-visible:outline-none focus-visible:underline"
        >
          <h3 className="line-clamp-1 text-[14.5px] font-semibold tracking-[-0.01em] text-[#1A1D38] sm:text-[15px] dark:text-[#F4F6FF]">
            {doc.title}
          </h3>
        </button>

        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
          {ownerName && (
            <>
              <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                {ownerName}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          {formattedDate && (
            <>
              <span className="tabular-nums">{formattedDate}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-mono text-[11.5px] tabular-nums">{formattedSize}</span>
          {isOwner && sharedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold tabular-nums ${theme.text}`}>
                {t.sharedWithCount(sharedCount)}
              </span>
            </>
          )}
          {!isOwner && expiryText && (
            <>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${theme.text}`}>{expiryText}</span>
            </>
          )}
        </p>

        {doc.note && (
          <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
            {doc.note}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-1.5 pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(doc);
              }}
              className={`min-h-[38px] cursor-pointer rounded-lg px-2 text-[12.5px] font-semibold transition-colors hover:bg-[#F2F4FF] whitespace-nowrap shrink-0 dark:hover:bg-[#38417A] ${theme.text}`}
            >
              {t.openBtn}
            </button>

            {isOwner && onShare && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onShare(doc);
                }}
                aria-label={t.shareAria(doc.title)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-[#5D6588] transition-colors hover:bg-[#F2F4FF] hover:text-[#1A1D38] whitespace-nowrap shrink-0 dark:text-[#BCC6EE] dark:hover:bg-[#38417A]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.shareBtn}</span>
              </button>
            )}
          </div>

          {isOwner ? (
            <button
              type="button"
              onClick={handleDeleteClick}
              onBlur={() => setConfirming(false)}
              aria-label={confirming ? t.confirmDeleteAria(doc.title) : t.deleteAria(doc.title)}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                confirming
                  ? 'bg-[#EF4444] text-white hover:bg-[#DC2626] focus-visible:ring-[#EF4444]/40'
                  : 'text-[#6D7496] hover:bg-[#FFE4E6] hover:text-[#E11D48] dark:text-[#B1BAE0] dark:hover:bg-[#57263D] dark:hover:text-[#FDA4AF]'
              }`}
            >
              {confirming ? (
                <>
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.confirmDeleteBtn}</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.deleteBtn}</span>
                </>
              )}
            </button>
          ) : (
            <span className="text-[11.5px] font-medium text-[#6D7496] dark:text-[#B1BAE0]">
              {t.viewOnly}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
