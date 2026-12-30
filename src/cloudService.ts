/*
 * Cloud Firestore bilan ishlovchi xavfsiz xizmat moduli.
 * Barcha operatsiyalar firebase-blueprint.json chegaralari va firestore.rules bilan sinxron.
 * Rasm fayllari alohida write-once `documentImages` hujjatida saqlanadi va qurilmada keshlanadi.
 */

import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isSafeImageDataUrl } from './imageUtils';
import {
  CATEGORIES,
  MAX_DOCUMENT_PAGES,
  type AccessLogEntry,
  type CategoryId,
  type DocumentItem,
  type FamilyGroup,
  type FamilyMember,
  type InviteRecord,
  type MemberRole,
  type PermissionGrant,
  type PermissionScope,
} from './types';

/* ---------- Blueprint chegaralari ---------- */
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const CODE_REGEX = /^[A-Z0-9]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const PINFL_REGEX = /^[0-9A-Za-z\s-]{0,20}$/;

export const CLOUD_LIMITS = {
  DISPLAY_NAME_MAX: 60,
  GROUP_NAME_MAX: 60,
  CONTACT_MAX: 80,
  EMAIL_MAX: 120,
  DOC_TITLE_MAX: 120,
  DOC_NOTE_MAX: 320,
  DOC_DATE_MAX: 10,
  DOC_NUMBER_MAX: 40,
  DOC_PINFL_MAX: 20,
  IMAGE_DATA_URL_MAX: 750000,
  IMAGE_DATA_URL_MIN: 20,
} as const;

const IMAGE_CACHE_DB = 'hujjatlarim_cloud_img_cache_v1';
const IMAGE_CACHE_STORE = 'images';

function openImageCache(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IMAGE_CACHE_DB, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IMAGE_CACHE_STORE)) {
          database.createObjectStore(IMAGE_CACHE_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getCachedImage(key: string): Promise<string | null> {
  const cacheDb = await openImageCache();
  if (!cacheDb) return null;
  return new Promise((resolve) => {
    try {
      const tx = cacheDb.transaction(IMAGE_CACHE_STORE, 'readonly');
      const req = tx.objectStore(IMAGE_CACHE_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function setCachedImage(key: string, dataUrl: string): Promise<void> {
  const cacheDb = await openImageCache();
  if (!cacheDb) return;
  try {
    const tx = cacheDb.transaction(IMAGE_CACHE_STORE, 'readwrite');
    tx.objectStore(IMAGE_CACHE_STORE).put(dataUrl, key);
  } catch {
    // ignore cache errors
  }
}

async function deleteCachedImage(key: string): Promise<void> {
  const cacheDb = await openImageCache();
  if (!cacheDb) return;
  try {
    const tx = cacheDb.transaction(IMAGE_CACHE_STORE, 'readwrite');
    tx.objectStore(IMAGE_CACHE_STORE).delete(key);
  } catch {
    // ignore
  }
}

export async function clearImageCache(): Promise<void> {
  const cacheDb = await openImageCache();
  if (!cacheDb) return;
  return new Promise((resolve) => {
    try {
      const tx = cacheDb.transaction(IMAGE_CACHE_STORE, 'readwrite');
      tx.objectStore(IMAGE_CACHE_STORE).clear();
      tx.oncomplete = () => {
        cacheDb.close();
        resolve();
      };
      tx.onerror = () => {
        cacheDb.close();
        resolve();
      };
    } catch {
      resolve();
    }
  });
}

function clamp(str: string, max: number): string {
  return str.trim().slice(0, max);
}

function isValidCloudId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function toIsoOrNull(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return null;
}

export function createCloudId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    const raw = crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
    return `${prefix}_${raw}`.slice(0, 64);
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`.slice(0, 64);
}

export function createCloudInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 belgili alifbo (2^5)
  const bytes = new Uint8Array(12); // 12 belgi = 60 bit entropiya
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < bytes.length; i += 1) {
    code += alphabet[bytes[i] & 31];
  }
  return code;
}

export function buildPermissionDocId(
  ownerId: string,
  granteeId: string,
  scope: PermissionScope,
  categoryId: CategoryId,
  documentId?: string
): string {
  return scope === 'document' && documentId
    ? `${ownerId}_${granteeId}_doc_${documentId}`
    : `${ownerId}_${granteeId}_cat_${categoryId}`;
}

/* ---------- 1. Foydalanuvchi profili (PII alohida saqlanadi) ---------- */

export async function ensureUserProfile(
  user: User
): Promise<{ displayName: string; contact: string }> {
  const uid = user.uid;
  const fallbackName = clamp(
    user.displayName || user.email?.split('@')[0] || 'Foydalanuvchi',
    CLOUD_LIMITS.DISPLAY_NAME_MAX
  );
  const publicPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/profile`;

  let displayName = fallbackName;
  let contact = '';

  try {
    const publicRef = doc(db, 'users', uid);
    const publicSnap = await getDoc(publicRef);
    if (!publicSnap.exists()) {
      const safePhoto =
        user.photoURL && user.photoURL.startsWith('https://')
          ? clamp(user.photoURL, 500)
          : undefined;
      await setDoc(publicRef, {
        uid,
        displayName: fallbackName,
        ...(safePhoto ? { photoURL: safePhoto } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = publicSnap.data();
      if (typeof data.displayName === 'string' && data.displayName.trim()) {
        displayName = data.displayName.trim();
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, publicPath);
  }

  try {
    const privateRef = doc(db, 'users', uid, 'private', 'profile');
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email: clamp(user.email || '', CLOUD_LIMITS.EMAIL_MAX),
        contact: '',
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = privateSnap.data();
      contact = typeof data.contact === 'string' ? data.contact : '';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  return { displayName, contact };
}

export async function updateUserProfileCloud(
  uid: string,
  displayName: string,
  contact: string,
  groups: FamilyGroup[]
): Promise<void> {
  const cleanName = clamp(displayName, CLOUD_LIMITS.DISPLAY_NAME_MAX);
  const cleanContact = clamp(contact, CLOUD_LIMITS.CONTACT_MAX);
  if (!cleanName) return;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'private', 'profile'), {
      contact: cleanContact,
      updatedAt: serverTimestamp(),
    });
    for (const grp of groups) {
      batch.update(doc(db, 'groups', grp.id, 'members', uid), {
        name: cleanName,
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

/* ---------- 2. Oila guruhlari va a'zolar (real vaqtda) ---------- */

export function subscribeToMyGroups(
  uid: string,
  onGroups: (groups: FamilyGroup[]) => void
): Unsubscribe {
  const memberSubs = new Map<string, Unsubscribe>();
  const groupDataMap = new Map<string, Omit<FamilyGroup, 'members'>>();
  const groupMembersMap = new Map<string, FamilyMember[]>();
  let active = true;

  const emit = () => {
    if (!active) return;
    const list: FamilyGroup[] = [];
    for (const [gid, g] of groupDataMap.entries()) {
      list.push({
        ...g,
        members: groupMembersMap.get(gid) ?? [],
      });
    }
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    onGroups(list);
  };

  const indexRef = collection(db, 'users', uid, 'groupMemberships');
  const q = query(indexRef, limit(20));

  const indexUnsub = onSnapshot(
    q,
    async (snapshot) => {
      const currentIds = new Set<string>();
      for (const d of snapshot.docs) {
        currentIds.add(d.id);
      }

      // Chiqarilgan guruhlar tinglovchilarini tozalash
      for (const [gid, unsub] of memberSubs.entries()) {
        if (!currentIds.has(gid)) {
          unsub();
          memberSubs.delete(gid);
          groupDataMap.delete(gid);
          groupMembersMap.delete(gid);
        }
      }

      for (const gid of currentIds) {
        if (memberSubs.has(gid)) continue;

        try {
          const gSnap = await getDoc(doc(db, 'groups', gid));
          if (!gSnap.exists()) continue;
          const gd = gSnap.data();
          groupDataMap.set(gid, {
            id: gid,
            name: String(gd.name ?? 'Oila guruhi'),
            ownerId: String(gd.ownerId ?? ''),
            createdAt: toIsoString(gd.createdAt),
          });
        } catch (err) {
          console.warn('Guruhni o‘qishda xatolik:', gid, err);
          continue;
        }

        const membersRef = collection(db, 'groups', gid, 'members');
        const unsub = onSnapshot(
          query(membersRef, limit(50)),
          (mSnap) => {
            const members: FamilyMember[] = mSnap.docs.map((md) => {
              const m = md.data();
              return {
                userId: String(m.userId ?? md.id),
                name: String(m.name ?? "A'zo"),
                role: m.role === 'admin' ? 'admin' : 'member',
                shareAllDocs: m.shareAllDocs !== false,
                joinedAt: toIsoString(m.joinedAt),
              };
            });
            groupMembersMap.set(gid, members);
            emit();
          },
          (err) => {
            console.warn('Guruh a’zolarini tinglashda xatolik:', gid, err);
            memberSubs.delete(gid);
            groupDataMap.delete(gid);
            groupMembersMap.delete(gid);
            emit();
          }
        );
        memberSubs.set(gid, unsub);
      }

      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/groupMemberships`)
  );

  return () => {
    active = false;
    indexUnsub();
    for (const unsub of memberSubs.values()) {
      unsub();
    }
    memberSubs.clear();
  };
}

const MAX_SHARED_GROUPS = 3;

function normalizeSharedGroupIds(ids: string[]): string[] {
  const unique: string[] = [];
  for (const id of ids) {
    if (isValidCloudId(id) && !unique.includes(id)) {
      unique.push(id);
    }
  }
  return unique.slice(0, MAX_SHARED_GROUPS);
}

async function readUserSharedGroupIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return [];
    const raw = snap.data().sharedGroupIds;
    if (!Array.isArray(raw)) return [];
    return raw.filter((v): v is string => typeof v === 'string' && isValidCloudId(v));
  } catch {
    return [];
  }
}

export async function syncMySharedGroupIdsCloud(
  uid: string,
  desiredGroupIds: string[]
): Promise<void> {
  const normalizedDesired = normalizeSharedGroupIds(desiredGroupIds).sort();
  try {
    const existing = normalizeSharedGroupIds(await readUserSharedGroupIds(uid)).sort();
    const same =
      existing.length === normalizedDesired.length &&
      existing.every((val, idx) => val === normalizedDesired[idx]);
    if (same) return;
    await updateDoc(doc(db, 'users', uid), {
      sharedGroupIds: normalizedDesired,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Guruh ulashish ro‘yxatini sinxronlab bo‘lmadi:', err);
  }
}

export async function setGroupShareAllDocsCloud(
  uid: string,
  groupId: string,
  enabled: boolean,
  currentGroups: FamilyGroup[]
): Promise<void> {
  const otherShared = currentGroups
    .filter((g) => g.id !== groupId)
    .filter((g) => {
      const me = g.members.find((m) => m.userId === uid);
      return me ? me.shareAllDocs !== false : false;
    })
    .map((g) => g.id);
  const nextIds = normalizeSharedGroupIds(
    enabled ? [groupId, ...otherShared] : otherShared
  ).sort();

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'groups', groupId, 'members', uid), {
      shareAllDocs: enabled,
    });
    batch.update(doc(db, 'users', uid), {
      sharedGroupIds: nextIds,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/members/${uid}`);
  }
}

export async function createGroupCloud(
  uid: string,
  displayName: string,
  groupName: string,
  shareAllDocs = true
): Promise<string> {
  const cleanName = clamp(groupName, CLOUD_LIMITS.GROUP_NAME_MAX);
  const cleanUser = clamp(displayName, CLOUD_LIMITS.DISPLAY_NAME_MAX);
  if (!cleanName) throw new Error('Guruh nomini kiriting.');

  const groupId = createCloudId('grp');
  const existingIds = shareAllDocs ? await readUserSharedGroupIds(uid) : [];
  const nextSharedIds = shareAllDocs
    ? normalizeSharedGroupIds([groupId, ...existingIds]).sort()
    : [];
  const batch = writeBatch(db);

  batch.set(doc(db, 'groups', groupId), {
    id: groupId,
    name: cleanName,
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'groups', groupId, 'members', uid), {
    userId: uid,
    name: cleanUser,
    role: 'admin',
    shareAllDocs,
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'groupMemberships', groupId), {
    groupId,
    groupName: cleanName,
    role: 'admin',
    joinedAt: serverTimestamp(),
  });
  if (shareAllDocs) {
    batch.update(doc(db, 'users', uid), {
      sharedGroupIds: nextSharedIds,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return groupId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `groups/${groupId}`);
  }
}

export async function changeMemberRoleCloud(
  groupId: string,
  memberUserId: string,
  role: MemberRole
): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId, 'members', memberUserId), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/members/${memberUserId}`);
  }
}

export async function removeMemberCloud(
  groupId: string,
  memberUserId: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', groupId, 'members', memberUserId));
    batch.delete(doc(db, 'users', memberUserId, 'groupMemberships', groupId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${groupId}/members/${memberUserId}`);
  }
}

export async function leaveGroupCloud(
  uid: string,
  groupId: string
): Promise<void> {
  const existingIds = await readUserSharedGroupIds(uid);
  const nextSharedIds = existingIds.filter((id) => id !== groupId);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', groupId, 'members', uid));
    batch.delete(doc(db, 'users', uid, 'groupMemberships', groupId));
    if (existingIds.includes(groupId)) {
      batch.update(doc(db, 'users', uid), {
        sharedGroupIds: normalizeSharedGroupIds(nextSharedIds).sort(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${groupId}/members/${uid}`);
  }
}

export async function deleteGroupCloud(group: FamilyGroup): Promise<void> {
  const existingIds = await readUserSharedGroupIds(group.ownerId);
  const nextSharedIds = existingIds.filter((id) => id !== group.id);
  try {
    const batch = writeBatch(db);
    for (const m of group.members) {
      batch.delete(doc(db, 'groups', group.id, 'members', m.userId));
      batch.delete(doc(db, 'users', m.userId, 'groupMemberships', group.id));
    }
    if (existingIds.includes(group.id)) {
      batch.update(doc(db, 'users', group.ownerId), {
        sharedGroupIds: normalizeSharedGroupIds(nextSharedIds).sort(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, 'groups', group.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${group.id}`);
  }
}

/* ---------- 3. Taklif havolalari (turli telefonlardan qo'shilish) ---------- */

export async function createInviteCloud(
  uid: string,
  displayName: string,
  group: FamilyGroup,
  payload: { suggestedName?: string; role: MemberRole }
): Promise<InviteRecord> {
  const code = createCloudInviteCode();
  const expiresDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const cleanSuggested = payload.suggestedName
    ? clamp(payload.suggestedName, CLOUD_LIMITS.DISPLAY_NAME_MAX)
    : undefined;

  const data: Record<string, unknown> = {
    code,
    groupId: group.id,
    groupName: clamp(group.name, CLOUD_LIMITS.GROUP_NAME_MAX),
    role: payload.role,
    invitedById: uid,
    invitedByName: clamp(displayName, CLOUD_LIMITS.DISPLAY_NAME_MAX),
    used: false,
    acceptedByUserId: null,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expiresDate),
  };
  if (cleanSuggested) {
    data.suggestedName = cleanSuggested;
  }

  try {
    await setDoc(doc(db, 'invites', code), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invites/${code}`);
  }

  return {
    code,
    groupId: group.id,
    groupName: group.name,
    contact: cleanSuggested ?? 'Taklif havolasi',
    suggestedName: cleanSuggested,
    role: payload.role,
    invitedById: uid,
    invitedByName: displayName,
    createdAt: new Date().toISOString(),
    expiresAt: expiresDate.toISOString(),
  };
}

export function subscribeToMyInvites(
  uid: string,
  onInvites: (invites: InviteRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'invites'),
    where('invitedById', '==', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: InviteRecord[] = snap.docs.map((d) => {
        const v = d.data();
        return {
          code: String(v.code ?? d.id),
          groupId: String(v.groupId ?? ''),
          groupName: String(v.groupName ?? ''),
          contact: typeof v.suggestedName === 'string' && v.suggestedName ? v.suggestedName : 'Taklif havolasi',
          suggestedName: typeof v.suggestedName === 'string' ? v.suggestedName : undefined,
          role: v.role === 'admin' ? 'admin' : 'member',
          invitedById: String(v.invitedById ?? ''),
          invitedByName: String(v.invitedByName ?? ''),
          createdAt: toIsoString(v.createdAt),
          expiresAt: toIsoString(v.expiresAt),
          acceptedByUserId: typeof v.acceptedByUserId === 'string' ? v.acceptedByUserId : undefined,
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onInvites(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'invites')
  );
}

export async function revokeInviteCloud(code: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invites', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invites/${code}`);
  }
}

export async function lookupInviteCloud(code: string): Promise<InviteRecord | null> {
  const clean = code.trim().toUpperCase();
  if (!CODE_REGEX.test(clean) || clean.length < 6 || clean.length > 16) {
    return null;
  }
  try {
    const snap = await getDoc(doc(db, 'invites', clean));
    if (!snap.exists()) return null;
    const v = snap.data();
    return {
      code: clean,
      groupId: String(v.groupId ?? ''),
      groupName: String(v.groupName ?? ''),
      contact: typeof v.suggestedName === 'string' ? v.suggestedName : '',
      suggestedName: typeof v.suggestedName === 'string' ? v.suggestedName : undefined,
      role: v.role === 'admin' ? 'admin' : 'member',
      invitedById: String(v.invitedById ?? ''),
      invitedByName: String(v.invitedByName ?? ''),
      createdAt: toIsoString(v.createdAt),
      expiresAt: toIsoString(v.expiresAt),
      acceptedByUserId: typeof v.acceptedByUserId === 'string' ? v.acceptedByUserId : undefined,
    };
  } catch (err) {
    console.warn('Taklif kodini qidirishda xatolik:', err);
    return null;
  }
}

export async function acceptInviteCloud(
  uid: string,
  memberName: string,
  code: string,
  shareAllDocs = true
): Promise<{ ok: boolean; error?: string; groupId?: string; groupName?: string }> {
  const cleanCode = code.trim().toUpperCase();
  const cleanName = clamp(memberName, CLOUD_LIMITS.DISPLAY_NAME_MAX);
  if (!CODE_REGEX.test(cleanCode) || cleanCode.length < 6 || cleanCode.length > 16) {
    return { ok: false, error: 'Taklif kodi noto‘g‘ri.' };
  }
  if (!cleanName) {
    return { ok: false, error: 'Iltimos, ismingizni kiriting.' };
  }

  const invite = await lookupInviteCloud(cleanCode);
  if (!invite) {
    return { ok: false, error: 'Bunday taklif kodi topilmadi.' };
  }
  if (invite.acceptedByUserId) {
    return { ok: false, error: 'Bu taklif kodi allaqachon ishlatilgan.' };
  }
  if (new Date(invite.expiresAt).getTime() <= Date.now()) {
    return { ok: false, error: 'Bu taklif havolasining muddati tugagan.' };
  }

  const existingIds = shareAllDocs ? await readUserSharedGroupIds(uid) : [];
  const nextSharedIds = shareAllDocs
    ? normalizeSharedGroupIds([invite.groupId, ...existingIds]).sort()
    : [];

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', invite.groupId, 'members', uid), {
    userId: uid,
    name: cleanName,
    role: invite.role,
    shareAllDocs,
    inviteCode: cleanCode,
    joinedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'invites', cleanCode), {
    used: true,
    acceptedByUserId: uid,
  });
  batch.set(doc(db, 'users', uid, 'groupMemberships', invite.groupId), {
    groupId: invite.groupId,
    groupName: clamp(invite.groupName, CLOUD_LIMITS.GROUP_NAME_MAX),
    role: invite.role,
    joinedAt: serverTimestamp(),
  });
  if (shareAllDocs) {
    batch.update(doc(db, 'users', uid), {
      sharedGroupIds: nextSharedIds,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { ok: true, groupId: invite.groupId, groupName: invite.groupName };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `invites/${cleanCode}`);
  }
}

/* ---------- 4. Shaxsiy hujjatlar va alohida saqlanadigan rasmlar ---------- */

export async function fetchDocumentImageCloud(
  ownerId: string,
  categoryId: CategoryId,
  docId: string
): Promise<string> {
  if (!isValidCloudId(ownerId) || !isValidCloudId(docId)) return '';
  const cacheKey = `${ownerId}_${categoryId}_${docId}`;
  const cached = await getCachedImage(cacheKey);
  if (cached && isSafeImageDataUrl(cached)) return cached;

  const path = `users/${ownerId}/categories/${categoryId}/documentImages/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'users', ownerId, 'categories', categoryId, 'documentImages', docId));
    if (!snap.exists()) return '';
    const dataUrl = String(snap.data().imageDataUrl ?? '');
    if (dataUrl && isSafeImageDataUrl(dataUrl)) {
      await setCachedImage(cacheKey, dataUrl);
      return dataUrl;
    }
    return '';
  } catch (err) {
    console.warn('Rasmni yuklab bo‘lmadi:', path, err);
    return '';
  }
}

function mapDocSnapshot(
  docId: string,
  fallbackOwnerId: string,
  categoryId: CategoryId,
  v: Record<string, unknown>
): DocumentItem {
  const rawPageCount = typeof v.pageCount === 'number' ? Math.round(v.pageCount) : 1;
  return {
    id: String(v.id ?? docId),
    ownerId: String(v.ownerId ?? fallbackOwnerId),
    categoryId,
    title: String(v.title ?? ''),
    date: typeof v.date === 'string' && v.date ? v.date : undefined,
    issuedDate: typeof v.issuedDate === 'string' && v.issuedDate ? v.issuedDate : undefined,
    expiryDate: typeof v.expiryDate === 'string' && v.expiryDate ? v.expiryDate : undefined,
    docNumber: typeof v.docNumber === 'string' && v.docNumber ? v.docNumber : undefined,
    pinfl: typeof v.pinfl === 'string' && v.pinfl ? v.pinfl : undefined,
    pageCount: Math.max(1, Math.min(MAX_DOCUMENT_PAGES, rawPageCount)),
    note: typeof v.note === 'string' ? v.note : undefined,
    imageDataUrl: '',
    imageWidth: Number(v.imageWidth ?? 800),
    imageHeight: Number(v.imageHeight ?? 600),
    sizeBytes: Number(v.sizeBytes ?? 0),
    originalSizeBytes:
      typeof v.originalSizeBytes === 'number' ? v.originalSizeBytes : undefined,
    createdAt: toIsoString(v.createdAt),
  };
}

export async function fetchDocumentPagesCloud(
  ownerId: string,
  categoryId: CategoryId,
  docId: string,
  pageCount: number
): Promise<string[]> {
  if (!isValidCloudId(ownerId) || !isValidCloudId(docId)) return [];
  const total = Math.max(1, Math.min(MAX_DOCUMENT_PAGES, Math.round(pageCount)));
  if (total <= 1) return [];

  const indices: number[] = [];
  for (let i = 2; i <= total; i += 1) {
    indices.push(i);
  }

  return Promise.all(
    indices.map(async (pageNum) => {
      const pageKey = String(pageNum);
      const cacheKey = `${ownerId}_${categoryId}_${docId}_p${pageKey}`;
      const cached = await getCachedImage(cacheKey);
      if (cached && isSafeImageDataUrl(cached)) return cached;

      const path = `users/${ownerId}/categories/${categoryId}/documentImages/${docId}/pages/${pageKey}`;
      try {
        const snap = await getDoc(
          doc(db, 'users', ownerId, 'categories', categoryId, 'documentImages', docId, 'pages', pageKey)
        );
        if (!snap.exists()) return '';
        const dataUrl = String(snap.data().imageDataUrl ?? '');
        if (dataUrl && isSafeImageDataUrl(dataUrl)) {
          await setCachedImage(cacheKey, dataUrl);
          return dataUrl;
        }
        return '';
      } catch (err) {
        console.warn('Sahifani yuklab bo‘lmadi:', path, err);
        return '';
      }
    })
  );
}

export async function addDocumentPageCloud(
  uid: string,
  docItem: DocumentItem,
  imageDataUrl: string
): Promise<number> {
  if (!isValidCloudId(docItem.id)) {
    throw new Error('Hujjat ID noto‘g‘ri.');
  }
  if (
    !isSafeImageDataUrl(imageDataUrl) ||
    imageDataUrl.length < CLOUD_LIMITS.IMAGE_DATA_URL_MIN ||
    imageDataUrl.length > CLOUD_LIMITS.IMAGE_DATA_URL_MAX
  ) {
    throw new Error('Rasm hajmi bulutli saqlash chegarasidan katta.');
  }
  const currentCount = Math.max(1, Math.min(MAX_DOCUMENT_PAGES, Math.round(docItem.pageCount ?? 1)));
  if (currentCount >= MAX_DOCUMENT_PAGES) {
    throw new Error(`Maksimal ${MAX_DOCUMENT_PAGES} ta sahifa saqlash mumkin.`);
  }
  const nextPageNum = currentCount + 1;
  const pageIndex = String(nextPageNum);

  const batch = writeBatch(db);
  batch.set(
    doc(
      db,
      'users',
      uid,
      'categories',
      docItem.categoryId,
      'documentImages',
      docItem.id,
      'pages',
      pageIndex
    ),
    {
      id: pageIndex,
      docId: docItem.id,
      ownerId: uid,
      categoryId: docItem.categoryId,
      pageNumber: nextPageNum,
      imageDataUrl,
      createdAt: serverTimestamp(),
    }
  );
  batch.update(
    doc(db, 'users', uid, 'categories', docItem.categoryId, 'documents', docItem.id),
    {
      pageCount: nextPageNum,
      updatedAt: serverTimestamp(),
    }
  );

  try {
    await setCachedImage(
      `${uid}_${docItem.categoryId}_${docItem.id}_p${pageIndex}`,
      imageDataUrl
    );
    await batch.commit();
    return nextPageNum;
  } catch (err) {
    await deleteCachedImage(`${uid}_${docItem.categoryId}_${docItem.id}_p${pageIndex}`);
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `users/${uid}/categories/${docItem.categoryId}/documentImages/${docItem.id}/pages/${pageIndex}`
    );
  }
}

export async function updateDocumentMetadataCloud(
  uid: string,
  docItem: DocumentItem,
  patch: {
    title: string;
    date?: string;
    issuedDate?: string;
    expiryDate?: string;
    docNumber?: string;
    pinfl?: string;
    note?: string;
  }
): Promise<void> {
  if (!isValidCloudId(docItem.id)) {
    throw new Error('Hujjat ID noto‘g‘ri.');
  }
  const cleanTitle = clamp(patch.title, CLOUD_LIMITS.DOC_TITLE_MAX);
  if (!cleanTitle) {
    throw new Error('Hujjat nomini kiriting.');
  }

  const updateData: Record<string, unknown> = {
    title: cleanTitle,
    updatedAt: serverTimestamp(),
  };

  const cleanDate = patch.date?.trim() ?? '';
  updateData.date = cleanDate && DATE_REGEX.test(cleanDate) ? clamp(cleanDate, CLOUD_LIMITS.DOC_DATE_MAX) : '';

  const cleanIssued = patch.issuedDate?.trim() ?? '';
  updateData.issuedDate =
    cleanIssued && DATE_REGEX.test(cleanIssued) ? clamp(cleanIssued, CLOUD_LIMITS.DOC_DATE_MAX) : '';

  const cleanExpiry = patch.expiryDate?.trim() ?? '';
  updateData.expiryDate =
    cleanExpiry && DATE_REGEX.test(cleanExpiry) ? clamp(cleanExpiry, CLOUD_LIMITS.DOC_DATE_MAX) : '';

  updateData.docNumber = patch.docNumber?.trim()
    ? clamp(patch.docNumber, CLOUD_LIMITS.DOC_NUMBER_MAX)
    : '';

  const cleanPinfl = patch.pinfl?.trim() ?? '';
  updateData.pinfl =
    cleanPinfl && PINFL_REGEX.test(cleanPinfl) ? clamp(cleanPinfl, CLOUD_LIMITS.DOC_PINFL_MAX) : '';

  updateData.note = patch.note?.trim() ? clamp(patch.note, CLOUD_LIMITS.DOC_NOTE_MAX) : '';

  try {
    await updateDoc(
      doc(db, 'users', uid, 'categories', docItem.categoryId, 'documents', docItem.id),
      updateData
    );
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `users/${uid}/categories/${docItem.categoryId}/documents/${docItem.id}`
    );
  }
}

export async function uploadDocumentCloud(
  uid: string,
  docItem: DocumentItem
): Promise<void> {
  if (!isValidCloudId(docItem.id)) {
    throw new Error('Hujjat ID noto‘g‘ri.');
  }
  if (
    !isSafeImageDataUrl(docItem.imageDataUrl) ||
    docItem.imageDataUrl.length < CLOUD_LIMITS.IMAGE_DATA_URL_MIN ||
    docItem.imageDataUrl.length > CLOUD_LIMITS.IMAGE_DATA_URL_MAX
  ) {
    throw new Error("Rasm hajmi bulutli saqlash chegarasidan katta. Kichikroq rasm tanlang.");
  }

  const cleanTitle = clamp(docItem.title, CLOUD_LIMITS.DOC_TITLE_MAX);
  if (!cleanTitle) {
    throw new Error('Hujjat nomini kiriting.');
  }

  const extraPages = (docItem.extraPages ?? [])
    .slice(0, MAX_DOCUMENT_PAGES - 1)
    .filter(
      (url) =>
        isSafeImageDataUrl(url) &&
        url.length >= CLOUD_LIMITS.IMAGE_DATA_URL_MIN &&
        url.length <= CLOUD_LIMITS.IMAGE_DATA_URL_MAX
    );
  const pageCount = 1 + extraPages.length;

  const metaData: Record<string, unknown> = {
    id: docItem.id,
    ownerId: uid,
    categoryId: docItem.categoryId,
    title: cleanTitle,
    pageCount,
    imageWidth: Math.max(1, Math.min(5000, Math.round(docItem.imageWidth))),
    imageHeight: Math.max(1, Math.min(5000, Math.round(docItem.imageHeight))),
    sizeBytes: Math.max(1, Math.min(1000000, Math.round(docItem.sizeBytes))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const cleanDate = docItem.date?.trim() ?? '';
  if (cleanDate && DATE_REGEX.test(cleanDate)) {
    metaData.date = clamp(cleanDate, CLOUD_LIMITS.DOC_DATE_MAX);
  }
  const cleanIssuedDate = docItem.issuedDate?.trim() ?? '';
  if (cleanIssuedDate && DATE_REGEX.test(cleanIssuedDate)) {
    metaData.issuedDate = clamp(cleanIssuedDate, CLOUD_LIMITS.DOC_DATE_MAX);
  }
  const cleanExpiryDate = docItem.expiryDate?.trim() ?? '';
  if (cleanExpiryDate && DATE_REGEX.test(cleanExpiryDate)) {
    metaData.expiryDate = clamp(cleanExpiryDate, CLOUD_LIMITS.DOC_DATE_MAX);
  }
  const cleanDocNumber = docItem.docNumber?.trim() ?? '';
  if (cleanDocNumber) {
    metaData.docNumber = clamp(cleanDocNumber, CLOUD_LIMITS.DOC_NUMBER_MAX);
  }
  const cleanPinfl = docItem.pinfl?.trim() ?? '';
  if (cleanPinfl && PINFL_REGEX.test(cleanPinfl)) {
    metaData.pinfl = clamp(cleanPinfl, CLOUD_LIMITS.DOC_PINFL_MAX);
  }
  if (docItem.note?.trim()) {
    metaData.note = clamp(docItem.note, CLOUD_LIMITS.DOC_NOTE_MAX);
  }
  if (typeof docItem.originalSizeBytes === 'number' && docItem.originalSizeBytes >= 0) {
    metaData.originalSizeBytes = Math.min(50000000, Math.round(docItem.originalSizeBytes));
  }

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'users', uid, 'categories', docItem.categoryId, 'documents', docItem.id),
    metaData
  );
  batch.set(
    doc(db, 'users', uid, 'categories', docItem.categoryId, 'documentImages', docItem.id),
    {
      id: docItem.id,
      ownerId: uid,
      categoryId: docItem.categoryId,
      imageDataUrl: docItem.imageDataUrl,
      createdAt: serverTimestamp(),
    }
  );

  extraPages.forEach((dataUrl, idx) => {
    const pageNum = idx + 2;
    const pageIndex = String(pageNum);
    batch.set(
      doc(
        db,
        'users',
        uid,
        'categories',
        docItem.categoryId,
        'documentImages',
        docItem.id,
        'pages',
        pageIndex
      ),
      {
        id: pageIndex,
        docId: docItem.id,
        ownerId: uid,
        categoryId: docItem.categoryId,
        pageNumber: pageNum,
        imageDataUrl: dataUrl,
        createdAt: serverTimestamp(),
      }
    );
  });

  try {
    await batch.commit();
    await setCachedImage(`${uid}_${docItem.categoryId}_${docItem.id}`, docItem.imageDataUrl);
    await Promise.all(
      extraPages.map((dataUrl, idx) =>
        setCachedImage(
          `${uid}_${docItem.categoryId}_${docItem.id}_p${idx + 2}`,
          dataUrl
        )
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/categories/${docItem.categoryId}/documents/${docItem.id}`);
  }
}

export async function deleteDocumentCloud(
  uid: string,
  categoryId: CategoryId,
  docId: string,
  pageCount = 1
): Promise<void> {
  const totalPages = Math.max(1, Math.min(MAX_DOCUMENT_PAGES, Math.round(pageCount)));
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'categories', categoryId, 'documents', docId));
  batch.delete(doc(db, 'users', uid, 'categories', categoryId, 'documentImages', docId));
  for (let p = 2; p <= totalPages; p += 1) {
    batch.delete(
      doc(db, 'users', uid, 'categories', categoryId, 'documentImages', docId, 'pages', String(p))
    );
  }

  try {
    await batch.commit();
    await deleteCachedImage(`${uid}_${categoryId}_${docId}`);
    for (let p = 2; p <= totalPages; p += 1) {
      await deleteCachedImage(`${uid}_${categoryId}_${docId}_p${p}`);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/categories/${categoryId}/documents/${docId}`);
  }
}

export function subscribeToMyDocuments(
  uid: string,
  onDocs: (docs: DocumentItem[]) => void
): Unsubscribe {
  const perCategory = new Map<CategoryId, DocumentItem[]>();
  const unsubs: Unsubscribe[] = [];
  let active = true;

  const emit = () => {
    if (!active) return;
    const all: DocumentItem[] = [];
    for (const items of perCategory.values()) {
      all.push(...items);
    }
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    onDocs(all);
  };

  for (const cat of CATEGORIES) {
    const colRef = collection(db, 'users', uid, 'categories', cat.id, 'documents');
    const unsub = onSnapshot(
      query(colRef, limit(100)),
      (snap) => {
        const items: DocumentItem[] = snap.docs.map((d) =>
          mapDocSnapshot(d.id, uid, cat.id, d.data())
        );
        perCategory.set(cat.id, items);
        emit();
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `users/${uid}/categories/${cat.id}/documents`
        )
    );
    unsubs.push(unsub);
  }

  return () => {
    active = false;
    for (const u of unsubs) u();
  };
}

/* ---------- 5. Ruxsatlar va ulashilgan hujjatlar (real vaqtda) ---------- */

export function subscribeToMyGrantedPermissions(
  ownerUid: string,
  onPerms: (perms: PermissionGrant[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'permissions'),
    where('ownerId', '==', ownerUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: PermissionGrant[] = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: String(v.id ?? d.id),
          groupId: String(v.groupId ?? ''),
          ownerId: String(v.ownerId ?? ownerUid),
          granteeId: String(v.granteeId ?? ''),
          scope: v.scope === 'document' ? 'document' : 'category',
          documentId: typeof v.documentId === 'string' ? v.documentId : undefined,
          categoryId: v.categoryId as CategoryId,
          createdAt: toIsoString(v.createdAt),
          expiresAt: toIsoOrNull(v.expiresAt),
        };
      });
      onPerms(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'permissions')
  );
}

export function subscribeToPermissionsGrantedToMe(
  granteeUid: string,
  onPerms: (perms: PermissionGrant[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'permissions'),
    where('granteeId', '==', granteeUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: PermissionGrant[] = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: String(v.id ?? d.id),
          groupId: String(v.groupId ?? ''),
          ownerId: String(v.ownerId ?? ''),
          granteeId: String(v.granteeId ?? granteeUid),
          scope: v.scope === 'document' ? 'document' : 'category',
          documentId: typeof v.documentId === 'string' ? v.documentId : undefined,
          categoryId: v.categoryId as CategoryId,
          createdAt: toIsoString(v.createdAt),
          expiresAt: toIsoOrNull(v.expiresAt),
        };
      });
      onPerms(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'permissions')
  );
}

export async function fetchSharedDocumentsForGrants(
  grants: PermissionGrant[]
): Promise<DocumentItem[]> {
  const now = Date.now();
  const active = grants.filter(
    (g) => g.expiresAt === null || new Date(g.expiresAt).getTime() > now
  );
  const byId = new Map<string, DocumentItem>();

  await Promise.all(
    active.map(async (grant) => {
      try {
        if (grant.scope === 'document' && grant.documentId && grant.categoryId) {
          const snap = await getDoc(
            doc(
              db,
              'users',
              grant.ownerId,
              'categories',
              grant.categoryId,
              'documents',
              grant.documentId
            )
          );
          if (snap.exists()) {
            const v = snap.data();
            byId.set(snap.id, {
              id: String(v.id ?? snap.id),
              ownerId: String(v.ownerId ?? grant.ownerId),
              categoryId: grant.categoryId,
              title: String(v.title ?? ''),
              date: typeof v.date === 'string' ? v.date : undefined,
              note: typeof v.note === 'string' ? v.note : undefined,
              imageDataUrl: '',
              imageWidth: Number(v.imageWidth ?? 800),
              imageHeight: Number(v.imageHeight ?? 600),
              sizeBytes: Number(v.sizeBytes ?? 0),
              originalSizeBytes:
                typeof v.originalSizeBytes === 'number' ? v.originalSizeBytes : undefined,
              createdAt: toIsoString(v.createdAt),
            });
          }
        } else if (grant.scope === 'category' && grant.categoryId) {
          const snap = await getDocs(
            query(
              collection(db, 'users', grant.ownerId, 'categories', grant.categoryId, 'documents'),
              limit(100)
            )
          );
          for (const d of snap.docs) {
            const v = d.data();
            byId.set(d.id, {
              id: String(v.id ?? d.id),
              ownerId: String(v.ownerId ?? grant.ownerId),
              categoryId: grant.categoryId,
              title: String(v.title ?? ''),
              date: typeof v.date === 'string' ? v.date : undefined,
              note: typeof v.note === 'string' ? v.note : undefined,
              imageDataUrl: '',
              imageWidth: Number(v.imageWidth ?? 800),
              imageHeight: Number(v.imageHeight ?? 600),
              sizeBytes: Number(v.sizeBytes ?? 0),
              originalSizeBytes:
                typeof v.originalSizeBytes === 'number' ? v.originalSizeBytes : undefined,
              createdAt: toIsoString(v.createdAt),
            });
          }
        }
      } catch (err) {
        // Muddati o'tgan yoki guruhdan chiqarilgan bo'lsa xavfsiz o'tkazib yuboramiz
        console.warn('Ulashilgan hujjatni o‘qib bo‘lmadi:', grant.id, err);
      }
    })
  );

  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function subscribeToSharedDocumentsForGrants(
  grants: PermissionGrant[],
  onDocs: (docs: DocumentItem[]) => void
): Unsubscribe {
  const now = Date.now();
  const active = grants.filter(
    (g) => g.expiresAt === null || new Date(g.expiresAt).getTime() > now
  );
  if (active.length === 0) {
    onDocs([]);
    return () => {};
  }

  let disposed = false;
  const unsubs: Unsubscribe[] = [];
  const sourceDocs = new Map<string, DocumentItem[]>();

  const emit = () => {
    if (disposed) return;
    const byId = new Map<string, DocumentItem>();
    for (const list of sourceDocs.values()) {
      for (const item of list) {
        byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    onDocs(merged);
  };

  for (const grant of active) {
    const categoryId = grant.categoryId;
    if (!grant.ownerId || !categoryId) continue;

    if (grant.scope === 'category') {
      const key = `cat:${grant.ownerId}:${categoryId}`;
      if (sourceDocs.has(key)) continue;
      sourceDocs.set(key, []);
      const colRef = collection(
        db,
        'users',
        grant.ownerId,
        'categories',
        categoryId,
        'documents'
      );
      const unsub = onSnapshot(
        query(colRef, limit(100)),
        (snap) => {
          const items: DocumentItem[] = snap.docs.map((d) =>
            mapDocSnapshot(d.id, grant.ownerId, categoryId, d.data())
          );
          sourceDocs.set(key, items);
          emit();
        },
        (err) => {
          console.warn('Ulashilgan bo‘limni kuzatib bo‘lmadi:', grant.id, err);
          sourceDocs.set(key, []);
          emit();
        }
      );
      unsubs.push(unsub);
    } else if (grant.scope === 'document' && grant.documentId) {
      const key = `doc:${grant.ownerId}:${categoryId}:${grant.documentId}`;
      if (sourceDocs.has(key)) continue;
      sourceDocs.set(key, []);
      const docRef = doc(
        db,
        'users',
        grant.ownerId,
        'categories',
        categoryId,
        'documents',
        grant.documentId
      );
      const unsub = onSnapshot(
        docRef,
        (snap) => {
          if (!snap.exists()) {
            sourceDocs.set(key, []);
          } else {
            sourceDocs.set(key, [mapDocSnapshot(snap.id, grant.ownerId, categoryId, snap.data())]);
          }
          emit();
        },
        (err) => {
          console.warn('Ulashilgan hujjatni kuzatib bo‘lmadi:', grant.id, err);
          sourceDocs.set(key, []);
          emit();
        }
      );
      unsubs.push(unsub);
    }
  }

  return () => {
    disposed = true;
    for (const u of unsubs) u();
  };
}

export function subscribeToGroupMembersDocuments(
  group: FamilyGroup | null,
  currentUserId: string,
  onDocs: (docs: DocumentItem[]) => void
): Unsubscribe {
  if (!group || !currentUserId) {
    onDocs([]);
    return () => {};
  }

  const eligibleMembers = group.members.filter(
    (m) => m.userId !== currentUserId && m.shareAllDocs !== false
  );
  if (eligibleMembers.length === 0) {
    onDocs([]);
    return () => {};
  }

  let disposed = false;
  const unsubs: Unsubscribe[] = [];
  const sourceDocs = new Map<string, DocumentItem[]>();

  const emit = () => {
    if (disposed) return;
    const byId = new Map<string, DocumentItem>();
    for (const list of sourceDocs.values()) {
      for (const item of list) {
        byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    onDocs(merged);
  };

  for (const member of eligibleMembers) {
    for (const cat of CATEGORIES) {
      const key = `${member.userId}:${cat.id}`;
      sourceDocs.set(key, []);
      const colRef = collection(
        db,
        'users',
        member.userId,
        'categories',
        cat.id,
        'documents'
      );
      const unsub = onSnapshot(
        query(colRef, limit(100)),
        (snap) => {
          const items: DocumentItem[] = snap.docs.map((d) =>
            mapDocSnapshot(d.id, member.userId, cat.id, d.data())
          );
          sourceDocs.set(key, items);
          emit();
        },
        () => {
          // Eski a'zo ilovani hali ochmagan yoki ruxsatini o'chirgan bo'lsa xavfsiz bo'sh qoldiramiz
          sourceDocs.set(key, []);
          emit();
        }
      );
      unsubs.push(unsub);
    }
  }

  return () => {
    disposed = true;
    for (const u of unsubs) u();
  };
}

export async function grantPermissionCloud(
  ownerId: string,
  payload: {
    groupId: string;
    granteeId: string;
    scope: PermissionScope;
    categoryId: CategoryId;
    documentId?: string;
    documentTitle?: string;
    durationDays: number | null;
    existsHint?: boolean;
  }
): Promise<void> {
  const permId = buildPermissionDocId(
    ownerId,
    payload.granteeId,
    payload.scope,
    payload.categoryId,
    payload.documentId
  );
  const expiresVal =
    payload.durationDays === null
      ? null
      : Timestamp.fromDate(
          new Date(Date.now() + payload.durationDays * 24 * 60 * 60 * 1000)
        );

  const permRef = doc(db, 'permissions', permId);
  try {
    // Muhim: mavjud bo'lmagan permissions hujjatiga getDoc() qilsak Firestore qoidasi
    // existing().ownerId tufayli PERMISSION_DENIED qaytaradi. Shuning uchun avval
    // existsHint yoki allow list ga mos xavfsiz query orqali tekshiramiz.
    let exists = payload.existsHint;
    if (exists === undefined) {
      const listSnap = await getDocs(
        query(collection(db, 'permissions'), where('ownerId', '==', ownerId), limit(100))
      );
      exists = listSnap.docs.some((d) => d.id === permId);
    }

    if (exists) {
      await updateDoc(permRef, { expiresAt: expiresVal });
    } else {
      const data: Record<string, unknown> = {
        id: permId,
        groupId: payload.groupId,
        ownerId,
        granteeId: payload.granteeId,
        scope: payload.scope,
        categoryId: payload.categoryId,
        createdAt: serverTimestamp(),
        expiresAt: expiresVal,
      };
      if (payload.scope === 'document' && payload.documentId) {
        data.documentId = payload.documentId;
      }
      if (payload.documentTitle) {
        data.documentTitle = clamp(payload.documentTitle, CLOUD_LIMITS.DOC_TITLE_MAX);
      }
      await setDoc(permRef, data);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `permissions/${permId}`);
  }
}

export async function grantAllCategoriesPermissionCloud(
  ownerId: string,
  groupId: string,
  granteeId: string,
  durationDays: number | null,
  existingPermIds: Set<string>
): Promise<void> {
  const expiresVal =
    durationDays === null
      ? null
      : Timestamp.fromDate(new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000));

  const batch = writeBatch(db);
  for (const cat of CATEGORIES) {
    const permId = buildPermissionDocId(ownerId, granteeId, 'category', cat.id);
    const permRef = doc(db, 'permissions', permId);
    if (existingPermIds.has(permId)) {
      batch.update(permRef, { expiresAt: expiresVal });
    } else {
      batch.set(permRef, {
        id: permId,
        groupId,
        ownerId,
        granteeId,
        scope: 'category',
        categoryId: cat.id,
        createdAt: serverTimestamp(),
        expiresAt: expiresVal,
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `permissions/batch_${ownerId}_${granteeId}`);
  }
}

export async function revokeAllCategoryPermissionsCloud(permIds: string[]): Promise<void> {
  if (permIds.length === 0) return;
  const batch = writeBatch(db);
  for (const permId of permIds) {
    batch.delete(doc(db, 'permissions', permId));
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'permissions/batch_revoke');
  }
}

export async function revokePermissionCloud(permId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'permissions', permId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `permissions/${permId}`);
  }
}

/* ---------- 6. O'zgarmas kirish tarixi ---------- */

export async function logDocumentViewCloud(
  viewerUid: string,
  viewerName: string,
  groupId: string,
  docItem: DocumentItem
): Promise<void> {
  if (docItem.ownerId === viewerUid) return;
  const logId = createCloudId('log');
  try {
    await setDoc(doc(db, 'accessLogs', logId), {
      id: logId,
      groupId,
      ownerId: docItem.ownerId,
      documentId: docItem.id,
      documentTitle: clamp(docItem.title, CLOUD_LIMITS.DOC_TITLE_MAX),
      categoryId: docItem.categoryId,
      viewerId: viewerUid,
      viewerName: clamp(viewerName, CLOUD_LIMITS.DISPLAY_NAME_MAX),
      viewedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Kirish tarixini yozishda xatolik:', err);
  }
}

export function subscribeToMyAccessLogs(
  ownerUid: string,
  onLogs: (logs: AccessLogEntry[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'accessLogs'),
    where('ownerId', '==', ownerUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: AccessLogEntry[] = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: String(v.id ?? d.id),
          groupId: String(v.groupId ?? ''),
          ownerId: String(v.ownerId ?? ownerUid),
          documentId: String(v.documentId ?? ''),
          documentTitle: String(v.documentTitle ?? ''),
          categoryId: v.categoryId as CategoryId,
          viewerId: String(v.viewerId ?? ''),
          viewerName: String(v.viewerName ?? "A'zo"),
          viewedAt: toIsoString(v.viewedAt),
        };
      });
      list.sort((a, b) => b.viewedAt.localeCompare(a.viewedAt));
      onLogs(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'accessLogs')
  );
}
