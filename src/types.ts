/*
 * Ma'lumotlar tuzilmalari: shaxsiy hujjatlar, oila guruhlari, taklif havolalari,
 * muddatli ruxsatlar va kirish tarixi.
 * Har bir hujjat turi uchun mos va yorqin ranglar palitrasi shu yerda saqlanadi.
 */

export type CategoryId =
  | 'passports'
  | 'birth_certs'
  | 'marriage_certs'
  | 'diplomas'
  | 'property'
  | 'photos'
  | 'other';

export interface CategoryDefinition {
  id: CategoryId;
  title: string;
  shortTitle: string;
  emptyHint: string;
}

export interface DocumentItem {
  id: string;
  ownerId: string; // Hujjat egasi (foydalanuvchi ID)
  categoryId: CategoryId;
  title: string;
  date?: string; // Ixtiyoriy YYYY-MM-DD formatida (orqaga moslik uchun)
  issuedDate?: string; // Berilgan sana YYYY-MM-DD
  expiryDate?: string; // Amal qilish muddati YYYY-MM-DD
  docNumber?: string; // Seriya / raqam (masalan: AA 1234567)
  pinfl?: string; // JSHSHIR (14 raqam)
  pageCount?: number; // Jami sahifalar soni (1..12, default 1)
  note?: string; // Ixtiyoriy qisqa izoh
  imageDataUrl: string; // 1-sahifa kichraytirilgan JPEG Data URL
  imageWidth: number;
  imageHeight: number;
  sizeBytes: number; // JPEG ma'lumotining taxminiy hajmi (baytlarda)
  originalSizeBytes?: number; // Asl rasm hajmi
  extraPages?: string[]; // Yuklash vaqtida qo'shimcha sahifalar (2..12)
  createdAt: string; // ISO vaqt tamg'asi
  // Kelajakda shifrlash qo'shilganda ishlatiladigan maydonlar:
  encrypted?: boolean;
  iv?: string;
}

export const MAX_DOCUMENT_PAGES = 12;

/* ---------- Oila guruhi, a'zolar, ruxsatlar va kirish tarixi ---------- */

export type MemberRole = 'admin' | 'member';

export interface UserProfile {
  id: string;
  name: string;
  contact?: string; // Telefon raqam yoki email (ixtiyoriy)
  createdAt: string;
}

export interface FamilyMember {
  userId: string;
  name: string;
  contact?: string;
  role: MemberRole;
  shareAllDocs?: boolean; // Standart true: guruhdagi barcha a'zolarga hamma hujjatlarni ko'rsatish
  joinedAt: string;
}

export interface FamilyGroup {
  id: string;
  name: string;
  ownerId: string;
  members: FamilyMember[];
  createdAt: string;
}

export interface InviteRecord {
  code: string;
  groupId: string;
  groupName: string;
  contact: string; // Telefon raqam yoki email
  suggestedName?: string;
  role: MemberRole;
  invitedById: string;
  invitedByName: string;
  createdAt: string;
  expiresAt: string; // ISO sana (standart 7 kun)
  acceptedByUserId?: string;
}

export type PermissionScope = 'document' | 'category';

export interface PermissionGrant {
  id: string;
  groupId: string;
  ownerId: string;
  granteeId: string; // Ruxsat berilgan oila a'zosi ID
  scope: PermissionScope;
  documentId?: string; // scope === 'document' bo'lganda
  categoryId?: CategoryId; // scope === 'category' bo'lganda
  createdAt: string;
  expiresAt: string | null; // null bo'lsa muddatsiz
}

export interface AccessLogEntry {
  id: string;
  groupId: string;
  ownerId: string;
  documentId: string;
  documentTitle: string;
  categoryId: CategoryId;
  viewerId: string;
  viewerName: string;
  viewedAt: string; // ISO vaqt tamg'asi
}

export interface FamilyVaultSchema {
  version: number;
  currentUserId: string;
  activeGroupId: string | null;
  users: UserProfile[];
  groups: FamilyGroup[];
  invites: InviteRecord[];
  permissions: PermissionGrant[];
  accessLogs: AccessLogEntry[];
  documents: DocumentItem[];
  security?: PinLockConfig;
}

export type StorageErrorCode = 'unavailable' | 'quota_exceeded' | 'corrupted' | 'unknown';

export interface StorageError {
  code: StorageErrorCode;
  message: string;
}

/* ---------- Kelajakdagi imkoniyatlar uchun tayyor tuzilma ---------- */

/** PIN-kod bilan qulflash (hozircha faol emas) */
export interface PinLockConfig {
  enabled: boolean;
  pinHash: string | null;
  salt: string | null;
  autoLockMinutes: number;
}

/** Ma'lumotlarni shifrlash adapteri (Web Crypto AES-GCM uchun tayyor) */
export interface CryptoAdapter {
  readonly isActive: boolean;
  encrypt: (plainText: string) => Promise<string>;
  decrypt: (cipherText: string) => Promise<string>;
}

/** Hujjatlarni qayta yuklab olish (export) adapteri */
export interface ExportAdapter {
  exportAsJson: (documents: DocumentItem[]) => Blob;
  suggestedFilename: () => string;
}

export interface CategoryTheme {
  /** Bo'lim uchun asosiy tugma rangi */
  button: string;
  /** Bo'lim uchun faol matn va havola rangi */
  text: string;
  /** Faol qator va yumshoq fon rangi */
  softBg: string;
  /** Ikonka katakchasi uchun yorqin rang */
  iconBg: string;
  /** Telefon va papka kartasi uchun yorqin gradient ikonka foni */
  iconGradient: string;
  /** Ikonkaning o'z rangi */
  iconText: string;
  /** Kartochka va rasm ramkasi foni */
  cardMat: string;
  /** Kartochka yuqori yupqa rang chizig'i */
  topStripe: string;
  /** Fokus halqasi va hover chegarasi */
  borderAccent: string;
  /** Faol papka kartasi chegarasi */
  activeRing: string;
  /** Bo'sh holat konteyneri foni va chegarasi */
  emptySurface: string;
  /** Xotira chizig'i rangi */
  meterFill: string;
}

/* ---------- Ilova bo'limlari ---------- */

export const CATEGORIES: readonly CategoryDefinition[] = [
  {
    id: 'passports',
    title: 'Pasportlar',
    shortTitle: 'Pasportlar',
    emptyHint: 'Xorijga chiqish yoki ichki pasport rasmini shu bo‘limda saqlang.',
  },
  {
    id: 'birth_certs',
    title: "Tug'ilganlik guvohnomalari",
    shortTitle: "Tug'ilganlik",
    emptyHint: "O'zingiz yoki oila a'zolaringizning tug'ilganlik guvohnomalarini qo'shing.",
  },
  {
    id: 'marriage_certs',
    title: 'Nikoh guvohnomalari',
    shortTitle: 'Nikoh',
    emptyHint: 'Nikoh qayd etilganlik haqidagi guvohnomalarni bu yerda tartiblang.',
  },
  {
    id: 'diplomas',
    title: 'Diplomlar va sertifikatlar',
    shortTitle: 'Diplomlar',
    emptyHint: "O'quv yurtlari diplomlari, attestatlar va malaka sertifikatlarini saqlang.",
  },
  {
    id: 'property',
    title: 'Mulk hujjatlari',
    shortTitle: 'Mulk',
    emptyHint: 'Uy-joy kadastr, shartnoma yoki avtomobil hujjatlarini saqlang.',
  },
  {
    id: 'photos',
    title: 'Fotosuratlar',
    shortTitle: 'Fotosuratlar',
    emptyHint: 'Hujjatlar uchun 3×4, vizaga mo‘ljallangan yoki muhim suratlarni joylang.',
  },
  {
    id: 'other',
    title: 'Boshqa muhim hujjatlar',
    shortTitle: 'Boshqa',
    emptyHint: 'Guvohnomalar, sug‘urta polislari va boshqa muhim qog‘ozlar uchun.',
  },
] as const;

/** Har bir hujjat turi uchun mos va yorqin ranglar palitrasi */
export const CATEGORY_THEMES: Record<CategoryId, CategoryTheme> = {
  passports: {
    button:
      'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] focus-visible:ring-[#3B82F6]',
    text: 'text-[#2563EB] dark:text-[#7DD3FC]',
    softBg: 'bg-[#E8F1FF] dark:bg-[#2A3A6D]',
    iconBg: 'bg-[#DBEAFE] dark:bg-[#253B73]',
    iconGradient:
      'bg-gradient-to-br from-[#38BDF8] via-[#3B82F6] to-[#4F46E5] text-white shadow-[0_8px_18px_-6px_rgba(59,130,246,0.55)]',
    iconText: 'text-[#2563EB] dark:text-[#93C5FD]',
    cardMat: 'bg-gradient-to-br from-[#E3F0FF] via-[#EDE9FE] to-[#F5F3FF] dark:from-[#263B6E] dark:to-[#322C66]',
    topStripe: 'bg-gradient-to-r from-[#38BDF8] via-[#3B82F6] to-[#6366F1]',
    borderAccent: 'hover:border-[#60A5FA] dark:hover:border-[#60A5FA]',
    activeRing: 'border-[#3B82F6] ring-2 ring-[#3B82F6]/20 dark:border-[#60A5FA] dark:ring-[#60A5FA]/25',
    emptySurface:
      'border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF] to-[#F5F3FF] dark:border-[#4B6CB7] dark:from-[#243463] dark:to-[#2D2A5E]',
    meterFill: 'fill-[#3B82F6] dark:fill-[#60A5FA]',
  },
  birth_certs: {
    button:
      'bg-gradient-to-r from-[#10B981] to-[#0D9488] hover:from-[#059669] hover:to-[#0F766E] focus-visible:ring-[#10B981]',
    text: 'text-[#059669] dark:text-[#6EE7B7]',
    softBg: 'bg-[#E3FAF2] dark:bg-[#1E4742]',
    iconBg: 'bg-[#D1FAE5] dark:bg-[#195046]',
    iconGradient:
      'bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#0D9488] text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]',
    iconText: 'text-[#059669] dark:text-[#6EE7B7]',
    cardMat: 'bg-gradient-to-br from-[#E2FBF0] to-[#CCFBF1] dark:from-[#1B423D] dark:to-[#193F46]',
    topStripe: 'bg-gradient-to-r from-[#34D399] to-[#14B8A6]',
    borderAccent: 'hover:border-[#34D399] dark:hover:border-[#34D399]',
    activeRing: 'border-[#10B981] ring-2 ring-[#10B981]/20 dark:border-[#34D399] dark:ring-[#34D399]/25',
    emptySurface:
      'border-[#6EE7B7] bg-gradient-to-br from-[#ECFDF5] to-[#F0FDFA] dark:border-[#2E7A6A] dark:from-[#1E3F3B] dark:to-[#1C3D42]',
    meterFill: 'fill-[#10B981] dark:fill-[#34D399]',
  },
  marriage_certs: {
    button:
      'bg-gradient-to-r from-[#F43F5E] to-[#EC4899] hover:from-[#E11D48] hover:to-[#DB2777] focus-visible:ring-[#F43F5E]',
    text: 'text-[#E11D48] dark:text-[#FDA4AF]',
    softBg: 'bg-[#FFE8EE] dark:bg-[#522942]',
    iconBg: 'bg-[#FFE4E6] dark:bg-[#5E2B49]',
    iconGradient:
      'bg-gradient-to-br from-[#FB7185] via-[#F43F5E] to-[#EC4899] text-white shadow-[0_8px_18px_-6px_rgba(244,63,94,0.55)]',
    iconText: 'text-[#E11D48] dark:text-[#FDA4AF]',
    cardMat: 'bg-gradient-to-br from-[#FFEBEF] via-[#FCE7F3] to-[#FFF1F2] dark:from-[#4C263D] dark:to-[#452444]',
    topStripe: 'bg-gradient-to-r from-[#FB7185] to-[#EC4899]',
    borderAccent: 'hover:border-[#FB7185] dark:hover:border-[#FB7185]',
    activeRing: 'border-[#F43F5E] ring-2 ring-[#F43F5E]/20 dark:border-[#FB7185] dark:ring-[#FB7185]/25',
    emptySurface:
      'border-[#FDA4AF] bg-gradient-to-br from-[#FFF1F2] to-[#FDF2F8] dark:border-[#9E4569] dark:from-[#42253A] dark:to-[#3E2440]',
    meterFill: 'fill-[#F43F5E] dark:fill-[#FB7185]',
  },
  diplomas: {
    button:
      'bg-gradient-to-r from-[#F59E0B] to-[#EA580C] hover:from-[#D97706] hover:to-[#C2410C] focus-visible:ring-[#F59E0B]',
    text: 'text-[#B45309] dark:text-[#FCD34D]',
    softBg: 'bg-[#FFF3D6] dark:bg-[#4A3A20]',
    iconBg: 'bg-[#FEF3C7] dark:bg-[#5C4521]',
    iconGradient:
      'bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#F97316] text-white shadow-[0_8px_18px_-6px_rgba(245,158,11,0.55)]',
    iconText: 'text-[#D97706] dark:text-[#FCD34D]',
    cardMat: 'bg-gradient-to-br from-[#FFF6DA] to-[#FFEDD5] dark:from-[#45351E] dark:to-[#482F1E]',
    topStripe: 'bg-gradient-to-r from-[#FBBF24] to-[#F97316]',
    borderAccent: 'hover:border-[#FBBF24] dark:hover:border-[#FBBF24]',
    activeRing: 'border-[#F59E0B] ring-2 ring-[#F59E0B]/20 dark:border-[#FBBF24] dark:ring-[#FBBF24]/25',
    emptySurface:
      'border-[#FCD34D] bg-gradient-to-br from-[#FFFBEB] to-[#FFF7ED] dark:border-[#9A712C] dark:from-[#3D311E] dark:to-[#402B1F]',
    meterFill: 'fill-[#F59E0B] dark:fill-[#FBBF24]',
  },
  property: {
    button:
      'bg-gradient-to-r from-[#0EA5E9] to-[#0D9488] hover:from-[#0284C7] hover:to-[#0F766E] focus-visible:ring-[#0EA5E9]',
    text: 'text-[#0284C7] dark:text-[#67E8F9]',
    softBg: 'bg-[#E0F5FE] dark:bg-[#1E4454]',
    iconBg: 'bg-[#CCFBF1] dark:bg-[#1C4D58]',
    iconGradient:
      'bg-gradient-to-br from-[#38BDF8] via-[#06B6D4] to-[#0D9488] text-white shadow-[0_8px_18px_-6px_rgba(6,182,212,0.55)]',
    iconText: 'text-[#0891B2] dark:text-[#67E8F9]',
    cardMat: 'bg-gradient-to-br from-[#E0F7FF] to-[#CCFBF1] dark:from-[#1B3E4D] dark:to-[#194044]',
    topStripe: 'bg-gradient-to-r from-[#38BDF8] to-[#14B8A6]',
    borderAccent: 'hover:border-[#22D3EE] dark:hover:border-[#22D3EE]',
    activeRing: 'border-[#06B6D4] ring-2 ring-[#06B6D4]/20 dark:border-[#22D3EE] dark:ring-[#22D3EE]/25',
    emptySurface:
      'border-[#67E8F9] bg-gradient-to-br from-[#ECFEFF] to-[#F0FDFA] dark:border-[#2B7888] dark:from-[#1B3845] dark:to-[#193B3F]',
    meterFill: 'fill-[#06B6D4] dark:fill-[#22D3EE]',
  },
  photos: {
    button:
      'bg-gradient-to-r from-[#7C3AED] to-[#C026D3] hover:from-[#6D28D9] hover:to-[#A21CAF] focus-visible:ring-[#8B5CF6]',
    text: 'text-[#7C3AED] dark:text-[#D8B4FE]',
    softBg: 'bg-[#F1EAFF] dark:bg-[#3A2C66]',
    iconBg: 'bg-[#EDE9FE] dark:bg-[#46337A]',
    iconGradient:
      'bg-gradient-to-br from-[#A78BFA] via-[#8B5CF6] to-[#EC4899] text-white shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]',
    iconText: 'text-[#7C3AED] dark:text-[#D8B4FE]',
    cardMat: 'bg-gradient-to-br from-[#EDE9FE] via-[#FAE8FF] to-[#FFE4E6] dark:from-[#36295F] dark:to-[#472556]',
    topStripe: 'bg-gradient-to-r from-[#A78BFA] via-[#C084FC] to-[#F472B6]',
    borderAccent: 'hover:border-[#C084FC] dark:hover:border-[#C084FC]',
    activeRing: 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/20 dark:border-[#C084FC] dark:ring-[#C084FC]/25',
    emptySurface:
      'border-[#C4B5FD] bg-gradient-to-br from-[#F5F3FF] to-[#FDF4FF] dark:border-[#6A4FAD] dark:from-[#2F2554] dark:to-[#3A2450]',
    meterFill: 'fill-[#8B5CF6] dark:fill-[#C084FC]',
  },
  other: {
    button:
      'bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:from-[#4338CA] hover:to-[#6D28D9] focus-visible:ring-[#6366F1]',
    text: 'text-[#4F46E5] dark:text-[#A5B4FC]',
    softBg: 'bg-[#EAEBFF] dark:bg-[#2F336B]',
    iconBg: 'bg-[#E0E7FF] dark:bg-[#373C7E]',
    iconGradient:
      'bg-gradient-to-br from-[#818CF8] via-[#6366F1] to-[#8B5CF6] text-white shadow-[0_8px_18px_-6px_rgba(99,102,241,0.55)]',
    iconText: 'text-[#4F46E5] dark:text-[#A5B4FC]',
    cardMat: 'bg-gradient-to-br from-[#E0E7FF] to-[#EDE9FE] dark:from-[#2B2F61] dark:to-[#332A61]',
    topStripe: 'bg-gradient-to-r from-[#818CF8] to-[#A78BFA]',
    borderAccent: 'hover:border-[#818CF8] dark:hover:border-[#818CF8]',
    activeRing: 'border-[#6366F1] ring-2 ring-[#6366F1]/20 dark:border-[#818CF8] dark:ring-[#818CF8]/25',
    emptySurface:
      'border-[#A5B4FC] bg-gradient-to-br from-[#EEF2FF] to-[#F5F3FF] dark:border-[#5862B3] dark:from-[#262A56] dark:to-[#2D2658]',
    meterFill: 'fill-[#6366F1] dark:fill-[#818CF8]',
  },
};
