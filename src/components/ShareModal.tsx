/*
 * Hujjat yoki butun bo'lim bo'yicha ruxsat berish, muddatli ruxsatni bekor qilish
 * hamda kirish tarixini (kim qachon ko'rganini) ko'rish oynasi.
 */

import { useEffect, useId, useState } from 'react';
import { X, Share2, Clock, Eye, Trash2, Users } from 'lucide-react';
import {
  CATEGORY_THEMES,
  type AccessLogEntry,
  type CategoryId,
  type FamilyGroup,
  type PermissionGrant,
  type PermissionScope,
} from '../types';
import { isPermissionExpired } from '../permissions';
import { useLanguage } from '../i18n';

interface ShareTarget {
  scope: PermissionScope;
  title: string;
  categoryId: CategoryId;
  documentId?: string;
}

interface ShareModalProps {
  isOpen: boolean;
  target: ShareTarget | null;
  group: FamilyGroup | null;
  currentUserId: string;
  permissions: PermissionGrant[];
  accessLogs: AccessLogEntry[];
  onClose: () => void;
  onGrant: (payload: {
    granteeId: string;
    scope: PermissionScope;
    categoryId?: CategoryId;
    documentId?: string;
    durationDays: number | null;
  }) => void;
  onGrantAllCategories?: (granteeId: string, durationDays: number | null) => void;
  onRevoke: (permissionId: string) => void;
  onOpenCreateGroup: () => void;
  onOpenInvite: () => void;
  onOpenManageGroup?: () => void;
}

const DURATION_VALUES: (number | null)[] = [7, 1, 30, null];

export function ShareModal({
  isOpen,
  target,
  group,
  currentUserId,
  permissions,
  accessLogs,
  onClose,
  onGrant,
  onGrantAllCategories,
  onRevoke,
  onOpenCreateGroup,
  onOpenInvite,
  onOpenManageGroup,
}: ShareModalProps) {
  const { t, formatDateTimeLocalized, formatExpiryLocalized } = useLanguage();
  const headingId = useId();
  const [tab, setTab] = useState<'permissions' | 'history'>('permissions');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [durationDays, setDurationDays] = useState<number | null>(7);

  const otherMembers = group
    ? group.members.filter((m) => m.userId !== currentUserId)
    : [];

  useEffect(() => {
    if (!isOpen) return;
    setTab('permissions');
    setDurationDays(7);
    setSelectedMemberId(otherMembers[0]?.userId ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, target?.documentId, target?.categoryId, group?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !target) return null;

  const theme = CATEGORY_THEMES[target.categoryId];

  const matchingGrants = group
    ? permissions.filter((p) => {
        if (p.groupId !== group.id || p.ownerId !== currentUserId) return false;
        if (target.scope === 'document') {
          return p.scope === 'document' && p.documentId === target.documentId;
        }
        return p.scope === 'category' && p.categoryId === target.categoryId;
      })
    : [];

  const matchingLogs = accessLogs.filter((log) => {
    if (log.ownerId !== currentUserId) return false;
    if (target.scope === 'document') {
      return log.documentId === target.documentId;
    }
    return log.categoryId === target.categoryId;
  });

  const handleGrantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId) return;
    onGrant({
      granteeId: selectedMemberId,
      scope: target.scope,
      categoryId: target.categoryId,
      documentId: target.documentId,
      durationDays,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-50 flex items-end justify-center bg-[#1E293B]/55 p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
    >
      <div className="animate-vault-scale flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-2xl dark:border-[#34445E] dark:bg-[#222D42]">
        <div className={`h-1.5 w-full ${theme.topStripe}`} aria-hidden="true" />

        <div className="flex items-start justify-between gap-3 border-b border-[#E5EBF3] px-5 py-4 sm:px-6 dark:border-[#31405A]">
          <div className="min-w-0">
            <h2
              id={headingId}
              className="truncate text-[17px] font-semibold text-[#132033] dark:text-[#F1F5FB]"
            >
              {target.scope === 'document' ? t.shareDocTitle : t.shareCatTitle}
            </h2>
            <p className="mt-0.5 truncate text-[13px] text-[#52627A] dark:text-[#A9B9D1]">
              {target.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#5B6B82] hover:bg-[#EFF3F9] dark:text-[#A3B3CB] dark:hover:bg-[#2E3C56]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Ichki bo'limlar */}
        <div className="flex gap-1 border-b border-[#E5EBF3] px-5 pt-2 sm:px-6 dark:border-[#31405A]">
          <button
            type="button"
            onClick={() => setTab('permissions')}
            className={`inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 border-b-2 px-3 text-[13.5px] font-medium transition-colors ${
              tab === 'permissions'
                ? `border-current ${theme.text}`
                : 'border-transparent text-[#5B6B82] hover:text-[#132033] dark:text-[#9AAACA] dark:hover:text-[#F1F5FB]'
            }`}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.tabPermissions}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 border-b-2 px-3 text-[13.5px] font-medium transition-colors ${
              tab === 'history'
                ? `border-current ${theme.text}`
                : 'border-transparent text-[#5B6B82] hover:text-[#132033] dark:text-[#9AAACA] dark:hover:text-[#F1F5FB]'
            }`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>{t.tabHistory(matchingLogs.length)}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {tab === 'permissions' ? (
            !group ? (
              <div className="rounded-xl border border-dashed border-[#CDD7E5] bg-[#F8FAFD] px-5 py-8 text-center dark:border-[#3A4B69] dark:bg-[#1B2436]">
                <Users className="mx-auto h-8 w-8 text-[#64748B] dark:text-[#9AAACA]" />
                <p className="mt-3 text-[14.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                  {t.noGroupTitle}
                </p>
                <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                  {t.noGroupBody}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCreateGroup();
                  }}
                  className={`mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg px-4 text-[13.5px] font-semibold text-white ${theme.button}`}
                >
                  {t.createNewFamily}
                </button>
              </div>
            ) : otherMembers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CDD7E5] bg-[#F8FAFD] px-5 py-8 text-center dark:border-[#3A4B69] dark:bg-[#1B2436]">
                <Users className="mx-auto h-8 w-8 text-[#64748B] dark:text-[#9AAACA]" />
                <p className="mt-3 text-[14.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                  {t.noMembersTitle}
                </p>
                <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                  {t.noMembersBody}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInvite();
                  }}
                  className={`mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg px-4 text-[13.5px] font-semibold text-white ${theme.button}`}
                >
                  {t.inviteMemberBtn}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {group.members.find((m) => m.userId === currentUserId)?.shareAllDocs !== false && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#5EEAD4] bg-[#F0FDFA] p-3.5 text-[#0F766E] dark:border-[#1F6F69] dark:bg-[#173F42] dark:text-[#CCFBF1]">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold">
                        {t.groupShareActiveBannerTitle}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-relaxed opacity-85">
                        {t.groupShareActiveBannerBody}
                      </p>
                    </div>
                    {onOpenManageGroup && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenManageGroup();
                        }}
                        className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 text-[12.5px] font-semibold text-white hover:bg-[#0F766E] whitespace-nowrap dark:bg-[#14B8A6] dark:text-[#082F2C]"
                      >
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.manageGroupShareBtn}</span>
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={handleGrantSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="share-member"
                        className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                      >
                        {t.familyMemberLabel}
                      </label>
                      <select
                        id="share-member"
                        value={selectedMemberId}
                        onChange={(e) => setSelectedMemberId(e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 text-[14px] text-[#132033] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#818CF8] dark:focus:bg-[#222E44]"
                      >
                        {otherMembers.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.name} ({m.role === 'admin' ? t.roleAdmin : t.roleMember})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="share-duration"
                        className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                      >
                        {t.durationLabel}
                      </label>
                      <select
                        id="share-duration"
                        value={durationDays === null ? 'unlimited' : String(durationDays)}
                        onChange={(e) =>
                          setDurationDays(
                            e.target.value === 'unlimited' ? null : Number(e.target.value)
                          )
                        }
                        className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 text-[14px] text-[#132033] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#818CF8] dark:focus:bg-[#222E44]"
                      >
                        {DURATION_VALUES.map((val) => (
                          <option
                            key={val === null ? 'unlimited' : String(val)}
                            value={val === null ? 'unlimited' : String(val)}
                          >
                            {val === null ? t.durationUnlimited : t.durationDays(val)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-semibold text-white transition-colors ${theme.button}`}
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.grantBtn}</span>
                  </button>

                  {target.scope === 'category' && onGrantAllCategories && selectedMemberId && (
                    <button
                      type="button"
                      onClick={() => onGrantAllCategories(selectedMemberId, durationDays)}
                      className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#C4B5FD] bg-[#F5F3FF] px-4 text-[13.5px] font-semibold text-[#5B21B6] transition-colors hover:bg-[#EDE9FE] dark:border-[#604B9E] dark:bg-[#2D244F] dark:text-[#DDD6FE] dark:hover:bg-[#3A2F66]"
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>{t.shareAllCategoriesBtn}</span>
                    </button>
                  )}
                </form>

                {/* Berilgan ruxsatlar */}
                <div className="border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
                  <h3 className="mb-2.5 text-[13px] font-semibold text-[#334155] dark:text-[#C4D0E4]">
                    {t.activeGrantsTitle(matchingGrants.length)}
                  </h3>

                  {matchingGrants.length === 0 ? (
                    <p className="text-[13.5px] text-[#64748B] dark:text-[#9AAACA]">
                      {t.noActiveGrants}
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#EDF2F7] dark:divide-[#31405A]">
                      {matchingGrants.map((grant) => {
                        const member = group.members.find((m) => m.userId === grant.granteeId);
                        const expired = isPermissionExpired(grant);
                        return (
                          <li
                            key={grant.id}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                                {member?.name ?? t.defaultMemberLabel}
                              </p>
                              <p
                                className={`flex items-center gap-1 text-[12px] ${
                                  expired
                                    ? 'text-[#BE123C] dark:text-[#FDA4AF]'
                                    : 'text-[#5B6B82] dark:text-[#9AAACA]'
                                }`}
                              >
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{formatExpiryLocalized(grant.expiresAt)}</span>
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRevoke(grant.id)}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] font-medium text-[#BE123C] hover:bg-[#FFE4E6] whitespace-nowrap dark:text-[#FDA4AF] dark:hover:bg-[#4A2030]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.revokeBtn}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )
          ) : matchingLogs.length === 0 ? (
            <div className="py-8 text-center">
              <Eye className="mx-auto h-8 w-8 text-[#94A3B8] dark:text-[#6E7FA0]" />
              <p className="mt-2.5 text-[14px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                {t.noViewsTitle}
              </p>
              <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                {t.noViewsBody}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EDF2F7] dark:divide-[#31405A]">
              {matchingLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                      {log.viewerName}
                    </p>
                    <p className="truncate text-[12.5px] text-[#5B6B82] dark:text-[#9AAACA]">
                      {log.documentTitle}
                    </p>
                  </div>
                  <span className="font-mono text-[12px] text-[#64748B] tabular-nums shrink-0 dark:text-[#9AAACA]">
                    {formatDateTimeLocalized(log.viewedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Barcha kirish tarixi oynasi ---------- */

interface AccessHistoryModalProps {
  isOpen: boolean;
  logs: AccessLogEntry[];
  onClose: () => void;
}

export function AccessHistoryModal({ isOpen, logs, onClose }: AccessHistoryModalProps) {
  const { t, formatDateTimeLocalized } = useLanguage();
  const headingId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-vault-fade fixed inset-0 z-50 flex items-end justify-center bg-[#1E293B]/55 p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
    >
      <div className="animate-vault-scale flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DCE3EE] bg-white shadow-2xl sm:rounded-2xl dark:border-[#34445E] dark:bg-[#222D42]">
        <div className="h-1.5 w-full bg-[#4F46E5] dark:bg-[#818CF8]" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-[#E5EBF3] px-5 py-4 sm:px-6 dark:border-[#31405A]">
          <h2 id={headingId} className="text-[17px] font-semibold text-[#132033] dark:text-[#F1F5FB]">
            {t.accessHistory}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#5B6B82] hover:bg-[#EFF3F9] dark:text-[#A3B3CB] dark:hover:bg-[#2E3C56]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {logs.length === 0 ? (
            <div className="py-10 text-center">
              <Eye className="mx-auto h-8 w-8 text-[#94A3B8] dark:text-[#6E7FA0]" />
              <p className="mt-2.5 text-[14.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                {t.historyEmptyTitle}
              </p>
              <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                {t.historyEmptyBody}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EDF2F7] dark:divide-[#31405A]">
              {logs.map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                      {log.viewerName}
                    </p>
                    <p className="truncate text-[12.5px] text-[#5B6B82] dark:text-[#9AAACA]">
                      {t.historyViewedDoc(log.documentTitle)}
                    </p>
                  </div>
                  <span className="font-mono text-[12px] text-[#64748B] tabular-nums shrink-0 dark:text-[#9AAACA]">
                    {formatDateTimeLocalized(log.viewedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
