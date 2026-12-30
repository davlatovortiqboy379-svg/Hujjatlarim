/*
 * Bir yoki bir nechta sahifali hujjatni brauzerning o'zida (bepul, oflayn)
 * toza A4 PDF faylga aylantirib yuklab berish va Web Share API orqali ulashish moduli.
 */

import { jsPDF } from 'jspdf';
import type { DocumentItem } from './types';

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = dataUrl;
  });
}

function sanitizeFilename(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[^\p{L}\p{N}\s_-]+/gu, '')
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return cleaned || 'hujjat';
}

function detectFormat(dataUrl: string): 'JPEG' | 'PNG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

async function buildDocumentPdf(
  docItem: DocumentItem,
  pageDataUrls: string[]
): Promise<{ pdf: jsPDF; filename: string }> {
  const validPages = pageDataUrls.filter((u) => Boolean(u && u.startsWith('data:image/')));
  if (validPages.length === 0) {
    throw new Error('No pages available');
  }

  let pdf: jsPDF | null = null;
  const marginMm = 10;
  const footerReserveMm = 7;

  for (let i = 0; i < validPages.length; i += 1) {
    const dataUrl = validPages[i];
    const img = await loadImage(dataUrl);
    const isLandscape = img.naturalWidth > img.naturalHeight * 1.15;
    const orientation = isLandscape ? 'landscape' : 'portrait';

    if (!pdf) {
      pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
    } else {
      pdf.addPage('a4', orientation);
    }

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const maxW = pageW - marginMm * 2;
    const maxH = pageH - marginMm * 2 - footerReserveMm;

    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    let drawW = maxW;
    let drawH = drawW / imgRatio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * imgRatio;
    }

    const x = (pageW - drawW) / 2;
    const y = marginMm + (maxH - drawH) / 2;

    let embedUrl = dataUrl;
    let format = detectFormat(dataUrl);
    if (format === 'WEBP') {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);
        embedUrl = c.toDataURL('image/jpeg', 0.92);
        format = 'JPEG';
      }
    }

    pdf.addImage(embedUrl, format === 'PNG' ? 'PNG' : 'JPEG', x, y, drawW, drawH, undefined, 'FAST');

    // Minimal footer strip with ASCII-safe metadata (jsPDF standard font compatibility)
    pdf.setFontSize(8);
    pdf.setTextColor(120, 130, 150);
    const metaParts: string[] = ['Hujjatlarim'];
    if (docItem.docNumber?.trim()) metaParts.push(docItem.docNumber.trim());
    if (docItem.expiryDate?.trim()) metaParts.push(`Exp: ${docItem.expiryDate.trim()}`);
    pdf.text(metaParts.join('  |  '), marginMm, pageH - 5);
    pdf.text(`${i + 1} / ${validPages.length}`, pageW - marginMm, pageH - 5, {
      align: 'right',
    });
  }

  if (!pdf) {
    throw new Error('Could not initialize PDF');
  }

  pdf.setProperties({
    title: docItem.title,
    creator: 'Hujjatlarim',
  });

  return { pdf, filename: `${sanitizeFilename(docItem.title)}.pdf` };
}

export async function exportDocumentToPdf(
  docItem: DocumentItem,
  pageDataUrls: string[]
): Promise<void> {
  const { pdf, filename } = await buildDocumentPdf(docItem, pageDataUrls);
  pdf.save(filename);
}

/**
 * Web Share API orqali PDF faylni Telegram/WhatsApp/Email'ga bevosita yuboradi;
 * agar qurilma qo'llab-quvvatlamasa, avtomatik yuklab oladi.
 */
export async function shareDocumentPdf(
  docItem: DocumentItem,
  pageDataUrls: string[]
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { pdf, filename } = await buildDocumentPdf(docItem, pageDataUrls);
  const blob = pdf.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: docItem.title,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    }
  }

  pdf.save(filename);
  return 'downloaded';
}

export function downloadDataUrlImage(dataUrl: string, title: string, pageNum = 1): void {
  if (!dataUrl) return;
  const link = document.createElement('a');
  const suffix = pageNum > 1 ? `_p${pageNum}` : '';
  link.href = dataUrl;
  link.download = `${sanitizeFilename(title)}${suffix}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
