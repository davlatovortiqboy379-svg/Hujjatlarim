/*
 * CamScanner uslubidagi bepul, 100% qurilma ichida ishlaydigan hujjat skaneri.
 * 4 burchakni sudrab qiya rasmni tekislash (homography warp) va
 * Tiniq rang / Oq-qora / Kulrang filtrlari.
 */

import { useEffect, useId, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  RotateCw,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  X,
  AlertTriangle,
  ArrowLeft,
  Sparkles,
  Eye,
} from 'lucide-react';
import type { CompressedImageResult } from '../imageUtils';
import { useLanguage } from '../i18n';

export type ScannerFilter = 'original' | 'enhanced' | 'bw' | 'gray';

interface Point {
  x: number; // Normalized 0..1 relative to source image
  y: number;
}

interface DocumentScannerModalProps {
  isOpen: boolean;
  addAsPageMode?: boolean;
  onClose: () => void;
  onComplete: (result: CompressedImageResult) => void;
}

const DEFAULT_CORNERS: [Point, Point, Point, Point] = [
  { x: 0.06, y: 0.06 },
  { x: 0.94, y: 0.06 },
  { x: 0.94, y: 0.94 },
  { x: 0.06, y: 0.94 },
];

const MAX_SOURCE_DIM = 1600;
const MAX_OUTPUT_DIM = 1400;
const MAX_DATA_URL_LEN = 700000;

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.max(1, Math.round((base64Len * 3) / 4));
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

interface FilterAdjustments {
  brightness: number; // -60..60
  contrast: number; // 0.6..1.8
}

const DEFAULT_ADJUSTMENTS: FilterAdjustments = {
  brightness: 0,
  contrast: 1,
};

function polygonArea(pts: [Point, Point, Point, Point]): number {
  let sum = 0;
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(sum) * 0.5;
}

function isConvexQuad(pts: [Point, Point, Point, Point]): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-5) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

/**
 * 100% bepul, qurilma ichida qog'oz/hujjat chekkalarini aniqlovchi tez algoritm.
 * Yoritilgan qog'oz (to'q fon) hamda to'q ID-karta/pasport (yorug' fon) uchun ishlaydi.
 */
function detectDocumentCorners(srcCanvas: HTMLCanvasElement): [Point, Point, Point, Point] | null {
  const maxDim = 200;
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(32, Math.round(sw * scale));
  const h = Math.max(32, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(srcCanvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    lum[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }

  // Chekka va markaz yorqinliklarini taqqoslash
  const borderSamples: number[] = [];
  for (let x = 0; x < w; x += 2) {
    borderSamples.push(lum[x], lum[w + x], lum[(h - 1) * w + x], lum[(h - 2) * w + x]);
  }
  for (let y = 2; y < h - 2; y += 2) {
    borderSamples.push(lum[y * w], lum[y * w + 1], lum[y * w + (w - 1)], lum[y * w + (w - 2)]);
  }
  borderSamples.sort((a, b) => a - b);
  const borderMedian = borderSamples[Math.floor(borderSamples.length * 0.5)] ?? 128;

  const centerSamples: number[] = [];
  const xStart = Math.floor(w * 0.25);
  const xEnd = Math.floor(w * 0.75);
  const yStart = Math.floor(h * 0.25);
  const yEnd = Math.floor(h * 0.75);
  for (let y = yStart; y < yEnd; y += 2) {
    for (let x = xStart; x < xEnd; x += 2) {
      centerSamples.push(lum[y * w + x]);
    }
  }
  centerSamples.sort((a, b) => a - b);
  const centerMedian = centerSamples[Math.floor(centerSamples.length * 0.5)] ?? 128;

  const diff = centerMedian - borderMedian;
  if (Math.abs(diff) < 16) return null;

  const brightDoc = diff > 0;
  const threshold = brightDoc
    ? borderMedian + diff * 0.45
    : borderMedian + diff * 0.45;

  // Binar maska
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    mask[i] = brightDoc ? (lum[i] >= threshold ? 1 : 0) : lum[i] <= threshold ? 1 : 0;
  }

  // Shovqinni tozalash (3x3 zichlik >= 6) va 4 burchak ekstremumlarini topish
  let tl: Point | null = null;
  let tr: Point | null = null;
  let br: Point | null = null;
  let bl: Point | null = null;
  let minSum = Infinity;
  let maxSum = -Infinity;
  let minDiff = Infinity;
  let maxDiff = -Infinity;
  let fgCount = 0;

  for (let y = 2; y < h - 2; y += 1) {
    for (let x = 2; x < w - 2; x += 1) {
      const idx = y * w + x;
      if (!mask[idx]) continue;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const row = (y + dy) * w;
        for (let dx = -1; dx <= 1; dx += 1) {
          neighbors += mask[row + x + dx];
        }
      }
      if (neighbors < 6) continue;
      fgCount += 1;

      const s = x + y;
      const d = x - y;
      if (s < minSum) {
        minSum = s;
        tl = { x: x / (w - 1), y: y / (h - 1) };
      }
      if (d > maxDiff) {
        maxDiff = d;
        tr = { x: x / (w - 1), y: y / (h - 1) };
      }
      if (s > maxSum) {
        maxSum = s;
        br = { x: x / (w - 1), y: y / (h - 1) };
      }
      if (d < minDiff) {
        minDiff = d;
        bl = { x: x / (w - 1), y: y / (h - 1) };
      }
    }
  }

  if (!tl || !tr || !br || !bl) return null;
  const fillRatio = fgCount / Math.max(1, (w - 4) * (h - 4));
  if (fillRatio < 0.12 || fillRatio > 0.94) return null;

  const clampPt = (p: Point): Point => ({
    x: Math.max(0.015, Math.min(0.985, p.x)),
    y: Math.max(0.015, Math.min(0.985, p.y)),
  });
  const candidate: [Point, Point, Point, Point] = [
    clampPt(tl),
    clampPt(tr),
    clampPt(br),
    clampPt(bl),
  ];

  const area = polygonArea(candidate);
  if (area < 0.16 || area > 0.95) return null;
  if (!isConvexQuad(candidate)) return null;

  const minEdge = Math.min(
    dist(candidate[0], candidate[1]),
    dist(candidate[1], candidate[2]),
    dist(candidate[2], candidate[3]),
    dist(candidate[3], candidate[0])
  );
  if (minEdge < 0.16) return null;

  return candidate;
}

/**
 * 8x8 chiziqli tizimni yechib, 3x3 homografiya matritsasini hisoblaydi (dst -> src).
 */
function solveHomography(src: Point[], dst: Point[]): number[] | null {
  const a: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;

    a.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx]);
    b.push(sx);
    a.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy]);
    b.push(sy);
  }

  const n = 8;
  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxVal = Math.abs(a[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(a[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-10) return null;

    if (pivotRow !== col) {
      const tmpRow = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = a[col][col];
    for (let c = col; c < n; c += 1) {
      a[col][c] /= pivot;
    }
    b[col] /= pivot;

    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = a[r][col];
      for (let c = col; c < n; c += 1) {
        a[r][c] -= factor * a[col][c];
      }
      b[r] -= factor * b[col];
    }
  }

  return [...b, 1];
}

function warpPerspective(
  srcCanvas: HTMLCanvasElement,
  corners: [Point, Point, Point, Point]
): HTMLCanvasElement {
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;

  const srcPts: Point[] = corners.map((p) => ({ x: p.x * sw, y: p.y * sh }));
  const topW = dist(srcPts[0], srcPts[1]);
  const bottomW = dist(srcPts[3], srcPts[2]);
  const leftH = dist(srcPts[0], srcPts[3]);
  const rightH = dist(srcPts[1], srcPts[2]);

  let outW = Math.max(120, Math.round(Math.max(topW, bottomW)));
  let outH = Math.max(120, Math.round(Math.max(leftH, rightH)));

  if (outW > MAX_OUTPUT_DIM || outH > MAX_OUTPUT_DIM) {
    const scale = MAX_OUTPUT_DIM / Math.max(outW, outH);
    outW = Math.max(120, Math.round(outW * scale));
    outH = Math.max(120, Math.round(outH * scale));
  }

  const dstPts: Point[] = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ];

  const H = solveHomography(srcPts, dstPts);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  const srcCtx = srcCanvas.getContext('2d');
  if (!outCtx || !srcCtx || !H) {
    outCtx?.drawImage(srcCanvas, 0, 0, outW, outH);
    return outCanvas;
  }

  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;
  const outImg = outCtx.createImageData(outW, outH);
  const outData = outImg.data;

  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;
  const maxX = sw - 1.001;
  const maxY = sh - 1.001;

  for (let y = 0; y < outH; y += 1) {
    const h1y = h1 * y + h2;
    const h4y = h4 * y + h5;
    const h7y = h7 * y + 1;

    for (let x = 0; x < outW; x += 1) {
      const w = h6 * x + h7y;
      const sx = Math.max(0, Math.min(maxX, (h0 * x + h1y) / w));
      const sy = Math.max(0, Math.min(maxY, (h3 * x + h4y) / w));

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const oi = (y * outW + x) * 4;
      outData[oi] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
      outData[oi + 1] =
        srcData[i00 + 1] * w00 +
        srcData[i10 + 1] * w10 +
        srcData[i01 + 1] * w01 +
        srcData[i11 + 1] * w11;
      outData[oi + 2] =
        srcData[i00 + 2] * w00 +
        srcData[i10 + 2] * w10 +
        srcData[i01 + 2] * w01 +
        srcData[i11 + 2] * w11;
      outData[oi + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function applyDocumentFilter(
  baseCanvas: HTMLCanvasElement,
  filter: ScannerFilter,
  adjustments: FilterAdjustments = DEFAULT_ADJUSTMENTS
): HTMLCanvasElement {
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return baseCanvas;

  ctx.drawImage(baseCanvas, 0, 0);
  const hasAdj = adjustments.brightness !== 0 || Math.abs(adjustments.contrast - 1) > 0.01;
  if (filter === 'original' && !hasAdj) return out;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const total = w * h;
  const bShift = adjustments.brightness;
  const cMul = adjustments.contrast;

  const applyBC = (val: number) => Math.min(255, Math.max(0, (val - 128) * cMul + 128 + bShift));

  if (filter === 'original') {
    for (let i = 0; i < d.length; i += 4) {
      d[i] = applyBC(d[i]);
      d[i + 1] = applyBC(d[i + 1]);
      d[i + 2] = applyBC(d[i + 2]);
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (filter === 'enhanced') {
    // Yengil oq qog'oz effekti va kontrastni kuchaytirish
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];
      // Contrast + lift shadows gently + brighten whites
      r = Math.min(255, Math.max(0, (r - 120) * 1.28 + 138));
      g = Math.min(255, Math.max(0, (g - 120) * 1.28 + 138));
      b = Math.min(255, Math.max(0, (b - 120) * 1.28 + 138));
      // Slight vibrance + user adjustments
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      d[i] = applyBC(Math.min(255, Math.max(0, lum + (r - lum) * 1.15)));
      d[i + 1] = applyBC(Math.min(255, Math.max(0, lum + (g - lum) * 1.15)));
      d[i + 2] = applyBC(Math.min(255, Math.max(0, lum + (b - lum) * 1.15)));
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (filter === 'gray') {
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = applyBC(Math.min(255, Math.max(0, (lum - 120) * 1.32 + 136)));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  // Crisp B&W (Bradley adaptive thresholding using integral image)
  const gray = new Uint8Array(total);
  for (let i = 0, p = 0; i < d.length; i += 4, p += 1) {
    gray[p] = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
  }

  const iw = w + 1;
  const integral = new Float64Array(iw * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let rowSum = 0;
    const rowOff = (y + 1) * iw;
    const prevOff = y * iw;
    const gOff = y * w;
    for (let x = 0; x < w; x += 1) {
      rowSum += gray[gOff + x];
      integral[rowOff + x + 1] = integral[prevOff + x + 1] + rowSum;
    }
  }

  const radius = Math.max(8, Math.round(Math.min(w, h) / 28));
  // Brightness & contrast subtly adjust adaptive threshold for B&W mode
  const thresholdFactor = Math.min(
    0.97,
    Math.max(0.72, 0.88 - bShift * 0.0015 + (cMul - 1) * 0.06)
  );

  for (let y = 0; y < h; y += 1) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x += 1) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(w - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * iw + (x2 + 1)] -
        integral[y1 * iw + (x2 + 1)] -
        integral[(y2 + 1) * iw + x1] +
        integral[y1 * iw + x1];
      const localMean = sum / count;
      const g = gray[y * w + x];
      // Soft B&W so thin strokes stay smooth
      const val = g < localMean * thresholdFactor ? Math.max(12, Math.round(g * 0.45)) : 255;
      const oi = (y * w + x) * 4;
      d[oi] = val;
      d[oi + 1] = val;
      d[oi + 2] = val;
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

function rotateCanvas90(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = canvas.height;
  out.height = canvas.width;
  const ctx = out.getContext('2d');
  if (!ctx) return canvas;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

function exportCanvasCompressed(
  canvas: HTMLCanvasElement,
  originalSizeBytes: number
): CompressedImageResult {
  let quality = 0.86;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > MAX_DATA_URL_LEN && quality > 0.42) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  return {
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    sizeBytes: estimateDataUrlBytes(dataUrl),
    originalSizeBytes,
  };
}

export function DocumentScannerModal({
  isOpen,
  addAsPageMode = false,
  onClose,
  onComplete,
}: DocumentScannerModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cropStageRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<'pick' | 'crop' | 'filter'>('pick');
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>('');
  const [warpedCanvas, setWarpedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [warpedOriginalUrl, setWarpedOriginalUrl] = useState<string>('');
  const [filteredUrl, setFilteredUrl] = useState<string>('');
  const [corners, setCorners] = useState<[Point, Point, Point, Point]>(DEFAULT_CORNERS);
  const [autoDetected, setAutoDetected] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [filter, setFilter] = useState<ScannerFilter>('enhanced');
  const [adjustments, setAdjustments] = useState<FilterAdjustments>(DEFAULT_ADJUSTMENTS);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [originalBytes, setOriginalBytes] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep('pick');
    setSourceCanvas(null);
    setSourcePreviewUrl('');
    setWarpedCanvas(null);
    setWarpedOriginalUrl('');
    setFilteredUrl('');
    setCorners(DEFAULT_CORNERS.map((p) => ({ ...p })) as [Point, Point, Point, Point]);
    setAutoDetected(false);
    setDraggingIdx(null);
    setFilter('enhanced');
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setCompareOriginal(false);
    setOriginalBytes(0);
    setBusy(false);
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (step !== 'filter' || !warpedCanvas) return;
    const filtered = applyDocumentFilter(warpedCanvas, filter, adjustments);
    setFilteredUrl(filtered.toDataURL('image/jpeg', 0.85));
  }, [step, warpedCanvas, filter, adjustments]);

  if (!isOpen) return null;

  const loadFile = async (file: File) => {
    setError(null);
    setBusy(true);
    setOriginalBytes(file.size);
    try {
      const objectUrl = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('load'));
        el.src = objectUrl;
      });
      URL.revokeObjectURL(objectUrl);

      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (w > MAX_SOURCE_DIM || h > MAX_SOURCE_DIM) {
        const s = MAX_SOURCE_DIM / Math.max(w, h);
        w = Math.round(w * s);
        h = Math.round(h * s);
      }
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.drawImage(img, 0, 0, w, h);

      const detected = detectDocumentCorners(c);
      setSourceCanvas(c);
      setSourcePreviewUrl(c.toDataURL('image/jpeg', 0.84));
      setCorners(
        detected ?? (DEFAULT_CORNERS.map((p) => ({ ...p })) as [Point, Point, Point, Point])
      );
      setAutoDetected(Boolean(detected));
      setStep('crop');
    } catch {
      setError(t.scannerErrLoad);
    } finally {
      setBusy(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleAutoDetectCorners = () => {
    if (!sourceCanvas) return;
    const detected = detectDocumentCorners(sourceCanvas);
    if (detected) {
      setCorners(detected);
      setAutoDetected(true);
    } else {
      setCorners(DEFAULT_CORNERS.map((p) => ({ ...p })) as [Point, Point, Point, Point]);
      setAutoDetected(false);
    }
  };

  const handleRotateSource = () => {
    if (!sourceCanvas) return;
    const rotated = rotateCanvas90(sourceCanvas);
    const detected = detectDocumentCorners(rotated);
    setSourceCanvas(rotated);
    setSourcePreviewUrl(rotated.toDataURL('image/jpeg', 0.84));
    setCorners(
      detected ?? (DEFAULT_CORNERS.map((p) => ({ ...p })) as [Point, Point, Point, Point])
    );
    setAutoDetected(Boolean(detected));
  };

  const handleRotateWarped = () => {
    if (!warpedCanvas) return;
    const rotated = rotateCanvas90(warpedCanvas);
    setWarpedCanvas(rotated);
    setWarpedOriginalUrl(rotated.toDataURL('image/jpeg', 0.84));
  };

  const updateCornerFromPointer = (clientX: number, clientY: number, idx: number) => {
    const stage = cropStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = Math.max(0.01, Math.min(0.99, (clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0.01, Math.min(0.99, (clientY - rect.top) / Math.max(1, rect.height)));
    setAutoDetected(false);
    setCorners((prev) => {
      const next = prev.map((p) => ({ ...p })) as [Point, Point, Point, Point];
      next[idx] = { x, y };
      return next;
    });
  };

  const handleApplyCrop = () => {
    if (!sourceCanvas) return;
    setBusy(true);
    window.setTimeout(() => {
      try {
        const warped = warpPerspective(sourceCanvas, corners);
        setWarpedCanvas(warped);
        setWarpedOriginalUrl(warped.toDataURL('image/jpeg', 0.84));
        setAdjustments(DEFAULT_ADJUSTMENTS);
        setCompareOriginal(false);
        setStep('filter');
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const handleFinish = () => {
    if (!warpedCanvas) return;
    setBusy(true);
    window.setTimeout(() => {
      try {
        const filtered = applyDocumentFilter(warpedCanvas, filter, adjustments);
        const compressed = exportCanvasCompressed(filtered, originalBytes || 100000);
        onComplete(compressed);
        onClose();
      } finally {
        setBusy(false);
      }
    }, 10);
  };

  const polygonPoints = corners.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');

  const filterOptions: Array<{ id: ScannerFilter; label: string }> = [
    { id: 'original', label: t.scannerFilterOriginal },
    { id: 'enhanced', label: t.scannerFilterEnhanced },
    { id: 'bw', label: t.scannerFilterBw },
    { id: 'gray', label: t.scannerFilterGray },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-[60] flex items-end justify-center bg-[#18223D]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-vault-scale flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-3xl dark:border-[#3D477A] dark:bg-[#222952]">
        <div
          className="h-1.5 w-full bg-gradient-to-r from-[#0EA5E9] via-[#4F46E5] to-[#14B8A6]"
          aria-hidden="true"
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5EBF3] px-5 py-3.5 dark:border-[#3A4475]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#4F46E5] text-white shadow-sm">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="truncate text-[16.5px] font-bold text-[#1A1D38] dark:text-white"
              >
                {t.scannerTitle}
              </h2>
              <p className="truncate text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                {t.scannerSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#5D6588] hover:bg-[#F1F5FF] dark:text-[#B8C2EA] dark:hover:bg-[#313A70]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hidden inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadFile(f);
          }}
          className="sr-only"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadFile(f);
          }}
          className="sr-only"
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {step !== 'pick' && (
            <div className="mb-3 flex items-center justify-center gap-2 text-[12px] font-semibold">
              <span
                className={`rounded-lg px-3 py-1 ${
                  step === 'crop'
                    ? 'bg-[#EEF2FF] text-[#4338CA] dark:bg-[#313A73] dark:text-white'
                    : 'text-[#646B8E] dark:text-[#94A3B8]'
                }`}
              >
                {t.scannerStepCrop}
              </span>
              <span className="text-[#CBD5E1]">→</span>
              <span
                className={`rounded-lg px-3 py-1 ${
                  step === 'filter'
                    ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#1A4B47] dark:text-[#6EE7B7]'
                    : 'text-[#646B8E] dark:text-[#94A3B8]'
                }`}
              >
                {t.scannerStepFilter}
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-[13px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A1D2C] dark:text-[#FECDD3]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'pick' && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C7D2E3] bg-[#F6F8FF] px-5 py-10 text-center dark:border-[#424C84] dark:bg-[#1C2346]">
              {busy ? (
                <div className="flex flex-col items-center gap-2.5">
                  <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
                  <p className="text-[13.5px] font-medium text-[#334155] dark:text-[#E2E8F0]">
                    {t.scannerProcessing}
                  </p>
                </div>
              ) : (
                <>
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0EA5E9] to-[#4F46E5] text-white shadow-lg">
                    <ScanLine className="h-8 w-8" />
                  </span>
                  <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-[#52627A] dark:text-[#B1BAE0]">
                    {t.scannerSubtitle}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-5 text-[14px] font-semibold text-white shadow-[0_10px_20px_-8px_rgba(79,70,229,0.6)]"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>{t.scannerTakePhotoBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-[14px] font-semibold text-[#1A1D38] hover:bg-[#F8FAFC] dark:border-[#424C84] dark:bg-[#2A3264] dark:text-white dark:hover:bg-[#343E78]"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      <span>{t.scannerPickGalleryBtn}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 'crop' && sourcePreviewUrl && (
            <div className="space-y-3">
              <p className="text-center text-[12.5px] font-medium text-[#52627A] dark:text-[#B1BAE0]">
                {autoDetected ? t.scannerAutoDetectedHint : t.scannerDragCornersHint}
              </p>

              <div className="flex justify-center">
                <div
                  ref={cropStageRef}
                  className="relative inline-block max-h-[54vh] select-none overflow-hidden rounded-xl bg-[#1A203C] shadow-md touch-none"
                  onPointerMove={(e) => {
                    if (draggingIdx === null) return;
                    updateCornerFromPointer(e.clientX, e.clientY, draggingIdx);
                  }}
                  onPointerUp={() => setDraggingIdx(null)}
                  onPointerCancel={() => setDraggingIdx(null)}
                >
                  <img
                    src={sourcePreviewUrl}
                    alt={t.scannerTitle}
                    draggable={false}
                    className="block max-h-[54vh] max-w-full object-contain"
                  />

                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    <polygon
                      points={polygonPoints}
                      fill="rgba(56, 189, 248, 0.16)"
                      stroke="#38BDF8"
                      strokeWidth="0.9"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  {corners.map((pt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Corner ${idx + 1}`}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDraggingIdx(idx);
                      }}
                      style={{
                        left: `${pt.x * 100}%`,
                        top: `${pt.y * 100}%`,
                      }}
                      className="absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-[3px] border-white bg-[#0EA5E9] shadow-[0_4px_12px_rgba(14,165,233,0.65)] active:scale-110 active:cursor-grabbing"
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoDetectCorners}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#EEF2FF] px-3 text-[12.5px] font-semibold text-[#4338CA] hover:bg-[#E0E7FF] dark:bg-[#313A73] dark:text-[#A5B4FC]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.scannerAutoDetectBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRotateSource}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F1F5FF] px-3 text-[12.5px] font-semibold text-[#334155] hover:bg-[#E2E8F0] dark:bg-[#313A73] dark:text-[#E2E8F0]"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.scannerRotateBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoDetected(false);
                    setCorners(DEFAULT_CORNERS.map((p) => ({ ...p })) as [Point, Point, Point, Point]);
                  }}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F1F5FF] px-3 text-[12.5px] font-semibold text-[#334155] hover:bg-[#E2E8F0] dark:bg-[#313A73] dark:text-[#E2E8F0]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.scannerResetCornersBtn}</span>
                </button>
              </div>
            </div>
          )}

          {step === 'filter' && (
            <div className="space-y-4">
              <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-2xl bg-[#EEF2FF] p-2 dark:bg-[#1A203C]">
                {filteredUrl ? (
                  <img
                    src={compareOriginal && warpedOriginalUrl ? warpedOriginalUrl : filteredUrl}
                    alt={t.scannerTitle}
                    className="max-h-[44vh] max-w-full rounded-lg object-contain shadow-md"
                  />
                ) : (
                  <Loader2 className="h-7 w-7 animate-spin text-[#4F46E5]" />
                )}
                {compareOriginal && (
                  <span className="absolute top-3 left-3 rounded-lg bg-[#1E293B]/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    {t.scannerFilterOriginal}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#334155] dark:text-[#D1DCF0]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
                  <span>{t.scannerStepFilter}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={compareOriginal}
                    onClick={() => setCompareOriginal((v) => !v)}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold transition-colors ${
                      compareOriginal
                        ? 'bg-[#4F46E5] text-white'
                        : 'bg-[#F1F5FF] text-[#334155] hover:bg-[#E2E8F0] dark:bg-[#313A73] dark:text-[#E2E8F0]'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.scannerCompareOriginal}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRotateWarped}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F1F5FF] px-3 text-[12px] font-semibold text-[#334155] hover:bg-[#E2E8F0] dark:bg-[#313A73] dark:text-[#E2E8F0]"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.scannerRotateBtn}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {filterOptions.map((opt) => {
                  const active = filter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFilter(opt.id);
                        setCompareOriginal(false);
                      }}
                      className={`min-h-[42px] cursor-pointer rounded-xl border px-3 text-[13px] font-semibold transition-all ${
                        active
                          ? 'border-[#4F46E5] bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-sm'
                          : 'border-[#DCE3EE] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-[#3D477A] dark:bg-[#2A3264] dark:text-[#D1DCF0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Yorug'lik va kontrast sozlamalari */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5EBF3] bg-[#F8FAFF] p-3 sm:grid-cols-2 dark:border-[#3A4475] dark:bg-[#1C2346]">
                <label className="space-y-1 text-[12px] font-medium text-[#475569] dark:text-[#C5CEEE]">
                  <div className="flex items-center justify-between">
                    <span>{t.scannerBrightness}</span>
                    <span className="font-mono tabular-nums text-[#1A1D38] dark:text-white">
                      {adjustments.brightness > 0 ? `+${adjustments.brightness}` : adjustments.brightness}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={2}
                    value={adjustments.brightness}
                    onChange={(e) => {
                      setCompareOriginal(false);
                      setAdjustments((prev) => ({ ...prev, brightness: Number(e.target.value) }));
                    }}
                    className="w-full cursor-pointer accent-[#4F46E5]"
                  />
                </label>

                <label className="space-y-1 text-[12px] font-medium text-[#475569] dark:text-[#C5CEEE]">
                  <div className="flex items-center justify-between">
                    <span>{t.scannerContrast}</span>
                    <span className="font-mono tabular-nums text-[#1A1D38] dark:text-white">
                      {Math.round(adjustments.contrast * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.7}
                    step={0.05}
                    value={adjustments.contrast}
                    onChange={(e) => {
                      setCompareOriginal(false);
                      setAdjustments((prev) => ({ ...prev, contrast: Number(e.target.value) }));
                    }}
                    className="w-full cursor-pointer accent-[#0EA5E9]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        {step !== 'pick' && (
          <div className="flex items-center justify-between gap-2 border-t border-[#E5EBF3] px-5 py-3.5 dark:border-[#3A4475]">
            <button
              type="button"
              onClick={() => setStep(step === 'filter' ? 'crop' : 'pick')}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-[13.5px] font-semibold text-[#475569] hover:bg-[#F1F5FF] dark:text-[#C5CEEE] dark:hover:bg-[#313A70]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{step === 'filter' ? t.scannerBackToCropBtn : t.cancelBtn}</span>
            </button>

            {step === 'crop' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleApplyCrop}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-5 text-[14px] font-semibold text-white shadow-sm disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.scannerApplyCropBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleFinish}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#0284C7] px-5 text-[14px] font-semibold text-white shadow-sm disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                <span>{addAsPageMode ? t.scannerAddAsPageBtn : t.scannerSaveScanBtn}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
