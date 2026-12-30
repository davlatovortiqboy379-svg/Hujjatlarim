/*
 * Hujjatlarim — yorqin gradient dizaynli shaxsiy va oilaviy bulutli hujjatlar ilovasi.
 * Google orqali kirish, real vaqtda oila guruhlari, muddatli ruxsatlar va kirish tarixi.
 * Rasmlar alohida Firestore documentImages hujjatida saqlanadi va qurilmada keshlanadi.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Plus,
  Search,
  AlertTriangle,
  X,
  IdCard,
  Baby,
  HeartHandshake,
  GraduationCap,
  Home,
  Image as ImageIcon,
  FolderOpen,
  Check,
  Users,
  UserPlus,
  Share2,
  Eye,
  Lock,
  UserRound,
  Settings2,
  LayoutGrid,
  List,
  Folder,
  Maximize2,
  Sparkles,
  Loader2,
  Camera,
  BarChart3,
  ScanLine,
  Pencil,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_THEMES,
  type AccessLogEntry,
  type CategoryId,
  type DocumentItem,
  type FamilyGroup,
  type InviteRecord,
  type MemberRole,
  type PermissionGrant,
  type PermissionScope,
  type StorageError,
} from './types';
import { auth, googleProvider, isQuotaExceededError } from './firebase';
import {
  acceptInviteCloud,
  buildPermissionDocId,
  changeMemberRoleCloud,
  clearImageCache,
  createGroupCloud,
  createInviteCloud,
  deleteDocumentCloud,
  deleteGroupCloud,
  ensureUserProfile,
  fetchDocumentImageCloud,
  grantAllCategoriesPermissionCloud,
  grantPermissionCloud,
  leaveGroupCloud,
  logDocumentViewCloud,
  lookupInviteCloud,
  removeMemberCloud,
  revokeInviteCloud,
  revokePermissionCloud,
  setGroupShareAllDocsCloud,
  subscribeToGroupMembersDocuments,
  subscribeToMyAccessLogs,
  subscribeToMyDocuments,
  subscribeToMyGrantedPermissions,
  subscribeToMyGroups,
  subscribeToMyInvites,
  subscribeToPermissionsGrantedToMe,
  subscribeToSharedDocumentsForGrants,
  syncMySharedGroupIdsCloud,
  updateDocumentMetadataCloud,
  updateUserProfileCloud,
  uploadDocumentCloud,
} from './cloudService';
import {
  canViewerAccessDocument,
  findActiveCategoryGrant,
  findActiveDocumentGrant,
  isPermissionExpired,
} from './permissions';
import { formatBytes, type CompressedImageResult } from './imageUtils';
import {
  clearUnlockFailures,
  fetchAppLockConfig,
  removeAppLockPassword,
  saveAppLockPassword,
  updateAppLockAutoLock,
  type AppLockConfig,
  type AutoLockMinutes,
} from './appLock';
import { AppLockGate } from './components/AppLockGate';
import { initAnalytics, trackEvent } from './analytics';
import {
  isOwnerAdmin,
  recordAppInstalled,
  recordDailyCounter,
  recordUserHeartbeat,
} from './adminStatsService';
import { useLanguage } from './i18n';
import { DocumentCard } from './components/DocumentCard';
import { AddDocumentModal } from './components/AddDocumentModal';
import { PhotoStudioModal } from './components/PhotoStudioModal';
import { AdminStatsModal } from './components/AdminStatsModal';
import { DocumentLightbox } from './components/DocumentLightbox';
import { EditDocumentModal } from './components/EditDocumentModal';
import { ExpiryAlertsBanner } from './components/ExpiryAlertsBanner';
import { QuickCopyFields } from './components/QuickCopyFields';
import { getExpiryInfo } from './expiryUtils';
import { DocumentScannerModal } from './components/DocumentScannerModal';
import { StorageDonut } from './components/StorageDonut';
import {
  AccountModal,
  CreateGroupModal,
  InviteMemberModal,
  JoinInviteModal,
  ManageGroupModal,
} from './components/GroupModals';
import { AccessHistoryModal, ShareModal } from './components/ShareModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AuthGate } from './components/AuthGate';
import { LanguagePicker } from './components/LanguagePicker';

const CLOUD_DISPLAY_QUOTA_BYTES = 500 * 1024 * 1024;

const CATEGORY_ICONS: Record<CategoryId, typeof IdCard> = {
  passports: IdCard,
  birth_certs: Baby,
  marriage_certs: HeartHandshake,
  diplomas: GraduationCap,
  property: Home,
  photos: ImageIcon,
  other: FolderOpen,
};

const AVATAR_COLORS = [
  'bg-gradient-to-br from-[#3B82F6] to-[#4F46E5]',
  'bg-gradient-to-br from-[#EC4899] to-[#F43F5E]',
  'bg-gradient-to-br from-[#10B981] to-[#0D9488]',
  'bg-gradient-to-br from-[#F59E0B] to-[#F97316]',
  'bg-gradient-to-br from-[#8B5CF6] to-[#C026D3]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function App() {
  const {
    lang,
    hasChosenLang,
    setLang,
    t,
    formatDateLocalized,
    formatExpiryLocalized,
  } = useLanguage();
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Profil ma'lumotlari
  const [displayName, setDisplayName] = useState('');
  const [userContact, setUserContact] = useState('');
  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig | null>(null);
  const [isAppUnlocked, setIsAppUnlocked] = useState(true);
  const lastActivityRef = useRef<number>(Date.now());

  // Bulutli ma'lumotlar
  const [groups, setGroups] = useState<FamilyGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [myDocuments, setMyDocuments] = useState<DocumentItem[]>([]);
  const [groupSharedDocuments, setGroupSharedDocuments] = useState<DocumentItem[]>([]);
  const [sharedDocuments, setSharedDocuments] = useState<DocumentItem[]>([]);
  const [invites, setInvites] = useState<InviteRecord[]>([]);
  const [myGrantedPermissions, setMyGrantedPermissions] = useState<PermissionGrant[]>([]);
  const [grantedToMePermissions, setGrantedToMePermissions] = useState<PermissionGrant[]>([]);
  const [myAccessLogs, setMyAccessLogs] = useState<AccessLogEntry[]>([]);

  // Hujjat rasmlari kesh xaritasi (docId -> dataUrl)
  const [imageMap, setImageMap] = useState<Record<string, string>>({});
  const requestedImagesRef = useRef<Set<string>>(new Set());
  const imageRetryCountRef = useRef<Map<string, number>>(new Map());
  const lastSyncedSharedGroupsKeyRef = useRef<string>('');

  // Interfeys holatlari
  const [workspaceMode, setWorkspaceMode] = useState<'personal' | 'family'>('personal');
  const [activeCategoryId, setActiveCategoryId] = useState<CategoryId>('passports');
  const [viewingOwnerId, setViewingOwnerId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expiryOnlyFilter, setExpiryOnlyFilter] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [inspectedDocId, setInspectedDocId] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<StorageError | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Oynalar holati
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isQuickScannerOpen, setIsQuickScannerOpen] = useState(false);
  const [pendingScannedPage, setPendingScannedPage] = useState<CompressedImageResult | null>(null);
  const [isPhotoStudioOpen, setIsPhotoStudioOpen] = useState(false);
  const [isAdminStatsOpen, setIsAdminStatsOpen] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isManageGroupOpen, setIsManageGroupOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [joinInviteCode, setJoinInviteCode] = useState<string | null>(null);
  const pendingUrlInviteRef = useRef<string | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    scope: PermissionScope;
    title: string;
    categoryId: CategoryId;
    documentId?: string;
  } | null>(null);

  // URL dagi ?invite= kodini xavfsiz o'qib, manzil satridan darhol tozalash
  useEffect(() => {
    initAnalytics();
    try {
      const params = new URLSearchParams(window.location.search);
      const urlInvite = params.get('invite');
      if (urlInvite) {
        const cleaned = urlInvite.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (/^[A-Z0-9]{6,16}$/.test(cleaned)) {
          pendingUrlInviteRef.current = cleaned;
        }
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('invite');
        window.history.replaceState({}, '', cleanUrl.toString());
      }
    } catch {
      // ignore
    }
  }, []);

  // Auth holatini kuzatish
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        setViewingOwnerId(user.uid);
        const fallback =
          user.displayName || user.email?.split('@')[0] || 'Foydalanuvchi';
        setDisplayName(fallback);
        try {
          const [prof, lockCfg] = await Promise.all([
            ensureUserProfile(user),
            fetchAppLockConfig(user.uid),
          ]);
          setDisplayName(prof.displayName);
          setUserContact(prof.contact);
          setAppLockConfig(lockCfg);
          setIsAppUnlocked(!lockCfg);
          lastActivityRef.current = Date.now();
        } catch (err) {
          console.error('Profilni yuklashda xatolik:', err);
          if (isQuotaExceededError(err)) {
            setStorageError({
              code: 'quota_exceeded',
              message: t.quotaDailyError,
            });
          }
        }
        if (pendingUrlInviteRef.current) {
          setJoinInviteCode(pendingUrlInviteRef.current);
          pendingUrlInviteRef.current = null;
        }
      } else {
        setGroups([]);
        setActiveGroupId(null);
        setWorkspaceMode('personal');
        setMyDocuments([]);
        setGroupSharedDocuments([]);
        setSharedDocuments([]);
        setInvites([]);
        setMyGrantedPermissions([]);
        setGrantedToMePermissions([]);
        setMyAccessLogs([]);
        setImageMap({});
        requestedImagesRef.current.clear();
        imageRetryCountRef.current.clear();
        lastSyncedSharedGroupsKeyRef.current = '';
        setSelectedDocId(null);
        setInspectedDocId(null);
        setSearchQuery('');
        setDisplayName('');
        setUserContact('');
        setAppLockConfig(null);
        setIsAppUnlocked(true);
        setIsAddOpen(false);
        setIsPhotoStudioOpen(false);
        setIsAdminStatsOpen(false);
        setIsCreateGroupOpen(false);
        setIsInviteOpen(false);
        setIsManageGroupOpen(false);
        setIsAccountOpen(false);
        setIsHistoryOpen(false);
        setShareTarget(null);
        void clearImageCache();
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Anonim statistika: kunlik faol foydalanuvchi va PWA o'rnatish hisoblagichi (shaxsiy ma'lumotsiz)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    void recordUserHeartbeat(firebaseUser, lang);
  }, [authReady, firebaseUser, lang]);

  useEffect(() => {
    if (!firebaseUser) return;
    const onInstalled = () => {
      void recordAppInstalled(firebaseUser);
    };
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, [firebaseUser]);

  const isAdmin = isOwnerAdmin(firebaseUser);

  const isVaultLocked = Boolean(appLockConfig && !isAppUnlocked);

  // Avtomatik qulflash: harakatsizlik yoki boshqa ilovaga o'tib qaytganda
  useEffect(() => {
    if (!firebaseUser || !appLockConfig || !isAppUnlocked) return;
    const mins = appLockConfig.autoLockMinutes;
    if (mins <= 0) return;
    const timeoutMs = mins * 60 * 1000;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const checkIdle = () => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        setSelectedDocId(null);
        setInspectedDocId(null);
        setIsAddOpen(false);
        setIsPhotoStudioOpen(false);
        setIsAccountOpen(false);
        setIsAppUnlocked(false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkIdle();
      }
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(checkIdle, 15_000);

    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('touchstart', markActive);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [firebaseUser, appLockConfig, isAppUnlocked]);

  // Cloud Firestore real-time obunalari (faqat foydalanuvchi kirgan va qulf ochilgan bo'lsa)
  useEffect(() => {
    if (!authReady || !firebaseUser || isVaultLocked) return;
    const uid = firebaseUser.uid;

    const unsubGroups = subscribeToMyGroups(uid, (nextGroups) => {
      setGroups(nextGroups);
      setActiveGroupId((prev) =>
        prev && nextGroups.some((g) => g.id === prev) ? prev : nextGroups[0]?.id ?? null
      );
    });
    const unsubMyDocs = subscribeToMyDocuments(uid, setMyDocuments);
    const unsubInvites = subscribeToMyInvites(uid, setInvites);
    const unsubMyPerms = subscribeToMyGrantedPermissions(uid, setMyGrantedPermissions);
    const unsubToMePerms = subscribeToPermissionsGrantedToMe(uid, setGrantedToMePermissions);
    const unsubLogs = subscribeToMyAccessLogs(uid, setMyAccessLogs);

    return () => {
      unsubGroups();
      unsubMyDocs();
      unsubInvites();
      unsubMyPerms();
      unsubToMePerms();
      unsubLogs();
    };
  }, [authReady, firebaseUser?.uid, isVaultLocked]);

  // Menga berilgan ruxsatlar o'zgarganda ulashilgan hujjatlarni real vaqtda kuzatish
  useEffect(() => {
    if (!authReady || !firebaseUser || isVaultLocked) {
      setSharedDocuments([]);
      return;
    }
    const unsub = subscribeToSharedDocumentsForGrants(
      grantedToMePermissions,
      setSharedDocuments
    );
    return unsub;
  }, [authReady, firebaseUser?.uid, grantedToMePermissions, isVaultLocked]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const safeErrorMessage = (err: unknown, fallbackMsg: string): string => {
    if (err instanceof Error) {
      const msg = err.message.trim();
      // Firestore debug JSON (UID, email, path) hech qachon ekranga chiqmasin
      if (msg && !msg.startsWith('{') && !msg.includes('"authInfo"')) {
        return msg;
      }
    }
    return fallbackMsg;
  };

  const handleCloudError = (err: unknown, fallbackMsg: string) => {
    if (isQuotaExceededError(err)) {
      setStorageError({
        code: 'quota_exceeded',
        message: t.quotaTomorrowError,
      });
      return;
    }
    setStorageError({
      code: 'unknown',
      message: safeErrorMessage(err, fallbackMsg),
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      trackEvent('login', { method: 'google' });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError(t.signInPopupBlocked);
        return;
      }
      if (code === 'auth/network-request-failed') {
        setAuthError(t.signInNetworkError);
        return;
      }
      console.error('Google Sign-In error:', err);
      setAuthError(t.signInError);
    }
  };

  const handleSignOut = async () => {
    try {
      await clearImageCache();
      await signOut(auth);
      showToast(t.toastSignedOut);
    } catch (err) {
      handleCloudError(err, t.unexpectedErrorTitle);
    }
  };

  const activeGroup: FamilyGroup | null = useMemo(() => {
    if (!groups.length) return null;
    return groups.find((g) => g.id === activeGroupId) ?? groups[0];
  }, [groups, activeGroupId]);

  const currentUserId = firebaseUser?.uid ?? '';

  // Eski guruh a'zolari uchun ham sharedGroupIds ni bir marta xavfsiz sinxronlash
  const desiredSharedGroupIds = useMemo(() => {
    if (!currentUserId) return [];
    return groups
      .filter((g) => {
        const me = g.members.find((m) => m.userId === currentUserId);
        return me ? me.shareAllDocs !== false : false;
      })
      .map((g) => g.id)
      .slice(0, 3)
      .sort();
  }, [groups, currentUserId]);
  const desiredSharedGroupIdsKey = desiredSharedGroupIds.join(',');

  useEffect(() => {
    if (!authReady || !firebaseUser || isVaultLocked) return;
    if (lastSyncedSharedGroupsKeyRef.current === desiredSharedGroupIdsKey) return;
    lastSyncedSharedGroupsKeyRef.current = desiredSharedGroupIdsKey;
    void syncMySharedGroupIdsCloud(firebaseUser.uid, desiredSharedGroupIds);
  }, [authReady, firebaseUser?.uid, isVaultLocked, desiredSharedGroupIdsKey]);

  // Guruhdagi barcha ochiq a'zolarning hujjatlarini real vaqtda kuzatish
  const activeGroupMembersKey = useMemo(() => {
    if (!activeGroup) return '';
    const membersPart = activeGroup.members
      .filter((m) => m.userId !== currentUserId && m.shareAllDocs !== false)
      .map((m) => m.userId)
      .sort()
      .join(',');
    return `${activeGroup.id}|${membersPart}`;
  }, [activeGroup, currentUserId]);

  useEffect(() => {
    if (!authReady || !firebaseUser || isVaultLocked || !activeGroup) {
      setGroupSharedDocuments([]);
      return;
    }
    const unsub = subscribeToGroupMembersDocuments(
      activeGroup,
      firebaseUser.uid,
      setGroupSharedDocuments
    );
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, firebaseUser?.uid, isVaultLocked, activeGroupMembersKey]);

  const allPermissions = useMemo(
    () => [...myGrantedPermissions, ...grantedToMePermissions],
    [myGrantedPermissions, grantedToMePermissions]
  );

  const allDocuments = useMemo(() => {
    const byId = new Map<string, DocumentItem>();
    for (const d of [...myDocuments, ...groupSharedDocuments, ...sharedDocuments]) {
      byId.set(d.id, d);
    }
    return Array.from(byId.values()).map((d) => ({
      ...d,
      imageDataUrl: imageMap[d.id] ?? d.imageDataUrl ?? '',
    }));
  }, [myDocuments, groupSharedDocuments, sharedDocuments, imageMap]);

  const isFamilyMode = Boolean(workspaceMode === 'family' && activeGroup);

  const myMemberRole: MemberRole | null = useMemo(() => {
    if (!activeGroup || !currentUserId) return null;
    return activeGroup.members.find((m) => m.userId === currentUserId)?.role ?? null;
  }, [activeGroup, currentUserId]);

  const myShareEnabledInActiveGroup = useMemo(() => {
    if (!activeGroup || !currentUserId) return true;
    const me = activeGroup.members.find((m) => m.userId === currentUserId);
    return me ? me.shareAllDocs !== false : true;
  }, [activeGroup, currentUserId]);

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    if (activeGroup) {
      for (const m of activeGroup.members) {
        map.set(m.userId, m.name);
      }
    }
    return map;
  }, [activeGroup]);

  const sharingMemberIds = useMemo(() => {
    const set = new Set<string>();
    if (activeGroup) {
      for (const m of activeGroup.members) {
        if (m.shareAllDocs !== false) {
          set.add(m.userId);
        }
      }
    }
    return set;
  }, [activeGroup]);

  const effectiveOwnerId = useMemo(() => {
    if (!currentUserId) return '';
    if (!isFamilyMode) return currentUserId;
    if (!viewingOwnerId || viewingOwnerId === 'all') return 'all';
    if (viewingOwnerId === currentUserId) return currentUserId;
    if (activeGroup && activeGroup.members.some((m) => m.userId === viewingOwnerId)) {
      return viewingOwnerId;
    }
    return 'all';
  }, [isFamilyMode, viewingOwnerId, currentUserId, activeGroup]);

  const isViewingAllMembers = isFamilyMode && effectiveOwnerId === 'all';
  const isViewingOwnVault = effectiveOwnerId === currentUserId;
  const canAddToOwnVault = isViewingOwnVault || isViewingAllMembers;
  const viewingOwnerMember = activeGroup?.members.find((m) => m.userId === effectiveOwnerId);
  const viewingOwnerName = isViewingAllMembers
    ? activeGroup?.name ?? t.familyShort
    : isViewingOwnVault
      ? displayName
      : viewingOwnerMember?.name ?? t.defaultMemberLabel;

  const accessibleOwnerDocuments = useMemo(() => {
    if (isViewingAllMembers) {
      return allDocuments.filter((doc) => {
        if (doc.ownerId === currentUserId) return true;
        if (sharingMemberIds.has(doc.ownerId)) return true;
        return canViewerAccessDocument(
          allPermissions,
          activeGroup?.id ?? null,
          doc,
          currentUserId
        );
      });
    }
    const ownerDocs = allDocuments.filter((d) => d.ownerId === effectiveOwnerId);
    if (isViewingOwnVault) return ownerDocs;
    if (sharingMemberIds.has(effectiveOwnerId)) return ownerDocs;
    return ownerDocs.filter((doc) =>
      canViewerAccessDocument(
        allPermissions,
        activeGroup?.id ?? null,
        doc,
        currentUserId
      )
    );
  }, [
    allDocuments,
    allPermissions,
    effectiveOwnerId,
    isViewingAllMembers,
    isViewingOwnVault,
    activeGroup?.id,
    currentUserId,
    sharingMemberIds,
  ]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryId, number> = {
      passports: 0,
      birth_certs: 0,
      marriage_certs: 0,
      diplomas: 0,
      property: 0,
      photos: 0,
      other: 0,
    };
    for (const doc of accessibleOwnerDocuments) {
      if (doc.categoryId in counts) {
        counts[doc.categoryId] += 1;
      }
    }
    return counts;
  }, [accessibleOwnerDocuments]);

  const activeCategoryCopy = t.categories[activeCategoryId];
  const activeTheme = CATEGORY_THEMES[activeCategoryId];
  const ActiveIcon = CATEGORY_ICONS[activeCategoryId];

  const expiringDocCount = useMemo(() => {
    return accessibleOwnerDocuments.filter((doc) => {
      const { level } = getExpiryInfo(doc.expiryDate);
      return level === 'expired' || level === 'critical' || level === 'warning';
    }).length;
  }, [accessibleOwnerDocuments]);

  useEffect(() => {
    if (expiringDocCount === 0 && expiryOnlyFilter) {
      setExpiryOnlyFilter(false);
    }
  }, [expiringDocCount, expiryOnlyFilter]);

  const visibleDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qCompact = q.replace(/\s+/g, '');
    return accessibleOwnerDocuments
      .filter((doc) => {
        if (expiryOnlyFilter) {
          const { level } = getExpiryInfo(doc.expiryDate);
          return level === 'expired' || level === 'critical' || level === 'warning';
        }
        return q ? true : doc.categoryId === activeCategoryId;
      })
      .filter((doc) => {
        if (!q) return true;
        const pinflCompact = (doc.pinfl ?? '').toLowerCase().replace(/\s+/g, '');
        const docNumCompact = (doc.docNumber ?? '').toLowerCase().replace(/\s+/g, '');
        return (
          doc.title.toLowerCase().includes(q) ||
          (doc.note ? doc.note.toLowerCase().includes(q) : false) ||
          (doc.docNumber ? doc.docNumber.toLowerCase().includes(q) : false) ||
          (docNumCompact && qCompact ? docNumCompact.includes(qCompact) : false) ||
          (doc.pinfl ? doc.pinfl.toLowerCase().includes(q) : false) ||
          (pinflCompact && qCompact ? pinflCompact.includes(qCompact) : false) ||
          (doc.expiryDate ? doc.expiryDate.toLowerCase().includes(q) : false) ||
          (doc.issuedDate ? doc.issuedDate.toLowerCase().includes(q) : false)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [accessibleOwnerDocuments, activeCategoryId, searchQuery, expiryOnlyFilter]);

  // Ko'rinayotgan hujjatlar rasmlarini kesh/bulutdan yuklash (vaqtincha xato bo'lsa qayta urinish bilan)
  useEffect(() => {
    if (!firebaseUser) return;
    for (const docItem of visibleDocuments) {
      if (imageMap[docItem.id] || requestedImagesRef.current.has(docItem.id)) {
        continue;
      }
      requestedImagesRef.current.add(docItem.id);
      void fetchDocumentImageCloud(docItem.ownerId, docItem.categoryId, docItem.id).then(
        (dataUrl) => {
          if (dataUrl) {
            imageRetryCountRef.current.delete(docItem.id);
            setImageMap((prev) => ({ ...prev, [docItem.id]: dataUrl }));
          } else {
            const tries = (imageRetryCountRef.current.get(docItem.id) ?? 0) + 1;
            imageRetryCountRef.current.set(docItem.id, tries);
            if (tries < 2) {
              window.setTimeout(() => {
                requestedImagesRef.current.delete(docItem.id);
              }, 1500);
            }
          }
        }
      );
    }
  }, [firebaseUser, visibleDocuments, imageMap]);

  const inspectedDoc = useMemo(() => {
    if (inspectedDocId) {
      const found = visibleDocuments.find((d) => d.id === inspectedDocId);
      if (found) return found;
    }
    return visibleDocuments[0] ?? accessibleOwnerDocuments[0] ?? null;
  }, [inspectedDocId, visibleDocuments, accessibleOwnerDocuments]);

  const selectedDoc = useMemo(() => {
    if (!selectedDocId) return null;
    return allDocuments.find((d) => d.id === selectedDocId) ?? null;
  }, [selectedDocId, allDocuments]);

  const totalAccessibleCount = accessibleOwnerDocuments.length;
  const storedBytes = useMemo(
    () => myDocuments.reduce((sum, d) => sum + (d.sizeBytes || 0), 0),
    [myDocuments]
  );
  const quotaMb = Math.round(CLOUD_DISPLAY_QUOTA_BYTES / (1024 * 1024));
  const usagePercent = Math.min(
    100,
    Math.round((storedBytes / CLOUD_DISPLAY_QUOTA_BYTES) * 100)
  );

  const activeCategoryShareCount = useMemo(() => {
    if (!activeGroup || !isViewingOwnVault) return 0;
    return myGrantedPermissions.filter(
      (p) =>
        p.groupId === activeGroup.id &&
        p.ownerId === currentUserId &&
        p.scope === 'category' &&
        p.categoryId === activeCategoryId &&
        !isPermissionExpired(p)
    ).length;
  }, [myGrantedPermissions, activeGroup, isViewingOwnVault, currentUserId, activeCategoryId]);

  const viewingCategoryGrant = useMemo(
    () =>
      !isViewingOwnVault && activeGroup
        ? findActiveCategoryGrant(
            allPermissions,
            activeGroup.id,
            effectiveOwnerId,
            activeCategoryId,
            currentUserId
          )
        : null,
    [isViewingOwnVault, activeGroup, allPermissions, effectiveOwnerId, activeCategoryId, currentUserId]
  );

  /* ---------- Cloud amallari ---------- */

  const handleSaveDocument = async (
    newDoc: DocumentItem
  ): Promise<{ ok: boolean; errorMessage?: string }> => {
    if (!firebaseUser) return { ok: false, errorMessage: t.signInGoogle };
    try {
      await uploadDocumentCloud(firebaseUser.uid, newDoc);
      setImageMap((prev) => ({ ...prev, [newDoc.id]: newDoc.imageDataUrl }));
      requestedImagesRef.current.add(newDoc.id);
      setViewingOwnerId(firebaseUser.uid);
      setActiveCategoryId(newDoc.categoryId);
      setInspectedDocId(newDoc.id);
      setSearchQuery('');
      setExpiryOnlyFilter(false);
      showToast(t.toastSavedCloud(newDoc.title));
      trackEvent('document_saved', { category: newDoc.categoryId });
      void recordDailyCounter(
        firebaseUser,
        newDoc.categoryId === 'photos' ? 'photosSaved' : 'docsSaved'
      );
      return { ok: true };
    } catch (err) {
      if (isQuotaExceededError(err)) {
        return {
          ok: false,
          errorMessage: t.quotaDailyError,
        };
      }
      return {
        ok: false,
        errorMessage: safeErrorMessage(err, t.errSaveFailed),
      };
    }
  };

  const handleDeleteDocument = (id: string) => {
    if (!firebaseUser) return;
    const target = myDocuments.find((d) => d.id === id);
    if (!target) return;

    void deleteDocumentCloud(firebaseUser.uid, target.categoryId, id, target.pageCount ?? 1)
      .then(() => {
        setImageMap((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        requestedImagesRef.current.delete(id);
        if (selectedDocId === id) setSelectedDocId(null);
        if (inspectedDocId === id) setInspectedDocId(null);
        showToast(t.toastDeleted(target.title));
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleUpdateDocumentMetadata = async (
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
  ): Promise<{ ok: boolean; errorMessage?: string }> => {
    if (!firebaseUser || docItem.ownerId !== firebaseUser.uid) {
      return { ok: false, errorMessage: t.unexpectedErrorTitle };
    }
    try {
      await updateDocumentMetadataCloud(firebaseUser.uid, docItem, patch);
      showToast(t.toastDocUpdated(patch.title));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        errorMessage: safeErrorMessage(err, t.errSaveFailed),
      };
    }
  };

  const handleOpenDocument = (docItem: DocumentItem) => {
    setInspectedDocId(docItem.id);
    setSelectedDocId(docItem.id);
    if (!imageMap[docItem.id]) {
      void fetchDocumentImageCloud(docItem.ownerId, docItem.categoryId, docItem.id).then(
        (dataUrl) => {
          if (dataUrl) setImageMap((prev) => ({ ...prev, [docItem.id]: dataUrl }));
        }
      );
    }
    if (firebaseUser && docItem.ownerId !== firebaseUser.uid && activeGroup) {
      void logDocumentViewCloud(firebaseUser.uid, displayName, activeGroup.id, docItem);
    }
  };

  const handleSwitchToPersonal = () => {
    setWorkspaceMode('personal');
    if (firebaseUser) setViewingOwnerId(firebaseUser.uid);
    setSearchQuery('');
    setExpiryOnlyFilter(false);
    setInspectedDocId(null);
  };

  const handleSwitchToFamily = (groupId?: string) => {
    if (groupId) setActiveGroupId(groupId);
    setWorkspaceMode('family');
    setViewingOwnerId('all');
    setSearchQuery('');
    setExpiryOnlyFilter(false);
    setInspectedDocId(null);
  };

  const handleCreateGroup = (groupName: string, shareAllDocs: boolean) => {
    if (!firebaseUser) return;
    void createGroupCloud(firebaseUser.uid, displayName, groupName, shareAllDocs)
      .then((newGroupId) => {
        setActiveGroupId(newGroupId);
        setWorkspaceMode('family');
        setViewingOwnerId('all');
        showToast(t.toastGroupCreated(groupName));
        trackEvent('group_created');
        void recordDailyCounter(firebaseUser, 'groupsCreated');
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleCreateInvite = async (payload: {
    suggestedName?: string;
    role: MemberRole;
  }): Promise<InviteRecord | null> => {
    if (!firebaseUser || !activeGroup) return null;
    try {
      const record = await createInviteCloud(
        firebaseUser.uid,
        displayName,
        activeGroup,
        payload
      );
      showToast(t.toastInviteCreated);
      return record;
    } catch (err) {
      handleCloudError(err, t.inviteCreateFailed);
      return null;
    }
  };

  const handleRevokeInvite = (code: string) => {
    void revokeInviteCloud(code)
      .then(() => showToast(t.toastInviteRevoked))
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleAcceptInvite = async (payload: {
    code: string;
    memberName: string;
    shareAllDocs: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser) return { ok: false, error: t.signInGoogle };
    try {
      const res = await acceptInviteCloud(
        firebaseUser.uid,
        payload.memberName,
        payload.code,
        payload.shareAllDocs
      );
      if (res.ok && res.groupId) {
        setActiveGroupId(res.groupId);
        setWorkspaceMode('family');
        setViewingOwnerId('all');
        showToast(t.toastJoinedGroup(res.groupName ?? t.familyShort));
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('invite');
          window.history.replaceState({}, '', cleanUrl.toString());
        } catch {
          // ignore
        }
      }
      return res;
    } catch (err) {
      return {
        ok: false,
        error: safeErrorMessage(err, t.joinErrFailed),
      };
    }
  };

  const handleChangeMemberRole = (memberUserId: string, role: MemberRole) => {
    if (!activeGroup) return;
    void changeMemberRoleCloud(activeGroup.id, memberUserId, role)
      .then(() => showToast(t.toastRoleUpdated))
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleRemoveMember = (memberUserId: string) => {
    if (!activeGroup) return;
    const removed = activeGroup.members.find((m) => m.userId === memberUserId);
    void removeMemberCloud(activeGroup.id, memberUserId)
      .then(() => {
        if (viewingOwnerId === memberUserId && firebaseUser) {
          setViewingOwnerId(firebaseUser.uid);
        }
        showToast(t.toastMemberRemoved(removed?.name ?? t.defaultMemberLabel));
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleLeaveGroup = () => {
    if (!firebaseUser || !activeGroup) return;
    const grpName = activeGroup.name;
    const hasOthers = groups.some((g) => g.id !== activeGroup.id);
    void leaveGroupCloud(firebaseUser.uid, activeGroup.id)
      .then(() => {
        setViewingOwnerId(firebaseUser.uid);
        if (!hasOthers) setWorkspaceMode('personal');
        setImageMap({});
        requestedImagesRef.current.clear();
        imageRetryCountRef.current.clear();
        void clearImageCache();
        showToast(t.toastLeftGroup(grpName));
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleDeleteGroup = () => {
    if (!activeGroup || !firebaseUser) return;
    const grpName = activeGroup.name;
    const hasOthers = groups.some((g) => g.id !== activeGroup.id);
    void deleteGroupCloud(activeGroup)
      .then(() => {
        setViewingOwnerId(firebaseUser.uid);
        if (!hasOthers) setWorkspaceMode('personal');
        setImageMap({});
        requestedImagesRef.current.clear();
        imageRetryCountRef.current.clear();
        void clearImageCache();
        showToast(t.toastGroupDeleted(grpName));
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleGrantPermission = (payload: {
    granteeId: string;
    scope: PermissionScope;
    categoryId?: CategoryId;
    documentId?: string;
    durationDays: number | null;
  }) => {
    if (!firebaseUser || !activeGroup || !payload.categoryId) return;
    const targetDoc = payload.documentId
      ? myDocuments.find((d) => d.id === payload.documentId)
      : undefined;
    const permId = buildPermissionDocId(
      firebaseUser.uid,
      payload.granteeId,
      payload.scope,
      payload.categoryId,
      payload.documentId
    );
    const existsHint = myGrantedPermissions.some((p) => p.id === permId);
    void grantPermissionCloud(firebaseUser.uid, {
      groupId: activeGroup.id,
      granteeId: payload.granteeId,
      scope: payload.scope,
      categoryId: payload.categoryId,
      documentId: payload.documentId,
      documentTitle: targetDoc?.title,
      durationDays: payload.durationDays,
      existsHint,
    })
      .then(() => {
        const memberName =
          activeGroup.members.find((m) => m.userId === payload.granteeId)?.name ??
          t.defaultMemberLabel;
        showToast(t.toastPermissionGranted(memberName));
        trackEvent('share_granted', { scope: payload.scope });
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleGrantAllCategories = (granteeId: string, durationDays: number | null) => {
    if (!firebaseUser || !activeGroup) return;
    const existingPermIds = new Set(myGrantedPermissions.map((p) => p.id));
    void grantAllCategoriesPermissionCloud(
      firebaseUser.uid,
      activeGroup.id,
      granteeId,
      durationDays,
      existingPermIds
    )
      .then(() => {
        const memberName =
          activeGroup.members.find((m) => m.userId === granteeId)?.name ??
          t.defaultMemberLabel;
        showToast(t.toastAllCategoriesGranted(memberName));
        trackEvent('share_granted', { scope: 'all_categories' });
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleToggleShareAllDocs = (enabled: boolean) => {
    if (!firebaseUser || !activeGroup) return;
    void setGroupShareAllDocsCloud(firebaseUser.uid, activeGroup.id, enabled, groups)
      .then(() => {
        showToast(enabled ? t.groupShareEnabledToast : t.groupShareDisabledToast);
        trackEvent('share_granted', { scope: enabled ? 'group_all_on' : 'group_all_off' });
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleRevokePermission = (permissionId: string) => {
    void revokePermissionCloud(permissionId)
      .then(() => showToast(t.toastPermissionRevoked))
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleUpdateProfile = (name: string, contact?: string) => {
    if (!firebaseUser) return;
    void updateUserProfileCloud(firebaseUser.uid, name, contact ?? '', groups)
      .then(() => {
        setDisplayName(name);
        setUserContact(contact ?? '');
        showToast(t.toastProfileUpdated);
      })
      .catch((err) => handleCloudError(err, t.unexpectedErrorTitle));
  };

  const handleSaveAppLock = async (
    password: string,
    autoLockMinutes: AutoLockMinutes
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser) return { ok: false, error: t.unexpectedErrorTitle };
    try {
      const nextCfg = await saveAppLockPassword(firebaseUser.uid, password, autoLockMinutes);
      setAppLockConfig(nextCfg);
      setIsAppUnlocked(true);
      lastActivityRef.current = Date.now();
      clearUnlockFailures(firebaseUser.uid);
      showToast(t.appLockSavedToast);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: safeErrorMessage(err, t.unexpectedErrorTitle) };
    }
  };

  const handleUpdateAppLockTimeout = async (
    autoLockMinutes: AutoLockMinutes
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser || !appLockConfig) return { ok: false, error: t.unexpectedErrorTitle };
    try {
      const savedMins = await updateAppLockAutoLock(firebaseUser.uid, autoLockMinutes);
      setAppLockConfig({ ...appLockConfig, autoLockMinutes: savedMins });
      lastActivityRef.current = Date.now();
      showToast(t.appLockUpdatedToast);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: safeErrorMessage(err, t.unexpectedErrorTitle) };
    }
  };

  const handleRemoveAppLock = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser) return { ok: false, error: t.unexpectedErrorTitle };
    try {
      await removeAppLockPassword(firebaseUser.uid);
      setAppLockConfig(null);
      setIsAppUnlocked(true);
      clearUnlockFailures(firebaseUser.uid);
      showToast(t.appLockDisabledToast);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: safeErrorMessage(err, t.unexpectedErrorTitle) };
    }
  };

  const handleResetAppLockViaGoogle = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!firebaseUser) return { ok: false, error: t.unexpectedErrorTitle };
    try {
      await reauthenticateWithPopup(firebaseUser, googleProvider);
      await removeAppLockPassword(firebaseUser.uid);
      setAppLockConfig(null);
      setIsAppUnlocked(true);
      clearUnlockFailures(firebaseUser.uid);
      showToast(t.appLockDisabledToast);
      return { ok: true };
    } catch {
      return { ok: false, error: t.appLockForgotFailed };
    }
  };

  const handleLockNow = () => {
    if (!appLockConfig) return;
    setSelectedDocId(null);
    setInspectedDocId(null);
    setIsAddOpen(false);
    setIsPhotoStudioOpen(false);
    setIsAdminStatsOpen(false);
    setIsAccountOpen(false);
    setIsCreateGroupOpen(false);
    setIsInviteOpen(false);
    setIsManageGroupOpen(false);
    setIsHistoryOpen(false);
    setShareTarget(null);
    setIsAppUnlocked(false);
    showToast(t.appLockLockedToast);
  };

  const handleSelectCategory = (id: CategoryId) => {
    setActiveCategoryId(id);
    setSearchQuery('');
    setExpiryOnlyFilter(false);
    setInspectedDocId(null);
  };

  /* ---------- Birinchi kirishda til tanlash (UZ / EN) ---------- */

  if (!hasChosenLang) {
    return (
      <>
        <LanguagePicker onSelect={setLang} />
        <OfflineIndicator />
      </>
    );
  }

  /* ---------- Kirish kutilmoqda / Google Sign-In ---------- */

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E]">
        <div className="flex flex-col items-center gap-3 text-[#4F46E5] dark:text-[#C7D2FE]">
          <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
          <span className="text-[14px] font-medium">{t.loading}</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <AuthGate onGoogleSignIn={handleGoogleSignIn} error={authError} />
        <PWAInstallPrompt />
        <OfflineIndicator />
      </>
    );
  }

  if (appLockConfig && !isAppUnlocked) {
    return (
      <>
        <AppLockGate
          uid={firebaseUser.uid}
          displayName={displayName}
          userEmail={firebaseUser.email}
          lockConfig={appLockConfig}
          onUnlock={() => {
            lastActivityRef.current = Date.now();
            setIsAppUnlocked(true);
          }}
          onResetViaGoogle={handleResetAppLockViaGoogle}
          onSignOut={() => void handleSignOut()}
        />
        <OfflineIndicator />
      </>
    );
  }

  const currentUserProfile = {
    id: firebaseUser.uid,
    name: displayName,
    contact: userContact || undefined,
    createdAt: '',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] px-0 py-0 text-[#1A1D38] lg:p-5 dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E] dark:text-[#F1F5FF]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col overflow-x-clip bg-white/90 shadow-none backdrop-blur-md lg:min-h-[calc(100vh-2.5rem)] lg:flex-row lg:rounded-[28px] lg:border lg:border-white/75 lg:bg-white/95 lg:shadow-[0_24px_65px_-20px_rgba(79,70,229,0.28)] dark:bg-[#232952]/95 dark:lg:border-[#424C84]/70">
        {/* ================= DESKTOP CHAP YON PANEL ================= */}
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[#E8ECFA] bg-[#FBFCFF] lg:flex lg:rounded-l-[28px] dark:border-[#353E72] dark:bg-[#262C5A]">
          <div className="flex h-[72px] items-center gap-3 px-5">
            <img
              src="/assets/hujjatlarim-logo.png"
              alt={t.appName}
              className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-[0_8px_20px_-6px_rgba(79,70,229,0.55)]"
            />
            <div className="min-w-0">
              <span className="block truncate text-[17px] font-bold tracking-[-0.02em] text-[#1A1D38] dark:text-white">
                {t.appName}
              </span>
              <span className="block truncate text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                {displayName}
              </span>
            </div>
          </div>

          <nav aria-label={t.categoriesLabel} className="px-3 pt-2">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#7E86AA] uppercase dark:text-[#98A3CF]">
              {t.categoriesLabel}
            </p>
            <ul className="space-y-0.5">
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category.id];
                const theme = CATEGORY_THEMES[category.id];
                const isActive = category.id === activeCategoryId && !searchQuery.trim();
                const count = categoryCounts[category.id];

                return (
                  <li key={category.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory(category.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[13.5px] transition-all duration-150 ${
                        isActive
                          ? `${theme.softBg} font-semibold ${theme.text}`
                          : 'font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isActive ? theme.iconGradient : `${theme.iconBg} ${theme.iconText}`
                        }`}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {t.categories[category.id].title}
                      </span>
                      <span className="pr-1 font-mono text-[12px] tabular-nums opacity-75">
                        {count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-5 px-3">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#7E86AA] uppercase dark:text-[#98A3CF]">
              {t.managementLabel}
            </p>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={handleSwitchToPersonal}
                className={`flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] transition-colors ${
                  !isFamilyMode
                    ? 'bg-[#EEF2FF] font-semibold text-[#3730A3] dark:bg-[#363E7C] dark:text-white'
                    : 'font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#2563EB] dark:bg-[#273C75] dark:text-[#93C5FD]">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="truncate">{displayName || t.personalModeLabel}</span>
              </button>

              {groups.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setIsCreateGroupOpen(true)}
                  className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0D9488] dark:bg-[#19504F] dark:text-[#5EEAD4]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">{t.createNewFamily}</span>
                </button>
              ) : (
                groups.map((grp) => {
                  const active = isFamilyMode && activeGroup?.id === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => handleSwitchToFamily(grp.id)}
                      className={`flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] transition-colors ${
                        active
                          ? 'bg-[#CCFBF1]/70 font-semibold text-[#0F766E] dark:bg-[#19504F] dark:text-[#99F6E4]'
                          : 'font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0D9488] dark:bg-[#19504F] dark:text-[#5EEAD4]">
                        <Users className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{grp.name}</span>
                      <span className="pr-1 font-mono text-[11.5px] tabular-nums opacity-75">
                        {grp.members.length}
                      </span>
                    </button>
                  );
                })
              )}

              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 text-left text-[13.5px] font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#3C2E6E] dark:text-[#C4B5FD]">
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>{t.accessHistory}</span>
                </span>
                {myAccessLogs.length > 0 && (
                  <span className="pr-1 font-mono text-[12px] font-semibold text-[#7C3AED] tabular-nums dark:text-[#C4B5FD]">
                    {myAccessLogs.length}
                  </span>
                )}
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setIsAdminStatsOpen(true)}
                  className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] font-semibold text-[#4338CA] hover:bg-[#EEF2FF] dark:text-[#C7D2FE] dark:hover:bg-[#313870]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#2563EB] dark:bg-[#273C75] dark:text-[#93C5FD]">
                    <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">
                    {lang === 'uz' ? 'Statistika' : lang === 'ru' ? 'Статистика' : 'Statistics'}
                  </span>
                </button>
              )}

              {appLockConfig && (
                <button
                  type="button"
                  onClick={handleLockNow}
                  className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] font-medium text-[#059669] hover:bg-[#ECFDF5] dark:text-[#6EE7B7] dark:hover:bg-[#19443C]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#059669] dark:bg-[#195046] dark:text-[#6EE7B7]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">{t.appLockNowBtn}</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-auto space-y-2.5 border-t border-[#E8ECFA] p-3.5 dark:border-[#353E72]">
            <div
              role="group"
              aria-label={t.languageLabel}
              className="grid grid-cols-3 gap-1 rounded-xl border border-[#E4E8F8] bg-[#F3F5FF] p-1 dark:border-[#3B4478] dark:bg-[#2F366A]"
            >
              <button
                type="button"
                onClick={() => setLang('uz')}
                aria-pressed={lang === 'uz'}
                className={`min-h-[34px] cursor-pointer rounded-lg text-[11.5px] font-bold transition-all ${
                  lang === 'uz'
                    ? 'bg-white text-[#4F46E5] shadow-sm dark:bg-[#46529A] dark:text-white'
                    : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => setLang('ru')}
                aria-pressed={lang === 'ru'}
                className={`min-h-[34px] cursor-pointer rounded-lg text-[11.5px] font-bold transition-all ${
                  lang === 'ru'
                    ? 'bg-white text-[#0D9488] shadow-sm dark:bg-[#1D6B67] dark:text-white'
                    : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                }`}
              >
                RU
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-[34px] cursor-pointer rounded-lg text-[11.5px] font-bold transition-all ${
                  lang === 'en'
                    ? 'bg-white text-[#7C3AED] shadow-sm dark:bg-[#46529A] dark:text-white'
                    : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                }`}
              >
                EN
              </button>
            </div>

            <PWAInstallButton variant="sidebar" />
            <button
              type="button"
              onClick={() => setIsAccountOpen(true)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-[#F3F5FF] p-2.5 text-left transition-colors hover:bg-[#E7EBFF] dark:bg-[#30376B] dark:hover:bg-[#394280]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#EC4899] text-[13px] font-bold text-white">
                {getInitials(displayName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-[#1A1D38] dark:text-white">
                  {displayName}
                </span>
                <span className="block truncate text-[11.5px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {firebaseUser.email || t.googleAccount}
                </span>
              </span>
            </button>
          </div>
        </aside>

        {/* ================= MOBIL YUQORI PANEL ================= */}
        <header className="sticky top-0 z-30 border-b border-[#E5E8F8]/80 bg-white/90 px-4 py-2.5 backdrop-blur-md lg:hidden dark:border-[#394278] dark:bg-[#232952]/92">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/assets/hujjatlarim-logo.png"
                alt={t.appName}
                className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-[0_6px_16px_-6px_rgba(79,70,229,0.5)]"
              />
              <span className="truncate text-[17px] font-bold tracking-[-0.02em] text-[#1A1D38] dark:text-white">
                {t.appName}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {appLockConfig && (
                <button
                  type="button"
                  onClick={handleLockNow}
                  aria-label={t.appLockQuickAria}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-[#D1FAE5] text-[#059669] dark:bg-[#195046] dark:text-[#6EE7B7]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setIsAdminStatsOpen(true)}
                  aria-label={lang === 'uz' ? 'Statistika' : lang === 'ru' ? 'Статистика' : 'Statistics'}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-[#DBEAFE] text-[#2563EB] dark:bg-[#273C75] dark:text-[#93C5FD]"
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={() =>
                  setLang(lang === 'uz' ? 'ru' : lang === 'ru' ? 'en' : 'uz')
                }
                aria-label={t.languageLabel}
                className="flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] px-2.5 text-[12px] font-bold text-[#4F46E5] dark:border-[#414B82] dark:bg-[#313870] dark:text-[#C7D2FE]"
              >
                {lang.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label={t.searchAria}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-[#F0F3FF] text-[#434A6E] dark:bg-[#313870] dark:text-[#E2E8F0]"
              >
                {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsAccountOpen(true)}
                aria-label={t.profileShort}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#EC4899] text-[13px] font-bold text-white"
              >
                {getInitials(displayName)}
              </button>
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="mt-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7E86AA]" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="min-h-[42px] w-full rounded-xl border border-[#DCE2F5] bg-[#F5F7FF] pr-3 pl-9 text-[14px] text-[#1A1D38] placeholder:text-[#868EB0] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 dark:border-[#414B82] dark:bg-[#2B3363] dark:text-white dark:placeholder:text-[#A4B0DA] dark:focus:border-[#818CF8] dark:focus:bg-[#333C74]"
                />
              </div>
            </div>
          )}
        </header>

        {/* ================= MARKAZIY ASOSIY MAYDON ================= */}
        <main className="flex min-w-0 flex-1 flex-col px-4 pt-4 pb-24 sm:px-6 lg:px-7 lg:py-5">
          {/* Desktop yuqori qidiruv qatori */}
          <div className="mb-5 hidden items-center justify-between gap-4 lg:flex">
            <div className="relative w-full max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7E86AA]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchAria}
                className="min-h-[42px] w-full rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] pr-3 pl-10 text-[13.5px] text-[#1A1D38] placeholder:text-[#828AAD] transition-colors focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/15 dark:border-[#3D477A] dark:bg-[#2D3466] dark:text-white dark:placeholder:text-[#A5B0DA] dark:focus:border-[#818CF8] dark:focus:bg-[#353D78]"
              />
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {!activeGroup ? (
                <>
                  <button
                    type="button"
                    onClick={() => setJoinInviteCode('')}
                    className="min-h-[40px] cursor-pointer rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] px-3.5 text-[13px] font-semibold text-[#6D28D9] hover:bg-[#EDE9FE] whitespace-nowrap dark:border-[#6A4FAD] dark:bg-[#382C66] dark:text-[#DDD6FE]"
                  >
                    {t.inviteCodeBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreateGroupOpen(true)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-4 text-[13px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] hover:opacity-95 whitespace-nowrap"
                  >
                    <Users className="h-4 w-4" aria-hidden="true" />
                    <span>{t.createNewFamily}</span>
                  </button>
                </>
              ) : (
                <>
                  <div
                    role="tablist"
                    aria-label={t.managementLabel}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] p-1 dark:border-[#3D477A] dark:bg-[#2D3466]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={!isFamilyMode}
                      onClick={handleSwitchToPersonal}
                      className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12.5px] whitespace-nowrap transition-all ${
                        !isFamilyMode
                          ? 'bg-white font-semibold text-[#3730A3] shadow-sm dark:bg-[#46529A] dark:text-white'
                          : 'font-medium text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                      }`}
                    >
                      <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="max-w-[130px] truncate">{displayName}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isFamilyMode}
                      onClick={() => handleSwitchToFamily(activeGroup.id)}
                      className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12.5px] whitespace-nowrap transition-all ${
                        isFamilyMode
                          ? 'bg-white font-semibold text-[#0F766E] shadow-sm dark:bg-[#1E6B64] dark:text-white'
                          : 'font-medium text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="max-w-[130px] truncate">{activeGroup.name}</span>
                    </button>
                  </div>

                  {isFamilyMode && (
                    <button
                      type="button"
                      onClick={() => setIsManageGroupOpen(true)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] px-3 text-[13px] font-medium text-[#363E66] hover:bg-[#EAEFFF] whitespace-nowrap dark:border-[#3D477A] dark:bg-[#2D3466] dark:text-[#E2E8F0]"
                    >
                      <span className="flex -space-x-1.5">
                        {activeGroup.members.slice(0, 3).map((m, idx) => (
                          <span
                            key={m.userId}
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#2D3466] ${
                              AVATAR_COLORS[idx % AVATAR_COLORS.length]
                            }`}
                          >
                            {getInitials(m.name)}
                          </span>
                        ))}
                      </span>
                      <span>{t.membersShort}</span>
                    </button>
                  )}

                  {isFamilyMode && myMemberRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsInviteOpen(true)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 text-[13px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] hover:opacity-95 whitespace-nowrap"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>{t.inviteMemberBtn}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* MOBIL SHAXSIY / OILA ALMASHTIRGICH */}
          {activeGroup && (
            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E4E8F8] bg-[#F3F5FF] p-1 lg:hidden dark:border-[#3B4478] dark:bg-[#2B3363]">
              <button
                type="button"
                onClick={handleSwitchToPersonal}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-[13px] transition-all ${
                  !isFamilyMode
                    ? 'bg-white font-semibold text-[#3730A3] shadow-sm dark:bg-[#46529A] dark:text-white'
                    : 'font-medium text-[#646B8E] dark:text-[#B1BAE0]'
                }`}
              >
                <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{displayName || t.personalModeLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchToFamily(activeGroup.id)}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-[13px] transition-all ${
                  isFamilyMode
                    ? 'bg-white font-semibold text-[#0F766E] shadow-sm dark:bg-[#1E6B64] dark:text-white'
                    : 'font-medium text-[#646B8E] dark:text-[#B1BAE0]'
                }`}
              >
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{activeGroup.name}</span>
              </button>
            </div>
          )}

          {/* MOBIL BOSH KARTA */}
          <section
            className={`mb-4 overflow-hidden rounded-3xl p-4 text-white shadow-[0_14px_30px_-10px_rgba(79,70,229,0.5)] lg:hidden ${
              isFamilyMode
                ? 'bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#2563EB]'
                : 'bg-gradient-to-br from-[#35308A] via-[#4F46E5] to-[#7C3AED]'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-white/80">
                  {isFamilyMode && activeGroup
                    ? t.familyGroupLabel(activeGroup.members.length)
                    : t.cloudVault}
                </p>
                <h1 className="mt-0.5 truncate text-[20px] font-bold tracking-[-0.02em]">
                  {isFamilyMode && activeGroup ? activeGroup.name : displayName}
                </h1>
                <p className="mt-1 font-mono text-[12px] text-white/85 tabular-nums">
                  {t.docCount(totalAccessibleCount)} · {formatBytes(storedBytes)}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  isFamilyMode && activeGroup
                    ? myMemberRole === 'admin'
                      ? setIsInviteOpen(true)
                      : setIsManageGroupOpen(true)
                    : activeGroup
                      ? handleSwitchToFamily(activeGroup.id)
                      : setIsCreateGroupOpen(true)
                }
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-white/20 px-3 text-[12.5px] font-semibold text-white backdrop-blur-sm transition-colors active:bg-white/30 whitespace-nowrap"
              >
                {isFamilyMode && activeGroup ? (
                  myMemberRole === 'admin' ? (
                    <>
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.inviteShort}</span>
                    </>
                  ) : (
                    <>
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.membersShort}</span>
                    </>
                  )
                ) : activeGroup ? (
                  <>
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.familyModeLabel}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.newFamilyShort}</span>
                  </>
                )}
              </button>
            </div>

            <svg
              viewBox="0 0 100 5"
              preserveAspectRatio="none"
              className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/25"
              aria-hidden="true"
            >
              <rect
                x="0"
                y="0"
                width={storedBytes > 0 ? Math.max(4, usagePercent) : 0}
                height="5"
                rx="2.5"
                className={usagePercent >= 85 ? 'fill-[#FDA4AF]' : 'fill-[#67E8F9]'}
              />
            </svg>
          </section>

          {/* Oila a'zolar bo'limini almashtirish qatori (faqat Oila rejimida) */}
          {isFamilyMode && activeGroup && (
            <div className="no-scrollbar mb-4 flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setViewingOwnerId('all');
                  setSearchQuery('');
                  setInspectedDocId(null);
                }}
                className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-[13px] whitespace-nowrap transition-all ${
                  isViewingAllMembers
                    ? 'border-[#0D9488] bg-[#CCFBF1]/70 font-semibold text-[#0F766E] shadow-sm dark:border-[#2DD4BF] dark:bg-[#19504F] dark:text-white'
                    : 'border-[#E4E8F8] bg-white font-medium text-[#474F73] hover:bg-[#F5F7FF] dark:border-[#3A4375] dark:bg-[#2A3260] dark:text-[#C5CEEE]'
                }`}
              >
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.allMembersTab}</span>
                <span className="font-mono text-[11.5px] opacity-75 tabular-nums">
                  {activeGroup.members.length}
                </span>
              </button>

              {activeGroup.members.map((member, idx) => {
                const isSelf = member.userId === currentUserId;
                const isSelected = !isViewingAllMembers && effectiveOwnerId === member.userId;
                const memberSharing = member.shareAllDocs !== false;
                return (
                  <button
                    key={member.userId}
                    type="button"
                    onClick={() => {
                      setViewingOwnerId(member.userId);
                      setSearchQuery('');
                      setInspectedDocId(null);
                    }}
                    className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 text-[13px] whitespace-nowrap transition-all ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#CCFBF1]/70 font-semibold text-[#0F766E] shadow-sm dark:border-[#2DD4BF] dark:bg-[#19504F] dark:text-white'
                        : 'border-[#E4E8F8] bg-white font-medium text-[#474F73] hover:bg-[#F5F7FF] dark:border-[#3A4375] dark:bg-[#2A3260] dark:text-[#C5CEEE]'
                    }`}
                  >
                    <span
                      className={`relative flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                        AVATAR_COLORS[idx % AVATAR_COLORS.length]
                      }`}
                    >
                      {getInitials(member.name)}
                      {memberSharing && (
                        <span
                          aria-hidden="true"
                          className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-1 ring-white dark:ring-[#2A3260]"
                        />
                      )}
                    </span>
                    <span>{isSelf ? t.youLabel(member.name) : member.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Agar foydalanuvchi guruh bo'ylab ulashishni o'chirgan bo'lsa eslatma */}
          {isFamilyMode &&
            activeGroup &&
            activeGroup.members.length > 1 &&
            !myShareEnabledInActiveGroup && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#5EEAD4] bg-[#F0FDFA] px-4 py-3 text-[#0F766E] dark:border-[#1F6F69] dark:bg-[#173F42] dark:text-[#CCFBF1]">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold">{t.groupShareOffWarningTitle}</p>
                  <p className="mt-0.5 text-[12.5px] opacity-85">{t.groupShareOffWarningBody}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleShareAllDocs(true)}
                  className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0D9488] px-3.5 text-[13px] font-semibold text-white hover:bg-[#0F766E] whitespace-nowrap dark:bg-[#14B8A6] dark:text-[#082F2C]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t.groupShareOnBtn}</span>
                </button>
              </div>
            )}

          {/* Muddati yaqinlashgan hujjatlar ogohlantirishi */}
          <ExpiryAlertsBanner
            documents={accessibleOwnerDocuments}
            onOpenDocument={handleOpenDocument}
            onToast={showToast}
          />

          {/* MOBIL BO'LIMLAR TO'RI */}
          <section aria-label={t.categoriesLabel} className="mb-5 lg:hidden">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-[14.5px] font-bold text-[#1A1D38] dark:text-white">
                {t.categoriesLabel}
              </h2>
              {isViewingOwnVault && (
                <button
                  type="button"
                  onClick={() =>
                    setShareTarget({
                      scope: 'category',
                      title: activeCategoryCopy.title,
                      categoryId: activeCategoryId,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-semibold text-[#4F46E5] dark:text-[#A5B4FC]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.shareCategoryBtn}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category.id];
                const theme = CATEGORY_THEMES[category.id];
                const isActive = category.id === activeCategoryId && !searchQuery.trim();
                const count = categoryCounts[category.id];

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleSelectCategory(category.id)}
                    className={`flex cursor-pointer flex-col items-center rounded-2xl border p-2.5 text-center transition-all active:scale-[0.97] ${
                      isActive
                        ? `bg-white dark:bg-[#313A73] ${theme.activeRing}`
                        : 'border-[#E6E9FA] bg-white/95 dark:border-[#394278] dark:bg-[#2A3260]'
                    }`}
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${theme.iconGradient}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="mt-2 line-clamp-1 w-full text-[12px] font-semibold text-[#1A1D38] dark:text-white">
                      {t.categories[category.id].shortTitle}
                    </span>
                    <span className="mt-0.5 font-mono text-[11px] text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                      {count}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  activeGroup ? setIsManageGroupOpen(true) : setJoinInviteCode('')
                }
                className="flex cursor-pointer flex-col items-center rounded-2xl border border-[#E6E9FA] bg-white/95 p-2.5 text-center transition-all active:scale-[0.97] dark:border-[#394278] dark:bg-[#2A3260]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#6366F1] text-white shadow-[0_8px_18px_-6px_rgba(168,85,247,0.55)]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-2 line-clamp-1 w-full text-[12px] font-semibold text-[#1A1D38] dark:text-white">
                  {activeGroup ? t.membersShort : t.inviteCodeBtn}
                </span>
                <span className="mt-0.5 text-[11px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {activeGroup ? t.membersCount(activeGroup.members.length) : t.joinShort}
                </span>
              </button>
            </div>
          </section>

          {/* DESKTOP PAPKA KARTALARI */}
          <section aria-label={t.categoriesLabel} className="mb-6 hidden lg:block">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <div>
                <h1 className="text-[24px] font-bold tracking-[-0.025em] text-[#1A1D38] dark:text-white">
                  {isViewingAllMembers && activeGroup
                    ? t.allMembersDocsHeading(activeGroup.name)
                    : isViewingOwnVault
                      ? t.documentsHeading
                      : t.memberDocsHeading(viewingOwnerName)}
                </h1>
                <p className="text-[13px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {isViewingAllMembers
                    ? t.allMembersDocsSub
                    : isViewingOwnVault
                      ? t.ownDocsSub
                      : t.sharedDocsSub}
                </p>
              </div>
              <span className="font-mono text-[12.5px] font-medium text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                {t.docCount(totalAccessibleCount)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">
              {CATEGORIES.slice(0, 4).map((category) => {
                const theme = CATEGORY_THEMES[category.id];
                const isActive = category.id === activeCategoryId && !searchQuery.trim();
                const count = categoryCounts[category.id];
                const sharedUsers = activeGroup
                  ? myGrantedPermissions
                      .filter(
                        (p) =>
                          p.groupId === activeGroup.id &&
                          p.ownerId === currentUserId &&
                          p.scope === 'category' &&
                          p.categoryId === category.id &&
                          !isPermissionExpired(p)
                      )
                      .map((p) => activeGroup.members.find((m) => m.userId === p.granteeId))
                      .filter((m): m is NonNullable<typeof m> => Boolean(m))
                  : [];

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleSelectCategory(category.id)}
                    className={`flex cursor-pointer flex-col rounded-2xl border bg-white p-3.5 text-left shadow-[0_6px_18px_-8px_rgba(79,70,229,0.12)] transition-all duration-150 dark:bg-[#2A3260] ${
                      isActive
                        ? theme.activeRing
                        : 'border-[#E6E9FA] hover:border-[#C5CEF5] dark:border-[#3A4375]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${theme.iconGradient}`}
                      >
                        <Folder className="h-5 w-5" aria-hidden="true" />
                      </span>
                      {sharedUsers.length > 0 && (
                        <div className="flex -space-x-1.5">
                          {sharedUsers.slice(0, 3).map((m, idx) => (
                            <span
                              key={m.userId}
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#2A3260] ${
                                AVATAR_COLORS[idx % AVATAR_COLORS.length]
                              }`}
                            >
                              {getInitials(m.name)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="mt-3 line-clamp-1 text-[14px] font-semibold text-[#1A1D38] dark:text-white">
                      {t.categories[category.id].shortTitle}
                    </span>
                    <span className="mt-0.5 font-mono text-[12px] text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                      {t.docCount(count)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Hujjatlar sarlavhasi, Grid/List va + Qo'shish */}
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <h2 className="truncate text-[17px] font-bold text-[#1A1D38] sm:text-[18px] dark:text-white">
                {searchQuery.trim()
                  ? t.searchResults
                  : expiryOnlyFilter
                  ? t.expiryFilterExpiring
                  : activeCategoryCopy.title}
              </h2>

              <div className="flex items-center rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] p-0.5 dark:border-[#3D477A] dark:bg-[#2B3363]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label={t.gridViewAria}
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-white text-[#4F46E5] shadow-sm dark:bg-[#3E4885] dark:text-white'
                      : 'text-[#7E86AA]'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label={t.listViewAria}
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-white text-[#4F46E5] shadow-sm dark:bg-[#3E4885] dark:text-white'
                      : 'text-[#7E86AA]'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>

              {expiringDocCount > 0 && (
                <button
                  type="button"
                  onClick={() => setExpiryOnlyFilter((v) => !v)}
                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    expiryOnlyFilter
                      ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#92400E] dark:border-[#D97706] dark:bg-[#5A3A12] dark:text-[#FDE68A]'
                      : 'border-[#E4E8F8] bg-[#F5F7FF] text-[#646B8E] hover:text-[#1A1D38] dark:border-[#3D477A] dark:bg-[#2B3363] dark:text-[#C5CEEE]'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {expiryOnlyFilter
                      ? t.expiryFilterExpiring
                      : `${t.expiryFilterExpiring} (${expiringDocCount})`}
                  </span>
                </button>
              )}
            </div>

            {canAddToOwnVault && (
              <div className="flex flex-wrap items-center gap-2">
                {activeCategoryId === 'photos' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsPhotoStudioOpen(true);
                      trackEvent('photo_studio_opened');
                    }}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-3.5 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.5)] transition-transform active:scale-[0.98] whitespace-nowrap"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>{t.photoStudioBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setShareTarget({
                      scope: 'category',
                      title: activeCategoryCopy.title,
                      categoryId: activeCategoryId,
                    })
                  }
                  className="hidden min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E0E5F8] bg-white px-3 text-[13px] font-medium text-[#363E66] hover:bg-[#F5F7FF] whitespace-nowrap lg:inline-flex dark:border-[#3D477A] dark:bg-[#2A3260] dark:text-[#DCE3FF]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t.shareCategoryBtn}</span>
                  {activeCategoryShareCount > 0 && (
                    <span className={`font-mono text-[12px] font-semibold ${activeTheme.text}`}>
                      ({activeCategoryShareCount})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsQuickScannerOpen(true)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3 text-[13px] font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap dark:border-[#1E5673] dark:bg-[#16344A] dark:text-[#7DD3FC]"
                >
                  <ScanLine className="h-4 w-4" aria-hidden="true" />
                  <span>{t.scanDocBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPendingScannedPage(null);
                    setIsAddOpen(true);
                  }}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-4 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] transition-transform active:scale-[0.98] whitespace-nowrap ${activeTheme.button}`}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.addDocBtn}</span>
                </button>
              </div>
            )}

            {!isViewingOwnVault && viewingCategoryGrant && (
              <span className={`text-[12.5px] font-semibold ${activeTheme.text}`}>
                {formatExpiryLocalized(viewingCategoryGrant.expiresAt)}
              </span>
            )}
          </div>

          {storageError && (
            <div
              role="alert"
              className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[#FDA4AF] bg-[#FFF1F2] px-4 py-3 text-[13.5px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed">{storageError.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setStorageError(null)}
                aria-label={t.dismissAlertAria}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-[#FFE4E6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Hujjatlar ro'yxati / to'ri */}
          <div className="flex-1">
            {visibleDocuments.length > 0 ? (
              viewMode === 'list' ? (
                <div className="space-y-2.5">
                  {visibleDocuments.map((doc) => {
                    const isDocOwner = doc.ownerId === currentUserId;
                    const sharedCount =
                      isDocOwner && activeGroup
                        ? myGrantedPermissions.filter(
                            (p) =>
                              p.groupId === activeGroup.id &&
                              p.ownerId === currentUserId &&
                              !isPermissionExpired(p) &&
                              ((p.scope === 'document' && p.documentId === doc.id) ||
                                (p.scope === 'category' && p.categoryId === doc.categoryId))
                          ).length
                        : 0;
                    const grant = !isDocOwner
                      ? findActiveDocumentGrant(
                          allPermissions,
                          activeGroup?.id ?? null,
                          doc,
                          currentUserId
                        )
                      : null;

                    return (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        layout="list"
                        isOwner={isDocOwner}
                        ownerName={
                          isViewingAllMembers && !isDocOwner
                            ? memberNameMap.get(doc.ownerId) ?? t.defaultMemberLabel
                            : null
                        }
                        isSelected={inspectedDoc?.id === doc.id}
                        sharedCount={sharedCount}
                        expiryText={grant ? formatExpiryLocalized(grant.expiresAt) : null}
                        onSelect={(d) => setInspectedDocId(d.id)}
                        onOpen={handleOpenDocument}
                        onDelete={handleDeleteDocument}
                        onShare={(targetDoc) =>
                          setShareTarget({
                            scope: 'document',
                            title: targetDoc.title,
                            categoryId: targetDoc.categoryId,
                            documentId: targetDoc.id,
                          })
                        }
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-2 2xl:grid-cols-3">
                  {visibleDocuments.map((doc) => {
                    const isDocOwner = doc.ownerId === currentUserId;
                    const sharedCount =
                      isDocOwner && activeGroup
                        ? myGrantedPermissions.filter(
                            (p) =>
                              p.groupId === activeGroup.id &&
                              p.ownerId === currentUserId &&
                              !isPermissionExpired(p) &&
                              ((p.scope === 'document' && p.documentId === doc.id) ||
                                (p.scope === 'category' && p.categoryId === doc.categoryId))
                          ).length
                        : 0;
                    const grant = !isDocOwner
                      ? findActiveDocumentGrant(
                          allPermissions,
                          activeGroup?.id ?? null,
                          doc,
                          currentUserId
                        )
                      : null;

                    return (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        layout="grid"
                        isOwner={isDocOwner}
                        ownerName={
                          isViewingAllMembers && !isDocOwner
                            ? memberNameMap.get(doc.ownerId) ?? t.defaultMemberLabel
                            : null
                        }
                        isSelected={inspectedDoc?.id === doc.id}
                        sharedCount={sharedCount}
                        expiryText={grant ? formatExpiryLocalized(grant.expiresAt) : null}
                        onSelect={(d) => setInspectedDocId(d.id)}
                        onOpen={handleOpenDocument}
                        onDelete={handleDeleteDocument}
                        onShare={(targetDoc) =>
                          setShareTarget({
                            scope: 'document',
                            title: targetDoc.title,
                            categoryId: targetDoc.categoryId,
                            documentId: targetDoc.id,
                          })
                        }
                      />
                    );
                  })}
                </div>
              )
            ) : searchQuery.trim() ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C7D2E3] bg-white px-6 py-14 text-center dark:border-[#424C84] dark:bg-[#2A3260]">
                <Search className="h-8 w-8 text-[#7E86AA]" aria-hidden="true" />
                <h3 className="mt-3 text-[16px] font-semibold text-[#1A1D38] dark:text-white">
                  {t.nothingFoundTitle}
                </h3>
                <p className="mt-1 max-w-sm text-[13.5px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {t.nothingFoundBody(searchQuery.trim())}
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-4 min-h-[40px] cursor-pointer rounded-xl bg-[#EEF2FF] px-4 text-[13px] font-semibold text-[#4F46E5] dark:bg-[#3A437E] dark:text-white"
                >
                  {t.clearSearch}
                </button>
              </div>
            ) : !canAddToOwnVault ? (
              <div
                className={`flex flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-14 text-center ${activeTheme.emptySurface}`}
              >
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${activeTheme.iconGradient}`}
                  aria-hidden="true"
                >
                  <Lock className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold text-[#1A1D38] dark:text-white">
                  {t.noSharedDocsTitle}
                </h3>
                <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
                  {t.noSharedDocsBody(viewingOwnerName)}
                </p>
                <button
                  type="button"
                  onClick={handleSwitchToPersonal}
                  className="mt-4 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#EEF2FF] px-4 text-[13px] font-semibold text-[#3730A3] hover:bg-[#E0E7FF] dark:bg-[#363E7C] dark:text-white"
                >
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  <span>{t.backToPersonalBtn}</span>
                </button>
              </div>
            ) : (
              <div
                className={`flex flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-12 text-center sm:py-16 ${activeTheme.emptySurface}`}
              >
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${activeTheme.iconGradient}`}
                  aria-hidden="true"
                >
                  <ActiveIcon className="h-7 w-7" />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold text-[#1A1D38] dark:text-white">
                  {t.emptyCategoryTitle}
                </h3>
                <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
                  {activeCategoryCopy.emptyHint}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {activeCategoryId === 'photos' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsPhotoStudioOpen(true);
                        trackEvent('photo_studio_opened');
                      }}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-5 text-[14px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.5)] whitespace-nowrap"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>{t.photoStudioBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(true)}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-5 text-[14px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] whitespace-nowrap ${activeTheme.button}`}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{t.firstDocBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* ================= DESKTOP O'NG MA'LUMOT PANELI ================= */}
        <aside className="hidden w-[292px] shrink-0 flex-col gap-5 border-l border-[#E8ECFA] bg-[#FBFCFF] p-5 xl:flex xl:rounded-r-[28px] dark:border-[#353E72] dark:bg-[#262C5A]">
          <div className="rounded-2xl border border-[#E6E9FA] bg-white p-4 shadow-[0_8px_22px_-12px_rgba(79,70,229,0.18)] dark:border-[#3B4478] dark:bg-[#2C3465]">
            <h2 className="mb-3 text-[15px] font-bold text-[#1A1D38] dark:text-white">
              {t.docInfoHeading}
            </h2>

            {inspectedDoc ? (
              <div>
                <button
                  type="button"
                  onClick={() => handleOpenDocument(inspectedDoc)}
                  className={`group relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-xl p-1.5 ${CATEGORY_THEMES[inspectedDoc.categoryId].cardMat}`}
                >
                  {inspectedDoc.imageDataUrl ? (
                    <img
                      src={inspectedDoc.imageDataUrl}
                      alt={inspectedDoc.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-lg object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-lg bg-white/55 dark:bg-[#242B54]/60">
                      <Loader2 className={`h-6 w-6 animate-spin ${CATEGORY_THEMES[inspectedDoc.categoryId].iconText}`} aria-hidden="true" />
                    </div>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 bottom-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#2B2F63]/70 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </button>

                <h3 className="mt-3 truncate text-[14.5px] font-semibold text-[#1A1D38] dark:text-white">
                  {inspectedDoc.title}
                </h3>

                <dl className="mt-2.5 space-y-1.5 text-[12.5px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E86AA] dark:text-[#A4B0DA]">{t.fieldCategory}</dt>
                    <dd className="truncate font-medium text-[#1A1D38] dark:text-white">
                      {t.categories[inspectedDoc.categoryId].shortTitle}
                    </dd>
                  </div>
                  {inspectedDoc.date && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7E86AA] dark:text-[#A4B0DA]">{t.fieldDate}</dt>
                      <dd className="font-mono font-medium text-[#1A1D38] tabular-nums dark:text-white">
                        {formatDateLocalized(inspectedDoc.date)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E86AA] dark:text-[#A4B0DA]">{t.fieldSize}</dt>
                    <dd className="font-mono font-medium text-[#1A1D38] tabular-nums dark:text-white">
                      {formatBytes(inspectedDoc.sizeBytes)}
                    </dd>
                  </div>
                </dl>

                <QuickCopyFields doc={inspectedDoc} variant="inspector" onToast={showToast} />

                {inspectedDoc.note && (
                  <p className="mt-3 rounded-xl bg-[#F4F6FF] p-2.5 text-[12.5px] leading-relaxed text-[#474F73] dark:bg-[#232952] dark:text-[#C8D0F0]">
                    {inspectedDoc.note}
                  </p>
                )}

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenDocument(inspectedDoc)}
                    className={`min-h-[38px] flex-1 cursor-pointer rounded-xl text-[13px] font-semibold text-white ${CATEGORY_THEMES[inspectedDoc.categoryId].button}`}
                  >
                    {t.openBtn}
                  </button>
                  {inspectedDoc.ownerId === currentUserId && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingDoc(inspectedDoc)}
                        aria-label={t.editDocBtn}
                        title={t.editDocBtn}
                        className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#F1F4FF] text-[#4F46E5] hover:bg-[#E4E9FF] dark:bg-[#363E75] dark:text-[#C4B5FD]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShareTarget({
                            scope: 'document',
                            title: inspectedDoc.title,
                            categoryId: inspectedDoc.categoryId,
                            documentId: inspectedDoc.id,
                          })
                        }
                        aria-label={t.shareAria(inspectedDoc.title)}
                        className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#F1F4FF] text-[#4F46E5] hover:bg-[#E4E9FF] dark:bg-[#363E75] dark:text-[#C4B5FD]"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#DBEAFE] to-[#EDE9FE] text-[#4F46E5] dark:from-[#323A78] dark:to-[#413275] dark:text-[#C4B5FD]">
                  <FolderOpen className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {t.selectDocHint}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E6E9FA] bg-white p-4 shadow-[0_8px_22px_-12px_rgba(79,70,229,0.18)] dark:border-[#3B4478] dark:bg-[#2C3465]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#1A1D38] dark:text-white">
                {t.cloudStorageHeading}
              </h2>
              <Settings2 className="h-4 w-4 text-[#8B92B3]" aria-hidden="true" />
            </div>
            <StorageDonut
              usedBytes={storedBytes}
              maxBytes={CLOUD_DISPLAY_QUOTA_BYTES}
              docCount={myDocuments.length}
            />
            <p className="mt-2 text-center text-[11.5px] text-[#7E86AA] dark:text-[#A4B0DA]">
              {t.storageFooter(quotaMb)}
            </p>
          </div>
        </aside>
      </div>

      {/* ================= MOBIL PASTKI NAVIGATSIYA ================= */}
      <nav
        aria-label={t.managementLabel}
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 border-t border-[#E4E8F8] bg-white/95 backdrop-blur-md lg:hidden dark:border-[#394278] dark:bg-[#232952]/95"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 ${
              !isFamilyMode
                ? 'text-[#4F46E5] dark:text-[#A5B4FC]'
                : 'text-[#646B8E] active:text-[#4F46E5] dark:text-[#B1BAE0]'
            }`}
          >
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-semibold">{t.categoriesLabel}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              activeGroup
                ? isFamilyMode
                  ? setIsManageGroupOpen(true)
                  : handleSwitchToFamily(activeGroup.id)
                : setIsCreateGroupOpen(true)
            }
            className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 ${
              isFamilyMode
                ? 'text-[#0D9488] dark:text-[#5EEAD4]'
                : 'text-[#646B8E] active:text-[#0D9488] dark:text-[#B1BAE0]'
            }`}
          >
            <Users className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-medium">{t.familyShort}</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              disabled={!canAddToOwnVault}
              onClick={() => setIsAddOpen(true)}
              aria-label={t.addDocBtn}
              className="flex h-12 w-12 -translate-y-2.5 cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-br from-[#38BDF8] via-[#4F46E5] to-[#C026D3] text-white shadow-[0_10px_24px_-6px_rgba(79,70,229,0.75)] transition-transform active:scale-95 disabled:opacity-45"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[#646B8E] active:text-[#4F46E5] dark:text-[#B1BAE0]"
          >
            <Eye className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-medium">{t.historyShort}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[#646B8E] active:text-[#4F46E5] dark:text-[#B1BAE0]"
          >
            <UserRound className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-medium">{t.profileShort}</span>
          </button>
        </div>
      </nav>

      {/* ================= BARCHA MODALLAR ================= */}
      <AddDocumentModal
        isOpen={isAddOpen}
        ownerId={currentUserId}
        defaultCategoryId={activeCategoryId}
        initialScannedPage={pendingScannedPage}
        onClose={() => {
          setIsAddOpen(false);
          setPendingScannedPage(null);
        }}
        onSave={handleSaveDocument}
      />

      <DocumentScannerModal
        isOpen={isQuickScannerOpen}
        onClose={() => setIsQuickScannerOpen(false)}
        onComplete={(result) => {
          setPendingScannedPage(result);
          setIsAddOpen(true);
        }}
      />

      <PhotoStudioModal
        isOpen={isPhotoStudioOpen}
        ownerId={currentUserId}
        onClose={() => setIsPhotoStudioOpen(false)}
        onSave={handleSaveDocument}
        onStudioExport={() => void recordDailyCounter(firebaseUser, 'studioExports')}
      />

      {isAdmin && (
        <AdminStatsModal
          isOpen={isAdminStatsOpen}
          onClose={() => setIsAdminStatsOpen(false)}
        />
      )}

      <DocumentLightbox
        doc={selectedDoc}
        canDelete={Boolean(selectedDoc && selectedDoc.ownerId === currentUserId)}
        ownerName={
          selectedDoc && selectedDoc.ownerId !== currentUserId
            ? memberNameMap.get(selectedDoc.ownerId) ?? t.defaultMemberLabel
            : undefined
        }
        onClose={() => setSelectedDocId(null)}
        onDelete={handleDeleteDocument}
        onEdit={(d) => setEditingDoc(d)}
        onToast={showToast}
      />

      <EditDocumentModal
        doc={editingDoc}
        onClose={() => setEditingDoc(null)}
        onSave={handleUpdateDocumentMetadata}
        onToast={showToast}
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onCreate={handleCreateGroup}
      />

      <InviteMemberModal
        isOpen={isInviteOpen}
        group={activeGroup}
        invites={invites}
        onClose={() => setIsInviteOpen(false)}
        onCreateInvite={handleCreateInvite}
        onRevokeInvite={handleRevokeInvite}
      />

      <JoinInviteModal
        isOpen={joinInviteCode !== null}
        initialCode={joinInviteCode ?? ''}
        defaultMemberName={displayName}
        onClose={() => setJoinInviteCode(null)}
        onLookupInvite={lookupInviteCloud}
        onAcceptInvite={handleAcceptInvite}
      />

      <ManageGroupModal
        isOpen={isManageGroupOpen}
        group={activeGroup}
        currentUserId={currentUserId}
        onClose={() => setIsManageGroupOpen(false)}
        onChangeRole={handleChangeMemberRole}
        onRemoveMember={handleRemoveMember}
        onLeaveGroup={handleLeaveGroup}
        onDeleteGroup={handleDeleteGroup}
        onOpenInvite={() => setIsInviteOpen(true)}
        onToggleShareAllDocs={handleToggleShareAllDocs}
      />

      <AccountModal
        isOpen={isAccountOpen}
        users={[currentUserProfile]}
        currentUserId={currentUserId}
        userEmail={firebaseUser.email}
        appLockConfig={appLockConfig}
        onClose={() => setIsAccountOpen(false)}
        onUpdateProfile={handleUpdateProfile}
        onSaveAppLock={handleSaveAppLock}
        onUpdateAppLockTimeout={handleUpdateAppLockTimeout}
        onRemoveAppLock={handleRemoveAppLock}
        onResetAppLockViaGoogle={handleResetAppLockViaGoogle}
        onLockNow={handleLockNow}
        onOpenJoinInvite={() => setJoinInviteCode('')}
        onSignOut={() => void handleSignOut()}
      />

      <ShareModal
        isOpen={shareTarget !== null}
        target={shareTarget}
        group={activeGroup}
        currentUserId={currentUserId}
        permissions={myGrantedPermissions}
        accessLogs={myAccessLogs}
        onClose={() => setShareTarget(null)}
        onGrant={handleGrantPermission}
        onGrantAllCategories={handleGrantAllCategories}
        onRevoke={handleRevokePermission}
        onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
        onOpenInvite={() => setIsInviteOpen(true)}
        onOpenManageGroup={() => setIsManageGroupOpen(true)}
      />

      <AccessHistoryModal
        isOpen={isHistoryOpen}
        logs={myAccessLogs}
        onClose={() => setIsHistoryOpen(false)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-vault-scale pointer-events-none fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-xl lg:bottom-6 ${activeTheme.button}`}
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}

      <PWAInstallPrompt hasBottomNav />
      <OfflineIndicator />
    </div>
  );
}
