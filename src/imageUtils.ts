/*
 * Rasmni tekshirish, avtomatik kichraytirish va JPEG formatiga o'tkazish moduli.
 * Katta rasmlar localStorage'ni tez to'ldirib qo'ymasligi uchun optimal o'lchamga keltiriladi.
 */

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes: number;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

const MAX_DIMENSION = 1280; // Katta tomon uchun maksimal piksel
const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB maksimal kiruvchi fayl
const MAX_INPUT_PIXELS = 100_000_000; // 100 MP decompression-bomb himoyasi
const TARGET_MAX_BYTES = 260 * 1024; // Bulutli sinxronlash va tez yuklash uchun (~260 KB)
const INITIAL_QUALITY = 0.80;
const MIN_QUALITY = 0.45;
const SAFE_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;

export function isSafeImageDataUrl(url: string): boolean {
  return typeof url === 'string' && url.length >= 20 && SAFE_DATA_URL_REGEX.test(url);
}

export function isSupportedImageFile(file: File): boolean {
  if (file.type) {
    return ALLOWED_MIME_TYPES.has(file.type.toLowerCase());
  }
  return ALLOWED_EXTENSIONS.test(file.name);
}

async function verifyImageMagicBytes(file: File): Promise<boolean> {
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length < 4) return false;
    // JPEG: FF D8 FF
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return true;
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      header.length >= 8 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    ) {
      return true;
    }
    // WebP: RIFF....WEBP
    if (
      header.length >= 12 &&
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi. Boshqa fayl tanlang."));
    img.src = src;
  });
}

/**
 * Faylni o'qib, agar o'lchami katta bo'lsa kichraytiradi va JPEG formatiga o'tkazadi.
 * Shaffof PNG/WebP fonlari oq rangga to'ldiriladi.
 */
export async function compressImageToJpeg(file: File): Promise<CompressedImageResult> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Faqat JPG, PNG yoki WebP formatidagi rasmlar qo‘llab-quvvatlanadi.');
  }
  if (file.size <= 0 || file.size > MAX_INPUT_BYTES) {
    throw new Error('Rasm hajmi 25 MB dan oshmasligi kerak.');
  }
  const hasValidHeader = await verifyImageMagicBytes(file);
  if (!hasValidHeader) {
    throw new Error('Fayl haqiqiy JPG, PNG yoki WebP rasm emas.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);

    let targetWidth = img.naturalWidth || img.width;
    let targetHeight = img.naturalHeight || img.height;

    if (!targetWidth || !targetHeight) {
      throw new Error("Rasm o'lchamlari aniqlanmadi.");
    }
    if (targetWidth * targetHeight > MAX_INPUT_PIXELS) {
      throw new Error("Rasm ruxsati juda katta. Kichikroq rasm tanlang.");
    }

    // Nisbatni saqlagan holda maksimal tomonga kichraytirish
    const longestSide = Math.max(targetWidth, targetHeight);
    if (longestSide > MAX_DIMENSION) {
      const scale = MAX_DIMENSION / longestSide;
      targetWidth = Math.max(1, Math.round(targetWidth * scale));
      targetHeight = Math.max(1, Math.round(targetHeight * scale));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Rasmni qayta ishlash uchun brauzer vositasi topilmadi.');
    }

    const render = (w: number, h: number, quality: number): string => {
      canvas.width = w;
      canvas.height = h;
      // JPEG shaffoflikni qo'llamaydi — oq fon hujjatlar uchun eng toza ko'rinadi
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', quality);
    };

    let quality = INITIAL_QUALITY;
    let dataUrl = render(targetWidth, targetHeight, quality);
    let sizeBytes = estimateDataUrlBytes(dataUrl);

    // Agar rasm hamon katta bo'lsa, sifatni bosqichma-bosqich pasaytiramiz
    while (sizeBytes > TARGET_MAX_BYTES && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, Number((quality - 0.1).toFixed(2)));
      dataUrl = render(targetWidth, targetHeight, quality);
      sizeBytes = estimateDataUrlBytes(dataUrl);
    }

    // Juda og'ir detallashgan rasm bo'lsa, o'lchamni ham yana biroz kichraytiramiz
    if (sizeBytes > TARGET_MAX_BYTES && Math.max(targetWidth, targetHeight) > 900) {
      const shrink = 0.78;
      targetWidth = Math.max(1, Math.round(targetWidth * shrink));
      targetHeight = Math.max(1, Math.round(targetHeight * shrink));
      dataUrl = render(targetWidth, targetHeight, 0.72);
      sizeBytes = estimateDataUrlBytes(dataUrl);
    }

    return {
      dataUrl,
      width: targetWidth,
      height: targetHeight,
      sizeBytes,
      originalSizeBytes: file.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Bayt hajmini o'qishga qulay ko'rinishga o'tkazish (KB / MB) */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/** YYYY-MM-DD sanasini o'zbekcha tartibda ko'rsatish */
export function formatUzbekDate(dateStr?: string): string | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  const months = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ];
  const mIndex = Number(month) - 1;
  if (mIndex < 0 || mIndex > 11 || Number.isNaN(Number(day))) return dateStr;
  return `${Number(day)} ${months[mIndex]} ${year}`;
}
