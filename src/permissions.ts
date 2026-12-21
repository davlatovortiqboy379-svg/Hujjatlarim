/*
 * Ruxsatlar qoidalari: hujjat yoki bo'lim bo'yicha ruxsatni tekshirish,
 * muddat tugashini avtomatik nazorat qilish va qolgan vaqtni formatlash.
 */

import type {
  CategoryId,
  DocumentItem,
  PermissionGrant,
} from './types';

export function isPermissionExpired(grant: PermissionGrant, nowMs = Date.now()): boolean {
  if (!grant.expiresAt) return false;
  return new Date(grant.expiresAt).getTime() <= nowMs;
}

/**
 * Berilgan foydalanuvchi uchun muayyan hujjatga kirish ruxsati bor-yo'qligini
 * va eng maqbul (uzoq muddatli) ruxsat yozuvini qaytaradi.
 */
export function findActiveDocumentGrant(
  permissions: PermissionGrant[],
  groupId: string | null,
  doc: DocumentItem,
  viewerId: string,
  nowMs = Date.now()
): PermissionGrant | null {
  if (!groupId || doc.ownerId === viewerId) return null;

  const matching = permissions.filter((p) => {
    if (p.groupId !== groupId) return false;
    if (p.ownerId !== doc.ownerId) return false;
    if (p.granteeId !== viewerId) return false;
    if (isPermissionExpired(p, nowMs)) return false;
    if (p.scope === 'document' && p.documentId === doc.id) return true;
    if (p.scope === 'category' && p.categoryId === doc.categoryId) return true;
    return false;
  });

  if (matching.length === 0) return null;

  // Agar bir nechta ruxsat bo'lsa, muddatsiz yoki eng kech tugaydiganini qaytaramiz
  return matching.sort((a, b) => {
    if (!a.expiresAt) return -1;
    if (!b.expiresAt) return 1;
    return new Date(b.expiresAt).getTime() - new Date(a.expiresAt).getTime();
  })[0];
}

export function canViewerAccessDocument(
  permissions: PermissionGrant[],
  groupId: string | null,
  doc: DocumentItem,
  viewerId: string,
  nowMs = Date.now()
): boolean {
  if (doc.ownerId === viewerId) return true;
  return Boolean(findActiveDocumentGrant(permissions, groupId, doc, viewerId, nowMs));
}

export function findActiveCategoryGrant(
  permissions: PermissionGrant[],
  groupId: string | null,
  ownerId: string,
  categoryId: CategoryId,
  viewerId: string,
  nowMs = Date.now()
): PermissionGrant | null {
  if (!groupId || ownerId === viewerId) return null;
  return (
    permissions.find(
      (p) =>
        p.groupId === groupId &&
        p.ownerId === ownerId &&
        p.granteeId === viewerId &&
        p.scope === 'category' &&
        p.categoryId === categoryId &&
        !isPermissionExpired(p, nowMs)
    ) ?? null
  );
}

/** Ruxsat amal qilish muddatini o'zbek tilida tushunarli ko'rinishda chiqarish */
export function formatExpiryLabel(expiresAt: string | null, nowMs = Date.now()): string {
  if (!expiresAt) return 'Muddatsiz';
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (diffMs <= 0) return 'Muddati tugagan';

  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (diffHours < 24) {
    return `${diffHours} soat qoldi`;
  }
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `${diffDays} kun qoldi`;
}

/** ISO sanani qisqa o'zbekcha sana va vaqt ko'rinishiga o'tkazish */
export function formatDateTimeUz(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}.${month}.${year} ${hours}:${mins}`;
}
