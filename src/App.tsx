/*
 * Hujjatlarim — yorqin gradient dizaynli shaxsiy va oilaviy hujjatlar ilovasi.
 * Desktop ko'rinishi: chap yon panel, papka kartalari, fayllar to'ri va o'ng ma'lumot paneli.
 * Telefon ko'rinishi: indigo-binafsha bosh karta, barcha bo'limlar ikonka to'ri va pastki menyu.
 */

import { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_THEMES,
  type CategoryId,
  type DocumentItem,
  type FamilyGroup,
  type FamilyVaultSchema,
  type InviteRecord,
  type MemberRole,
  type PermissionScope,
  type StorageError,
} from './types';
import {
  ESTIMATED_QUOTA_BYTES,
  createDefaultState,
  createId,
  createInviteCode,
  estimateStateBytes,
  loadVaultStateAsync,
  saveVaultStateAsync,
  type SaveDelta,
} from './storage';
import {
  canViewerAccessDocument,
  findActiveCategoryGrant,
  findActiveDocumentGrant,
  formatExpiryLabel,
  isPermissionExpired,
} from './permissions';
import { formatBytes, formatUzbekDate } from './imageUtils';
import { DocumentCard } from './components/DocumentCard';
import { AddDocumentModal } from './components/AddDocumentModal';
import { DocumentLightbox } from './components/DocumentLightbox';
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
import { OfflineIndicator } from './components/OfflineIndicator';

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

const INVITE_VALID_DAYS = 7;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function App() {
  const [vault, setVault] = useState<FamilyVaultSchema>(() => createDefaultState());
  const [activeCategoryId, setActiveCategoryId] = useState<CategoryId>('passports');
  const [viewingOwnerId, setViewingOwnerId] = useState<string>('user_owner');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [inspectedDocId, setInspectedDocId] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<StorageError | null>(null);
  const [storedBytes, setStoredBytes] = useState<number>(0);
  const [quotaBytes, setQuotaBytes] = useState<number>(ESTIMATED_QUOTA_BYTES);
  const [storageBackend, setStorageBackend] = useState<'indexeddb' | 'localstorage'>('indexeddb');

  // Oynalar holati
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isManageGroupOpen, setIsManageGroupOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [joinInviteCode, setJoinInviteCode] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    scope: PermissionScope;
    title: string;
    categoryId: CategoryId;
    documentId?: string;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Dastlabki yuklash (IndexedDB — 500 MB gacha alohida Blob ombori) va URL dagi ?invite= kodini tekshirish
  useEffect(() => {
    let active = true;
    void loadVaultStateAsync().then((loaded) => {
      if (!active) return;
      setVault(loaded.state);
      setViewingOwnerId(loaded.state.currentUserId);
      setStorageError(loaded.error);
      setStoredBytes(loaded.bytesUsed);
      setQuotaBytes(loaded.quotaBytes);
      setStorageBackend(loaded.backend);
    });

    try {
      const params = new URLSearchParams(window.location.search);
      const urlInvite = params.get('invite');
      if (urlInvite) {
        setJoinInviteCode(urlInvite.trim().toUpperCase());
      }
    } catch {
      // ignore
    }

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const commitVault = (
    nextState: FamilyVaultSchema,
    successToast?: string,
    delta?: SaveDelta
  ): { ok: boolean; errorMessage?: string } => {
    const nextBytes = estimateStateBytes(nextState);
    if (nextBytes > quotaBytes) {
      const limitLabel = `${Math.round(quotaBytes / (1024 * 1024))} MB`;
      const error: StorageError = {
        code: 'quota_exceeded',
        message: `Xotira chegarasiga yetildi (${limitLabel}). Yangi hujjat saqlash uchun eski hujjatlardan birini o'chiring.`,
      };
      setStorageError(error);
      return { ok: false, errorMessage: error.message };
    }

    setVault(nextState);
    setStoredBytes(nextBytes);
    setStorageError(null);
    if (successToast) {
      setToastMessage(successToast);
    }

    void saveVaultStateAsync(nextState, storageBackend, delta).then((result) => {
      if (!result.ok && result.error) {
        setStorageError(result.error);
      }
    });

    return { ok: true };
  };

  const currentUser = useMemo(
    () => vault.users.find((u) => u.id === vault.currentUserId) ?? vault.users[0],
    [vault.users, vault.currentUserId]
  );

  const myGroups = useMemo(
    () =>
      vault.groups.filter((g) => g.members.some((m) => m.userId === currentUser.id)),
    [vault.groups, currentUser.id]
  );

  const activeGroup: FamilyGroup | null = useMemo(() => {
    if (!myGroups.length) return null;
    return myGroups.find((g) => g.id === vault.activeGroupId) ?? myGroups[0];
  }, [myGroups, vault.activeGroupId]);

  const myMemberRole: MemberRole | null = useMemo(() => {
    if (!activeGroup) return null;
    return activeGroup.members.find((m) => m.userId === currentUser.id)?.role ?? null;
  }, [activeGroup, currentUser.id]);

  const effectiveOwnerId = useMemo(() => {
    if (viewingOwnerId === currentUser.id) return currentUser.id;
    if (activeGroup && activeGroup.members.some((m) => m.userId === viewingOwnerId)) {
      return viewingOwnerId;
    }
    return currentUser.id;
  }, [viewingOwnerId, currentUser.id, activeGroup]);

  const isViewingOwnVault = effectiveOwnerId === currentUser.id;
  const viewingOwnerMember = activeGroup?.members.find((m) => m.userId === effectiveOwnerId);
  const viewingOwnerName = isViewingOwnVault
    ? currentUser.name
    : viewingOwnerMember?.name ?? "Oila a'zosi";

  const accessibleOwnerDocuments = useMemo(() => {
    const ownerDocs = vault.documents.filter((d) => d.ownerId === effectiveOwnerId);
    if (isViewingOwnVault) return ownerDocs;
    return ownerDocs.filter((doc) =>
      canViewerAccessDocument(
        vault.permissions,
        activeGroup?.id ?? null,
        doc,
        currentUser.id
      )
    );
  }, [
    vault.documents,
    vault.permissions,
    effectiveOwnerId,
    isViewingOwnVault,
    activeGroup?.id,
    currentUser.id,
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

  const activeCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === activeCategoryId) ?? CATEGORIES[0],
    [activeCategoryId]
  );

  const activeTheme = CATEGORY_THEMES[activeCategoryId];
  const ActiveIcon = CATEGORY_ICONS[activeCategoryId];

  const visibleDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleOwnerDocuments
      .filter((doc) => (q ? true : doc.categoryId === activeCategoryId))
      .filter((doc) => {
        if (!q) return true;
        return (
          doc.title.toLowerCase().includes(q) ||
          (doc.note ? doc.note.toLowerCase().includes(q) : false)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [accessibleOwnerDocuments, activeCategoryId, searchQuery]);

  const inspectedDoc = useMemo(() => {
    if (inspectedDocId) {
      const found = visibleDocuments.find((d) => d.id === inspectedDocId);
      if (found) return found;
    }
    return visibleDocuments[0] ?? accessibleOwnerDocuments[0] ?? null;
  }, [inspectedDocId, visibleDocuments, accessibleOwnerDocuments]);

  const activeCategoryTotal = categoryCounts[activeCategoryId];
  const totalAccessibleCount = accessibleOwnerDocuments.length;

  const activeCategoryShareCount = useMemo(() => {
    if (!activeGroup || !isViewingOwnVault) return 0;
    return vault.permissions.filter(
      (p) =>
        p.groupId === activeGroup.id &&
        p.ownerId === currentUser.id &&
        p.scope === 'category' &&
        p.categoryId === activeCategoryId &&
        !isPermissionExpired(p)
    ).length;
  }, [vault.permissions, activeGroup, isViewingOwnVault, currentUser.id, activeCategoryId]);

  const viewingCategoryGrant = useMemo(
    () =>
      !isViewingOwnVault && activeGroup
        ? findActiveCategoryGrant(
            vault.permissions,
            activeGroup.id,
            effectiveOwnerId,
            activeCategoryId,
            currentUser.id
          )
        : null,
    [
      isViewingOwnVault,
      activeGroup,
      vault.permissions,
      effectiveOwnerId,
      activeCategoryId,
      currentUser.id,
    ]
  );

  const myAccessLogs = useMemo(
    () => vault.accessLogs.filter((l) => l.ownerId === currentUser.id),
    [vault.accessLogs, currentUser.id]
  );

  const quotaMb = Math.round(quotaBytes / (1024 * 1024));
  const usagePercent = Math.min(
    100,
    Math.round((storedBytes / quotaBytes) * 100)
  );

  // Hujjat qo'shish (rasm alohida Blob sifatida saqlanadi)
  const handleSaveDocument = (
    newDoc: DocumentItem
  ): { ok: boolean; errorMessage?: string } => {
    const res = commitVault(
      { ...vault, documents: [newDoc, ...vault.documents] },
      `«${newDoc.title}» saqlandi`,
      { putImage: { id: newDoc.id, dataUrl: newDoc.imageDataUrl } }
    );
    if (res.ok) {
      setViewingOwnerId(currentUser.id);
      setActiveCategoryId(newDoc.categoryId);
      setInspectedDocId(newDoc.id);
      setSearchQuery('');
    }
    return res;
  };

  // Hujjatni o'chirish (alohida rasm Blob ini ham tozalaymiz)
  const handleDeleteDocument = (id: string) => {
    const target = vault.documents.find((d) => d.id === id);
    if (!target || target.ownerId !== currentUser.id) return;

    const nextState: FamilyVaultSchema = {
      ...vault,
      documents: vault.documents.filter((d) => d.id !== id),
      permissions: vault.permissions.filter((p) => p.documentId !== id),
    };
    const res = commitVault(
      nextState,
      `«${target.title}» o‘chirildi`,
      { deleteImageId: id }
    );
    if (res.ok) {
      if (target.imageDataUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.imageDataUrl);
      }
      if (selectedDoc?.id === id) setSelectedDoc(null);
      if (inspectedDocId === id) setInspectedDocId(null);
    }
  };

  // Hujjatni ochish + kirish tarixi yozish
  const handleOpenDocument = (doc: DocumentItem) => {
    setInspectedDocId(doc.id);
    setSelectedDoc(doc);
    if (doc.ownerId !== currentUser.id && activeGroup) {
      const logEntry = {
        id: createId('log'),
        groupId: activeGroup.id,
        ownerId: doc.ownerId,
        documentId: doc.id,
        documentTitle: doc.title,
        categoryId: doc.categoryId,
        viewerId: currentUser.id,
        viewerName: currentUser.name,
        viewedAt: new Date().toISOString(),
      };
      commitVault({
        ...vault,
        accessLogs: [logEntry, ...vault.accessLogs],
      });
    }
  };

  const handleCreateGroup = (groupName: string) => {
    const newGroup: FamilyGroup = {
      id: createId('grp'),
      name: groupName,
      ownerId: currentUser.id,
      createdAt: new Date().toISOString(),
      members: [
        {
          userId: currentUser.id,
          name: currentUser.name,
          contact: currentUser.contact,
          role: 'admin',
          joinedAt: new Date().toISOString(),
        },
      ],
    };
    commitVault(
      {
        ...vault,
        groups: [newGroup, ...vault.groups],
        activeGroupId: newGroup.id,
      },
      `«${groupName}» guruhi yaratildi`
    );
  };

  const handleCreateInvite = (payload: {
    contact: string;
    suggestedName?: string;
    role: MemberRole;
  }): InviteRecord => {
    const expires = new Date(
      Date.now() + INVITE_VALID_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();
    const record: InviteRecord = {
      code: createInviteCode(),
      groupId: activeGroup!.id,
      groupName: activeGroup!.name,
      contact: payload.contact,
      suggestedName: payload.suggestedName,
      role: payload.role,
      invitedById: currentUser.id,
      invitedByName: currentUser.name,
      createdAt: new Date().toISOString(),
      expiresAt: expires,
    };
    commitVault(
      { ...vault, invites: [record, ...vault.invites] },
      'Taklif havolasi yaratildi'
    );
    return record;
  };

  const handleRevokeInvite = (code: string) => {
    commitVault(
      { ...vault, invites: vault.invites.filter((i) => i.code !== code) },
      'Taklif bekor qilindi'
    );
  };

  const handleAcceptInvite = (payload: {
    code: string;
    memberName: string;
    contact?: string;
  }): { ok: boolean; error?: string } => {
    const invite = vault.invites.find((i) => i.code.toUpperCase() === payload.code);
    if (!invite) return { ok: false, error: 'Bunday taklif kodi topilmadi.' };
    if (invite.acceptedByUserId)
      return { ok: false, error: 'Bu taklif kodi allaqachon ishlatilgan.' };
    if (new Date(invite.expiresAt).getTime() <= Date.now())
      return { ok: false, error: 'Bu taklif havolasining muddati tugagan.' };

    const group = vault.groups.find((g) => g.id === invite.groupId);
    if (!group) return { ok: false, error: "Oila guruhi o'chirilgan." };

    const newUserId = createId('user');
    const newUser = {
      id: newUserId,
      name: payload.memberName,
      contact: payload.contact,
      createdAt: new Date().toISOString(),
    };

    const nextGroups = vault.groups.map((g) =>
      g.id === group.id
        ? {
            ...g,
            members: [
              ...g.members,
              {
                userId: newUserId,
                name: payload.memberName,
                contact: payload.contact,
                role: invite.role,
                joinedAt: new Date().toISOString(),
              },
            ],
          }
        : g
    );

    const nextInvites = vault.invites.map((i) =>
      i.code === invite.code ? { ...i, acceptedByUserId: newUserId } : i
    );

    const res = commitVault(
      {
        ...vault,
        currentUserId: newUserId,
        activeGroupId: group.id,
        users: [...vault.users, newUser],
        groups: nextGroups,
        invites: nextInvites,
      },
      `«${group.name}» guruhiga qo‘shildingiz`
    );

    if (res.ok) {
      setViewingOwnerId(newUserId);
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('invite');
        window.history.replaceState({}, '', cleanUrl.toString());
      } catch {
        // ignore
      }
    }
    return res.ok ? { ok: true } : { ok: false, error: res.errorMessage };
  };

  const handleChangeMemberRole = (memberUserId: string, role: MemberRole) => {
    if (!activeGroup) return;
    const nextGroups = vault.groups.map((g) =>
      g.id === activeGroup.id
        ? {
            ...g,
            members: g.members.map((m) =>
              m.userId === memberUserId ? { ...m, role } : m
            ),
          }
        : g
    );
    commitVault({ ...vault, groups: nextGroups }, 'A’zo roli yangilandi');
  };

  const handleRemoveMember = (memberUserId: string) => {
    if (!activeGroup) return;
    const removed = activeGroup.members.find((m) => m.userId === memberUserId);
    const nextGroups = vault.groups.map((g) =>
      g.id === activeGroup.id
        ? { ...g, members: g.members.filter((m) => m.userId !== memberUserId) }
        : g
    );
    const nextPermissions = vault.permissions.filter(
      (p) =>
        !(
          p.groupId === activeGroup.id &&
          (p.granteeId === memberUserId || p.ownerId === memberUserId)
        )
    );
    if (viewingOwnerId === memberUserId) setViewingOwnerId(currentUser.id);
    commitVault(
      { ...vault, groups: nextGroups, permissions: nextPermissions },
      removed ? `${removed.name} guruhdan chiqarildi` : "A'zo chiqarildi"
    );
  };

  const handleLeaveGroup = () => {
    if (!activeGroup) return;
    const remainingMembers = activeGroup.members.filter(
      (m) => m.userId !== currentUser.id
    );
    const nextGroups =
      remainingMembers.length === 0
        ? vault.groups.filter((g) => g.id !== activeGroup.id)
        : vault.groups.map((g) =>
            g.id === activeGroup.id ? { ...g, members: remainingMembers } : g
          );
    const nextPermissions = vault.permissions.filter(
      (p) =>
        !(
          p.groupId === activeGroup.id &&
          (p.granteeId === currentUser.id || p.ownerId === currentUser.id)
        )
    );
    const nextActiveId =
      nextGroups.find((g) => g.members.some((m) => m.userId === currentUser.id))?.id ??
      null;

    setViewingOwnerId(currentUser.id);
    commitVault(
      {
        ...vault,
        groups: nextGroups,
        permissions: nextPermissions,
        activeGroupId: nextActiveId,
      },
      `«${activeGroup.name}» guruhidan chiqdingiz`
    );
  };

  const handleDeleteGroup = () => {
    if (!activeGroup) return;
    const nextGroups = vault.groups.filter((g) => g.id !== activeGroup.id);
    const nextPermissions = vault.permissions.filter(
      (p) => p.groupId !== activeGroup.id
    );
    const nextInvites = vault.invites.filter((i) => i.groupId !== activeGroup.id);
    const nextActiveId =
      nextGroups.find((g) => g.members.some((m) => m.userId === currentUser.id))?.id ??
      null;

    setViewingOwnerId(currentUser.id);
    commitVault(
      {
        ...vault,
        groups: nextGroups,
        permissions: nextPermissions,
        invites: nextInvites,
        activeGroupId: nextActiveId,
      },
      `«${activeGroup.name}» o‘chirildi`
    );
  };

  const handleGrantPermission = (payload: {
    granteeId: string;
    scope: PermissionScope;
    categoryId?: CategoryId;
    documentId?: string;
    durationDays: number | null;
  }) => {
    if (!activeGroup) return;
    const expiresAt =
      payload.durationDays === null
        ? null
        : new Date(
            Date.now() + payload.durationDays * 24 * 60 * 60 * 1000
          ).toISOString();

    const filtered = vault.permissions.filter((p) => {
      if (
        p.groupId !== activeGroup.id ||
        p.ownerId !== currentUser.id ||
        p.granteeId !== payload.granteeId ||
        p.scope !== payload.scope
      ) {
        return true;
      }
      if (payload.scope === 'document') return p.documentId !== payload.documentId;
      return p.categoryId !== payload.categoryId;
    });

    const newGrant = {
      id: createId('perm'),
      groupId: activeGroup.id,
      ownerId: currentUser.id,
      granteeId: payload.granteeId,
      scope: payload.scope,
      documentId: payload.documentId,
      categoryId: payload.categoryId,
      createdAt: new Date().toISOString(),
      expiresAt,
    };

    const memberName =
      activeGroup.members.find((m) => m.userId === payload.granteeId)?.name ?? "A'zo";
    commitVault(
      { ...vault, permissions: [newGrant, ...filtered] },
      `${memberName} uchun ruxsat berildi`
    );
  };

  const handleRevokePermission = (permissionId: string) => {
    commitVault(
      {
        ...vault,
        permissions: vault.permissions.filter((p) => p.id !== permissionId),
      },
      'Ruxsat bekor qilindi'
    );
  };

  const handleSwitchUser = (userId: string) => {
    const nextGroup = vault.groups.find((g) =>
      g.members.some((m) => m.userId === userId)
    );
    setViewingOwnerId(userId);
    setSearchQuery('');
    setInspectedDocId(null);
    commitVault({
      ...vault,
      currentUserId: userId,
      activeGroupId: nextGroup?.id ?? null,
    });
  };

  const handleUpdateProfile = (name: string, contact?: string) => {
    const nextUsers = vault.users.map((u) =>
      u.id === currentUser.id ? { ...u, name, contact } : u
    );
    const nextGroups = vault.groups.map((g) => ({
      ...g,
      members: g.members.map((m) =>
        m.userId === currentUser.id ? { ...m, name, contact } : m
      ),
    }));
    commitVault(
      { ...vault, users: nextUsers, groups: nextGroups },
      'Profil yangilandi'
    );
  };

  const handleSelectCategory = (id: CategoryId) => {
    setActiveCategoryId(id);
    setSearchQuery('');
    setInspectedDocId(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] px-0 py-0 text-[#1A1D38] lg:p-5 dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E] dark:text-[#F1F5FF]">
      {/* Desktopda yumshoq oq konteyner; telefonda to'liq kenglikda qulay joylashadi */}
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col overflow-x-clip bg-white/90 shadow-none backdrop-blur-md lg:min-h-[calc(100vh-2.5rem)] lg:flex-row lg:rounded-[28px] lg:border lg:border-white/75 lg:bg-white/95 lg:shadow-[0_24px_65px_-20px_rgba(79,70,229,0.28)] dark:bg-[#232952]/95 dark:lg:border-[#424C84]/70">
        {/* ================= DESKTOP CHAP YON PANEL ================= */}
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[#E8ECFA] bg-[#FBFCFF] lg:flex lg:rounded-l-[28px] dark:border-[#353E72] dark:bg-[#262C5A]">
          {/* Brend logotipi */}
          <div className="flex h-[72px] items-center gap-3 px-5">
            <img
              src="/assets/hujjatlarim-logo.png"
              alt="Hujjatlarim"
              className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-[0_8px_20px_-6px_rgba(79,70,229,0.55)]"
            />
            <div className="min-w-0">
              <span className="block truncate text-[17px] font-bold tracking-[-0.02em] text-[#1A1D38] dark:text-white">
                Hujjatlarim
              </span>
              <span className="block truncate text-[12px] text-[#646B8E] dark:text-[#B1BAE0]">
                {currentUser.name}
              </span>
            </div>
          </div>

          {/* Asosiy navigatsiya */}
          <nav aria-label="Asosiy menyu" className="px-3 pt-2">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#7E86AA] uppercase dark:text-[#98A3CF]">
              Bo'limlar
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
                      <span className="min-w-0 flex-1 truncate">{category.title}</span>
                      <span className="pr-1 font-mono text-[12px] tabular-nums opacity-75">
                        {count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Oila va Tarix tugmalari */}
          <div className="mt-5 px-3">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#7E86AA] uppercase dark:text-[#98A3CF]">
              Boshqaruv
            </p>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() =>
                  activeGroup ? setIsManageGroupOpen(true) : setIsCreateGroupOpen(true)
                }
                className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0D9488] dark:bg-[#19504F] dark:text-[#5EEAD4]">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="truncate">
                  {activeGroup ? activeGroup.name : 'Yangi oila yarating'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 text-left text-[13.5px] font-medium text-[#474F73] hover:bg-[#F1F4FF] hover:text-[#1A1D38] dark:text-[#C5CEEE] dark:hover:bg-[#313870]"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#3C2E6E] dark:text-[#C4B5FD]">
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>Kirish tarixi</span>
                </span>
                {myAccessLogs.length > 0 && (
                  <span className="pr-1 font-mono text-[12px] font-semibold text-[#7C3AED] tabular-nums dark:text-[#C4B5FD]">
                    {myAccessLogs.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Pastki profil tugmasi va o'rnatish */}
          <div className="mt-auto space-y-2.5 border-t border-[#E8ECFA] p-3.5 dark:border-[#353E72]">
            <PWAInstallButton variant="sidebar" />
            <button
              type="button"
              onClick={() => setIsAccountOpen(true)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-[#F3F5FF] p-2.5 text-left transition-colors hover:bg-[#E7EBFF] dark:bg-[#30376B] dark:hover:bg-[#394280]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#EC4899] text-[13px] font-bold text-white">
                {getInitials(currentUser.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-[#1A1D38] dark:text-white">
                  {currentUser.name}
                </span>
                <span className="block truncate text-[11.5px] text-[#646B8E] dark:text-[#B1BAE0]">
                  Akkaunt va profillar
                </span>
              </span>
            </button>
          </div>
        </aside>

        {/* ================= MOBIL YUQORI PANEL (Screenshot 3 uslubida) ================= */}
        <header className="sticky top-0 z-30 border-b border-[#E5E8F8]/80 bg-white/90 px-4 py-2.5 backdrop-blur-md lg:hidden dark:border-[#394278] dark:bg-[#232952]/92">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/assets/hujjatlarim-logo.png"
                alt="Hujjatlarim"
                className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-[0_6px_16px_-6px_rgba(79,70,229,0.5)]"
              />
              <span className="truncate text-[17px] font-bold tracking-[-0.02em] text-[#1A1D38] dark:text-white">
                Hujjatlarim
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="Qidirish"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-[#F0F3FF] text-[#434A6E] dark:bg-[#313870] dark:text-[#E2E8F0]"
              >
                {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsAccountOpen(true)}
                aria-label="Profil"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#EC4899] text-[13px] font-bold text-white"
              >
                {getInitials(currentUser.name)}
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
                  placeholder="Hujjat nomi yoki izoh bo'yicha qidiring..."
                  className="min-h-[42px] w-full rounded-xl border border-[#DCE2F5] bg-[#F5F7FF] pr-3 pl-9 text-[14px] text-[#1A1D38] placeholder:text-[#868EB0] focus:border-[#4F46E5] focus:bg-white focus:outline-none dark:border-[#414B82] dark:bg-[#2B3363] dark:text-white dark:placeholder:text-[#A4B0DA]"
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
                placeholder="Hujjat nomi yoki izoh bo'yicha qidiring..."
                aria-label="Hujjatlar ichida qidirish"
                className="min-h-[42px] w-full rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] pr-3 pl-10 text-[13.5px] text-[#1A1D38] placeholder:text-[#828AAD] transition-colors focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/15 dark:border-[#3D477A] dark:bg-[#2D3466] dark:text-white dark:placeholder:text-[#A5B0DA]"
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
                    Taklif kodi
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreateGroupOpen(true)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#4F46E5] px-4 text-[13px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] hover:opacity-95 whitespace-nowrap"
                  >
                    <Users className="h-4 w-4" aria-hidden="true" />
                    <span>Yangi oila yarating</span>
                  </button>
                </>
              ) : (
                <>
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
                    <span>{activeGroup.name}</span>
                  </button>

                  {myMemberRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsInviteOpen(true)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 text-[13px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] hover:opacity-95 whitespace-nowrap"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>A'zo taklif qilish</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* MOBIL YORQIN INDIGO-BINAFSHA BOSH KARTA (Screenshot 3 MyDocs uslubida) */}
          <section className="mb-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#35308A] via-[#4F46E5] to-[#7C3AED] p-4 text-white shadow-[0_14px_30px_-10px_rgba(79,70,229,0.5)] lg:hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-white/80">
                  {activeGroup ? `Oila guruhi · ${activeGroup.members.length} a'zo` : 'Shaxsiy ombor'}
                </p>
                <h1 className="mt-0.5 truncate text-[20px] font-bold tracking-[-0.02em]">
                  {activeGroup ? activeGroup.name : currentUser.name}
                </h1>
                <p className="mt-1 font-mono text-[12px] text-white/85 tabular-nums">
                  {totalAccessibleCount} ta hujjat · {formatBytes(storedBytes)} / {quotaMb} MB
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  activeGroup
                    ? myMemberRole === 'admin'
                      ? setIsInviteOpen(true)
                      : setIsManageGroupOpen(true)
                    : setIsCreateGroupOpen(true)
                }
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-white/20 px-3 text-[12.5px] font-semibold text-white backdrop-blur-sm transition-colors active:bg-white/30 whitespace-nowrap"
              >
                {activeGroup ? (
                  myMemberRole === 'admin' ? (
                    <>
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Taklif</span>
                    </>
                  ) : (
                    <>
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>A'zolar</span>
                    </>
                  )
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Yangi oila</span>
                  </>
                )}
              </button>
            </div>

            {/* Xotira chizig'i */}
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

          {/* Oila a'zolar bo'limini almashtirish qatori (guruh bo'lganda) */}
          {activeGroup && (
            <div className="no-scrollbar mb-4 flex items-center gap-2 overflow-x-auto pb-0.5">
              {activeGroup.members.map((member, idx) => {
                const isSelf = member.userId === currentUser.id;
                const isSelected = effectiveOwnerId === member.userId;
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
                        ? 'border-[#6366F1] bg-[#EEF2FF] font-semibold text-[#3730A3] shadow-sm dark:border-[#818CF8] dark:bg-[#353C7A] dark:text-white'
                        : 'border-[#E4E8F8] bg-white font-medium text-[#474F73] hover:bg-[#F5F7FF] dark:border-[#3A4375] dark:bg-[#2A3260] dark:text-[#C5CEEE]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                        AVATAR_COLORS[idx % AVATAR_COLORS.length]
                      }`}
                    >
                      {getInitials(member.name)}
                    </span>
                    <span>{isSelf ? `Siz (${member.name})` : member.name}</span>
                    <span className="text-[11px] opacity-70">
                      {member.role === 'admin' ? 'Admin' : "A'zo"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* MOBIL: Barcha 7 ta bo'lim ekranda darhol ko'rinadigan ikonka to'ri (Screenshot 3!) */}
          <section aria-label="Bo'limlar" className="mb-5 lg:hidden">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-[14.5px] font-bold text-[#1A1D38] dark:text-white">
                Bo'limlar
              </h2>
              {isViewingOwnVault && (
                <button
                  type="button"
                  onClick={() =>
                    setShareTarget({
                      scope: 'category',
                      title: activeCategory.title,
                      categoryId: activeCategoryId,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-semibold text-[#4F46E5] dark:text-[#A5B4FC]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bo'limga ruxsat</span>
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
                      {category.shortTitle}
                    </span>
                    <span className="mt-0.5 font-mono text-[11px] text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                      {count} ta
                    </span>
                  </button>
                );
              })}

              {/* 8-katak: Oila / Taklif kodi tezkor tugmasi */}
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
                  {activeGroup ? 'A’zolar' : 'Taklif kodi'}
                </span>
                <span className="mt-0.5 text-[11px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {activeGroup ? `${activeGroup.members.length} nafar` : "Qo'shilish"}
                </span>
              </button>
            </div>
          </section>

          {/* DESKTOP: YORQIN PAPKA KARTALARI (Screenshot 1 Folders qatori!) */}
          <section aria-label="Papkalar" className="mb-6 hidden lg:block">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <div>
                <h1 className="text-[24px] font-bold tracking-[-0.025em] text-[#1A1D38] dark:text-white">
                  {isViewingOwnVault ? 'Hujjatlar' : `${viewingOwnerName} — hujjatlari`}
                </h1>
                <p className="text-[13px] text-[#646B8E] dark:text-[#B1BAE0]">
                  {isViewingOwnVault
                    ? 'Barcha shaxsiy va oilaviy hujjatlaringiz bitta xavfsiz joyda'
                    : 'Faqat sizga ruxsat berilgan hujjatlar ko‘rsatilmoqda'}
                </p>
              </div>
              <span className="font-mono text-[12.5px] font-medium text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                {totalAccessibleCount} ta hujjat
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">
              {CATEGORIES.slice(0, 4).map((category) => {
                const theme = CATEGORY_THEMES[category.id];
                const isActive = category.id === activeCategoryId && !searchQuery.trim();
                const count = categoryCounts[category.id];
                const sharedUsers = activeGroup
                  ? vault.permissions
                      .filter(
                        (p) =>
                          p.groupId === activeGroup.id &&
                          p.ownerId === currentUser.id &&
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
                      {category.shortTitle}
                    </span>
                    <span className="mt-0.5 font-mono text-[12px] text-[#646B8E] tabular-nums dark:text-[#B1BAE0]">
                      {count} ta hujjat
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Hujjatlar sarlavhasi, Grid/List almashtirgich va + Qo'shish tugmasi */}
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <h2 className="truncate text-[17px] font-bold text-[#1A1D38] sm:text-[18px] dark:text-white">
                {searchQuery.trim() ? 'Qidiruv natijalari' : activeCategory.title}
              </h2>

              <div className="flex items-center rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] p-0.5 dark:border-[#3D477A] dark:bg-[#2B3363]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="To'r ko'rinishi"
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
                  aria-label="Ro'yxat ko'rinishi"
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-white text-[#4F46E5] shadow-sm dark:bg-[#3E4885] dark:text-white'
                      : 'text-[#7E86AA]'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isViewingOwnVault && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setShareTarget({
                      scope: 'category',
                      title: activeCategory.title,
                      categoryId: activeCategoryId,
                    })
                  }
                  className="hidden min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E0E5F8] bg-white px-3 text-[13px] font-medium text-[#363E66] hover:bg-[#F5F7FF] whitespace-nowrap lg:inline-flex dark:border-[#3D477A] dark:bg-[#2A3260] dark:text-[#DCE3FF]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Bo'limga ruxsat</span>
                  {activeCategoryShareCount > 0 && (
                    <span className={`font-mono text-[12px] font-semibold ${activeTheme.text}`}>
                      ({activeCategoryShareCount})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsAddOpen(true)}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-4 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] transition-transform active:scale-[0.98] whitespace-nowrap ${activeTheme.button}`}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Hujjat qo'shish</span>
                </button>
              </div>
            )}

            {!isViewingOwnVault && viewingCategoryGrant && (
              <span className={`text-[12.5px] font-semibold ${activeTheme.text}`}>
                {formatExpiryLabel(viewingCategoryGrant.expiresAt)}
              </span>
            )}
          </div>

          {/* localStorage xatolik xabari */}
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
                aria-label="Xabarni yopish"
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
                    const sharedCount =
                      isViewingOwnVault && activeGroup
                        ? vault.permissions.filter(
                            (p) =>
                              p.groupId === activeGroup.id &&
                              p.ownerId === currentUser.id &&
                              !isPermissionExpired(p) &&
                              ((p.scope === 'document' && p.documentId === doc.id) ||
                                (p.scope === 'category' && p.categoryId === doc.categoryId))
                          ).length
                        : 0;
                    const grant = !isViewingOwnVault
                      ? findActiveDocumentGrant(
                          vault.permissions,
                          activeGroup?.id ?? null,
                          doc,
                          currentUser.id
                        )
                      : null;

                    return (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        layout="list"
                        isOwner={isViewingOwnVault}
                        isSelected={inspectedDoc?.id === doc.id}
                        sharedCount={sharedCount}
                        expiryText={grant ? formatExpiryLabel(grant.expiresAt) : null}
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
                    const sharedCount =
                      isViewingOwnVault && activeGroup
                        ? vault.permissions.filter(
                            (p) =>
                              p.groupId === activeGroup.id &&
                              p.ownerId === currentUser.id &&
                              !isPermissionExpired(p) &&
                              ((p.scope === 'document' && p.documentId === doc.id) ||
                                (p.scope === 'category' && p.categoryId === doc.categoryId))
                          ).length
                        : 0;
                    const grant = !isViewingOwnVault
                      ? findActiveDocumentGrant(
                          vault.permissions,
                          activeGroup?.id ?? null,
                          doc,
                          currentUser.id
                        )
                      : null;

                    return (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        layout="grid"
                        isOwner={isViewingOwnVault}
                        isSelected={inspectedDoc?.id === doc.id}
                        sharedCount={sharedCount}
                        expiryText={grant ? formatExpiryLabel(grant.expiresAt) : null}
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
                  Hech narsa topilmadi
                </h3>
                <p className="mt-1 max-w-sm text-[13.5px] text-[#646B8E] dark:text-[#B1BAE0]">
                  «{searchQuery.trim()}» so‘rovi bo‘yicha mos hujjat yo‘q.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-4 min-h-[40px] cursor-pointer rounded-xl bg-[#EEF2FF] px-4 text-[13px] font-semibold text-[#4F46E5] dark:bg-[#3A437E] dark:text-white"
                >
                  Qidiruvni tozalash
                </button>
              </div>
            ) : !isViewingOwnVault ? (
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
                  Ruxsat berilgan hujjatlar yo‘q
                </h3>
                <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
                  {viewingOwnerName}ning hujjatlari yopiq. U sizga ruxsat berganda shu yerda
                  ko‘rinadi.
                </p>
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
                  Bu bo‘limda hali hujjat yo‘q
                </h3>
                <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
                  {activeCategory.emptyHint}
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(true)}
                  className={`mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-5 text-[14px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] whitespace-nowrap ${activeTheme.button}`}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Birinchi hujjatni qo'shish</span>
                </button>
              </div>
            )}
          </div>
        </main>

        {/* ================= DESKTOP O'NG MA'LUMOT PANELI (Screenshot 1!) ================= */}
        <aside className="hidden w-[292px] shrink-0 flex-col gap-5 border-l border-[#E8ECFA] bg-[#FBFCFF] p-5 xl:flex xl:rounded-r-[28px] dark:border-[#353E72] dark:bg-[#262C5A]">
          {/* Fayl haqida (tanlangan hujjat) */}
          <div className="rounded-2xl border border-[#E6E9FA] bg-white p-4 shadow-[0_8px_22px_-12px_rgba(79,70,229,0.18)] dark:border-[#3B4478] dark:bg-[#2C3465]">
            <h2 className="mb-3 text-[15px] font-bold text-[#1A1D38] dark:text-white">
              Hujjat haqida
            </h2>

            {inspectedDoc ? (
              <div>
                <button
                  type="button"
                  onClick={() => handleOpenDocument(inspectedDoc)}
                  className={`group relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-xl p-1.5 ${CATEGORY_THEMES[inspectedDoc.categoryId].cardMat}`}
                >
                  <img
                    src={inspectedDoc.imageDataUrl}
                    alt={inspectedDoc.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-lg object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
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
                    <dt className="text-[#7E86AA] dark:text-[#A4B0DA]">Bo'lim</dt>
                    <dd className="truncate font-medium text-[#1A1D38] dark:text-white">
                      {CATEGORIES.find((c) => c.id === inspectedDoc.categoryId)?.shortTitle}
                    </dd>
                  </div>
                  {inspectedDoc.date && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7E86AA] dark:text-[#A4B0DA]">Sana</dt>
                      <dd className="font-mono font-medium text-[#1A1D38] tabular-nums dark:text-white">
                        {formatUzbekDate(inspectedDoc.date)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E86AA] dark:text-[#A4B0DA]">Hajm</dt>
                    <dd className="font-mono font-medium text-[#1A1D38] tabular-nums dark:text-white">
                      {formatBytes(inspectedDoc.sizeBytes)}
                    </dd>
                  </div>
                </dl>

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
                    Ochish
                  </button>
                  {isViewingOwnVault && (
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
                      aria-label="Ruxsat berish"
                      className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#F1F4FF] text-[#4F46E5] hover:bg-[#E4E9FF] dark:bg-[#363E75] dark:text-[#C4B5FD]"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#DBEAFE] to-[#EDE9FE] text-[#4F46E5] dark:from-[#323A78] dark:to-[#413275] dark:text-[#C4B5FD]">
                  <FolderOpen className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] text-[#646B8E] dark:text-[#B1BAE0]">
                  Biror hujjatni tanlang — batafsil ma'lumot shu yerda ko'rinadi
                </p>
              </div>
            )}
          </div>

          {/* Mavjud xotira — aylana diagramma (Screenshot 1!) */}
          <div className="rounded-2xl border border-[#E6E9FA] bg-white p-4 shadow-[0_8px_22px_-12px_rgba(79,70,229,0.18)] dark:border-[#3B4478] dark:bg-[#2C3465]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#1A1D38] dark:text-white">
                Mavjud xotira
              </h2>
              <Settings2 className="h-4 w-4 text-[#8B92B3]" aria-hidden="true" />
            </div>
            <StorageDonut
              usedBytes={storedBytes}
              maxBytes={quotaBytes}
              docCount={vault.documents.length}
            />
          </div>
        </aside>
      </div>

      {/* ================= MOBIL PASTKI NAVIGATSIYA (Screenshot 3!) ================= */}
      <nav
        aria-label="Mobil navigatsiya"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 border-t border-[#E4E8F8] bg-white/95 backdrop-blur-md lg:hidden dark:border-[#394278] dark:bg-[#232952]/95"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[#4F46E5] dark:text-[#A5B4FC]"
          >
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-semibold">Bo'limlar</span>
          </button>

          <button
            type="button"
            onClick={() =>
              activeGroup ? setIsManageGroupOpen(true) : setIsCreateGroupOpen(true)
            }
            className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[#646B8E] active:text-[#4F46E5] dark:text-[#B1BAE0]"
          >
            <Users className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-medium">Oila</span>
          </button>

          {/* Markaziy yorqin "+" hujjat qo'shish tugmasi */}
          <div className="flex justify-center">
            <button
              type="button"
              disabled={!isViewingOwnVault}
              onClick={() => setIsAddOpen(true)}
              aria-label="Hujjat qo'shish"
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
            <span className="text-[10.5px] font-medium">Tarix</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[#646B8E] active:text-[#4F46E5] dark:text-[#B1BAE0]"
          >
            <UserRound className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10.5px] font-medium">Profil</span>
          </button>
        </div>
      </nav>

      {/* ================= BARCHA MODALLAR ================= */}
      <AddDocumentModal
        isOpen={isAddOpen}
        ownerId={currentUser.id}
        defaultCategoryId={activeCategoryId}
        onClose={() => setIsAddOpen(false)}
        onSave={handleSaveDocument}
      />

      <DocumentLightbox
        doc={selectedDoc}
        canDelete={Boolean(selectedDoc && selectedDoc.ownerId === currentUser.id)}
        ownerName={
          selectedDoc && selectedDoc.ownerId !== currentUser.id
            ? viewingOwnerName
            : undefined
        }
        onClose={() => setSelectedDoc(null)}
        onDelete={handleDeleteDocument}
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onCreate={handleCreateGroup}
      />

      <InviteMemberModal
        isOpen={isInviteOpen}
        group={activeGroup}
        invites={vault.invites}
        onClose={() => setIsInviteOpen(false)}
        onCreateInvite={handleCreateInvite}
        onRevokeInvite={handleRevokeInvite}
        onOpenJoinCode={(code) => {
          setIsInviteOpen(false);
          setJoinInviteCode(code);
        }}
      />

      <JoinInviteModal
        isOpen={joinInviteCode !== null}
        initialCode={joinInviteCode ?? ''}
        invites={vault.invites}
        onClose={() => setJoinInviteCode(null)}
        onAcceptInvite={handleAcceptInvite}
      />

      <ManageGroupModal
        isOpen={isManageGroupOpen}
        group={activeGroup}
        currentUserId={currentUser.id}
        onClose={() => setIsManageGroupOpen(false)}
        onChangeRole={handleChangeMemberRole}
        onRemoveMember={handleRemoveMember}
        onLeaveGroup={handleLeaveGroup}
        onDeleteGroup={handleDeleteGroup}
        onOpenInvite={() => setIsInviteOpen(true)}
      />

      <AccountModal
        isOpen={isAccountOpen}
        users={vault.users}
        currentUserId={currentUser.id}
        onClose={() => setIsAccountOpen(false)}
        onSwitchUser={handleSwitchUser}
        onUpdateProfile={handleUpdateProfile}
        onOpenJoinInvite={() => setJoinInviteCode('')}
      />

      <ShareModal
        isOpen={shareTarget !== null}
        target={shareTarget}
        group={activeGroup}
        currentUserId={currentUser.id}
        permissions={vault.permissions}
        accessLogs={vault.accessLogs}
        onClose={() => setShareTarget(null)}
        onGrant={handleGrantPermission}
        onRevoke={handleRevokePermission}
        onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
        onOpenInvite={() => setIsInviteOpen(true)}
      />

      <AccessHistoryModal
        isOpen={isHistoryOpen}
        logs={myAccessLogs}
        onClose={() => setIsHistoryOpen(false)}
      />

      {/* Qisqa tasdiq xabari (toast) */}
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
      {/* Oflayn rejim xabari */}
      <OfflineIndicator />
    </div>
  );
}
