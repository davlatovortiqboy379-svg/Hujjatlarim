/*
 * Bepul, 100% qurilmaning o'zida (offline) ishlaydigan surat tahlil va fon kesish moduli.
 * @mediapipe/tasks-vision (Apache 2.0) yordamida:
 *  - ImageSegmenter (selfie_segmenter.tflite): har qanday murakkab fondan odamni ajratadi.
 *  - FaceDetector (blaze_face_short_range.tflite): yuz, ko'z, quloq va iyak nuqtalarini topadi,
 *    suratni avtomatik tekislaydi, 3×4 / pasport proporsiyasiga kesadi va kostyumni aniq moslaydi.
 *
 * Hech qanday rasm tashqi serverga yuborilmaydi.
 */

import {
  FaceDetector,
  FilesetResolver,
  ImageSegmenter,
} from '@mediapipe/tasks-vision';

export interface DetectedFace {
  /** Normalizatsiya qilingan (0..1) yuz markazi va o'lchami */
  centerX: number;
  centerY: number;
  boxW: number;
  boxH: number;
  /** Ko'z markazi va oraliq masofasi (0..1) */
  eyeCenterX: number;
  eyeCenterY: number;
  eyeSpan: number;
  /** Og'iz va taxminiy iyak / bosh tepasi (0..1) */
  mouthY: number;
  chinY: number;
  headTopY: number;
  /** Yuz kengligi (quloqlar yoki boundingBox asosida, 0..1) */
  faceWidth: number;
  /** Bosh qiyaligi (daraja, ko'zlarni gorizontal tekislash uchun) */
  rollDeg: number;
}

export interface PersonMaskData {
  width: number;
  height: number;
  /** Silliqlangan foreground ehtimolligi (0 = fon, 1 = odam) */
  mask: Float32Array;
}

export interface OutfitGeometry {
  /** WebP shablonidagi yoqa teshigining yuqori va markaziy chegaralari (0..1) */
  topCollarY: number;
  shoulderY: number;
  centerFirstOpaque: number;
  collarGapRatio: number;
  bodyWidthRatio: number;
  /** Qo'shimcha nozik ko'rsatkichlar */
  shoulderScaleFactor: number;
  chinDropFactor: number;
}

export interface LightingStats {
  /** Odam yuzi/terisi o'rtacha yorqinligi (0..255) */
  avgLuma: number;
  /** Kiyim yorqinligini portretga moslash koeffitsiyenti (0.86..1.14) */
  outfitBrightness: number;
  outfitContrast: number;
}

export interface CutoutOptions {
  /** Foreground chegarasi (0.15..0.85, odatda ~0.50) */
  threshold: number;
  /** Chegara yumshoqligi (0.04..0.38, odatda ~0.18) */
  feather: number;
  /** Qirra siljishi (-0.18 = ichkariga toraytirish, +0.18 = tashqariga kengaytirish) */
  edgeShift?: number;
  /** Qo'lda bo'yalgan tuzatish maskasi (0 = tegilmagan, +1 = tiklash, -1 = o'chirish) */
  brushMask?: Int8Array | null;
  brushW?: number;
  brushH?: number;
}

let visionPromise: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null;
let segmenterPromise: Promise<ImageSegmenter | null> | null = null;
let faceDetectorPromise: Promise<FaceDetector | null> | null = null;

// MediaPipe TFLite Emscripten stderr orqali oddiy INFO xabarini console.error ga yuboradi;
// shu xabar haqiqiy xato emas, faqat uni filtrlaymiz (boshqa barcha xatolar ko'rinib turadi).
let quietLogDepth = 0;
let originalConsoleError: typeof console.error | null = null;

function isHarmlessTfliteInfo(args: unknown[]): boolean {
  const first = args[0];
  return (
    typeof first === 'string' &&
    first.startsWith('INFO:') &&
    first.includes('TensorFlow Lite XNNPACK delegate')
  );
}

async function withQuietTfliteInfo<T>(fn: () => Promise<T>): Promise<T> {
  if (quietLogDepth === 0) {
    originalConsoleError = console.error;
    const saved = originalConsoleError;
    console.error = (...args: unknown[]) => {
      if (isHarmlessTfliteInfo(args)) return;
      saved.apply(console, args);
    };
  }
  quietLogDepth += 1;
  try {
    return await fn();
  } finally {
    quietLogDepth -= 1;
    if (quietLogDepth === 0 && originalConsoleError) {
      console.error = originalConsoleError;
      originalConsoleError = null;
    }
  }
}

function withQuietTfliteInfoSync<T>(fn: () => T): T {
  if (quietLogDepth === 0) {
    originalConsoleError = console.error;
    const saved = originalConsoleError;
    console.error = (...args: unknown[]) => {
      if (isHarmlessTfliteInfo(args)) return;
      saved.apply(console, args);
    };
  }
  quietLogDepth += 1;
  try {
    return fn();
  } finally {
    quietLogDepth -= 1;
    if (quietLogDepth === 0 && originalConsoleError) {
      console.error = originalConsoleError;
      originalConsoleError = null;
    }
  }
}

function getVision() {
  if (!visionPromise) {
    visionPromise = FilesetResolver.forVisionTasks('/mediapipe/wasm');
  }
  return visionPromise;
}

async function getSegmenter(): Promise<ImageSegmenter | null> {
  if (!segmenterPromise) {
    segmenterPromise = withQuietTfliteInfo(async () => {
      try {
        const vision = await getVision();
        return await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/mediapipe/models/selfie_segmenter.tflite',
            delegate: 'CPU',
          },
          runningMode: 'IMAGE',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        });
      } catch {
        return null;
      }
    });
  }
  return segmenterPromise;
}

async function getFaceDetector(): Promise<FaceDetector | null> {
  if (!faceDetectorPromise) {
    faceDetectorPromise = withQuietTfliteInfo(async () => {
      try {
        const vision = await getVision();
        return await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/mediapipe/models/blaze_face_short_range.tflite',
            delegate: 'CPU',
          },
          runningMode: 'IMAGE',
          minDetectionConfidence: 0.4,
        });
      } catch {
        return null;
      }
    });
  }
  return faceDetectorPromise;
}

/**
 * Rasmni belgilangan darajada aylantirib, ishlov berish uchun qulay canvasga chizadi.
 */
export function buildWorkingCanvas(
  sourceImg: HTMLImageElement,
  rotationDeg: number,
  maxDim = 768
): HTMLCanvasElement {
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;
  const baseW = swap ? sourceImg.naturalHeight : sourceImg.naturalWidth;
  const baseH = swap ? sourceImg.naturalWidth : sourceImg.naturalHeight;
  const scale = Math.min(1, maxDim / Math.max(1, baseW, baseH));
  const w = Math.max(1, Math.round(baseW * scale));
  const h = Math.max(1, Math.round(baseH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  const drawW = swap ? h : w;
  const drawH = swap ? w : h;
  ctx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return canvas;
}

/**
 * Float maskani tez box-blur (2 o'tish) bilan silliqlaydi, natijada soch va
 * yelka chetlari zinapoya bo'lib qolmaydi.
 */
function smoothMask(
  src: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const windowSize = radius * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const x = Math.max(0, Math.min(w - 1, k));
      sum += src[row + x];
    }
    for (let x = 0; x < w; x += 1) {
      tmp[row + x] = sum / windowSize;
      const prev = Math.max(0, x - radius);
      const next = Math.min(w - 1, x + radius + 1);
      sum += src[row + next] - src[row + prev];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x += 1) {
    let sum = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const y = Math.max(0, Math.min(h - 1, k));
      sum += tmp[y * w + x];
    }
    for (let y = 0; y < h; y += 1) {
      dst[y * w + x] = sum / windowSize;
      const prev = Math.max(0, y - radius);
      const next = Math.min(h - 1, y + radius + 1);
      sum += tmp[next * w + x] - tmp[prev * w + x];
    }
  }

  return dst;
}

/**
 * Chegarani saqlovchi Joint Bilateral filtr: soch va yelka chetlarini haqiqiy
 * rasm yorqinligi/rangi bo'yicha aniqlashtiradi (oreolsiz keskin qirra).
 */
function refineMaskGuided(
  mask: Float32Array,
  workCanvas: HTMLCanvasElement,
  mw: number,
  mh: number
): Float32Array {
  const guideCanvas = document.createElement('canvas');
  guideCanvas.width = mw;
  guideCanvas.height = mh;
  const gCtx = guideCanvas.getContext('2d', { willReadFrequently: true });
  if (!gCtx) return smoothMask(mask, mw, mh, 1);

  gCtx.drawImage(workCanvas, 0, 0, mw, mh);
  const gData = gCtx.getImageData(0, 0, mw, mh).data;
  const lum = new Float32Array(mw * mh);
  for (let i = 0, p = 0; i < gData.length; i += 4, p += 1) {
    lum[p] = 0.299 * gData[i] + 0.587 * gData[i + 1] + 0.114 * gData[i + 2];
  }

  const dst = new Float32Array(mw * mh);
  const radius = 2;
  const sigmaColorSq = 2 * 22 * 22;
  const sigmaSpaceSq = 2 * 1.6 * 1.6;

  for (let y = 0; y < mh; y += 1) {
    for (let x = 0; x < mw; x += 1) {
      const idx = y * mw + x;
      const centerM = mask[idx];
      // Faqat chegara zonasida og'ir filtrni ishlatamiz — markaz va uzoq fon tez o'tadi
      if (centerM < 0.03 || centerM > 0.97) {
        dst[idx] = centerM;
        continue;
      }
      const cLum = lum[idx];
      const cr = gData[idx * 4];
      const cg = gData[idx * 4 + 1];
      const cb = gData[idx * 4 + 2];
      let wSum = 0;
      let mSum = 0;

      for (let dy = -radius; dy <= radius; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= mh) continue;
        const row = ny * mw;
        for (let dx = -radius; dx <= radius; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= mw) continue;
          const nIdx = row + nx;
          const dLum = lum[nIdx] - cLum;
          const nBase = nIdx * 4;
          const dr = gData[nBase] - cr;
          const dg = gData[nBase + 1] - cg;
          const db = gData[nBase + 2] - cb;
          const colorDistSq = dLum * dLum * 0.5 + (dr * dr + dg * dg + db * db) * 0.16;
          const spaceDistSq = dx * dx + dy * dy;
          const weight = Math.exp(-colorDistSq / sigmaColorSq - spaceDistSq / sigmaSpaceSq);
          wSum += weight;
          mSum += mask[nIdx] * weight;
        }
      }
      dst[idx] = wSum > 0 ? mSum / wSum : centerM;
    }
  }
  return dst;
}

/**
 * Asosiy odam siluetidan uzilgan kichik fon dog'larini (parda, stul burchagi, chang) tozalaydi.
 */
function removeDetachedIslands(
  mask: Float32Array,
  mw: number,
  mh: number
): Float32Array {
  const total = mw * mh;
  const visited = new Uint8Array(total);
  const compId = new Int32Array(total);
  const compSize: number[] = [0];
  const compHasCenter: boolean[] = [false];
  const queue = new Int32Array(total);

  const cMinX = Math.floor(mw * 0.3);
  const cMaxX = Math.floor(mw * 0.7);
  const cMinY = Math.floor(mh * 0.18);
  const cMaxY = Math.floor(mh * 0.85);

  let nextId = 0;
  let largestId = 0;
  let largestSize = 0;

  for (let p = 0; p < total; p += 1) {
    if (visited[p] || mask[p] < 0.32) continue;
    nextId += 1;
    let head = 0;
    let tail = 0;
    let hasCenter = false;
    visited[p] = 1;
    compId[p] = nextId;
    queue[tail++] = p;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % mw;
      const cy = (cur - cx) / mw;
      if (cx >= cMinX && cx <= cMaxX && cy >= cMinY && cy <= cMaxY) {
        hasCenter = true;
      }

      if (cx > 0 && !visited[cur - 1] && mask[cur - 1] >= 0.32) {
        visited[cur - 1] = 1;
        compId[cur - 1] = nextId;
        queue[tail++] = cur - 1;
      }
      if (cx < mw - 1 && !visited[cur + 1] && mask[cur + 1] >= 0.32) {
        visited[cur + 1] = 1;
        compId[cur + 1] = nextId;
        queue[tail++] = cur + 1;
      }
      if (cy > 0 && !visited[cur - mw] && mask[cur - mw] >= 0.32) {
        visited[cur - mw] = 1;
        compId[cur - mw] = nextId;
        queue[tail++] = cur - mw;
      }
      if (cy < mh - 1 && !visited[cur + mw] && mask[cur + mw] >= 0.32) {
        visited[cur + mw] = 1;
        compId[cur + mw] = nextId;
        queue[tail++] = cur + mw;
      }
    }

    compSize.push(tail);
    compHasCenter.push(hasCenter);
    if (tail > largestSize) {
      largestSize = tail;
      largestId = nextId;
    }
  }

  if (nextId <= 1 || largestSize === 0) return mask;

  const out = new Float32Array(mask.length);
  const keepThreshold = Math.max(80, Math.round(largestSize * 0.14));
  for (let p = 0; p < total; p += 1) {
    const id = compId[p];
    if (id === 0) {
      out[p] = mask[p] < 0.32 ? mask[p] * 0.35 : 0;
    } else if (id === largestId || (compHasCenter[id] && compSize[id] >= keepThreshold)) {
      out[p] = mask[p];
    } else {
      out[p] = 0;
    }
  }
  return out;
}

/**
 * Portretdan odam va fon maskasini ajratib oladi (MediaPipe ImageSegmenter + edge-aware refine).
 */
export async function segmentPersonMask(
  workCanvas: HTMLCanvasElement
): Promise<PersonMaskData | null> {
  const segmenter = await getSegmenter();
  if (!segmenter) return null;

  let result: ReturnType<ImageSegmenter['segment']> | null = null;
  try {
    result = withQuietTfliteInfoSync(() => segmenter.segment(workCanvas));
    const masks = result.confidenceMasks;
    if (!masks || masks.length === 0) return null;

    const firstMask = masks[0];
    const mw = firstMask.width;
    const mh = firstMask.height;
    const raw = firstMask.getAsFloat32Array();
    const copy = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) {
      copy[i] = Math.max(0, Math.min(1, raw[i]));
    }

    // Himoya: burchaklardagi o'rtacha qiymat markazdan katta bo'lsa maskani ag'daramiz
    const cornerSamples = [
      copy[0],
      copy[mw - 1],
      copy[Math.min(copy.length - 1, Math.floor(mh * 0.15) * mw + 2)],
      copy[Math.min(copy.length - 1, Math.floor(mh * 0.15) * mw + mw - 3)],
    ];
    const cornerAvg =
      cornerSamples.reduce((a, b) => a + b, 0) / cornerSamples.length;
    const centerAvg =
      copy[Math.floor(mh * 0.48) * mw + Math.floor(mw * 0.5)];
    if (cornerAvg > centerAvg + 0.25) {
      for (let i = 0; i < copy.length; i += 1) {
        copy[i] = 1 - copy[i];
      }
    }

    // 1. Uzilgan keraksiz fon dog'larini tozalash
    const cleaned = removeDetachedIslands(copy, mw, mh);
    // 2. Haqiqiy rasm qirralari bo'yicha silliqlash (Joint Bilateral Filter)
    const guided = refineMaskGuided(cleaned, workCanvas, mw, mh);
    // 3. Yengil anti-alias
    const refined = smoothMask(guided, mw, mh, 1);

    return {
      width: mw,
      height: mh,
      mask: refined,
    };
  } catch {
    return null;
  } finally {
    if (result) {
      result.close();
    }
  }
}

/**
 * Portretdan yuz, ko'z, quloq, og'iz va bosh qiyaligini aniqlaydi (MediaPipe FaceDetector).
 */
export async function detectFaceGeometry(
  workCanvas: HTMLCanvasElement
): Promise<DetectedFace | null> {
  const detector = await getFaceDetector();
  if (!detector) return null;

  try {
    const res = withQuietTfliteInfoSync(() => detector.detect(workCanvas));
    if (!res.detections || res.detections.length === 0) return null;

    // Eng katta va aniq yuzni tanlaymiz
    const best = res.detections.reduce((acc, cur) => {
      const aArea = (acc.boundingBox?.width ?? 0) * (acc.boundingBox?.height ?? 0);
      const cArea = (cur.boundingBox?.width ?? 0) * (cur.boundingBox?.height ?? 0);
      return cArea > aArea ? cur : acc;
    });

    const box = best.boundingBox;
    if (!box || box.width <= 0 || box.height <= 0) return null;

    const w = Math.max(1, workCanvas.width);
    const h = Math.max(1, workCanvas.height);

    const kps = best.keypoints ?? [];
    // BlazeFace 6 keypoints: 0=rightEye, 1=leftEye, 2=nose, 3=mouth, 4=rightEar, 5=leftEar
    const rightEye = kps[0];
    const leftEye = kps[1];
    const mouth = kps[3];
    const rightEar = kps[4];
    const leftEar = kps[5];

    const boxCX = (box.originX + box.width / 2) / w;
    const boxCY = (box.originY + box.height / 2) / h;
    const boxW = box.width / w;
    const boxH = box.height / h;

    const eyeCenterX =
      rightEye && leftEye ? (rightEye.x + leftEye.x) / 2 : boxCX;
    const eyeCenterY =
      rightEye && leftEye ? (rightEye.y + leftEye.y) / 2 : boxCY - boxH * 0.12;
    const eyeSpan =
      rightEye && leftEye
        ? Math.hypot((leftEye.x - rightEye.x) * w, (leftEye.y - rightEye.y) * h) / w
        : boxW * 0.44;

    const mouthY = mouth ? mouth.y : boxCY + boxH * 0.22;
    const eyeToMouth = Math.max(boxH * 0.24, mouthY - eyeCenterY);

    // Anatomik proporsiya asosida iyak va bosh tepasini hisoblash
    const boxBottom = (box.originY + box.height) / h;
    const estimatedChinY = mouthY + eyeToMouth * 0.72;
    const chinY = Math.min(0.98, Math.max(boxBottom - boxH * 0.04, estimatedChinY));
    const headTopY = Math.max(0.0, eyeCenterY - eyeToMouth * 1.48);

    const earSpan =
      rightEar && leftEar
        ? Math.hypot((leftEar.x - rightEar.x) * w, (leftEar.y - rightEar.y) * h) / w
        : 0;
    const faceWidth = Math.max(boxW * 0.88, Math.min(boxW * 1.25, earSpan || boxW));

    // Ko'zlar qiyaligi (agar juda oz bo'lsa 0 ga tenglaymiz)
    let rollDeg = 0;
    if (rightEye && leftEye) {
      const dx = (leftEye.x - rightEye.x) * w;
      const dy = (leftEye.y - rightEye.y) * h;
      const rawDeg = -(Math.atan2(dy, dx) * 180) / Math.PI;
      const clamped = Math.max(-16, Math.min(16, rawDeg));
      rollDeg = Math.abs(clamped) >= 1.2 ? Number(clamped.toFixed(1)) : 0;
    }

    return {
      centerX: eyeCenterX,
      centerY: (headTopY + chinY) / 2,
      boxW,
      boxH,
      eyeCenterX,
      eyeCenterY,
      eyeSpan,
      mouthY,
      chinY,
      headTopY,
      faceWidth,
      rollDeg,
    };
  } catch {
    return null;
  }
}

function sampleBilinear(
  mask: Float32Array,
  mw: number,
  mh: number,
  nx: number,
  ny: number
): number {
  const gx = Math.max(0, Math.min(mw - 1.001, nx * (mw - 1)));
  const gy = Math.max(0, Math.min(mh - 1.001, ny * (mh - 1)));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = gx - x0;
  const ty = gy - y0;
  const i00 = y0 * mw + x0;
  const i10 = i00 + 1;
  const i01 = i00 + mw;
  const i11 = i01 + 1;
  const top = mask[i00] * (1 - tx) + mask[i10] * tx;
  const bot = mask[i01] * (1 - tx) + mask[i11] * tx;
  return top * (1 - ty) + bot * ty;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge0 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * AI maska + mahalliy color decontamination (har bir chekkadagi fon rangini alohida hisoblab oreolni yo'qotish)
 * + ixtiyoriy edgeShift va qo'l cho'tkasi yordamida shaffof fonga ega tiniq portret canvas yaratadi.
 */
export function composeCutoutCanvas(
  workCanvas: HTMLCanvasElement,
  maskData: PersonMaskData,
  options: CutoutOptions
): HTMLCanvasElement {
  const w = workCanvas.width;
  const h = workCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d', { willReadFrequently: true });
  const srcCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx || !srcCtx) return workCanvas;

  const imgData = srcCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const { mask, width: mw, height: mh } = maskData;

  // Global va mahalliy (8×8 katakli) orqa fon ranglari — chap/o'ng devor har xil rangda bo'lsa ham oreolni aniq kesadi
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgCount = 0;

  const gridN = 8;
  const gR = new Float32Array(gridN * gridN);
  const gG = new Float32Array(gridN * gridN);
  const gB = new Float32Array(gridN * gridN);
  const gC = new Uint32Array(gridN * gridN);

  const step = Math.max(4, Math.round(Math.min(w, h) / 140));
  for (let y = 0; y < h; y += step) {
    const gy = Math.min(gridN - 1, Math.floor((y / h) * gridN));
    for (let x = 0; x < w; x += step) {
      const m = sampleBilinear(mask, mw, mh, x / w, y / h);
      if (m < 0.08) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        bgR += r;
        bgG += g;
        bgB += b;
        bgCount += 1;

        const gx = Math.min(gridN - 1, Math.floor((x / w) * gridN));
        const gi = gy * gridN + gx;
        gR[gi] += r;
        gG[gi] += g;
        gB[gi] += b;
        gC[gi] += 1;
      }
    }
  }
  if (bgCount > 0) {
    bgR /= bgCount;
    bgG /= bgCount;
    bgB /= bgCount;
  }
  for (let gi = 0; gi < gridN * gridN; gi += 1) {
    if (gC[gi] >= 4) {
      gR[gi] /= gC[gi];
      gG[gi] /= gC[gi];
      gB[gi] /= gC[gi];
    } else {
      gR[gi] = bgR;
      gG[gi] = bgG;
      gB[gi] = bgB;
    }
  }

  // edgeShift > 0 => siluet kengayadi (threshold pasayadi), < 0 => torayadi (oq qirra kesiladi)
  const shiftedThreshold = Math.max(
    0.12,
    Math.min(0.88, options.threshold - (options.edgeShift ?? 0))
  );
  const low = Math.max(0.01, shiftedThreshold - options.feather * 0.5);
  const high = Math.min(0.99, shiftedThreshold + options.feather * 0.5);
  const { brushMask, brushW, brushH } = options;

  for (let y = 0; y < h; y += 1) {
    const ny = y / Math.max(1, h - 1);
    const gy = Math.min(gridN - 1, Math.floor(ny * gridN));
    for (let x = 0; x < w; x += 1) {
      const nx = x / Math.max(1, w - 1);
      const p = y * w + x;
      const idx = p * 4;

      // Avval qo'lda bo'yalgan tuzatish maskasini tekshiramiz
      let manual = 0;
      if (brushMask && brushW && brushH) {
        const bx = Math.min(brushW - 1, Math.max(0, Math.floor(nx * brushW)));
        const by = Math.min(brushH - 1, Math.max(0, Math.floor(ny * brushH)));
        manual = brushMask[by * brushW + bx];
      }

      if (manual === -1) {
        data[idx + 3] = 0;
        continue;
      }
      if (manual === 1) {
        data[idx + 3] = 255;
        continue;
      }

      const m = sampleBilinear(mask, mw, mh, nx, ny);
      const alpha = smoothstep(low, high, m);
      data[idx + 3] = Math.round(alpha * 255);

      // Mahalliy color decontamination — soch/yelka qirralaridan devor rang aksini olib tashlash
      if (bgCount > 20 && alpha > 0.06 && alpha < 0.94) {
        const gx = Math.min(gridN - 1, Math.floor(nx * gridN));
        const gi = gy * gridN + gx;
        const lr = gR[gi];
        const lg = gG[gi];
        const lb = gB[gi];
        const strength = (1 - alpha) * 0.72;
        const denom = Math.max(0.28, 1 - strength);
        data[idx] = Math.max(0, Math.min(255, Math.round((data[idx] - lr * strength) / denom)));
        data[idx + 1] = Math.max(
          0,
          Math.min(255, Math.round((data[idx + 1] - lg * strength) / denom))
        );
        data[idx + 2] = Math.max(
          0,
          Math.min(255, Math.round((data[idx + 2] - lb * strength) / denom))
        );
      }
    }
  }

  outCtx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Oddiy tekis orqa fonni chekkalardan flood-fill usulida shaffof qilish (AI yuklanmasa zaxira).
 */
export function createFloodFillCutout(
  workCanvas: HTMLCanvasElement,
  tolerance: number,
  brushMask?: Int8Array | null,
  brushW?: number,
  brushH?: number
): HTMLCanvasElement {
  const w = workCanvas.width;
  const h = workCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d', { willReadFrequently: true });
  const srcCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx || !srcCtx) return workCanvas;

  const imgData = srcCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const sampleCoords: [number, number][] = [
    [4, 4],
    [w - 5, 4],
    [Math.floor(w * 0.25), 4],
    [Math.floor(w * 0.75), 4],
    [4, Math.floor(h * 0.25)],
    [w - 5, Math.floor(h * 0.25)],
    [4, Math.floor(h * 0.5)],
    [w - 5, Math.floor(h * 0.5)],
  ];

  const samples: [number, number, number][] = sampleCoords.map(([x, y]) => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    const idx = (cy * w + cx) * 4;
    return [data[idx], data[idx + 1], data[idx + 2]];
  });

  const colorDist = (r: number, g: number, b: number): number => {
    let minD = 999;
    for (let i = 0; i < samples.length; i += 1) {
      const dr = r - samples[i][0];
      const dg = g - samples[i][1];
      const db = b - samples[i][2];
      const d = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
      if (d < minD) minD = d;
    }
    return minD;
  };

  const hardLimit = tolerance * 1.45;
  const softLimit = hardLimit + 20;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const idx = p * 4;
    if (colorDist(data[idx], data[idx + 1], data[idx + 2]) <= softLimit) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x += 2) tryPush(x, 0);
  for (let y = 0; y < Math.floor(h * 0.85); y += 2) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    const idx = p * 4;
    const d = colorDist(data[idx], data[idx + 1], data[idx + 2]);
    if (d <= hardLimit) {
      data[idx + 3] = 0;
      tryPush(x + 1, y);
      tryPush(x - 1, y);
      tryPush(x, y + 1);
      tryPush(x, y - 1);
    } else {
      const ratio = (d - hardLimit) / (softLimit - hardLimit);
      data[idx + 3] = Math.min(data[idx + 3], Math.round(255 * ratio));
    }
  }

  if (brushMask && brushW && brushH) {
    for (let y = 0; y < h; y += 1) {
      const by = Math.min(brushH - 1, Math.max(0, Math.floor((y / h) * brushH)));
      for (let x = 0; x < w; x += 1) {
        const bx = Math.min(brushW - 1, Math.max(0, Math.floor((x / w) * brushW)));
        const m = brushMask[by * brushW + bx];
        if (m === -1) data[(y * w + x) * 4 + 3] = 0;
        else if (m === 1) data[(y * w + x) * 4 + 3] = 255;
      }
    }
  }

  outCtx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Portret yuzi/bo'ynidagi o'rtacha yorqinlikni o'lchab, kostyum rangini tabiiy moslashtiradi.
 */
export function computeLightingStats(
  workCanvas: HTMLCanvasElement,
  face: DetectedFace | null
): LightingStats {
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { avgLuma: 145, outfitBrightness: 100, outfitContrast: 100 };
  }
  const w = workCanvas.width;
  const h = workCanvas.height;
  const cx = face ? face.eyeCenterX : 0.5;
  const cy = face ? (face.eyeCenterY + face.chinY) * 0.5 : 0.42;
  const half = Math.max(12, Math.round(Math.min(w, h) * (face ? face.boxW * 0.28 : 0.16)));
  const x0 = Math.max(0, Math.min(w - 1, Math.round(cx * w - half)));
  const y0 = Math.max(0, Math.min(h - 1, Math.round(cy * h - half)));
  const sw = Math.min(w - x0, half * 2);
  const sh = Math.min(h - y0, half * 2);

  if (sw <= 1 || sh <= 1) {
    return { avgLuma: 145, outfitBrightness: 100, outfitContrast: 100 };
  }

  const data = ctx.getImageData(x0, y0, sw, sh).data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 16) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    count += 1;
  }
  const avgLuma = count > 0 ? sum / count : 145;
  // Normal portret ~140-160 luma; juda qorong'i yoki o'ta yorug' rasmda kostyumni yumshoq moslash
  const delta = (avgLuma - 148) / 300;
  const outfitBrightness = Math.round(Math.max(88, Math.min(114, 100 + delta * 100)));
  const outfitContrast = Math.round(Math.max(94, Math.min(108, 100 + delta * 24)));
  return { avgLuma, outfitBrightness, outfitContrast };
}

export type StudioPresetKey = 'p3x4' | 'passport' | 'p2x2' | 'pdv' | 'p4x6' | 'p9x16' | 'p1x1';

export const STUDIO_FRAME_CONFIG: Record<
  StudioPresetKey,
  { targetHeadFrac: number; targetEyeY: number }
> = {
  passport: { targetHeadFrac: 0.62, targetEyeY: 0.42 },
  p2x2: { targetHeadFrac: 0.60, targetEyeY: 0.40 },
  pdv: { targetHeadFrac: 0.60, targetEyeY: 0.40 },
  p3x4: { targetHeadFrac: 0.56, targetEyeY: 0.41 },
  p4x6: { targetHeadFrac: 0.50, targetEyeY: 0.40 },
  p1x1: { targetHeadFrac: 0.56, targetEyeY: 0.42 },
  p9x16: { targetHeadFrac: 0.36, targetEyeY: 0.36 },
};

/**
 * Aniqlangan yuz koordinatalaridan foydalanib, rasmiy hujjat surati proporsiyasida
 * avtomatik zoom va joylashuvni hisoblaydi.
 */
export function computeAutoFrame(
  face: DetectedFace,
  imgW: number,
  imgH: number,
  outW: number,
  outH: number,
  presetKey: StudioPresetKey
): { zoom: number; offsetX: number; offsetY: number; fineTilt: number } {
  const coverScale = Math.max(outW / imgW, outH / imgH);
  const config = STUDIO_FRAME_CONFIG[presetKey];

  const headHeightPx = Math.max(0.12, face.chinY - face.headTopY) * imgH;
  const desiredZoom = (config.targetHeadFrac * outH) / (headHeightPx * coverScale);
  const zoom = Number(Math.max(0.85, Math.min(2.2, desiredZoom)).toFixed(2));

  const finalScale = coverScale * zoom;
  const drawW = imgW * finalScale;
  const drawH = imgH * finalScale;

  // Ko'z markazi outputdagi (0.5, targetEyeY) nuqtaga tushishi uchun offset
  const targetOffsetX = (0.5 - face.eyeCenterX) * (drawW / outW);
  const targetOffsetY =
    (config.targetEyeY - 0.5) - (face.eyeCenterY - 0.5) * (drawH / outH);

  // Rasm chetlari bo'sh qolib ketmasligi uchun yumshoq chegara
  const maxOffsetX = Math.max(0.18, Math.abs(drawW - outW) / (2 * outW) + 0.08);
  const maxOffsetY = Math.max(0.18, Math.abs(drawH - outH) / (2 * outH) + 0.1);

  return {
    zoom,
    offsetX: Number(Math.max(-maxOffsetX, Math.min(maxOffsetX, targetOffsetX)).toFixed(3)),
    offsetY: Number(Math.max(-maxOffsetY, Math.min(maxOffsetY, targetOffsetY)).toFixed(3)),
    fineTilt: face.rollDeg,
  };
}

/**
 * Aniqlangan yuz/iyak va haqiqiy kiyim yoqasi o'lchamlari asosida
 * kostyum yoki jaketni yelka va bo'yinga avtomatik aniq joylaydi.
 */
export function computeAutoOutfitFit(
  face: DetectedFace,
  imgW: number,
  imgH: number,
  outW: number,
  outH: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
  outfitAspect: number,
  geom: OutfitGeometry
): { scale: number; outfitOffsetX: number; outfitOffsetY: number } {
  const coverScale = Math.max(outW / imgW, outH / imgH);
  const finalScale = coverScale * zoom;
  const drawW = imgW * finalScale;
  const drawH = imgH * finalScale;

  const imgCenterX = outW / 2 + offsetX * outW;
  const imgCenterY = outH / 2 + offsetY * outH;

  // Yuz nuqtalarini output canvas piksel koordinatasiga o'tkazish
  const faceWidthPx = face.faceWidth * drawW;
  const headHeightPx = Math.max(0.12, face.chinY - face.headTopY) * drawH;
  const neckCenterPxX = imgCenterX + (face.eyeCenterX - 0.5) * drawW;
  const chinPxY = imgCenterY + (face.chinY - 0.5) * drawH;

  // Anatomik mutanosib yelka kengligi: yuz kengligidan ~2.65-2.85× kengroq
  const targetSuitWidth = faceWidthPx * geom.shoulderScaleFactor;
  // Yoqa bo'shlig'i yuz/bo'yindan tor bo'lib qolmasligi uchun tekshiruv
  const minByCollar = (faceWidthPx * 0.64) / Math.max(0.12, geom.collarGapRatio);
  const idealWidth = Math.max(targetSuitWidth, minByCollar);
  const scale = Number(Math.max(0.65, Math.min(1.55, idealWidth / outW)).toFixed(3));

  const targetW = outW * scale;
  const targetH = targetW * outfitAspect;

  // Yoqaning yuqori qismi iyakdan sal pastroqda joylashishi kerak
  const desiredCollarTopPx = chinPxY + headHeightPx * geom.chinDropFactor;
  const topPx = desiredCollarTopPx - geom.topCollarY * targetH;

  const outfitOffsetX = Number(
    Math.max(-0.35, Math.min(0.35, (neckCenterPxX - outW / 2) / outW)).toFixed(3)
  );
  const outfitOffsetY = Number(
    Math.max(0.30, Math.min(0.86, topPx / outH)).toFixed(3)
  );

  return { scale, outfitOffsetX, outfitOffsetY };
}

export interface PortraitGradeOptions {
  /** Avtomatik oq rang balansi (sariq/ko'k xona yorug'ligini to'g'rilash) */
  autoWhiteBalance: boolean;
  /** Rang harorati (-30 sovuq .. +30 iliq) */
  warmth: number;
  /** Yuzdagi va ko'z ostidagi qorong'i soyalarni yumshoq ochish (0..100) */
  shadows?: number;
  /** Chegarani saqlovchi yumshoq teri silliqlash (0..100) */
  skinSmooth: number;
  /** Ko'z, qosh va soch tiniqligini oshirish (0..100) */
  clarity: number;
  /** Klassik oq-qora surat rejimi */
  grayscale: boolean;
  /** Ixtiyoriy: yuz hududiga qaratilgan teri silliqlash (soch va kiyimni xira qilmaydi) */
  face?: DetectedFace | null;
}

/**
 * Shaffof alfa kanalini buzmagan holda studiya darajasidagi rang va sifat
 * tuzatishlarini (auto WB, warmth, shadows lift, face-targeted skin smooth, clarity) qo'llaydi.
 */
export function applyPortraitGradingCanvas(
  sourceCanvas: HTMLCanvasElement,
  options: PortraitGradeOptions
): HTMLCanvasElement {
  const shadows = options.shadows ?? 0;
  const needsWork =
    options.autoWhiteBalance ||
    options.warmth !== 0 ||
    shadows > 0 ||
    options.skinSmooth > 0 ||
    options.clarity > 0 ||
    options.grayscale;

  if (!needsWork) return sourceCanvas;

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const outCtx = out.getContext('2d', { willReadFrequently: true });
  if (!srcCtx || !outCtx) return sourceCanvas;

  const imgData = srcCtx.getImageData(0, 0, w, h);
  const src = imgData.data;
  const work = new Uint8ClampedArray(src.length);
  work.set(src);

  // 1. Avtomatik oq rang balansi (Gray-World, faqat ko'rinib turgan piksellar asosida)
  let rGain = 1;
  let gGain = 1;
  let bGain = 1;
  if (options.autoWhiteBalance) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    for (let i = 0; i < work.length; i += 16) {
      if (work[i + 3] < 200) continue;
      const lum = 0.299 * work[i] + 0.587 * work[i + 1] + 0.114 * work[i + 2];
      if (lum < 35 || lum > 235) continue;
      sumR += work[i];
      sumG += work[i + 1];
      sumB += work[i + 2];
      count += 1;
    }
    if (count > 80) {
      const avgR = sumR / count;
      const avgG = sumG / count;
      const avgB = sumB / count;
      const avgGray = (avgR + avgG + avgB) / 3;
      const clampGain = (g: number) => Math.max(0.84, Math.min(1.18, g));
      const blend = 0.58;
      rGain = 1 + (clampGain(avgGray / Math.max(1, avgR)) - 1) * blend;
      gGain = 1 + (clampGain(avgGray / Math.max(1, avgG)) - 1) * blend;
      bGain = 1 + (clampGain(avgGray / Math.max(1, avgB)) - 1) * blend;
    }
  }

  // Soyalarni ochish (LUT — juda tez va yorqin joylarni kuydirmaydi)
  const shadowLut = new Uint8Array(256);
  const sStrength = (shadows / 100) * 0.55;
  for (let v = 0; v < 256; v += 1) {
    const n = v / 255;
    // Past va o'rta ohanglarni ko'taradi, 220+ yorqin joylarni saqlaydi
    const lifted = sStrength > 0 ? n + Math.pow(1 - n, 2.2) * n * sStrength * 2.1 : n;
    shadowLut[v] = Math.max(0, Math.min(255, Math.round(lifted * 255)));
  }

  const warmShift = options.warmth * 0.85;

  for (let i = 0; i < work.length; i += 4) {
    if (work[i + 3] === 0) continue;
    let r = work[i] * rGain + warmShift;
    let g = work[i + 1] * gGain + warmShift * 0.12;
    let b = work[i + 2] * bGain - warmShift;

    if (shadows > 0) {
      r = shadowLut[Math.max(0, Math.min(255, Math.round(r)))];
      g = shadowLut[Math.max(0, Math.min(255, Math.round(g)))];
      b = shadowLut[Math.max(0, Math.min(255, Math.round(b)))];
    }

    if (options.grayscale) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum;
      g = lum;
      b = lum;
    }

    work[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    work[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    work[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  }

  // 2. Yuzga qaratilgan, chegarani saqlovchi yumshoq teri silliqlash
  let stage: Uint8ClampedArray = work;
  if (options.skinSmooth > 0) {
    const smoothMix = Math.min(0.84, (options.skinSmooth / 100) * 0.7);
    const edgeDiffThreshold = 20 + (options.skinSmooth / 100) * 18;
    const smoothed = new Uint8ClampedArray(work.length);
    smoothed.set(work);

    const f = options.face ?? null;
    const fCX = f ? f.eyeCenterX * w : 0;
    const fCY = f ? ((f.eyeCenterY + f.chinY) * 0.5 + f.boxH * 0.08) * h : 0;
    const fRX = f ? Math.max(24, f.faceWidth * 0.78 * w) : 0;
    const fRY = f ? Math.max(28, (f.chinY - f.headTopY) * 0.78 * h) : 0;

    const offsets = [
      -2, 0,
      2, 0,
      0, -2,
      0, 2,
      -1, -1,
      1, -1,
      -1, 1,
      1, 1,
    ];

    for (let y = 2; y < h - 2; y += 1) {
      for (let x = 2; x < w - 2; x += 1) {
        const idx = (y * w + x) * 4;
        if (work[idx + 3] < 220) continue;

        let regionFactor = 1;
        if (f) {
          const ex = (x - fCX) / fRX;
          const ey = (y - fCY) / fRY;
          const d2 = ex * ex + ey * ey;
          if (d2 > 1.45) continue; // Soch/kostyum/ko'ylak teksturasini to'liq asraymiz
          regionFactor = d2 <= 0.7 ? 1 : Math.max(0, (1.45 - d2) / 0.75);
        }

        const cr = work[idx];
        const cg = work[idx + 1];
        const cb = work[idx + 2];

        const isSkinTone = cr > cg && cr > cb && cr - cb > 14 && cr > 60;
        const localMix = (isSkinTone ? smoothMix : smoothMix * 0.22) * regionFactor;
        if (localMix < 0.04) continue;

        let accR = cr;
        let accG = cg;
        let accB = cb;
        let weight = 1;

        for (let k = 0; k < offsets.length; k += 2) {
          const nIdx = ((y + offsets[k + 1]) * w + (x + offsets[k])) * 4;
          if (work[nIdx + 3] < 200) continue;
          const dr = work[nIdx] - cr;
          const dg = work[nIdx + 1] - cg;
          const db = work[nIdx + 2] - cb;
          const dist = Math.abs(dr) * 0.3 + Math.abs(dg) * 0.59 + Math.abs(db) * 0.11;
          if (dist < edgeDiffThreshold) {
            const nw = 1 - dist / edgeDiffThreshold;
            accR += work[nIdx] * nw;
            accG += work[nIdx + 1] * nw;
            accB += work[nIdx + 2] * nw;
            weight += nw;
          }
        }

        const avgR = accR / weight;
        const avgG = accG / weight;
        const avgB = accB / weight;
        smoothed[idx] = Math.round(cr + (avgR - cr) * localMix);
        smoothed[idx + 1] = Math.round(cg + (avgG - cg) * localMix);
        smoothed[idx + 2] = Math.round(cb + (avgB - cb) * localMix);
      }
    }
    stage = smoothed;
  }

  // 3. Yumshoq unsharp mask (tiniqlik — ko'z va soch chiziqlarini keskinlashtiradi)
  if (options.clarity > 0) {
    const amount = (options.clarity / 100) * 0.85;
    const finalBuf = new Uint8ClampedArray(stage.length);
    finalBuf.set(stage);
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const idx = (y * w + x) * 4;
        if (stage[idx + 3] < 200) continue;
        const up = idx - w * 4;
        const dn = idx + w * 4;
        const lt = idx - 4;
        const rt = idx + 4;
        for (let c = 0; c < 3; c += 1) {
          const blur =
            (stage[up + c] + stage[dn + c] + stage[lt + c] + stage[rt + c] + stage[idx + c] * 2) /
            6;
          const sharpened = stage[idx + c] + (stage[idx + c] - blur) * amount;
          finalBuf[idx + c] =
            sharpened < 0 ? 0 : sharpened > 255 ? 255 : Math.round(sharpened);
        }
      }
    }
    stage = finalBuf;
  }

  outCtx.putImageData(new ImageData(new Uint8ClampedArray(stage), w, h), 0, 0);
  return out;
}

export interface PhotoQualityStatus {
  framing: 'good' | 'tilt' | 'missing';
  headSize: 'good' | 'close' | 'far';
  lighting: 'good' | 'dark' | 'bright';
  background: 'clean' | 'original';
  resolution: 'good' | 'low';
}

export function evaluatePhotoQuality(
  face: DetectedFace | null,
  lighting: LightingStats | null,
  fineTilt: number,
  hasCustomBg: boolean,
  sourceWidth = 1000,
  sourceHeight = 1000,
  zoom = 1,
  presetKey: StudioPresetKey = 'p3x4'
): PhotoQualityStatus {
  const framing: PhotoQualityStatus['framing'] = !face
    ? 'missing'
    : Math.abs(fineTilt) > 5
    ? 'tilt'
    : 'good';

  let headSize: PhotoQualityStatus['headSize'] = 'good';
  if (face) {
    const cfg = STUDIO_FRAME_CONFIG[presetKey];
    const approxHeadFrac = (face.chinY - face.headTopY) * zoom;
    if (approxHeadFrac > cfg.targetHeadFrac * 1.32) headSize = 'close';
    else if (approxHeadFrac < cfg.targetHeadFrac * 0.65) headSize = 'far';
  }

  const avgLuma = lighting?.avgLuma ?? 145;
  const lightingStatus: PhotoQualityStatus['lighting'] =
    avgLuma < 92 ? 'dark' : avgLuma > 212 ? 'bright' : 'good';

  const effMinSide = Math.min(sourceWidth, sourceHeight) / Math.max(1, zoom);
  const resolution: PhotoQualityStatus['resolution'] = effMinSide < 360 ? 'low' : 'good';

  return {
    framing,
    headSize,
    lighting: lightingStatus,
    background: hasCustomBg ? 'clean' : 'original',
    resolution,
  };
}


