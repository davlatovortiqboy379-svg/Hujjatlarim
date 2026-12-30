/*
 * Xotira moduli: 500 MB gacha hujjat saqlash uchun optimallashtirilgan IndexedDB.
 * Har bir rasm alohida binary Blob sifatida `images` omborida saqlanadi,
 * hujjat ro'yxati va ruxsatlar esa yengil `vault` omborida turadi.
 * Eski IndexedDB v1 (20 MB) va localStorage ma'lumotlari avtomatik ko'chiriladi.
 */

import type {
  CryptoAdapter,
  DocumentItem,
  ExportAdapter,
  FamilyVaultSchema,
  PinLockConfig,
  StorageError,
} from './types';

export const LEGACY_STORAGE_KEY = 'hujjatlarim_vault_v1';
export const STORAGE_KEY = 'hujjatlarim_family_vault_v2';
const LEGACY_IDB_NAME = 'hujjatlarim_idb_v1';
const LEGACY_IDB_STORE = 'vault';
const LEGACY_IDB_RECORD_KEY = 'main_state';

export const SCHEMA_VERSION = 3;

const IDB_NAME = 'hujjatlarim_idb_v2';
const IDB_META_STORE = 'vault';
const IDB_IMAGE_STORE = 'images';
const IDB_META_KEY = 'main_meta';

// Yangi asosiy chegara: 500 MB (alohida Blob ombori bilan IndexedDB)
export const ESTIMATED_QUOTA_BYTES = 500 * 1024 * 1024;
// IndexedDB ishlamaydigan maxfiy rejimlar uchun localStorage zaxira chegarasi
export const FALLBACK_QUOTA_BYTES = 5 * 1024 * 1024;
export const MAX_ACCESS_LOGS = 200;

/* ---------- Kelajakdagi kengaytmalar uchun tayyor interfeyslar ---------- */

export const cryptoAdapter: CryptoAdapter = {
  isActive: false,
  encrypt: async (plainText: string) => plainText,
  decrypt: async (cipherText: string) => cipherText,
};

export const defaultPinLockConfig: PinLockConfig = {
  enabled: false,
  pinHash: null,
  salt: null,
  autoLockMinutes: 5,
};

export const exportAdapter: ExportAdapter = {
  exportAsJson: (documents: DocumentItem[]): Blob =>
    new Blob([JSON.stringify({ version: SCHEMA_VERSION, documents }, null, 2)], {
      type: 'application/json;charset=utf-8',
    }),
  suggestedFilename: (): string => {
    const date = new Date().toISOString().slice(0, 10);
    return `hujjatlarim-zaxira-${date}.json`;
  },
};

/* ---------- Yordamchi funksiyalar ---------- */

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function createInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let result = '';
  for (let i = 0; i < bytes.length; i += 1) {
    result += alphabet[bytes[i] & 31];
  }
  return result;
}

export function createDefaultState(legacyDocs: DocumentItem[] = []): FamilyVaultSchema {
  const ownerId = 'user_owner';
  const migratedDocs = legacyDocs.map((doc) => ({
    ...doc,
    ownerId: doc.ownerId || ownerId,
  }));

  return {
    version: SCHEMA_VERSION,
    currentUserId: ownerId,
    activeGroupId: null,
    users: [
      {
        id: ownerId,
        name: 'Siz',
        createdAt: new Date().toISOString(),
      },
    ],
    groups: [],
    invites: [],
    permissions: [],
    accessLogs: [],
    documents: migratedDocs,
  };
}

function normalizeState(raw: unknown): FamilyVaultSchema | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<FamilyVaultSchema>;
  if (!Array.isArray(parsed.users) || !Array.isArray(parsed.documents)) return null;

  const users = parsed.users.length > 0 ? parsed.users : createDefaultState().users;
  const currentUserId =
    parsed.currentUserId && users.some((u) => u.id === parsed.currentUserId)
      ? parsed.currentUserId
      : users[0].id;

  return {
    version: SCHEMA_VERSION,
    currentUserId,
    activeGroupId: parsed.activeGroupId ?? null,
    users,
    groups: Array.isArray(parsed.groups) ? parsed.groups : [],
    invites: Array.isArray(parsed.invites) ? parsed.invites : [],
    permissions: Array.isArray(parsed.permissions) ? parsed.permissions : [],
    accessLogs: Array.isArray(parsed.accessLogs) ? parsed.accessLogs : [],
    documents: parsed.documents.map((d) => ({
      ...d,
      ownerId: d.ownerId || currentUserId,
    })),
  };
}

/**
 * 500 MB da ham tez ishlashi uchun rasmlarning o'zini JSON ga o'tkazmay,
 * hajmni hujjatlarning `sizeBytes` yig'indisi va yengil metama'lumotlardan hisoblaymiz.
 */
export function estimateStateBytes(state: FamilyVaultSchema): number {
  let imageBytes = 0;
  const slimDocs = state.documents.map((d) => {
    imageBytes += Math.max(0, d.sizeBytes || 0);
    return {
      ...d,
      imageDataUrl: '',
    };
  });

  const metaSerialized = JSON.stringify({
    ...state,
    version: SCHEMA_VERSION,
    accessLogs: state.accessLogs.slice(0, MAX_ACCESS_LOGS),
    documents: slimDocs,
  });

  return imageBytes + new TextEncoder().encode(metaSerialized).length;
}

function stripImagesFromState(state: FamilyVaultSchema): FamilyVaultSchema {
  return {
    ...state,
    version: SCHEMA_VERSION,
    accessLogs: state.accessLogs.slice(0, MAX_ACCESS_LOGS),
    documents: state.documents.map((doc) => ({
      ...doc,
      imageDataUrl: '',
    })),
  };
}

/** Data URL (base64 JPEG) ni ixcham binary Blob ga aylantirish */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/:(.*?);/);
  const mime = mimeMatch?.[1] ?? 'image/jpeg';
  const binary = atob(base64 ?? '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/** Brauzerdan ma'lumotlarni tasodifan o'chirmaslikni so'rash (imkon bo'lsa) */
async function requestPersistentStorageBestEffort(): Promise<void> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      await navigator.storage.persist();
    }
  } catch {
    // Majburiy emas, xato bo'lsa e'tiborsiz qoldiramiz
  }
}

/* ---------- IndexedDB v2 (meta + alohida image Blob ombori) ---------- */

function openVaultDbV2(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(IDB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_META_STORE)) {
        db.createObjectStore(IDB_META_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_IMAGE_STORE)) {
        db.createObjectStore(IDB_IMAGE_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
  });
}

async function readV2Metadata(): Promise<FamilyVaultSchema | null> {
  const db = await openVaultDbV2();
  try {
    return await new Promise<FamilyVaultSchema | null>((resolve, reject) => {
      const tx = db.transaction(IDB_META_STORE, 'readonly');
      const req = tx.objectStore(IDB_META_STORE).get(IDB_META_KEY);
      req.onsuccess = () => resolve(normalizeState(req.result));
      req.onerror = () => reject(req.error ?? new Error('IndexedDB meta read error'));
    });
  } finally {
    db.close();
  }
}

async function readAllV2Images(): Promise<Map<string, Blob>> {
  const db = await openVaultDbV2();
  try {
    return await new Promise<Map<string, Blob>>((resolve, reject) => {
      const result = new Map<string, Blob>();
      const tx = db.transaction(IDB_IMAGE_STORE, 'readonly');
      const req = tx.objectStore(IDB_IMAGE_STORE).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve(result);
          return;
        }
        if (cursor.value instanceof Blob) {
          result.set(String(cursor.key), cursor.value);
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB images read error'));
    });
  } finally {
    db.close();
  }
}

async function writeV2Metadata(state: FamilyVaultSchema): Promise<void> {
  const db = await openVaultDbV2();
  const metaOnly = stripImagesFromState(state);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_META_STORE, 'readwrite');
      tx.objectStore(IDB_META_STORE).put(metaOnly, IDB_META_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB meta write error'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB meta write aborted'));
    });
  } finally {
    db.close();
  }
}

async function writeV2ImageBlob(docId: string, blob: Blob): Promise<void> {
  const db = await openVaultDbV2();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_IMAGE_STORE, 'readwrite');
      tx.objectStore(IDB_IMAGE_STORE).put(blob, docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB image write error'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB image write aborted'));
    });
  } finally {
    db.close();
  }
}

async function deleteV2ImageBlob(docId: string): Promise<void> {
  const db = await openVaultDbV2();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_IMAGE_STORE, 'readwrite');
      tx.objectStore(IDB_IMAGE_STORE).delete(docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB image delete error'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB image delete aborted'));
    });
  } finally {
    db.close();
  }
}

/* ---------- Eski v1 IndexedDB va localStorage migratsiyasi ---------- */

async function readLegacyIndexedDbV1(): Promise<FamilyVaultSchema | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return null;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(LEGACY_IDB_NAME, 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onupgradeneeded = () => {
        // Eski baza bo'sh bo'lsa darhol yopamiz
        req.transaction?.abort();
      };
    });
    try {
      if (!db.objectStoreNames.contains(LEGACY_IDB_STORE)) return null;
      return await new Promise<FamilyVaultSchema | null>((resolve) => {
        const tx = db.transaction(LEGACY_IDB_STORE, 'readonly');
        const req = tx.objectStore(LEGACY_IDB_STORE).get(LEGACY_IDB_RECORD_KEY);
        req.onsuccess = () => resolve(normalizeState(req.result));
        req.onerror = () => resolve(null);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

function readFromLocalStorage(): FamilyVaultSchema | null {
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const normalized = normalizeState(JSON.parse(rawV2));
      if (normalized) return normalized;
    }
    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as { documents?: DocumentItem[] };
      if (Array.isArray(legacy?.documents)) {
        return createDefaultState(legacy.documents);
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function migrateStateIntoV2(source: FamilyVaultSchema): Promise<FamilyVaultSchema> {
  const hydratedDocs: DocumentItem[] = [];
  for (const doc of source.documents) {
    if (doc.imageDataUrl && doc.imageDataUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(doc.imageDataUrl);
      await writeV2ImageBlob(doc.id, blob);
      hydratedDocs.push({
        ...doc,
        sizeBytes: blob.size,
        imageDataUrl: URL.createObjectURL(blob),
      });
    } else {
      hydratedDocs.push(doc);
    }
  }

  const migrated: FamilyVaultSchema = {
    ...source,
    version: SCHEMA_VERSION,
    documents: hydratedDocs,
  };
  await writeV2Metadata(migrated);
  return migrated;
}

/* ---------- Asosiy eksport qilinadigan funksiyalar ---------- */

export interface LoadVaultResult {
  state: FamilyVaultSchema;
  error: StorageError | null;
  bytesUsed: number;
  quotaBytes: number;
  backend: 'indexeddb' | 'localstorage';
}

export async function loadVaultStateAsync(): Promise<LoadVaultResult> {
  void requestPersistentStorageBestEffort();

  try {
    const existingMeta = await readV2Metadata();
    if (existingMeta) {
      const imageBlobs = await readAllV2Images();
      const hydratedDocs = existingMeta.documents.map((doc) => {
        const blob = imageBlobs.get(doc.id);
        return blob
          ? {
              ...doc,
              sizeBytes: doc.sizeBytes || blob.size,
              imageDataUrl: URL.createObjectURL(blob),
            }
          : doc;
      });
      const hydrated: FamilyVaultSchema = {
        ...existingMeta,
        documents: hydratedDocs,
      };
      return {
        state: hydrated,
        error: null,
        bytesUsed: estimateStateBytes(hydrated),
        quotaBytes: ESTIMATED_QUOTA_BYTES,
        backend: 'indexeddb',
      };
    }

    // Eski IndexedDB v1 (20 MB) yoki localStorage dan avtomatik ko'chirish
    const legacySource = (await readLegacyIndexedDbV1()) ?? readFromLocalStorage();
    if (legacySource) {
      const migrated = await migrateStateIntoV2(legacySource);
      return {
        state: migrated,
        error: null,
        bytesUsed: estimateStateBytes(migrated),
        quotaBytes: ESTIMATED_QUOTA_BYTES,
        backend: 'indexeddb',
      };
    }

    const fresh = createDefaultState();
    return {
      state: fresh,
      error: null,
      bytesUsed: estimateStateBytes(fresh),
      quotaBytes: ESTIMATED_QUOTA_BYTES,
      backend: 'indexeddb',
    };
  } catch {
    // IndexedDB cheklangan bo'lsa, localStorage ga tushamiz
    const fallback = readFromLocalStorage() ?? createDefaultState();
    return {
      state: fallback,
      error: null,
      bytesUsed: estimateStateBytes(fallback),
      quotaBytes: FALLBACK_QUOTA_BYTES,
      backend: 'localstorage',
    };
  }
}

export interface SaveDelta {
  putImage?: { id: string; dataUrl: string };
  deleteImageId?: string;
}

/**
 * Faqat o'zgargan rasm Blob ini va yengil metama'lumotlarni yozadi.
 * Bu 500 MB hujjat bo'lganda ham juda tez ishlaydi.
 */
export async function saveVaultStateAsync(
  state: FamilyVaultSchema,
  backend: 'indexeddb' | 'localstorage',
  delta?: SaveDelta
): Promise<{
  ok: boolean;
  error: StorageError | null;
  bytesWritten: number;
}> {
  const bytesWritten = estimateStateBytes(state);
  const quotaBytes =
    backend === 'indexeddb' ? ESTIMATED_QUOTA_BYTES : FALLBACK_QUOTA_BYTES;

  if (bytesWritten > quotaBytes) {
    const limitLabel = backend === 'indexeddb' ? '500 MB' : '5 MB';
    return {
      ok: false,
      bytesWritten: 0,
      error: {
        code: 'quota_exceeded',
        message: `Xotira chegarasiga yetildi (${limitLabel}). Yangi hujjat saqlash uchun eski hujjatlardan birini o'chiring.`,
      },
    };
  }

  if (backend === 'indexeddb') {
    try {
      if (delta?.putImage) {
        const blob = delta.putImage.dataUrl.startsWith('data:')
          ? dataUrlToBlob(delta.putImage.dataUrl)
          : null;
        if (blob) {
          await writeV2ImageBlob(delta.putImage.id, blob);
        }
      }
      if (delta?.deleteImageId) {
        await deleteV2ImageBlob(delta.deleteImageId);
      }
      await writeV2Metadata(state);
      return { ok: true, error: null, bytesWritten };
    } catch (err) {
      if (isQuotaExceededError(err)) {
        return {
          ok: false,
          bytesWritten: 0,
          error: {
            code: 'quota_exceeded',
            message:
              "Qurilma disk xotirasi to'ldi. Joy bo'shatish uchun eski hujjatlarni o'chiring.",
          },
        };
      }
      return {
        ok: false,
        bytesWritten: 0,
        error: {
          code: 'unavailable',
          message:
            "Ma'lumotlarni IndexedDB xotirasiga yozib bo'lmadi. Brauzer sozlamalarini tekshiring.",
        },
      };
    }
  }

  // Fallback: localStorage
  try {
    const trimmedState: FamilyVaultSchema = {
      ...state,
      version: SCHEMA_VERSION,
      accessLogs: state.accessLogs.slice(0, MAX_ACCESS_LOGS),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmedState));
    return { ok: true, error: null, bytesWritten };
  } catch (err) {
    if (isQuotaExceededError(err)) {
      return {
        ok: false,
        bytesWritten: 0,
        error: {
          code: 'quota_exceeded',
          message:
            "Xotira to'ldi: bu hujjatni saqlab bo'lmadi. Joy bo'shatish uchun eski hujjatlarni o'chiring.",
        },
      };
    }
    return {
      ok: false,
      bytesWritten: 0,
      error: {
        code: 'unavailable',
        message:
          "Ma'lumotlarni brauzer xotirasiga saqlab bo'lmadi. Maxfiy rejimni tekshiring.",
      },
    };
  }
}
