/*
 * Bepul, 100% qurilmaning o'zida ishlaydigan professional surat tayyorlash studiyasi.
 * Imkoniyatlari:
 *  - MediaPipe on-device: har qanday murakkab fondan odamni silliq ajratish + halo kamaytirish.
 *  - Avtomatik yuzni topish, qiyshaygan boshni tekislash, 3×4 / pasport proporsiyasiga kesish.
 *  - Studiya rang tuzatishlari: Avto oq balans, harorat, jonlilik, teri yumshatish, tiniqlik, 5 ta tayyor uslub.
 *  - Studiya orqa fonlari: ranglar, ixtiyoriy rang tanlash, yumshoq studiya yorug'ligi, O'chirish/Tiklash cho'tkasi.
 *  - Erkaklar va ayollar uchun 16 ta Rasmiy / Norasmiy kiyim shablonlari (realistik studiya kesimi).
 *  - 10×15 sm bosma varaq (4× / 6× / 8×), kesish chiziqlari, JPG sifat/hajm sozlamasi va PNG eksport.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  Crop,
  Palette,
  Shirt,
  Save,
  RotateCw,
  RotateCcw,
  Download,
  Loader2,
  AlertTriangle,
  ScanFace,
  Move,
  Grid,
  Check,
  Sparkles,
  Wand2,
  Eraser,
  Paintbrush,
  Eye,
  SlidersHorizontal,
  FlipHorizontal2,
  CheckCircle2,
  AlertCircle,
  Undo2,
  Scissors,
  Camera,
  FileDown,
  Share2,
} from 'lucide-react';
import type { DocumentItem } from '../types';
import { formatBytes } from '../imageUtils';
import { useLanguage } from '../i18n';
import { trackEvent } from '../analytics';
import { StudioCameraModal } from './StudioCameraModal';
import {
  applyPortraitGradingCanvas,
  buildWorkingCanvas,
  composeCutoutCanvas,
  computeAutoFrame,
  computeAutoOutfitFit,
  computeLightingStats,
  createFloodFillCutout,
  detectFaceGeometry,
  evaluatePhotoQuality,
  segmentPersonMask,
  type DetectedFace,
  type LightingStats,
  type OutfitGeometry,
  type PersonMaskData,
  type StudioPresetKey,
} from '../photoVision';

interface PhotoStudioModalProps {
  isOpen: boolean;
  ownerId: string;
  onClose: () => void;
  onSave: (doc: DocumentItem) => Promise<{ ok: boolean; errorMessage?: string }>;
  onStudioExport?: () => void;
}

type StudioTab = 'size' | 'bg' | 'color' | 'outfit' | 'save';
type PresetKey = StudioPresetKey;
type OutfitGender = 'none' | 'men' | 'women';
type OutfitStyle = 'formal' | 'casual';
type BrushMode = 'move' | 'erase' | 'restore';
type ColorLook = 'original' | 'studio' | 'bright' | 'crisp' | 'bw';
type SheetFormat = '10x15' | 'a4';
type SheetCount = 4 | 6 | 8 | 12 | 16 | 24;
type TargetMaxKb = 0 | 50 | 100 | 200 | 240;

type OutfitId =
  | 'men_navy'
  | 'men_gray'
  | 'men_midnight_tie'
  | 'men_black_suit'
  | 'men_slate'
  | 'men_polo_navy'
  | 'men_oxford_sky'
  | 'men_sweater_charcoal'
  | 'women_royal_navy'
  | 'women_emerald_blazer'
  | 'women_burgundy'
  | 'women_charcoal_suit'
  | 'women_beige'
  | 'women_knit_cream'
  | 'women_denim_jacket'
  | 'women_olive_cardigan';

interface SizePreset {
  key: PresetKey;
  label: string;
  width: number;
  height: number;
}

const SIZE_PRESETS: SizePreset[] = [
  { key: 'p3x4', label: '3×4', width: 900, height: 1200 },
  { key: 'passport', label: '35×45 mm', width: 900, height: 1157 },
  { key: 'p2x2', label: '2×2', width: 900, height: 900 },
  { key: 'pdv', label: '600×600', width: 600, height: 600 },
  { key: 'p4x6', label: '4×6', width: 900, height: 1350 },
  { key: 'p9x16', label: '9×16', width: 720, height: 1280 },
  { key: 'p1x1', label: '1×1', width: 960, height: 960 },
];

interface BgPreset {
  id: string;
  hex: string | null;
  labelKey:
    | 'studioBgOriginal'
    | 'studioBgTransparent'
    | 'studioBgWhite'
    | 'studioBgLightBlue'
    | 'studioBgPassportBlue'
    | 'studioBgGray'
    | 'studioBgStudioGray'
    | 'studioBgCream'
    | 'studioBgRed';
}

const BG_PRESETS: BgPreset[] = [
  { id: 'original', hex: null, labelKey: 'studioBgOriginal' },
  { id: 'transparent', hex: null, labelKey: 'studioBgTransparent' },
  { id: 'white', hex: '#FFFFFF', labelKey: 'studioBgWhite' },
  { id: 'light_blue', hex: '#DCEBFF', labelKey: 'studioBgLightBlue' },
  { id: 'passport_blue', hex: '#B8D4F4', labelKey: 'studioBgPassportBlue' },
  { id: 'gray', hex: '#E5E7EB', labelKey: 'studioBgGray' },
  { id: 'studio_gray', hex: '#CBD5E1', labelKey: 'studioBgStudioGray' },
  { id: 'cream', hex: '#F5EFE4', labelKey: 'studioBgCream' },
  { id: 'red', hex: '#C81E3A', labelKey: 'studioBgRed' },
];

const QUICK_BG_IDS = ['original', 'transparent', 'white', 'light_blue', 'passport_blue', 'gray', 'red'];
const PORTAL_KB_OPTIONS: TargetMaxKb[] = [0, 50, 100, 200, 240];

interface OutfitItem {
  id: OutfitId;
  gender: 'men' | 'women';
  style: OutfitStyle;
  src: string;
  aspect: number;
  defaultScale: number;
  defaultY: number;
  geometry: OutfitGeometry;
}

const OUTFITS: OutfitItem[] = [
  // === ERKAKLAR — RASMIY (4) ===
  {
    id: 'men_navy',
    gender: 'men',
    style: 'formal',
    src: '/assets/outfits/men_navy.webp',
    aspect: 0.818,
    defaultScale: 1.05,
    defaultY: 0.61,
    geometry: {
      topCollarY: 0.079,
      shoulderY: 0.257,
      centerFirstOpaque: 0.211,
      collarGapRatio: 0.241,
      bodyWidthRatio: 0.782,
      shoulderScaleFactor: 2.86,
      chinDropFactor: 0.03,
    },
  },
  {
    id: 'men_gray',
    gender: 'men',
    style: 'formal',
    src: '/assets/outfits/men_gray.webp',
    aspect: 0.827,
    defaultScale: 1.05,
    defaultY: 0.61,
    geometry: {
      topCollarY: 0.081,
      shoulderY: 0.248,
      centerFirstOpaque: 0.211,
      collarGapRatio: 0.238,
      bodyWidthRatio: 0.781,
      shoulderScaleFactor: 2.86,
      chinDropFactor: 0.03,
    },
  },
  {
    id: 'men_midnight_tie',
    gender: 'men',
    style: 'formal',
    src: '/assets/outfits/men_midnight_tie.webp',
    aspect: 0.815,
    defaultScale: 1.04,
    defaultY: 0.60,
    geometry: {
      topCollarY: 0.012,
      shoulderY: 0.201,
      centerFirstOpaque: 0.138,
      collarGapRatio: 0.231,
      bodyWidthRatio: 0.781,
      shoulderScaleFactor: 2.86,
      chinDropFactor: 0.03,
    },
  },
  {
    id: 'men_black_suit',
    gender: 'men',
    style: 'formal',
    src: '/assets/outfits/men_black_suit.webp',
    aspect: 0.797,
    defaultScale: 1.04,
    defaultY: 0.60,
    geometry: {
      topCollarY: 0.007,
      shoulderY: 0.188,
      centerFirstOpaque: 0.110,
      collarGapRatio: 0.233,
      bodyWidthRatio: 0.785,
      shoulderScaleFactor: 2.86,
      chinDropFactor: 0.03,
    },
  },
  // === ERKAKLAR — NORASMIY (4) ===
  {
    id: 'men_slate',
    gender: 'men',
    style: 'casual',
    src: '/assets/outfits/men_slate.webp',
    aspect: 0.777,
    defaultScale: 1.04,
    defaultY: 0.61,
    geometry: {
      topCollarY: 0.066,
      shoulderY: 0.248,
      centerFirstOpaque: 0.246,
      collarGapRatio: 0.238,
      bodyWidthRatio: 0.782,
      shoulderScaleFactor: 2.88,
      chinDropFactor: 0.02,
    },
  },
  {
    id: 'men_polo_navy',
    gender: 'men',
    style: 'casual',
    src: '/assets/outfits/men_polo_navy.webp',
    aspect: 0.731,
    defaultScale: 1.04,
    defaultY: 0.62,
    geometry: {
      topCollarY: 0.010,
      shoulderY: 0.244,
      centerFirstOpaque: 0.335,
      collarGapRatio: 0.239,
      bodyWidthRatio: 0.781,
      shoulderScaleFactor: 2.88,
      chinDropFactor: 0.02,
    },
  },
  {
    id: 'men_oxford_sky',
    gender: 'men',
    style: 'casual',
    src: '/assets/outfits/men_oxford_sky.webp',
    aspect: 0.639,
    defaultScale: 1.04,
    defaultY: 0.62,
    geometry: {
      topCollarY: 0.000,
      shoulderY: 0.237,
      centerFirstOpaque: 0.263,
      collarGapRatio: 0.242,
      bodyWidthRatio: 0.781,
      shoulderScaleFactor: 2.86,
      chinDropFactor: 0.03,
    },
  },
  {
    id: 'men_sweater_charcoal',
    gender: 'men',
    style: 'casual',
    src: '/assets/outfits/men_sweater_charcoal.webp',
    aspect: 0.731,
    defaultScale: 1.02,
    defaultY: 0.64,
    geometry: {
      topCollarY: 0.010,
      shoulderY: 0.188,
      centerFirstOpaque: 0.142,
      collarGapRatio: 0.265,
      bodyWidthRatio: 0.782,
      shoulderScaleFactor: 2.82,
      chinDropFactor: 0.05,
    },
  },
  // === AYOLLAR — RASMIY (4) ===
  {
    id: 'women_royal_navy',
    gender: 'women',
    style: 'formal',
    src: '/assets/outfits/women_royal_navy.webp',
    aspect: 0.865,
    defaultScale: 1.02,
    defaultY: 0.60,
    geometry: {
      topCollarY: 0.025,
      shoulderY: 0.157,
      centerFirstOpaque: 0.559,
      collarGapRatio: 0.294,
      bodyWidthRatio: 0.785,
      shoulderScaleFactor: 2.66,
      chinDropFactor: 0.04,
    },
  },
  {
    id: 'women_emerald_blazer',
    gender: 'women',
    style: 'formal',
    src: '/assets/outfits/women_emerald_blazer.webp',
    aspect: 0.771,
    defaultScale: 1.02,
    defaultY: 0.60,
    geometry: {
      topCollarY: 0.000,
      shoulderY: 0.177,
      centerFirstOpaque: 0.220,
      collarGapRatio: 0.264,
      bodyWidthRatio: 0.788,
      shoulderScaleFactor: 2.66,
      chinDropFactor: 0.04,
    },
  },
  {
    id: 'women_burgundy',
    gender: 'women',
    style: 'formal',
    src: '/assets/outfits/women_burgundy.webp',
    aspect: 0.710,
    defaultScale: 1.02,
    defaultY: 0.61,
    geometry: {
      topCollarY: 0.035,
      shoulderY: 0.205,
      centerFirstOpaque: 0.308,
      collarGapRatio: 0.244,
      bodyWidthRatio: 0.790,
      shoulderScaleFactor: 2.66,
      chinDropFactor: 0.04,
    },
  },
  {
    id: 'women_charcoal_suit',
    gender: 'women',
    style: 'formal',
    src: '/assets/outfits/women_charcoal_suit.webp',
    aspect: 0.805,
    defaultScale: 1.02,
    defaultY: 0.60,
    geometry: {
      topCollarY: 0.036,
      shoulderY: 0.210,
      centerFirstOpaque: 0.580,
      collarGapRatio: 0.231,
      bodyWidthRatio: 0.793,
      shoulderScaleFactor: 2.66,
      chinDropFactor: 0.04,
    },
  },
  // === AYOLLAR — NORASMIY (4) ===
  {
    id: 'women_beige',
    gender: 'women',
    style: 'casual',
    src: '/assets/outfits/women_beige.webp',
    aspect: 0.738,
    defaultScale: 1.02,
    defaultY: 0.60,
    geometry: {
      topCollarY: 0.036,
      shoulderY: 0.235,
      centerFirstOpaque: 0.281,
      collarGapRatio: 0.226,
      bodyWidthRatio: 0.791,
      shoulderScaleFactor: 2.66,
      chinDropFactor: 0.04,
    },
  },
  {
    id: 'women_knit_cream',
    gender: 'women',
    style: 'casual',
    src: '/assets/outfits/women_knit_cream.webp',
    aspect: 0.637,
    defaultScale: 1.02,
    defaultY: 0.64,
    geometry: {
      topCollarY: 0.009,
      shoulderY: 0.176,
      centerFirstOpaque: 0.182,
      collarGapRatio: 0.320,
      bodyWidthRatio: 0.786,
      shoulderScaleFactor: 2.62,
      chinDropFactor: 0.06,
    },
  },
  {
    id: 'women_denim_jacket',
    gender: 'women',
    style: 'casual',
    src: '/assets/outfits/women_denim_jacket.webp',
    aspect: 0.710,
    defaultScale: 1.03,
    defaultY: 0.61,
    geometry: {
      topCollarY: 0.006,
      shoulderY: 0.225,
      centerFirstOpaque: 0.278,
      collarGapRatio: 0.294,
      bodyWidthRatio: 0.783,
      shoulderScaleFactor: 2.68,
      chinDropFactor: 0.04,
    },
  },
  {
    id: 'women_olive_cardigan',
    gender: 'women',
    style: 'casual',
    src: '/assets/outfits/women_olive_cardigan.webp',
    aspect: 0.807,
    defaultScale: 1.02,
    defaultY: 0.63,
    geometry: {
      topCollarY: 0.005,
      shoulderY: 0.110,
      centerFirstOpaque: 0.344,
      collarGapRatio: 0.372,
      bodyWidthRatio: 0.785,
      shoulderScaleFactor: 2.64,
      chinDropFactor: 0.05,
    },
  },
];

const BRUSH_GRID_MAX = 220;

function createDocumentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return `photo_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load error'));
    img.src = src;
  });
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 155;
}

function shiftHexBrightness(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + delta);
  return `rgb(${r}, ${g}, ${b})`;
}

export function PhotoStudioModal({
  isOpen,
  ownerId,
  onClose,
  onSave,
  onStudioExport,
}: PhotoStudioModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetPreviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cutoutCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const gradedCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const brushMaskRef = useRef<{ w: number; h: number; data: Int8Array } | null>(null);
  const brushHistoryRef = useRef<Int8Array[]>([]);
  const analysisRunRef = useRef(0);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    mode: 'photo' | 'outfit' | 'brush';
    lastBrushX: number;
    lastBrushY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    mode: 'photo',
    lastBrushX: -1,
    lastBrushY: -1,
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('size');
  const [presetKey, setPresetKey] = useState<PresetKey>('p3x4');
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  // On-device AI tahlil holati
  const [analyzing, setAnalyzing] = useState(false);
  const [detectedFace, setDetectedFace] = useState<DetectedFace | null>(null);
  const [personMask, setPersonMask] = useState<PersonMaskData | null>(null);
  const [lightingStats, setLightingStats] = useState<LightingStats | null>(null);

  // Transform controls
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [fineTilt, setFineTilt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [compareOriginal, setCompareOriginal] = useState(false);

  // Studio color grading controls
  const [colorLook, setColorLook] = useState<ColorLook>('original');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [warmth, setWarmth] = useState(0);
  const [shadows, setShadows] = useState(0);
  const [autoWB, setAutoWB] = useState(false);
  const [skinSmooth, setSkinSmooth] = useState(0);
  const [clarity, setClarity] = useState(0);
  const [vignette, setVignette] = useState(0);
  const [grayscale, setGrayscale] = useState(false);

  // Background controls
  const [bgId, setBgId] = useState<string>('original');
  const [customBgHex, setCustomBgHex] = useState('#E0F2FE');
  const [softBackdropLight, setSoftBackdropLight] = useState(true);
  const [maskThreshold, setMaskThreshold] = useState(0.5);
  const [maskFeather, setMaskFeather] = useState(0.2);
  const [edgeShift, setEdgeShift] = useState(0);
  const [bgTolerance, setBgTolerance] = useState(28);
  const [brushMode, setBrushMode] = useState<BrushMode>('move');
  const [brushSize, setBrushSize] = useState(12);
  const [brushVersion, setBrushVersion] = useState(0);
  const [brushUndoCount, setBrushUndoCount] = useState(0);

  // Outfit controls
  const [outfitGender, setOutfitGender] = useState<OutfitGender>('none');
  const [outfitStyle, setOutfitStyle] = useState<OutfitStyle>('formal');
  const [selectedOutfitId, setSelectedOutfitId] = useState<OutfitId | null>(null);
  const [outfitImg, setOutfitImg] = useState<HTMLImageElement | null>(null);
  const [outfitScale, setOutfitScale] = useState(1.04);
  const [outfitOffsetX, setOutfitOffsetX] = useState(0);
  const [outfitOffsetY, setOutfitOffsetY] = useState(0.6);
  const [autoMatchLight, setAutoMatchLight] = useState(true);
  const [dragMode, setDragMode] = useState<'photo' | 'outfit'>('photo');

  // Save & print controls
  const [sheetFormat, setSheetFormat] = useState<SheetFormat>('10x15');
  const [sheetCount, setSheetCount] = useState<SheetCount>(6);
  const [showSheetGuides, setShowSheetGuides] = useState(true);
  const [jpgQuality, setJpgQuality] = useState(88);
  const [targetMaxKb, setTargetMaxKb] = useState<TargetMaxKb>(0);
  const [docTitle, setDocTitle] = useState('');
  const [docDate, setDocDate] = useState('');
  const [docNote, setDocNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimatedBytes, setEstimatedBytes] = useState(0);

  const preset = useMemo(
    () => SIZE_PRESETS.find((p) => p.key === presetKey) ?? SIZE_PRESETS[0],
    [presetKey]
  );
  const isTransparentBg = bgId === 'transparent';
  const activeBgHex = useMemo<string | null>(() => {
    if (bgId === 'custom') return customBgHex;
    if (bgId === 'transparent') return null;
    return BG_PRESETS.find((b) => b.id === bgId)?.hex ?? null;
  }, [bgId, customBgHex]);
  const hasBgRemoval = activeBgHex !== null || isTransparentBg;
  const activeOutfit = useMemo(
    () => (selectedOutfitId ? OUTFITS.find((o) => o.id === selectedOutfitId) ?? null : null),
    [selectedOutfitId]
  );

  const quality = useMemo(
    () =>
      photoImg
        ? evaluatePhotoQuality(
            detectedFace,
            lightingStats,
            fineTilt,
            hasBgRemoval,
            workCanvasRef.current?.width ?? photoImg.naturalWidth,
            workCanvasRef.current?.height ?? photoImg.naturalHeight,
            zoom,
            presetKey
          )
        : null,
    [photoImg, detectedFace, lightingStats, fineTilt, hasBgRemoval, zoom, presetKey]
  );

  // Unmount paytida object URL tozalash
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Modal ochilganda formani boshlang'ich holatga keltirish
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('size');
    setPresetKey('p3x4');
    setDocTitle(t.studioDefaultTitle('3×4'));
    setDocDate('');
    setDocNote('');
    setError(null);
    setSaving(false);
    setSharing(false);
    setCompareOriginal(false);
    setBrushMode('move');
    setCameraOpen(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Klaviatura: Escape yopish (kamera ochiq bo'lmaganda) va Ctrl/Cmd+Z cho'tkani qaytarish
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cameraOpen) {
        e.preventDefault();
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && brushUndoCount > 0) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        const bm = brushMaskRef.current;
        const prev = brushHistoryRef.current.pop();
        if (bm && prev) {
          bm.data.set(prev);
          setBrushUndoCount(brushHistoryRef.current.length);
          setBrushVersion((v) => v + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, cameraOpen, brushUndoCount, onClose]);

  // Tanlangan kiyim shablonini yuklash
  useEffect(() => {
    if (!activeOutfit) {
      setOutfitImg(null);
      setDragMode('photo');
      return;
    }
    let cancelled = false;
    void loadImage(activeOutfit.src)
      .then((img) => {
        if (!cancelled) setOutfitImg(img);
      })
      .catch(() => {
        if (!cancelled) setOutfitImg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeOutfit]);

  const applyColorLook = (look: ColorLook) => {
    setColorLook(look);
    if (look === 'original') {
      setBrightness(100);
      setContrast(100);
      setSaturation(100);
      setWarmth(0);
      setShadows(0);
      setAutoWB(false);
      setSkinSmooth(0);
      setClarity(0);
      setVignette(0);
      setGrayscale(false);
    } else if (look === 'studio') {
      setBrightness(105);
      setContrast(106);
      setSaturation(104);
      setWarmth(2);
      setShadows(16);
      setAutoWB(true);
      setSkinSmooth(34);
      setClarity(26);
      setVignette(10);
      setGrayscale(false);
    } else if (look === 'bright') {
      setBrightness(112);
      setContrast(104);
      setSaturation(106);
      setWarmth(3);
      setShadows(24);
      setAutoWB(true);
      setSkinSmooth(22);
      setClarity(15);
      setVignette(0);
      setGrayscale(false);
    } else if (look === 'crisp') {
      setBrightness(102);
      setContrast(112);
      setSaturation(108);
      setWarmth(0);
      setShadows(10);
      setAutoWB(false);
      setSkinSmooth(0);
      setClarity(48);
      setVignette(10);
      setGrayscale(false);
    } else if (look === 'bw') {
      setBrightness(104);
      setContrast(114);
      setSaturation(100);
      setWarmth(0);
      setShadows(14);
      setAutoWB(false);
      setSkinSmooth(18);
      setClarity(28);
      setVignette(18);
      setGrayscale(true);
    }
  };

  const handleAutoStudioFix = () => {
    const avgLuma = lightingStats?.avgLuma ?? 145;
    setColorLook('studio');
    setAutoWB(true);
    setShadows(avgLuma < 118 ? 32 : avgLuma < 145 ? 20 : 12);
    setBrightness(avgLuma < 110 ? 110 : avgLuma > 185 ? 97 : 104);
    setContrast(106);
    setSaturation(104);
    setWarmth(2);
    setSkinSmooth(28);
    setClarity(24);
    setVignette(0);
    setGrayscale(false);
  };

  const applyAutoOutfitPlacement = (
    face: DetectedFace | null,
    workW: number,
    workH: number,
    targetPreset: SizePreset,
    z: number,
    ox: number,
    oy: number,
    outfit: OutfitItem | null,
    loadedOutfitImg: HTMLImageElement | null,
    isFlipped: boolean
  ) => {
    if (!outfit) return;
    if (!face) {
      setOutfitScale(outfit.defaultScale);
      setOutfitOffsetX(0);
      setOutfitOffsetY(outfit.defaultY);
      return;
    }
    const aspect =
      loadedOutfitImg && loadedOutfitImg.naturalWidth > 0
        ? loadedOutfitImg.naturalHeight / loadedOutfitImg.naturalWidth
        : outfit.aspect;
    const faceForFit: DetectedFace = isFlipped
      ? {
          ...face,
          centerX: 1 - face.centerX,
          eyeCenterX: 1 - face.eyeCenterX,
          rollDeg: -face.rollDeg,
        }
      : face;
    const fit = computeAutoOutfitFit(
      faceForFit,
      workW,
      workH,
      targetPreset.width,
      targetPreset.height,
      z,
      ox,
      oy,
      aspect,
      outfit.geometry
    );
    setOutfitScale(fit.scale);
    setOutfitOffsetX(fit.outfitOffsetX);
    setOutfitOffsetY(fit.outfitOffsetY);
  };

  const runOnDeviceAnalysis = async (
    img: HTMLImageElement,
    rotDeg: number,
    targetPreset: SizePreset,
    currentOutfit: OutfitItem | null,
    loadedOutfitImg: HTMLImageElement | null,
    isFlipped: boolean
  ) => {
    const runId = ++analysisRunRef.current;
    setAnalyzing(true);

    const workCanvas = buildWorkingCanvas(img, rotDeg, 1280);
    workCanvasRef.current = workCanvas;
    cutoutCacheRef.current = null;
    gradedCacheRef.current = null;

    const bScale = Math.min(1, BRUSH_GRID_MAX / Math.max(workCanvas.width, workCanvas.height));
    const bw = Math.max(1, Math.round(workCanvas.width * bScale));
    const bh = Math.max(1, Math.round(workCanvas.height * bScale));
    brushMaskRef.current = { w: bw, h: bh, data: new Int8Array(bw * bh) };
    brushHistoryRef.current = [];
    setBrushUndoCount(0);
    setBrushVersion((v) => v + 1);

    try {
      const [maskResult, faceResult] = await Promise.all([
        segmentPersonMask(workCanvas),
        detectFaceGeometry(workCanvas),
      ]);
      if (runId !== analysisRunRef.current) return;

      setPersonMask(maskResult);
      setDetectedFace(faceResult);
      setLightingStats(computeLightingStats(workCanvas, faceResult));

      if (faceResult) {
        const faceForFrame: DetectedFace = isFlipped
          ? {
              ...faceResult,
              centerX: 1 - faceResult.centerX,
              eyeCenterX: 1 - faceResult.eyeCenterX,
              rollDeg: -faceResult.rollDeg,
            }
          : faceResult;
        const framed = computeAutoFrame(
          faceForFrame,
          workCanvas.width,
          workCanvas.height,
          targetPreset.width,
          targetPreset.height,
          targetPreset.key
        );
        setZoom(framed.zoom);
        setOffsetX(framed.offsetX);
        setOffsetY(framed.offsetY);
        setFineTilt(framed.fineTilt);

        if (currentOutfit) {
          applyAutoOutfitPlacement(
            faceResult,
            workCanvas.width,
            workCanvas.height,
            targetPreset,
            framed.zoom,
            framed.offsetX,
            framed.offsetY,
            currentOutfit,
            loadedOutfitImg,
            isFlipped
          );
        }
      } else {
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
        setFineTilt(0);
      }
    } finally {
      if (runId === analysisRunRef.current) {
        setAnalyzing(false);
      }
    }
  };

  const handleSelectPreset = (next: SizePreset) => {
    setPresetKey(next.key);
    if (!docTitle.trim() || SIZE_PRESETS.some((p) => docTitle === t.studioDefaultTitle(p.label))) {
      setDocTitle(t.studioDefaultTitle(next.label));
    }
    const wc = workCanvasRef.current;
    if (detectedFace && wc) {
      const faceForFrame: DetectedFace = flipped
        ? {
            ...detectedFace,
            centerX: 1 - detectedFace.centerX,
            eyeCenterX: 1 - detectedFace.eyeCenterX,
            rollDeg: -detectedFace.rollDeg,
          }
        : detectedFace;
      const framed = computeAutoFrame(
        faceForFrame,
        wc.width,
        wc.height,
        next.width,
        next.height,
        next.key
      );
      setZoom(framed.zoom);
      setOffsetX(framed.offsetX);
      setOffsetY(framed.offsetY);
      setFineTilt(framed.fineTilt);
      if (activeOutfit) {
        applyAutoOutfitPlacement(
          detectedFace,
          wc.width,
          wc.height,
          next,
          framed.zoom,
          framed.offsetX,
          framed.offsetY,
          activeOutfit,
          outfitImg,
          flipped
        );
      }
    }
  };

  const handleAutoFitNow = () => {
    const wc = workCanvasRef.current;
    if (!photoImg || !wc) return;
    if (!detectedFace) {
      void runOnDeviceAnalysis(photoImg, rotation, preset, activeOutfit, outfitImg, flipped);
      return;
    }
    const faceForFrame: DetectedFace = flipped
      ? {
          ...detectedFace,
          centerX: 1 - detectedFace.centerX,
          eyeCenterX: 1 - detectedFace.eyeCenterX,
          rollDeg: -detectedFace.rollDeg,
        }
      : detectedFace;
    const framed = computeAutoFrame(
      faceForFrame,
      wc.width,
      wc.height,
      preset.width,
      preset.height,
      preset.key
    );
    setZoom(framed.zoom);
    setOffsetX(framed.offsetX);
    setOffsetY(framed.offsetY);
    setFineTilt(framed.fineTilt);
    if (activeOutfit) {
      applyAutoOutfitPlacement(
        detectedFace,
        wc.width,
        wc.height,
        preset,
        framed.zoom,
        framed.offsetX,
        framed.offsetY,
        activeOutfit,
        outfitImg,
        flipped
      );
    }
  };

  const handleToggleFlip = () => {
    const nextFlipped = !flipped;
    setFlipped(nextFlipped);
    setOffsetX((x) => -x);
    setFineTilt((deg) => -deg);
    setOutfitOffsetX((x) => -x);
  };

  const renderToCanvas = (
    canvas: HTMLCanvasElement,
    outW: number,
    outH: number,
    includeGuide: boolean,
    forceOriginal = false,
    preserveAlpha = false
  ) => {
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Orqa fon (oddiy, shaffof PNG yoki yumshoq studiya yorug'ligi gradienti)
    if (!forceOriginal && isTransparentBg) {
      if (preserveAlpha) {
        ctx.clearRect(0, 0, outW, outH);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);
      }
    } else if (forceOriginal || !activeBgHex) {
      ctx.fillStyle = '#F1F5FF';
      ctx.fillRect(0, 0, outW, outH);
    } else if (softBackdropLight) {
      const grad = ctx.createRadialGradient(
        outW * 0.5,
        outH * 0.36,
        outW * 0.08,
        outW * 0.5,
        outH * 0.5,
        Math.max(outW, outH) * 0.78
      );
      const lightCenter = isLightHex(activeBgHex)
        ? shiftHexBrightness(activeBgHex, 14)
        : shiftHexBrightness(activeBgHex, 28);
      const edgeDark = isLightHex(activeBgHex)
        ? shiftHexBrightness(activeBgHex, -16)
        : shiftHexBrightness(activeBgHex, -30);
      grad.addColorStop(0, lightCenter);
      grad.addColorStop(0.55, activeBgHex);
      grad.addColorStop(1, edgeDark);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.fillStyle = activeBgHex;
      ctx.fillRect(0, 0, outW, outH);
    }

    // 2. Foydalanuvchi rasmi (avval fon kesish, keyin rang/soya/teri/tiniqlik grading)
    if (photoImg) {
      const workCanvas = workCanvasRef.current;
      let drawSource: HTMLImageElement | HTMLCanvasElement = workCanvas ?? photoImg;
      const useBgRemoval = !forceOriginal && hasBgRemoval && workCanvas !== null;
      let baseKey = `raw_${photoSrc ?? ''}_${rotation}`;

      if (useBgRemoval && workCanvas) {
        const bm = brushMaskRef.current;
        baseKey = personMask
          ? `ai_${photoSrc ?? ''}_${rotation}_${maskThreshold}_${maskFeather}_${edgeShift}_${brushVersion}`
          : `ff_${photoSrc ?? ''}_${rotation}_${bgTolerance}_${brushVersion}`;

        if (!cutoutCacheRef.current || cutoutCacheRef.current.key !== baseKey) {
          const cutout = personMask
            ? composeCutoutCanvas(workCanvas, personMask, {
                threshold: maskThreshold,
                feather: maskFeather,
                edgeShift,
                brushMask: bm?.data ?? null,
                brushW: bm?.w ?? 0,
                brushH: bm?.h ?? 0,
              })
            : createFloodFillCutout(
                workCanvas,
                bgTolerance,
                bm?.data ?? null,
                bm?.w ?? 0,
                bm?.h ?? 0
              );
          cutoutCacheRef.current = { key: baseKey, canvas: cutout };
        }
        drawSource = cutoutCacheRef.current.canvas;
      }

      if (!forceOriginal && drawSource instanceof HTMLCanvasElement) {
        const faceKey = detectedFace
          ? `${detectedFace.eyeCenterX.toFixed(2)}_${detectedFace.chinY.toFixed(2)}`
          : 'nf';
        const gradeKey = `${baseKey}_${autoWB ? 1 : 0}_${warmth}_${shadows}_${skinSmooth}_${clarity}_${grayscale ? 1 : 0}_${faceKey}`;
        if (autoWB || warmth !== 0 || shadows > 0 || skinSmooth > 0 || clarity > 0 || grayscale) {
          if (!gradedCacheRef.current || gradedCacheRef.current.key !== gradeKey) {
            const graded = applyPortraitGradingCanvas(drawSource, {
              autoWhiteBalance: autoWB,
              warmth,
              shadows,
              skinSmooth,
              clarity,
              grayscale,
              face: detectedFace,
            });
            gradedCacheRef.current = { key: gradeKey, canvas: graded };
          }
          drawSource = gradedCacheRef.current.canvas;
        }
      }

      const srcW =
        drawSource instanceof HTMLCanvasElement
          ? drawSource.width
          : drawSource.naturalWidth;
      const srcH =
        drawSource instanceof HTMLCanvasElement
          ? drawSource.height
          : drawSource.naturalHeight;

      const coverScale = Math.max(outW / srcW, outH / srcH);
      const finalScale = coverScale * (forceOriginal ? 1 : zoom);
      const drawW = srcW * finalScale;
      const drawH = srcH * finalScale;

      ctx.save();
      if (!forceOriginal) {
        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${grayscale ? 100 : saturation}%)`;
        ctx.translate(outW / 2 + offsetX * outW, outH / 2 + offsetY * outH);
        if (fineTilt !== 0) {
          ctx.rotate((fineTilt * Math.PI) / 180);
        }
        if (flipped) {
          ctx.scale(-1, 1);
        }
      } else {
        ctx.translate(outW / 2, outH / 2);
      }

      ctx.drawImage(drawSource, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // 3. Tanlangan kiyim shabloni (soya + yorug'lik uyg'unligi bilan)
    if (!forceOriginal && photoImg && outfitImg && activeOutfit) {
      const targetW = outW * outfitScale;
      const aspect = outfitImg.naturalHeight / Math.max(1, outfitImg.naturalWidth);
      const targetH = targetW * aspect;
      const dx = (outW - targetW) / 2 + outfitOffsetX * outW;
      const dy = outH * outfitOffsetY;

      ctx.save();
      const neckCX = outW / 2 + outfitOffsetX * outW;
      const neckCY = dy + activeOutfit.geometry.topCollarY * targetH + targetH * 0.08;
      const shadowR = targetW * Math.max(0.11, activeOutfit.geometry.collarGapRatio * 0.65);
      const grad = ctx.createRadialGradient(neckCX, neckCY, shadowR * 0.15, neckCX, neckCY, shadowR);
      grad.addColorStop(0, 'rgba(30, 41, 59, 0.24)');
      grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(neckCX, neckCY, shadowR, shadowR * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      const parts: string[] = [];
      if (autoMatchLight && lightingStats) {
        const effBright = Math.max(85, Math.min(122, lightingStats.outfitBrightness + (brightness - 100) * 0.35));
        parts.push(`brightness(${Math.round(effBright)}%)`);
        parts.push(`contrast(${lightingStats.outfitContrast}%)`);
      }
      if (grayscale) parts.push('grayscale(100%)');
      if (parts.length > 0) ctx.filter = parts.join(' ');
      ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
      ctx.shadowBlur = Math.round(outW * 0.016);
      ctx.shadowOffsetY = Math.round(outH * 0.004);
      ctx.drawImage(outfitImg, dx, dy, targetW, targetH);
      ctx.restore();
    }

    // 3.5. Studiya vinetkasi (yuzga e'tibor berish uchun chetlarni yumshoq qoraytirish)
    if (!forceOriginal && photoImg && vignette > 0) {
      ctx.save();
      const vStrength = Math.min(0.6, vignette / 100);
      const vGrad = ctx.createRadialGradient(
        outW * 0.5,
        outH * 0.42,
        Math.min(outW, outH) * 0.28,
        outW * 0.5,
        outH * 0.5,
        Math.max(outW, outH) * 0.78
      );
      vGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      vGrad.addColorStop(1, `rgba(15, 23, 42, ${vStrength.toFixed(3)})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, outW, outH);
      ctx.restore();
    }

    // 4. Yuz chizig'i yo'riqnomasi (faqat preview'da)
    if (!forceOriginal && includeGuide && showGuide && photoImg) {
      ctx.save();
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.66)';
      ctx.lineWidth = Math.max(2, outW * 0.0045);
      ctx.setLineDash([Math.round(outW * 0.022), Math.round(outW * 0.016)]);
      const cx = outW / 2;
      const cy = presetKey === 'p9x16' ? outH * 0.36 : outH * 0.4;
      const rx = outW * 0.255;
      const ry = outW * 0.335;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.36)';
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.15, cy + ry * 0.05);
      ctx.lineTo(cx + rx * 1.15, cy + ry * 0.05);
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!isOpen || !previewCanvasRef.current) return;
    const previewMax = 640;
    const scale = Math.min(1, previewMax / Math.max(preset.width, preset.height));
    const pw = Math.round(preset.width * scale);
    const ph = Math.round(preset.height * scale);
    renderToCanvas(previewCanvasRef.current, pw, ph, true, compareOriginal, isTransparentBg);

    if (photoImg) {
      const qFactor = 0.045 + (jpgQuality / 100) * 0.145;
      const rawEst = Math.round(preset.width * preset.height * qFactor);
      setEstimatedBytes(targetMaxKb > 0 ? Math.min(rawEst, targetMaxKb * 1024) : rawEst);
    } else {
      setEstimatedBytes(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    preset,
    photoImg,
    photoSrc,
    personMask,
    detectedFace,
    lightingStats,
    zoom,
    offsetX,
    offsetY,
    rotation,
    fineTilt,
    flipped,
    brightness,
    contrast,
    saturation,
    warmth,
    shadows,
    autoWB,
    skinSmooth,
    clarity,
    vignette,
    grayscale,
    showGuide,
    compareOriginal,
    activeBgHex,
    isTransparentBg,
    softBackdropLight,
    maskThreshold,
    maskFeather,
    edgeShift,
    bgTolerance,
    brushVersion,
    outfitImg,
    activeOutfit,
    outfitScale,
    outfitOffsetX,
    outfitOffsetY,
    autoMatchLight,
    jpgQuality,
    targetMaxKb,
  ]);

  // Saqlash bo'limida JPG hajmini haqiqiy kodlash + bosma varaq jonli ko'rinishini chizish
  useEffect(() => {
    if (!isOpen || !photoImg || activeTab !== 'save') return;
    const timer = window.setTimeout(() => {
      const { sizeBytes } = buildExportJpeg(true);
      setEstimatedBytes(sizeBytes);

      const sheetCanvas = sheetPreviewCanvasRef.current;
      if (sheetCanvas) {
        const previewScale = sheetFormat === '10x15' ? 0.2 : 0.12;
        renderPrintSheetCanvas(sheetFormat, sheetCount, sheetCanvas, previewScale);
      }
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    activeTab,
    photoImg,
    preset,
    jpgQuality,
    targetMaxKb,
    sheetFormat,
    sheetCount,
    showSheetGuides,
    zoom,
    offsetX,
    offsetY,
    fineTilt,
    flipped,
    brightness,
    contrast,
    saturation,
    warmth,
    shadows,
    autoWB,
    skinSmooth,
    clarity,
    vignette,
    grayscale,
    activeBgHex,
    isTransparentBg,
    softBackdropLight,
    edgeShift,
    brushVersion,
    outfitImg,
    outfitScale,
    outfitOffsetX,
    outfitOffsetY,
  ]);

  if (!isOpen) return null;

  const handleUpload = async (file: File) => {
    setError(null);
    setLoadingPhoto(true);
    try {
      const nextUrl = URL.createObjectURL(file);
      const img = await loadImage(nextUrl);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      objectUrlRef.current = nextUrl;
      cutoutCacheRef.current = null;
      gradedCacheRef.current = null;
      setPhotoSrc(nextUrl);
      setPhotoImg(img);
      setRotation(0);
      setFlipped(false);
      setCompareOriginal(false);
      setBrushMode('move');
      void runOnDeviceAnalysis(img, 0, preset, activeOutfit, outfitImg, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errProcessImage);
    } finally {
      setLoadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRotate = () => {
    if (!photoImg) return;
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    void runOnDeviceAnalysis(photoImg, nextRot, preset, activeOutfit, outfitImg, flipped);
  };

  const handleSelectOutfit = (item: OutfitItem | null) => {
    if (!item) {
      setSelectedOutfitId(null);
      setDragMode('photo');
      return;
    }
    setSelectedOutfitId(item.id);
    setDragMode('outfit');
    setBrushMode('move');
    const wc = workCanvasRef.current;
    if (detectedFace && wc) {
      applyAutoOutfitPlacement(
        detectedFace,
        wc.width,
        wc.height,
        preset,
        zoom,
        offsetX,
        offsetY,
        item,
        null,
        flipped
      );
    } else {
      setOutfitScale(item.defaultScale);
      setOutfitOffsetX(0);
      setOutfitOffsetY(item.defaultY);
    }
  };

  const handleUndoBrush = () => {
    const bm = brushMaskRef.current;
    const prev = brushHistoryRef.current.pop();
    if (!bm || !prev) return;
    bm.data.set(prev);
    setBrushUndoCount(brushHistoryRef.current.length);
    setBrushVersion((v) => v + 1);
  };

  const handleClearBrush = () => {
    const bm = brushMaskRef.current;
    if (!bm) return;
    bm.data.fill(0);
    brushHistoryRef.current = [];
    setBrushUndoCount(0);
    setBrushVersion((v) => v + 1);
  };

  const handleReset = () => {
    applyColorLook('original');
    setBgId('original');
    setSoftBackdropLight(true);
    setMaskThreshold(0.5);
    setMaskFeather(0.2);
    setEdgeShift(0);
    setBgTolerance(28);
    setShadows(0);
    setBrushMode('move');
    setCompareOriginal(false);
    setFlipped(false);
    setVignette(0);
    handleClearBrush();
    const wc = workCanvasRef.current;
    if (detectedFace && wc) {
      const framed = computeAutoFrame(
        detectedFace,
        wc.width,
        wc.height,
        preset.width,
        preset.height,
        preset.key
      );
      setZoom(framed.zoom);
      setOffsetX(framed.offsetX);
      setOffsetY(framed.offsetY);
      setFineTilt(framed.fineTilt);
      if (activeOutfit) {
        applyAutoOutfitPlacement(
          detectedFace,
          wc.width,
          wc.height,
          preset,
          framed.zoom,
          framed.offsetX,
          framed.offsetY,
          activeOutfit,
          outfitImg,
          false
        );
      }
    } else {
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setFineTilt(0);
      if (activeOutfit) {
        setOutfitScale(activeOutfit.defaultScale);
        setOutfitOffsetX(0);
        setOutfitOffsetY(activeOutfit.defaultY);
      }
    }
  };

  const paintBrushAtClientPoint = (
    clientX: number,
    clientY: number,
    isContinuation: boolean
  ) => {
    const canvas = previewCanvasRef.current;
    const wc = workCanvasRef.current;
    const bm = brushMaskRef.current;
    if (!canvas || !wc || !bm || (brushMode !== 'erase' && brushMode !== 'restore')) return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const outW = canvas.width;
    const outH = canvas.height;
    const px = ((clientX - rect.left) / rect.width) * outW;
    const py = ((clientY - rect.top) / rect.height) * outH;

    const cx = outW / 2 + offsetX * outW;
    const cy = outH / 2 + offsetY * outH;
    const dx = px - cx;
    const dy = py - cy;
    const rad = (-fineTilt * Math.PI) / 180;
    let rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
    if (flipped) rx = -rx;

    const coverScale = Math.max(outW / wc.width, outH / wc.height);
    const finalScale = coverScale * zoom;
    const drawW = wc.width * finalScale;
    const drawH = wc.height * finalScale;

    const bx = (rx / drawW + 0.5) * bm.w;
    const by = (ry / drawH + 0.5) * bm.h;

    const value = brushMode === 'restore' ? 1 : -1;
    const radius = Math.max(2, (brushSize / 100) * Math.min(bm.w, bm.h) * 0.42);
    const r2 = radius * radius;

    const stamp = (sx: number, sy: number) => {
      const minX = Math.max(0, Math.floor(sx - radius));
      const maxX = Math.min(bm.w - 1, Math.ceil(sx + radius));
      const minY = Math.max(0, Math.floor(sy - radius));
      const maxY = Math.min(bm.h - 1, Math.ceil(sy + radius));
      for (let y = minY; y <= maxY; y += 1) {
        const ddy = y - sy;
        for (let x = minX; x <= maxX; x += 1) {
          const ddx = x - sx;
          if (ddx * ddx + ddy * ddy <= r2) {
            bm.data[y * bm.w + x] = value;
          }
        }
      }
    };

    if (isContinuation && dragRef.current.lastBrushX >= 0) {
      const lx = dragRef.current.lastBrushX;
      const ly = dragRef.current.lastBrushY;
      const dist = Math.hypot(bx - lx, by - ly);
      const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius * 0.35)));
      for (let i = 0; i <= steps; i += 1) {
        const tVal = i / steps;
        stamp(lx + (bx - lx) * tVal, ly + (by - ly) * tVal);
      }
    } else {
      stamp(bx, by);
    }

    dragRef.current.lastBrushX = bx;
    dragRef.current.lastBrushY = by;
    setBrushVersion((v) => v + 1);
  };

  const canBrushNow =
    !compareOriginal && hasBgRemoval && (brushMode === 'erase' || brushMode === 'restore');

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!photoImg || compareOriginal) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (canBrushNow) {
      const bm = brushMaskRef.current;
      if (bm) {
        brushHistoryRef.current.push(new Int8Array(bm.data));
        if (brushHistoryRef.current.length > 15) {
          brushHistoryRef.current.shift();
        }
        setBrushUndoCount(brushHistoryRef.current.length);
      }
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: 0,
        origY: 0,
        mode: 'brush',
        lastBrushX: -1,
        lastBrushY: -1,
      };
      paintBrushAtClientPoint(e.clientX, e.clientY, false);
      return;
    }

    const mode = activeOutfit && dragMode === 'outfit' ? 'outfit' : 'photo';
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: mode === 'outfit' ? outfitOffsetX : offsetX,
      origY: mode === 'outfit' ? outfitOffsetY : offsetY,
      mode,
      lastBrushX: -1,
      lastBrushY: -1,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !previewCanvasRef.current) return;

    if (dragRef.current.mode === 'brush') {
      paintBrushAtClientPoint(e.clientX, e.clientY, true);
      return;
    }

    const rect = previewCanvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = (e.clientX - dragRef.current.startX) / rect.width;
    const dy = (e.clientY - dragRef.current.startY) / rect.height;

    if (dragRef.current.mode === 'outfit') {
      setOutfitOffsetX(Math.max(-0.45, Math.min(0.45, dragRef.current.origX + dx)));
      setOutfitOffsetY(Math.max(0.25, Math.min(0.92, dragRef.current.origY + dy)));
    } else {
      setOffsetX(Math.max(-0.8, Math.min(0.8, dragRef.current.origX + dx)));
      setOffsetY(Math.max(-0.8, Math.min(0.8, dragRef.current.origY + dy)));
    }
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
    dragRef.current.lastBrushX = -1;
    dragRef.current.lastBrushY = -1;
  };

  const measureDataUrlBytes = (url: string): number => {
    const base64 = url.slice(url.indexOf(',') + 1);
    return Math.max(1, Math.floor((base64.length * 3) / 4));
  };

  const buildExportJpeg = (respectUserQuality = false): { dataUrl: string; sizeBytes: number } => {
    const outCanvas = document.createElement('canvas');
    renderToCanvas(outCanvas, preset.width, preset.height, false, false, false);

    // Portal hajm chegarasi belgilangan bo'lsa binary search bilan eng tiniq sifatni topamiz
    if (respectUserQuality && targetMaxKb > 0) {
      const limitBytes = targetMaxKb * 1024;
      let lowQ = 0.35;
      let highQ = 0.95;
      let bestUrl = outCanvas.toDataURL('image/jpeg', lowQ);
      let bestBytes = measureDataUrlBytes(bestUrl);
      for (let i = 0; i < 7; i += 1) {
        const midQ = Number(((lowQ + highQ) / 2).toFixed(2));
        const candidateUrl = outCanvas.toDataURL('image/jpeg', midQ);
        const candidateBytes = measureDataUrlBytes(candidateUrl);
        if (candidateBytes <= limitBytes) {
          bestUrl = candidateUrl;
          bestBytes = candidateBytes;
          lowQ = midQ;
        } else {
          highQ = midQ;
        }
      }
      return { dataUrl: bestUrl, sizeBytes: bestBytes };
    }

    let qualityVal = Math.max(0.45, Math.min(0.95, jpgQuality / 100));
    let dataUrl = outCanvas.toDataURL('image/jpeg', qualityVal);
    if (!respectUserQuality) {
      while (dataUrl.length > 680000 && qualityVal > 0.45) {
        qualityVal = Number((qualityVal - 0.08).toFixed(2));
        dataUrl = outCanvas.toDataURL('image/jpeg', qualityVal);
      }
    }
    return { dataUrl, sizeBytes: measureDataUrlBytes(dataUrl) };
  };

  const getSheetLayout = (format: SheetFormat, count: SheetCount): { cols: number; rows: number } => {
    if (format === 'a4') {
      if (count === 12) return { cols: 3, rows: 4 };
      if (count === 16) return { cols: 4, rows: 4 };
      return { cols: 4, rows: 6 };
    }
    if (count === 4) return { cols: 2, rows: 2 };
    if (count === 6) return { cols: 3, rows: 2 };
    return { cols: 4, rows: 2 };
  };

  const renderPrintSheetCanvas = (
    format: SheetFormat,
    count: SheetCount,
    targetCanvas?: HTMLCanvasElement,
    scaleFactor = 1
  ): HTMLCanvasElement => {
    // 300 DPI: 10×15 sm = 1800×1200 px, A4 = 2480×3508 px
    const baseW = format === 'a4' ? 2480 : 1800;
    const baseH = format === 'a4' ? 3508 : 1200;
    const sheet = targetCanvas ?? document.createElement('canvas');
    sheet.width = Math.max(120, Math.round(baseW * scaleFactor));
    sheet.height = Math.max(120, Math.round(baseH * scaleFactor));
    const ctx = sheet.getContext('2d');
    if (!ctx) return sheet;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const { cols, rows } = getSheetLayout(format, count);
    const gap = Math.max(4, Math.round((count >= 8 ? 26 : 36) * scaleFactor));
    const maxCellW = Math.floor((sheet.width - gap * (cols + 1)) / cols);
    const maxCellH = Math.floor((sheet.height - gap * (rows + 1)) / rows);
    const cellH = Math.floor(maxCellW * (preset.height / preset.width));
    const finalH = Math.min(cellH, maxCellH);
    const finalW = Math.floor(finalH * (preset.width / preset.height));
    const totalW = finalW * cols + gap * (cols - 1);
    const totalH = finalH * rows + gap * (rows - 1);
    const startX = Math.floor((sheet.width - totalW) / 2);
    const startY = Math.floor((sheet.height - totalH) / 2);

    const srcW = scaleFactor < 0.5 ? Math.min(preset.width, 320) : preset.width;
    const srcH = Math.round(srcW * (preset.height / preset.width));
    const srcCanvas = document.createElement('canvas');
    renderToCanvas(srcCanvas, srcW, srcH, false, false, false);

    if (showSheetGuides) {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = Math.max(1, Math.round(2 * scaleFactor));
      const dash = Math.max(2, Math.round(8 * scaleFactor));
      ctx.setLineDash([dash, dash]);
    }

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = startX + c * (finalW + gap);
        const y = startY + r * (finalH + gap);
        ctx.drawImage(srcCanvas, x, y, finalW, finalH);
        if (showSheetGuides) {
          ctx.strokeRect(x, y, finalW, finalH);
        }
      }
    }
    return sheet;
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const safeBaseName = () =>
    (docTitle.trim() || `hujjat_${preset.label}`)
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 48);

  const handleDownloadSingleJpg = () => {
    if (!photoImg) {
      setError(t.studioNeedPhoto);
      return;
    }
    const { dataUrl } = buildExportJpeg(true);
    triggerDownload(dataUrl, `${safeBaseName()}.jpg`);
    trackEvent('photo_studio_download', {
      preset: preset.key,
      format: 'jpg',
      has_outfit: Boolean(activeOutfit),
      has_custom_bg: hasBgRemoval,
    });
    onStudioExport?.();
  };

  const handleDownloadSinglePng = () => {
    if (!photoImg) {
      setError(t.studioNeedPhoto);
      return;
    }
    const outCanvas = document.createElement('canvas');
    renderToCanvas(outCanvas, preset.width, preset.height, false, false, isTransparentBg);
    const pngUrl = outCanvas.toDataURL('image/png');
    triggerDownload(pngUrl, `${safeBaseName()}.png`);
    trackEvent('photo_studio_download', {
      preset: preset.key,
      format: 'png',
      has_outfit: Boolean(activeOutfit),
      has_custom_bg: hasBgRemoval,
    });
    onStudioExport?.();
  };

  const handleDownloadPrintSheet = () => {
    if (!photoImg) {
      setError(t.studioNeedPhoto);
      return;
    }
    const sheet = renderPrintSheetCanvas(sheetFormat, sheetCount);
    const sheetUrl = sheet.toDataURL('image/jpeg', 0.94);
    triggerDownload(sheetUrl, `hujjat_${sheetFormat}_${sheetCount}x.jpg`);
    trackEvent('photo_studio_sheet', {
      preset: preset.key,
      format: sheetFormat,
      count: sheetCount,
      has_outfit: Boolean(activeOutfit),
      has_custom_bg: hasBgRemoval,
    });
    onStudioExport?.();
  };

  const handleDownloadPdfSheet = async () => {
    if (!photoImg) {
      setError(t.studioNeedPhoto);
      return;
    }
    setSharing(true);
    try {
      const { jsPDF } = await import('jspdf');
      const sheet = renderPrintSheetCanvas(sheetFormat, sheetCount);
      const sheetUrl = sheet.toDataURL('image/jpeg', 0.94);
      const isA4 = sheetFormat === 'a4';
      const pdf = new jsPDF({
        orientation: isA4 ? 'portrait' : 'landscape',
        unit: 'mm',
        format: isA4 ? 'a4' : [150, 100],
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      pdf.addImage(sheetUrl, 'JPEG', 0, 0, pageW, pageH, undefined, 'FAST');
      pdf.save(`hujjat_${sheetFormat}_${sheetCount}x.pdf`);
      trackEvent('photo_studio_pdf_sheet', {
        preset: preset.key,
        format: sheetFormat,
        count: sheetCount,
      });
      onStudioExport?.();
    } catch {
      setError(t.errSaveFailed);
    } finally {
      setSharing(false);
    }
  };

  const handleSharePhoto = async () => {
    if (!photoImg) {
      setError(t.studioNeedPhoto);
      return;
    }
    setSharing(true);
    try {
      let dataUrl: string;
      let ext: 'png' | 'jpg';
      let mime: string;
      if (isTransparentBg) {
        const outCanvas = document.createElement('canvas');
        renderToCanvas(outCanvas, preset.width, preset.height, false, false, true);
        dataUrl = outCanvas.toDataURL('image/png');
        ext = 'png';
        mime = 'image/png';
      } else {
        dataUrl = buildExportJpeg(true).dataUrl;
        ext = 'jpg';
        mime = 'image/jpeg';
      }
      const filename = `${safeBaseName()}.${ext}`;
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], filename, { type: mime });
      if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: docTitle.trim() || t.photoStudioTitle,
        });
      } else {
        triggerDownload(dataUrl, filename);
      }
      onStudioExport?.();
    } catch {
      // Foydalanuvchi ulashish oynasini yopgan bo'lishi mumkin
    } finally {
      setSharing(false);
    }
  };

  const handleSaveToVault = async () => {
    if (!photoImg) {
      setError(t.studioNeedPhoto);
      return;
    }
    const cleanTitle = docTitle.trim() || t.studioDefaultTitle(preset.label);
    setSaving(true);
    setError(null);
    try {
      const { dataUrl, sizeBytes } = buildExportJpeg();
      const newDoc: DocumentItem = {
        id: createDocumentId(),
        ownerId,
        categoryId: 'photos',
        title: cleanTitle.slice(0, 120),
        date: docDate.trim() || undefined,
        note: docNote.trim() || undefined,
        imageDataUrl: dataUrl,
        imageWidth: preset.width,
        imageHeight: preset.height,
        sizeBytes,
        originalSizeBytes: sizeBytes,
        createdAt: new Date().toISOString(),
      };
      const result = await onSave(newDoc);
      if (!result.ok) {
        setError(result.errorMessage ?? t.errSaveFailed);
        return;
      }
      trackEvent('photo_studio_saved', {
        preset: preset.key,
        has_outfit: Boolean(activeOutfit),
        has_custom_bg: hasBgRemoval,
      });
      onStudioExport?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const filteredOutfits =
    outfitGender === 'none'
      ? []
      : OUTFITS.filter((o) => o.gender === outfitGender && o.style === outfitStyle);

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'size', label: t.studioTabSize, icon: Crop },
    { id: 'bg', label: t.studioTabBg, icon: Palette },
    { id: 'color', label: t.studioTabColor, icon: SlidersHorizontal },
    { id: 'outfit', label: t.studioTabOutfit, icon: Shirt },
    { id: 'save', label: t.studioTabSave, icon: Save },
  ];

  const colorLooks: { id: ColorLook; label: string }[] = [
    { id: 'original', label: t.studioLookOriginal },
    { id: 'studio', label: t.studioLookStudio },
    { id: 'bright', label: t.studioLookBright },
    { id: 'crisp', label: t.studioLookCrisp },
    { id: 'bw', label: t.studioLookBw },
  ];

  const hintText = canBrushNow
    ? t.studioBrushHint
    : activeOutfit && dragMode === 'outfit'
    ? t.studioOutfitHint
    : t.studioDragHint;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-50 flex items-end justify-center bg-[#1F2D47]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-vault-scale flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-3xl dark:border-[#3D477A] dark:bg-[#232954]">
        <div
          className="h-1.5 w-full bg-gradient-to-r from-[#2563EB] via-[#7C3AED] to-[#EC4899]"
          aria-hidden="true"
        />

        {/* Sarlavha */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5EBF3] px-4 py-3 sm:px-6 dark:border-[#3A4475]">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-[17px] font-bold tracking-[-0.015em] text-[#1A1D38] sm:text-[18px] dark:text-white"
            >
              {t.photoStudioTitle}
            </h2>
            <p className="truncate text-[12px] text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
              {preset.label} · {preset.width}×{preset.height} px
              {estimatedBytes > 0 ? ` · ~${formatBytes(estimatedBytes)}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#5D6588] transition-colors hover:bg-[#F1F5FF] hover:text-[#1A1D38] dark:text-[#B8C2EA] dark:hover:bg-[#313A70] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Asosiy 2 ustunli studiya */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_408px] lg:overflow-hidden">
          {/* Chap ustun — Jonli ko'rinish */}
          <div className="flex flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-[#F1F5FF] via-[#F7F3FF] to-[#FFF2F6] p-4 sm:p-5 dark:from-[#1D2248] dark:via-[#242152] dark:to-[#2D224A]">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file);
              }}
              className="sr-only"
            />

            {!photoImg ? (
              <div className="flex w-full max-w-[360px] flex-col gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loadingPhoto}
                  className="flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#A5B4FC] bg-white/90 px-6 py-10 text-center shadow-sm transition-colors hover:border-[#4F46E5] hover:bg-white dark:border-[#5561A8] dark:bg-[#2A3260]/90 dark:hover:border-[#818CF8]"
                >
                  {loadingPhoto ? (
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5] dark:text-[#A5B4FC]" />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#7C3AED] text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.65)]">
                      <Upload className="h-7 w-7" aria-hidden="true" />
                    </span>
                  )}
                  <span className="mt-4 text-[15px] font-bold text-[#1A1D38] dark:text-white">
                    {t.studioUploadTitle}
                  </span>
                  <span className="mt-1.5 text-[12.5px] leading-relaxed text-[#646B8E] dark:text-[#B8C2EA]">
                    {t.studioUploadSub}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  disabled={loadingPhoto}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[14px] font-semibold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.6)] transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>{t.studioCameraBtn}</span>
                </button>
              </div>
            ) : (
              <>
                <div className="relative flex max-h-[40vh] w-full items-center justify-center lg:max-h-[54vh]">
                  <canvas
                    ref={previewCanvasRef}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    className={`max-h-[40vh] w-auto max-w-full touch-none rounded-2xl border-2 border-white shadow-[0_18px_40px_-14px_rgba(37,99,235,0.3)] lg:max-h-[54vh] dark:border-[#4E5A99] ${
                      isTransparentBg && !compareOriginal
                        ? 'bg-[length:16px_16px] bg-[conic-gradient(#cbd5e1_90deg,#f8fafc_90deg_180deg,#cbd5e1_180deg_270deg,#f8fafc_270deg)] dark:bg-[conic-gradient(#475569_90deg,#334155_90deg_180deg,#475569_180deg_270deg,#334155_270deg)]'
                        : 'bg-white'
                    } ${
                      canBrushNow
                        ? 'cursor-crosshair'
                        : compareOriginal
                        ? 'cursor-default'
                        : 'cursor-grab active:cursor-grabbing'
                    }`}
                  />

                  {analyzing && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[#1F2D47]/45 backdrop-blur-[2px]">
                      <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-[13px] font-semibold text-[#1E1B4B] shadow-lg dark:bg-[#2A3260] dark:text-white">
                        <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5] dark:text-[#A5B4FC]" />
                        <span>{t.studioAnalyzing}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Tezkor sifat tekshiruvi */}
                {quality && !analyzing && (
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px] font-semibold">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        quality.framing === 'good'
                          ? 'text-[#047857] dark:text-[#6EE7B7]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      {quality.framing === 'good' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {quality.framing === 'good'
                        ? t.studioCheckFrameOk
                        : quality.framing === 'tilt'
                        ? t.studioCheckTilt
                        : t.studioCheckNoFace}
                    </span>
                    {quality.headSize !== 'good' && (
                      <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FCD34D]">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {quality.headSize === 'close' ? t.studioCheckHeadClose : t.studioCheckHeadFar}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 ${
                        quality.lighting === 'good'
                          ? 'text-[#047857] dark:text-[#6EE7B7]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      {quality.lighting === 'good' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {quality.lighting === 'good'
                        ? t.studioCheckLightOk
                        : quality.lighting === 'dark'
                        ? t.studioCheckLightDark
                        : t.studioCheckLightBright}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        quality.resolution === 'good'
                          ? 'text-[#047857] dark:text-[#6EE7B7]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      {quality.resolution === 'good' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {quality.resolution === 'good' ? t.studioCheckSharpOk : t.studioCheckLowRes}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        quality.background === 'clean'
                          ? 'text-[#4338CA] dark:text-[#A5B4FC]'
                          : 'text-[#64748B] dark:text-[#CBD5E1]'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {quality.background === 'clean' ? t.studioCheckBgClean : t.studioCheckBgOrig}
                    </span>
                  </div>
                )}

                {/* Bir bosishda tezkor fon ranglari */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {QUICK_BG_IDS.map((id) => {
                    const bg = BG_PRESETS.find((b) => b.id === id);
                    if (!bg) return null;
                    const active = bgId === bg.id;
                    const isTrans = bg.id === 'transparent';
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => {
                          setBgId(bg.id);
                          if (bg.id === 'original') setBrushMode('move');
                        }}
                        aria-label={t[bg.labelKey]}
                        title={t[bg.labelKey]}
                        style={bg.hex ? { backgroundColor: bg.hex } : undefined}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 shadow-sm transition-transform hover:scale-110 ${
                          isTrans
                            ? 'bg-[length:8px_8px] bg-[conic-gradient(#cbd5e1_90deg,#f8fafc_90deg_180deg,#cbd5e1_180deg_270deg,#f8fafc_270deg)]'
                            : bg.hex === null
                            ? 'bg-transparent'
                            : ''
                        } ${
                          active
                            ? 'scale-110 border-[#4F46E5] ring-2 ring-[#4F46E5]/30'
                            : 'border-white dark:border-[#64748B]'
                        }`}
                      >
                        {bg.id === 'original' && (
                          <span className="text-[10px] font-bold text-[#475569] dark:text-[#E2E8F0]">
                            ×
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <p className="text-center text-[11.5px] text-[#5D6588] dark:text-[#B8C2EA]">
                  {hintText}
                </p>

                {/* Tezkor asboblar */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAutoFitNow}
                    disabled={analyzing}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 text-[12px] font-semibold text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.studioAutoFit}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    disabled={analyzing}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-[#334155] shadow-sm transition-colors hover:bg-[#EEF2FF] whitespace-nowrap dark:bg-[#2F376B] dark:text-[#EEF2FF]"
                    aria-label={t.studioCameraBtn}
                    title={t.studioCameraBtn}
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.studioCameraBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-[#334155] shadow-sm transition-colors hover:bg-[#EEF2FF] whitespace-nowrap dark:bg-[#2F376B] dark:text-[#EEF2FF]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.studioChangePhoto}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRotate}
                    disabled={analyzing}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-[#334155] shadow-sm transition-colors hover:bg-[#EEF2FF] disabled:opacity-60 whitespace-nowrap dark:bg-[#2F376B] dark:text-[#EEF2FF]"
                    aria-label={t.studioRotate}
                    title={t.studioRotate}
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFlip}
                    aria-pressed={flipped}
                    aria-label={t.studioFlip}
                    title={t.studioFlip}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[12px] font-semibold shadow-sm transition-colors whitespace-nowrap ${
                      flipped
                        ? 'bg-[#EEF2FF] text-[#4338CA] dark:bg-[#3E4890] dark:text-white'
                        : 'bg-white text-[#334155] hover:bg-[#EEF2FF] dark:bg-[#2F376B] dark:text-[#EEF2FF]'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGuide((g) => !g)}
                    aria-pressed={showGuide}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[12px] font-semibold shadow-sm transition-colors whitespace-nowrap ${
                      showGuide
                        ? 'bg-[#EEF2FF] text-[#4338CA] dark:bg-[#3E4890] dark:text-white'
                        : 'bg-white text-[#334155] dark:bg-[#2F376B] dark:text-[#EEF2FF]'
                    }`}
                    aria-label={t.studioGuideToggle}
                    title={t.studioGuideToggle}
                  >
                    <ScanFace className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setCompareOriginal((v) => !v)}
                    aria-pressed={compareOriginal}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[12px] font-semibold shadow-sm transition-colors whitespace-nowrap ${
                      compareOriginal
                        ? 'bg-[#0EA5E9] text-white'
                        : 'bg-white text-[#334155] hover:bg-[#EEF2FF] dark:bg-[#2F376B] dark:text-[#EEF2FF]'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.studioCompareOriginal}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label={t.studioReset}
                    title={t.studioReset}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-[#334155] shadow-sm transition-colors hover:bg-[#EEF2FF] whitespace-nowrap dark:bg-[#2F376B] dark:text-[#EEF2FF]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {activeOutfit && !canBrushNow && (
                  <div
                    role="group"
                    className="flex items-center gap-1 rounded-xl border border-[#DCE3EE] bg-white/95 p-1 shadow-sm dark:border-[#424C84] dark:bg-[#2A3260]"
                  >
                    <button
                      type="button"
                      onClick={() => setDragMode('photo')}
                      aria-pressed={dragMode === 'photo'}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        dragMode === 'photo'
                          ? 'bg-[#4F46E5] text-white'
                          : 'text-[#525A7B] hover:text-[#1A1D38] dark:text-[#BAC3E8]'
                      }`}
                    >
                      <Move className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.studioMovePhoto}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDragMode('outfit')}
                      aria-pressed={dragMode === 'outfit'}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        dragMode === 'outfit'
                          ? 'bg-[#7C3AED] text-white'
                          : 'text-[#525A7B] hover:text-[#1A1D38] dark:text-[#BAC3E8]'
                      }`}
                    >
                      <Shirt className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.studioMoveOutfit}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* O'ng ustun — Sozlamalar paneli */}
          <div className="flex min-h-0 flex-col border-t border-[#E5EBF3] bg-white lg:border-t-0 lg:border-l dark:border-[#3A4475] dark:bg-[#232954]">
            <div className="grid shrink-0 grid-cols-5 border-b border-[#E5EBF3] p-1 dark:border-[#3A4475]">
              {tabs.map((tabItem) => {
                const Icon = tabItem.icon;
                const active = activeTab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tabItem.id);
                      if (tabItem.id !== 'bg') setBrushMode('move');
                    }}
                    aria-pressed={active}
                    className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10.5px] font-semibold transition-colors sm:text-[11px] ${
                      active
                        ? 'bg-[#EEF2FF] text-[#4338CA] dark:bg-[#3A448A] dark:text-white'
                        : 'text-[#646B8E] hover:bg-[#F5F7FF] hover:text-[#1A1D38] dark:text-[#B1BAE0] dark:hover:bg-[#2E3669]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="truncate">{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-[13px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* 1. O'LCHAM */}
              {activeTab === 'size' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-2">
                    {SIZE_PRESETS.map((p) => {
                      const active = p.key === presetKey;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => handleSelectPreset(p)}
                          className={`flex min-h-[52px] cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E1B4B] dark:border-[#818CF8] dark:bg-[#343E82] dark:text-white'
                              : 'border-[#E4E8F8] bg-[#F8FAFF] text-[#334155] hover:border-[#C7D2FE] dark:border-[#3A4475] dark:bg-[#2A3163] dark:text-[#DCE3FF]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold">{p.label}</p>
                            <p className="truncate text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                              {t.studioPresetDesc[p.key]}
                            </p>
                          </div>
                          <span className="ml-2 shrink-0 font-mono text-[11.5px] text-[#646B8E] tabular-nums dark:text-[#B8C2EA]">
                            {p.width}×{p.height}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {photoImg && (
                    <div className="space-y-3 border-t border-[#E5EBF3] pt-4 dark:border-[#3A4475]">
                      <label className="block space-y-1">
                        <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          <span>{t.studioZoom}</span>
                          <span className="font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0.65}
                          max={2.4}
                          step={0.02}
                          value={zoom}
                          onChange={(e) => setZoom(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          <span>{t.studioTilt}</span>
                          <span className="font-mono tabular-nums">
                            {fineTilt > 0 ? `+${fineTilt}°` : `${fineTilt}°`}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={-16}
                          max={16}
                          step={0.2}
                          value={fineTilt}
                          onChange={(e) => setFineTilt(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* 2. ORQA FON */}
              {activeTab === 'bg' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {BG_PRESETS.map((bg) => {
                      const active = bg.id === bgId;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => {
                            setBgId(bg.id);
                            if (bg.id === 'original') setBrushMode('move');
                          }}
                          className={`flex min-h-[50px] cursor-pointer items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#4F46E5] bg-[#EEF2FF] dark:border-[#818CF8] dark:bg-[#343E82]'
                              : 'border-[#E4E8F8] bg-[#F8FAFF] hover:border-[#C7D2FE] dark:border-[#3A4475] dark:bg-[#2A3163]'
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#CBD5E1] shadow-inner dark:border-[#5D69A8] ${
                              bg.id === 'transparent'
                                ? 'bg-[length:8px_8px] bg-[conic-gradient(#cbd5e1_90deg,#f8fafc_90deg_180deg,#cbd5e1_180deg_270deg,#f8fafc_270deg)]'
                                : ''
                            }`}
                            style={bg.hex ? { backgroundColor: bg.hex } : undefined}
                          >
                            {bg.id === 'original' && (
                              <span className="text-[11px] font-bold text-[#64748B] dark:text-[#CBD5E1]">
                                —
                              </span>
                            )}
                            {active && bg.id === 'transparent' && (
                              <Check className="h-3.5 w-3.5 text-[#4338CA]" aria-hidden="true" />
                            )}
                            {active && bg.hex !== null && (
                              <Check
                                className={`h-3.5 w-3.5 ${
                                  isLightHex(bg.hex) ? 'text-[#4338CA]' : 'text-white'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="truncate text-[12.5px] font-semibold text-[#1A1D38] dark:text-white">
                            {t[bg.labelKey]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Ixtiyoriy rang tanlash */}
                  <label className="flex min-h-[46px] cursor-pointer items-center justify-between rounded-2xl border border-[#E4E8F8] bg-[#F8FAFF] px-3.5 dark:border-[#3A4475] dark:bg-[#2A3163]">
                    <span className="text-[13px] font-semibold text-[#1A1D38] dark:text-white">
                      {t.studioBgCustom}
                    </span>
                    <input
                      type="color"
                      value={customBgHex}
                      onChange={(e) => {
                        setCustomBgHex(e.target.value);
                        setBgId('custom');
                      }}
                      className="h-8 w-12 cursor-pointer rounded-lg border border-[#CBD5E1] bg-transparent p-0.5"
                    />
                  </label>

                  {hasBgRemoval && (
                    <div className="space-y-3 border-t border-[#E5EBF3] pt-3.5 dark:border-[#3A4475]">
                      {activeBgHex !== null && (
                        <button
                          type="button"
                          onClick={() => setSoftBackdropLight((v) => !v)}
                          aria-pressed={softBackdropLight}
                          className={`inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-[12.5px] font-semibold transition-colors ${
                            softBackdropLight
                              ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                              : 'border-[#DCE3EE] bg-[#F8FAFF] text-[#334155] dark:border-[#424C84] dark:bg-[#2A3163] dark:text-[#E5EBFF]'
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.studioBgSoftLight}</span>
                        </button>
                      )}

                      {personMask ? (
                        <>
                          <label className="block space-y-1">
                            <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                              <span>{t.studioBgEdge}</span>
                              <span className="font-mono tabular-nums">
                                {Math.round(maskThreshold * 100)}%
                              </span>
                            </span>
                            <input
                              type="range"
                              min={0.2}
                              max={0.8}
                              step={0.01}
                              value={maskThreshold}
                              onChange={(e) => setMaskThreshold(Number(e.target.value))}
                              className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                              <span>{t.studioBgEdgeShift}</span>
                              <span className="font-mono tabular-nums">
                                {edgeShift > 0 ? `+${Math.round(edgeShift * 100)}` : Math.round(edgeShift * 100)}
                              </span>
                            </span>
                            <input
                              type="range"
                              min={-0.18}
                              max={0.18}
                              step={0.01}
                              value={edgeShift}
                              onChange={(e) => setEdgeShift(Number(e.target.value))}
                              className="h-2 w-full cursor-pointer accent-[#7C3AED]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                              <span>{t.studioBgSoftness}</span>
                              <span className="font-mono tabular-nums">
                                {Math.round(maskFeather * 100)}%
                              </span>
                            </span>
                            <input
                              type="range"
                              min={0.06}
                              max={0.38}
                              step={0.01}
                              value={maskFeather}
                              onChange={(e) => setMaskFeather(Number(e.target.value))}
                              className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="block space-y-1">
                          <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                            <span>{t.studioBgSensitivity}</span>
                            <span className="font-mono tabular-nums">{bgTolerance}</span>
                          </span>
                          <input
                            type="range"
                            min={10}
                            max={65}
                            step={1}
                            value={bgTolerance}
                            onChange={(e) => setBgTolerance(Number(e.target.value))}
                            className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                          />
                        </label>
                      )}

                      {photoImg && (
                        <div className="space-y-2.5 rounded-2xl border border-[#E4E8F8] bg-[#F8FAFF] p-3 dark:border-[#3E487E] dark:bg-[#2B3366]">
                          <div className="grid grid-cols-3 gap-1">
                            <button
                              type="button"
                              onClick={() => setBrushMode('move')}
                              aria-pressed={brushMode === 'move'}
                              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-lg text-[12px] font-semibold transition-colors ${
                                brushMode === 'move'
                                  ? 'bg-[#4F46E5] text-white'
                                  : 'bg-white text-[#475569] dark:bg-[#363F7A] dark:text-[#DCE3FF]'
                              }`}
                            >
                              <Move className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.studioBrushMove}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setBrushMode('erase')}
                              aria-pressed={brushMode === 'erase'}
                              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-lg text-[12px] font-semibold transition-colors ${
                                brushMode === 'erase'
                                  ? 'bg-[#E11D48] text-white'
                                  : 'bg-white text-[#475569] dark:bg-[#363F7A] dark:text-[#DCE3FF]'
                              }`}
                            >
                              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.studioBrushErase}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setBrushMode('restore')}
                              aria-pressed={brushMode === 'restore'}
                              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-lg text-[12px] font-semibold transition-colors ${
                                brushMode === 'restore'
                                  ? 'bg-[#059669] text-white'
                                  : 'bg-white text-[#475569] dark:bg-[#363F7A] dark:text-[#DCE3FF]'
                              }`}
                            >
                              <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.studioBrushRestore}</span>
                            </button>
                          </div>

                          {brushMode !== 'move' && (
                            <label className="block space-y-1">
                              <span className="flex justify-between text-[12px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                                <span>{t.studioBrushSize}</span>
                                <span className="font-mono tabular-nums">{brushSize}</span>
                              </span>
                              <input
                                type="range"
                                min={4}
                                max={30}
                                step={1}
                                value={brushSize}
                                onChange={(e) => setBrushSize(Number(e.target.value))}
                                className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                              />
                            </label>
                          )}

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={brushUndoCount === 0}
                              onClick={handleUndoBrush}
                              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DCE3EE] bg-white text-[12px] font-semibold text-[#334155] hover:bg-[#EEF2FF] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#4B5694] dark:bg-[#363F7A] dark:text-[#E2E8F0]"
                            >
                              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.studioBrushUndo}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleClearBrush}
                              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#DCE3EE] bg-white text-[12px] font-semibold text-[#475569] hover:bg-[#EEF2FF] dark:border-[#4B5694] dark:bg-[#363F7A] dark:text-[#E2E8F0]"
                            >
                              {t.studioBrushClear}
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-[12px] leading-relaxed text-[#646B8E] dark:text-[#B1BAE0]">
                        {t.studioBgHint}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 3. RANG VA TERI (STUDIYA SIFATI) */}
              {activeTab === 'color' && (
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                      {t.studioColorPresetsLabel}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {colorLooks.map((look) => {
                        const active = colorLook === look.id;
                        return (
                          <button
                            key={look.id}
                            type="button"
                            onClick={() => applyColorLook(look.id)}
                            className={`min-h-[42px] cursor-pointer rounded-xl border px-2 text-[12.5px] font-semibold transition-colors ${
                              active
                                ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-sm'
                                : 'border-[#E4E8F8] bg-[#F8FAFF] text-[#334155] hover:border-[#C7D2FE] dark:border-[#3A4475] dark:bg-[#2A3163] dark:text-[#DCE3FF]'
                            }`}
                          >
                            {look.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleAutoStudioFix}
                      className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 text-[12.5px] font-semibold text-white shadow-sm transition-transform active:scale-[0.98]"
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.studioAutoStudioBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAutoWB((v) => !v)}
                      aria-pressed={autoWB}
                      className={`inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-semibold transition-colors ${
                        autoWB
                          ? 'border-[#0EA5E9] bg-[#0EA5E9] text-white'
                          : 'border-[#DCE3EE] bg-[#F8FAFF] text-[#334155] hover:bg-[#EEF2FF] dark:border-[#424C84] dark:bg-[#2A3163] dark:text-[#E5EBFF]'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.studioAutoWB}</span>
                    </button>
                  </div>

                  <div className="space-y-3 border-t border-[#E5EBF3] pt-3.5 dark:border-[#3A4475]">
                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioBrightness}</span>
                        <span className="font-mono tabular-nums">{brightness}%</span>
                      </span>
                      <input
                        type="range"
                        min={70}
                        max={135}
                        step={1}
                        value={brightness}
                        onChange={(e) => setBrightness(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioShadowsLift}</span>
                        <span className="font-mono tabular-nums">{shadows}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={shadows}
                        onChange={(e) => setShadows(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#0EA5E9]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioContrast}</span>
                        <span className="font-mono tabular-nums">{contrast}%</span>
                      </span>
                      <input
                        type="range"
                        min={75}
                        max={135}
                        step={1}
                        value={contrast}
                        onChange={(e) => setContrast(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioWarmth}</span>
                        <span className="font-mono tabular-nums">
                          {warmth > 0 ? `+${warmth}` : warmth}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-30}
                        max={30}
                        step={1}
                        value={warmth}
                        onChange={(e) => setWarmth(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#F59E0B]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioSaturation}</span>
                        <span className="font-mono tabular-nums">{saturation}%</span>
                      </span>
                      <input
                        type="range"
                        min={70}
                        max={135}
                        step={1}
                        value={saturation}
                        onChange={(e) => setSaturation(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#EC4899]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioSkinSmooth}</span>
                        <span className="font-mono tabular-nums">{skinSmooth}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={skinSmooth}
                        onChange={(e) => setSkinSmooth(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#06B6D4]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioClarity}</span>
                        <span className="font-mono tabular-nums">{clarity}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={clarity}
                        onChange={(e) => setClarity(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#7C3AED]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                        <span>{t.studioVignette}</span>
                        <span className="font-mono tabular-nums">{vignette}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        step={2}
                        value={vignette}
                        onChange={(e) => setVignette(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[#475569]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* 4. KIYIM */}
              {activeTab === 'outfit' && (
                <div className="space-y-4">
                  <div
                    role="group"
                    className="grid grid-cols-3 gap-1 rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] p-1 dark:border-[#3A4475] dark:bg-[#2A3163]"
                  >
                    {(['none', 'men', 'women'] as OutfitGender[]).map((g) => {
                      const active = outfitGender === g;
                      const label =
                        g === 'none'
                          ? t.studioOutfitNone
                          : g === 'men'
                          ? t.studioOutfitMen
                          : t.studioOutfitWomen;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            setOutfitGender(g);
                            if (g === 'none') {
                              handleSelectOutfit(null);
                            } else {
                              const first = OUTFITS.find(
                                (o) => o.gender === g && o.style === outfitStyle
                              );
                              if (
                                first &&
                                (!activeOutfit ||
                                  activeOutfit.gender !== g ||
                                  activeOutfit.style !== outfitStyle)
                              ) {
                                handleSelectOutfit(first);
                              }
                            }
                          }}
                          className={`min-h-[40px] cursor-pointer rounded-lg text-[13px] font-semibold transition-colors ${
                            active
                              ? 'bg-white text-[#4338CA] shadow-sm dark:bg-[#46529A] dark:text-white'
                              : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {outfitGender !== 'none' && (
                    <div
                      role="group"
                      className="grid grid-cols-2 gap-1 rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] p-1 dark:border-[#3A4475] dark:bg-[#2A3163]"
                    >
                      {(['formal', 'casual'] as OutfitStyle[]).map((style) => {
                        const active = outfitStyle === style;
                        const label =
                          style === 'formal' ? t.studioStyleFormal : t.studioStyleCasual;
                        return (
                          <button
                            key={style}
                            type="button"
                            onClick={() => {
                              setOutfitStyle(style);
                              const first = OUTFITS.find(
                                (o) => o.gender === outfitGender && o.style === style
                              );
                              if (first && (!activeOutfit || activeOutfit.style !== style)) {
                                handleSelectOutfit(first);
                              }
                            }}
                            className={`min-h-[38px] cursor-pointer rounded-lg text-[12.5px] font-semibold transition-colors ${
                              active
                                ? 'bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm'
                                : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {filteredOutfits.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5">
                      {filteredOutfits.map((item) => {
                        const active = selectedOutfitId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectOutfit(item)}
                            className={`flex cursor-pointer flex-col overflow-hidden rounded-2xl border p-2 text-left transition-all ${
                              active
                                ? 'border-[#7C3AED] bg-[#F5F3FF] ring-2 ring-[#7C3AED]/20 dark:border-[#A78BFA] dark:bg-[#3A2E6E]'
                                : 'border-[#E4E8F8] bg-[#F8FAFF] hover:border-[#C4B5FD] dark:border-[#3A4475] dark:bg-[#2A3163]'
                            }`}
                          >
                            <div className="flex aspect-[4/3] w-full items-end justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#DCEBFF] to-[#EEF2FF] pt-2 dark:from-[#3A457C] dark:to-[#2E3669]">
                              <img
                                src={item.src}
                                alt={t.studioOutfitNames[item.id]}
                                referrerPolicy="no-referrer"
                                className="h-full w-auto object-contain object-bottom"
                              />
                            </div>
                            <span className="mt-2 truncate px-0.5 text-[12px] font-semibold text-[#1A1D38] dark:text-white">
                              {t.studioOutfitNames[item.id]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeOutfit && (
                    <div className="space-y-3 border-t border-[#E5EBF3] pt-4 dark:border-[#3A4475]">
                      <button
                        type="button"
                        onClick={() => setAutoMatchLight((v) => !v)}
                        aria-pressed={autoMatchLight}
                        className={`inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-[12.5px] font-semibold transition-colors ${
                          autoMatchLight
                            ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                            : 'border-[#DCE3EE] bg-[#F8FAFF] text-[#334155] dark:border-[#424C84] dark:bg-[#2A3163] dark:text-[#E5EBFF]'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.studioAutoMatchLight}</span>
                      </button>

                      <label className="block space-y-1">
                        <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          <span>{t.studioOutfitScale}</span>
                          <span className="font-mono tabular-nums">
                            {Math.round(outfitScale * 100)}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0.6}
                          max={1.6}
                          step={0.01}
                          value={outfitScale}
                          onChange={(e) => setOutfitScale(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer accent-[#7C3AED]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          <span>{t.studioOutfitY}</span>
                          <span className="font-mono tabular-nums">
                            {Math.round(outfitOffsetY * 100)}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0.3}
                          max={0.88}
                          step={0.005}
                          value={outfitOffsetY}
                          onChange={(e) => setOutfitOffsetY(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer accent-[#7C3AED]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="flex justify-between text-[12.5px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          <span>{t.studioOutfitX}</span>
                          <span className="font-mono tabular-nums">
                            {Math.round(outfitOffsetX * 100)}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={-0.35}
                          max={0.35}
                          step={0.005}
                          value={outfitOffsetX}
                          onChange={(e) => setOutfitOffsetX(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer accent-[#7C3AED]"
                        />
                      </label>

                      <p className="text-[12px] leading-relaxed text-[#646B8E] dark:text-[#B1BAE0]">
                        {t.studioOutfitHint}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 5. SAQLASH VA CHOP ETISH */}
              {activeTab === 'save' && (
                <div className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="studio-doc-title"
                      className="mb-1.5 block text-[13px] font-semibold text-[#334155] dark:text-[#DCE3FF]"
                    >
                      {t.fieldDocTitle}
                    </label>
                    <input
                      id="studio-doc-title"
                      type="text"
                      maxLength={120}
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder={t.studioDefaultTitle(preset.label)}
                      className="min-h-[44px] w-full rounded-xl border border-[#CDD7E5] bg-[#F8FAFF] px-3.5 text-[14px] text-[#1A1D38] placeholder:text-[#828AAD] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 dark:border-[#424C84] dark:bg-[#2A3163] dark:text-white dark:placeholder:text-[#9AA5D4] dark:focus:border-[#818CF8] dark:focus:bg-[#313A75]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="studio-doc-date"
                      className="mb-1.5 block text-[13px] font-semibold text-[#334155] dark:text-[#DCE3FF]"
                    >
                      {t.fieldDate}{' '}
                      <span className="font-normal text-[#646B8E] dark:text-[#B1BAE0]">
                        {t.optionalTag}
                      </span>
                    </label>
                    <input
                      id="studio-doc-date"
                      type="date"
                      value={docDate}
                      onChange={(e) => setDocDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#CDD7E5] bg-[#F8FAFF] px-3.5 font-mono text-[13.5px] text-[#1A1D38] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 dark:border-[#424C84] dark:bg-[#2A3163] dark:text-white dark:focus:border-[#818CF8] dark:focus:bg-[#313A75]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="studio-doc-note"
                      className="mb-1.5 block text-[13px] font-semibold text-[#334155] dark:text-[#DCE3FF]"
                    >
                      {t.fieldNote}{' '}
                      <span className="font-normal text-[#646B8E] dark:text-[#B1BAE0]">
                        {t.optionalTag}
                      </span>
                    </label>
                    <textarea
                      id="studio-doc-note"
                      rows={2}
                      maxLength={320}
                      value={docNote}
                      onChange={(e) => setDocNote(e.target.value)}
                      placeholder={t.notePlaceholder}
                      className="w-full resize-none rounded-xl border border-[#CDD7E5] bg-[#F8FAFF] px-3.5 py-2.5 text-[14px] text-[#1A1D38] placeholder:text-[#828AAD] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 dark:border-[#424C84] dark:bg-[#2A3163] dark:text-white dark:placeholder:text-[#9AA5D4] dark:focus:border-[#818CF8] dark:focus:bg-[#313A75]"
                    />
                  </div>

                  <div className="space-y-2 border-t border-[#E5EBF3] pt-3 dark:border-[#3A4475]">
                    <button
                      type="button"
                      disabled={!photoImg || saving}
                      onClick={() => void handleSaveToVault()}
                      className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] px-4 text-[14px] font-semibold text-white shadow-[0_12px_24px_-8px_rgba(79,70,229,0.55)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{saving ? t.uploadingBtn : t.studioSaveToVault}</span>
                    </button>

                    <div className="space-y-2.5 rounded-2xl border border-[#E4E8F8] bg-[#F8FAFF] p-3 dark:border-[#3E487E] dark:bg-[#2B3366]">
                      <div className="space-y-1.5">
                        <span className="flex justify-between text-[12px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          <span>{t.studioTargetSizeLabel}</span>
                          <span className="font-mono tabular-nums">
                            {estimatedBytes > 0 ? `~${formatBytes(estimatedBytes)}` : '—'}
                          </span>
                        </span>
                        <div className="grid grid-cols-5 gap-1">
                          {PORTAL_KB_OPTIONS.map((kb) => {
                            const active = targetMaxKb === kb;
                            return (
                              <button
                                key={kb}
                                type="button"
                                onClick={() => setTargetMaxKb(kb)}
                                className={`min-h-[34px] cursor-pointer rounded-lg text-[11px] font-bold transition-colors tabular-nums ${
                                  active
                                    ? 'bg-[#4F46E5] text-white'
                                    : 'bg-white text-[#475569] hover:bg-[#EEF2FF] dark:bg-[#363F7A] dark:text-[#DCE3FF]'
                                }`}
                              >
                                {kb === 0 ? t.studioTargetSizeAuto : `≤${kb}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {targetMaxKb === 0 && (
                        <label className="block space-y-1 border-t border-[#E5EBF3] pt-2 dark:border-[#3E487E]">
                          <span className="flex justify-between text-[12px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                            <span>{t.studioJpgQuality}</span>
                            <span className="font-mono tabular-nums">{jpgQuality}%</span>
                          </span>
                          <input
                            type="range"
                            min={55}
                            max={95}
                            step={2}
                            value={jpgQuality}
                            onChange={(e) => setJpgQuality(Number(e.target.value))}
                            className="h-2 w-full cursor-pointer accent-[#4F46E5]"
                          />
                        </label>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={!photoImg}
                        onClick={handleDownloadSingleJpg}
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#DCE3EE] bg-[#F8FAFF] px-2 text-[12.5px] font-semibold text-[#1A1D38] hover:bg-[#EEF2FF] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#424C84] dark:bg-[#2A3163] dark:text-white"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>JPG</span>
                      </button>

                      <button
                        type="button"
                        disabled={!photoImg}
                        onClick={handleDownloadSinglePng}
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-2 text-[12.5px] font-semibold text-[#0369A1] hover:bg-[#E0F2FE] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2C6B94] dark:bg-[#1E3B5B] dark:text-[#BAE6FD]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isTransparentBg ? 'PNG α' : 'PNG'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!photoImg || sharing}
                        onClick={() => void handleSharePhoto()}
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-2 text-[12.5px] font-semibold text-[#047857] hover:bg-[#D1FAE5] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1E6D55] dark:bg-[#193B32] dark:text-[#6EE7B7]"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.studioShareBtn}</span>
                      </button>
                    </div>

                    <div className="space-y-2.5 rounded-2xl border border-[#E4E8F8] bg-[#F8FAFF] p-3 dark:border-[#3E487E] dark:bg-[#2B3366]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-semibold text-[#334155] dark:text-[#DCE3FF]">
                          {t.studioSheetFormatLabel}
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowSheetGuides((v) => !v)}
                          aria-pressed={showSheetGuides}
                          className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                            showSheetGuides
                              ? 'bg-[#EDE9FE] text-[#5B21B6] dark:bg-[#463682] dark:text-[#E9D5FF]'
                              : 'bg-white text-[#64748B] dark:bg-[#363F7A] dark:text-[#CBD5E1]'
                          }`}
                        >
                          <Scissors className="h-3 w-3" aria-hidden="true" />
                          <span>{t.studioSheetGuides}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {(['10x15', 'a4'] as SheetFormat[]).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => {
                              setSheetFormat(fmt);
                              setSheetCount(fmt === 'a4' ? 12 : 6);
                            }}
                            className={`min-h-[36px] cursor-pointer rounded-lg text-[12px] font-bold transition-colors ${
                              sheetFormat === fmt
                                ? 'bg-[#4F46E5] text-white'
                                : 'bg-white text-[#475569] dark:bg-[#363F7A] dark:text-[#DCE3FF]'
                            }`}
                          >
                            {fmt === '10x15' ? '10×15 sm' : 'A4 (300 DPI)'}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(sheetFormat === 'a4' ? ([12, 16, 24] as SheetCount[]) : ([4, 6, 8] as SheetCount[])).map(
                          (count) => (
                            <button
                              key={count}
                              type="button"
                              onClick={() => setSheetCount(count)}
                              className={`min-h-[36px] cursor-pointer rounded-lg text-[12.5px] font-bold transition-colors ${
                                sheetCount === count
                                  ? 'bg-[#7C3AED] text-white'
                                  : 'bg-white text-[#475569] dark:bg-[#363F7A] dark:text-[#DCE3FF]'
                              }`}
                            >
                              {count}×
                            </button>
                          )
                        )}
                      </div>

                      {photoImg && (
                        <div className="space-y-1">
                          <p className="text-center text-[11px] font-medium text-[#64748B] dark:text-[#B1BAE0]">
                            {t.studioSheetPreviewLabel}
                          </p>
                          <div className="flex justify-center rounded-xl border border-[#DCE3EE] bg-slate-100 p-2 dark:border-[#4B5694] dark:bg-[#1E244D]">
                            <canvas
                              ref={sheetPreviewCanvasRef}
                              className="max-h-[140px] w-auto max-w-full rounded-md bg-white shadow-sm"
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={!photoImg}
                          onClick={handleDownloadPrintSheet}
                          className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] px-2 text-[12px] font-semibold text-[#5B21B6] hover:bg-[#EDE9FE] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#5A4796] dark:bg-[#342962] dark:text-[#DDD6FE]"
                        >
                          <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>JPG ({sheetCount}×)</span>
                        </button>

                        <button
                          type="button"
                          disabled={!photoImg || sharing}
                          onClick={() => void handleDownloadPdfSheet()}
                          className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-2 text-[12px] font-semibold text-white shadow-sm hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.studioDownloadPdfSheet}</span>
                        </button>
                      </div>
                    </div>
                    <p className="text-center text-[11.5px] text-[#646B8E] dark:text-[#B1BAE0]">
                      {t.studioSheetHint}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {activeTab !== 'save' && photoImg && (
              <div className="shrink-0 border-t border-[#E5EBF3] bg-white p-3 dark:border-[#3A4475] dark:bg-[#232954]">
                <button
                  type="button"
                  onClick={() => {
                    setBrushMode('move');
                    setActiveTab('save');
                  }}
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] px-4 text-[14px] font-semibold text-white shadow-[0_10px_20px_-8px_rgba(79,70,229,0.5)]"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{t.studioNextSave}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <StudioCameraModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          setCameraOpen(false);
          void handleUpload(file);
        }}
      />
    </div>
  );
}
