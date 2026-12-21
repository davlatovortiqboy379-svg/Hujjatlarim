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
import {
  formatDateTimeUz,
  formatExpiryLabel,
  isPermissionExpired,
} from '../permissions';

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
  onRevoke: (permissionId: string) => void;
  onOpenCreateGroup: () => void;
  onOpenInvite: () => void;
}

const DURATION_OPTIONS: { label: string; value: number | null }[] = [
  { label: '7 kun', value: 7 },
  { label: '1 kun', value: 1 },
  { label: '30 kun', value: 30 },
  { label: 'Muddatsiz', value: null },
];

export function ShareModal({
  isOpen,
  target,
  group,
  currentUserId,
  permissions,
  accessLogs,
  onClose,
  onGrant,
  onRevoke,
  onOpenCreateGroup,
  onOpenInvite,
}: ShareModalProps) {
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
              {target.scope === 'document'
                ? 'Hujjatga ruxsat berish'
                : "Bo'limga ruxsat berish"}
            </h2>
            <p className="mt-0.5 truncate text-[13px] text-[#52627A] dark:text-[#A9B9D1]">
              {target.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Oynani yopish"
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
            <span>Ruxsatlar</span>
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
            <span>Kirish tarixi ({matchingLogs.length})</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {tab === 'permissions' ? (
            !group ? (
              <div className="rounded-xl border border-dashed border-[#CDD7E5] bg-[#F8FAFD] px-5 py-8 text-center dark:border-[#3A4B69] dark:bg-[#1B2436]">
                <Users className="mx-auto h-8 w-8 text-[#64748B] dark:text-[#9AAACA]" />
                <p className="mt-3 text-[14.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                  Avval oila guruhini yarating
                </p>
                <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                  Hujjatni ulashish uchun oila guruhi va unda a'zolar bo'lishi kerak.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCreateGroup();
                  }}
                  className={`mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg px-4 text-[13.5px] font-semibold text-white ${theme.button}`}
                >
                  Yangi oila yarating
                </button>
              </div>
            ) : otherMembers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CDD7E5] bg-[#F8FAFD] px-5 py-8 text-center dark:border-[#3A4B69] dark:bg-[#1B2436]">
                <Users className="mx-auto h-8 w-8 text-[#64748B] dark:text-[#9AAACA]" />
                <p className="mt-3 text-[14.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                  Guruhda hali boshqa a'zo yo'q
                </p>
                <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                  Oila a'zoyingizga taklif havolasi yuboring.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInvite();
                  }}
                  className={`mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg px-4 text-[13.5px] font-semibold text-white ${theme.button}`}
                >
                  A'zo taklif qilish
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <form onSubmit={handleGrantSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="share-member"
                        className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                      >
                        Oila a'zosi
                      </label>
                      <select
                        id="share-member"
                        value={selectedMemberId}
                        onChange={(e) => setSelectedMemberId(e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 text-[14px] text-[#132033] dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
                      >
                        {otherMembers.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.name} ({m.role === 'admin' ? 'Admin' : "A'zo"})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="share-duration"
                        className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                      >
                        Amal qilish muddati
                      </label>
                      <select
                        id="share-duration"
                        value={durationDays === null ? 'unlimited' : String(durationDays)}
                        onChange={(e) =>
                          setDurationDays(
                            e.target.value === 'unlimited' ? null : Number(e.target.value)
                          )
                        }
                        className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3 text-[14px] text-[#132033] dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
                      >
                        {DURATION_OPTIONS.map((opt) => (
                          <option
                            key={opt.label}
                            value={opt.value === null ? 'unlimited' : String(opt.value)}
                          >
                            {opt.label}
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
                    <span>Ruxsat berish</span>
                  </button>
                </form>

                {/* Berilgan ruxsatlar */}
                <div className="border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
                  <h3 className="mb-2.5 text-[13px] font-semibold text-[#334155] dark:text-[#C4D0E4]">
                    Faol ruxsatlar ({matchingGrants.length})
                  </h3>

                  {matchingGrants.length === 0 ? (
                    <p className="text-[13.5px] text-[#64748B] dark:text-[#9AAACA]">
                      Hozircha hech kimga ruxsat berilmagan. Boshqalar buni ko'ra olmaydi.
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
                                {member?.name ?? "Oila a'zosi"}
                              </p>
                              <p
                                className={`flex items-center gap-1 text-[12px] ${
                                  expired
                                    ? 'text-[#BE123C] dark:text-[#FDA4AF]'
                                    : 'text-[#5B6B82] dark:text-[#9AAACA]'
                                }`}
                              >
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{formatExpiryLabel(grant.expiresAt)}</span>
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRevoke(grant.id)}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] font-medium text-[#BE123C] hover:bg-[#FFE4E6] whitespace-nowrap dark:text-[#FDA4AF] dark:hover:bg-[#4A2030]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Bekor qilish</span>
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
                Hali hech kim ko'rmagan
              </p>
              <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                Oila a'zolaringiz bu hujjatni ochganda, sana va ism shu yerda qayd etiladi.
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
                    {formatDateTimeUz(log.viewedAt)}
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
            Kirish tarixi
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Oynani yopish"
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
                Kirish tarixi bo'sh
              </p>
              <p className="mt-1 text-[13px] text-[#5B6B82] dark:text-[#9AAACA]">
                Oila a'zolari sizning hujjatlaringizni ko'rganda bu yerda aks etadi.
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
                      «{log.documentTitle}» hujjatini ko'rdi
                    </p>
                  </div>
                  <span className="font-mono text-[12px] text-[#64748B] tabular-nums shrink-0 dark:text-[#9AAACA]">
                    {formatDateTimeUz(log.viewedAt)}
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
