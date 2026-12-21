/*
 * Oila guruhini yaratish, a'zo taklif qilish, taklif havolasi bilan qo'shilish,
 * a'zolarni boshqarish va akkaunt almashtirish oynalari.
 */

import { useEffect, useId, useState } from 'react';
import {
  X,
  Users,
  UserPlus,
  Copy,
  Check,
  Mail,
  MessageSquare,
  LogOut,
  Trash2,
  AlertCircle,
  KeyRound,
  UserRound,
  Crown,
} from 'lucide-react';
import type {
  FamilyGroup,
  InviteRecord,
  MemberRole,
  UserProfile,
} from '../types';
import { formatExpiryLabel } from '../permissions';

/* ---------- Umumiy modal qobig'i ---------- */

interface ModalShellProps {
  title: string;
  accentClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({
  title,
  accentClass = 'bg-[#2563EB] dark:bg-[#60A5FA]',
  onClose,
  children,
}: ModalShellProps) {
  const headingId = useId();

  useEffect(() => {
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
  }, [onClose]);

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
        <div className={`h-1.5 w-full ${accentClass}`} aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-[#E5EBF3] px-5 py-4 sm:px-6 dark:border-[#31405A]">
          <h2
            id={headingId}
            className="text-[17px] font-semibold tracking-[-0.015em] text-[#132033] dark:text-[#F1F5FB]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Oynani yopish"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#5B6B82] transition-colors hover:bg-[#EFF3F9] hover:text-[#132033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#A3B3CB] dark:hover:bg-[#2E3C56] dark:hover:text-[#F1F5FB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

/* ---------- 1. Yangi oila guruhini yaratish ---------- */

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (groupName: string) => void;
}

export function CreateGroupModal({ isOpen, onClose, onCreate }: CreateGroupModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Iltimos, oila guruhiga nom bering.');
      return;
    }
    onCreate(trimmed);
    onClose();
  };

  return (
    <ModalShell
      title="Yangi oila yarating"
      accentClass="bg-[#0D9488] dark:bg-[#2DD4BF]"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-[14px] leading-relaxed text-[#52627A] dark:text-[#A9B9D1]">
          Guruh yaratganingizdan so‘ng siz avtomatik ravishda guruh egasi (Admin) bo‘lasiz va
          oila a’zolaringizga taklif havolasi yubora olasiz.
        </p>
        <div>
          <label
            htmlFor="family-group-name"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            Oila guruhi nomi <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
          </label>
          <input
            id="family-group-name"
            type="text"
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Masalan: Karimovlar oilasi"
            autoFocus
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#2DD4BF]"
          />
          {error && (
            <p className="mt-1.5 text-[13px] text-[#BE123C] dark:text-[#FDA4AF]">{error}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] hover:bg-[#EFF3F9] dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56]"
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Guruh yaratish</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ---------- 2. A'zo taklif qilish ---------- */

interface InviteMemberModalProps {
  isOpen: boolean;
  group: FamilyGroup | null;
  invites: InviteRecord[];
  onClose: () => void;
  onCreateInvite: (payload: {
    contact: string;
    suggestedName?: string;
    role: MemberRole;
  }) => InviteRecord;
  onRevokeInvite: (code: string) => void;
  onOpenJoinCode: (code: string) => void;
}

export function InviteMemberModal({
  isOpen,
  group,
  invites,
  onClose,
  onCreateInvite,
  onRevokeInvite,
  onOpenJoinCode,
}: InviteMemberModalProps) {
  const [contact, setContact] = useState('');
  const [suggestedName, setSuggestedName] = useState('');
  const [role, setRole] = useState<MemberRole>('member');
  const [latestInvite, setLatestInvite] = useState<InviteRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setContact('');
      setSuggestedName('');
      setRole('member');
      setLatestInvite(null);
      setCopiedCode(null);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen || !group) return null;

  const groupInvites = invites.filter((i) => i.groupId === group.id && !i.acceptedByUserId);

  const buildInviteUrl = (code: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('invite', code);
    return url.toString();
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(code));
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2200);
    } catch {
      setCopiedCode(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = contact.trim();
    if (!trimmed) {
      setError("Telefon raqami yoki email manzilini kiriting.");
      return;
    }
    const created = onCreateInvite({
      contact: trimmed,
      suggestedName: suggestedName.trim() || undefined,
      role,
    });
    setLatestInvite(created);
    setContact('');
    setSuggestedName('');
    setError(null);
  };

  const isEmail = (val: string) => val.includes('@');

  return (
    <ModalShell
      title="A'zo taklif qilish"
      accentClass="bg-[#2563EB] dark:bg-[#60A5FA]"
      onClose={onClose}
    >
      <div className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="invite-contact"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Telefon raqam yoki email <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
            </label>
            <input
              id="invite-contact"
              type="text"
              value={contact}
              onChange={(e) => {
                setContact(e.target.value);
                if (error) setError(null);
              }}
              placeholder="+998 90 123 45 67 yoki ona@example.com"
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="invite-name"
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                Ism / murojaat (ixtiyoriy)
              </label>
              <input
                id="invite-name"
                type="text"
                maxLength={40}
                value={suggestedName}
                onChange={(e) => setSuggestedName(e.target.value)}
                placeholder="Masalan: Oyingiz"
                className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA]"
              />
            </div>

            <div>
              <label
                htmlFor="invite-role"
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                Rol
              </label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] font-medium text-[#132033] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA]"
              >
                <option value="member">A'zo (faqat ruxsat berilganlar)</option>
                <option value="admin">Admin (hamma narsani boshqaradi)</option>
              </select>
            </div>
          </div>

          {error && (
            <p className="text-[13px] text-[#BE123C] dark:text-[#FDA4AF]">{error}</p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Taklif havolasi yaratish</span>
          </button>
        </form>

        {/* Yangi yaratilgan havola */}
        {latestInvite && (
          <div className="space-y-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] p-4 dark:border-[#3B5B8C] dark:bg-[#203354]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                Taklif tayyor · Kod: <span className="font-mono">{latestInvite.code}</span>
              </p>
              <span className="text-[12px] text-[#3B5B8C] dark:text-[#BFDBFE]">
                {formatExpiryLabel(latestInvite.expiresAt)}
              </span>
            </div>
            <p className="break-all rounded-lg bg-white/90 px-3 py-2 font-mono text-[12px] text-[#334155] dark:bg-[#1B2436] dark:text-[#CBD5E1]">
              {buildInviteUrl(latestInvite.code)}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(latestInvite.code)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-[13px] font-medium text-white hover:bg-[#1E40AF] dark:bg-[#2563EB]"
              >
                {copiedCode === latestInvite.code ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Nusxalandi</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Havolani nusxalash</span>
                  </>
                )}
              </button>

              {isEmail(latestInvite.contact) ? (
                <a
                  href={`mailto:${encodeURIComponent(latestInvite.contact)}?subject=${encodeURIComponent(
                    `${group.name} guruhiga taklif`
                  )}&body=${encodeURIComponent(
                    `Siz «${group.name}» oila hujjatlar guruhiga taklif qilindingiz.\n\nHavola: ${buildInviteUrl(
                      latestInvite.code
                    )}\nTaklif kodi: ${latestInvite.code}`
                  )}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3.5 text-[13px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50 dark:border-[#3B5B8C] dark:bg-[#222D42] dark:text-[#93C5FD]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Email orqali yuborish</span>
                </a>
              ) : (
                <a
                  href={`sms:${encodeURIComponent(latestInvite.contact)}?body=${encodeURIComponent(
                    `${group.name} guruhiga taklif: ${buildInviteUrl(latestInvite.code)} (kod: ${latestInvite.code})`
                  )}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3.5 text-[13px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50 dark:border-[#3B5B8C] dark:bg-[#222D42] dark:text-[#93C5FD]"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>SMS yuborish</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Faol takliflar ro'yxati */}
        {groupInvites.length > 0 && (
          <div className="border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
            <h3 className="mb-2.5 text-[13px] font-semibold text-[#334155] dark:text-[#C4D0E4]">
              Kutilayotgan takliflar ({groupInvites.length})
            </h3>
            <ul className="divide-y divide-[#EDF2F7] dark:divide-[#31405A]">
              {groupInvites.map((inv) => (
                <li
                  key={inv.code}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                      {inv.suggestedName ? `${inv.suggestedName} · ` : ''}
                      {inv.contact}
                    </p>
                    <p className="text-[12px] text-[#5B6B82] dark:text-[#9AAACA]">
                      <span className="font-mono">{inv.code}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{inv.role === 'admin' ? 'Admin' : "A'zo"}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatExpiryLabel(inv.expiresAt)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenJoinCode(inv.code)}
                      className="min-h-[34px] cursor-pointer rounded-md bg-[#E6F0FF] px-2.5 text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap dark:bg-[#243B63] dark:text-[#93C5FD]"
                    >
                      Sinab ko'rish
                    </button>
                    <button
                      type="button"
                      onClick={() => onRevokeInvite(inv.code)}
                      aria-label="Taklifni bekor qilish"
                      className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-md text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#BE123C] dark:text-[#9AAACA] dark:hover:bg-[#4A2030] dark:hover:text-[#FDA4AF]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

/* ---------- 3. Taklif kodi / havola bilan qo'shilish ---------- */

interface JoinInviteModalProps {
  isOpen: boolean;
  initialCode: string;
  invites: InviteRecord[];
  onClose: () => void;
  onAcceptInvite: (payload: {
    code: string;
    memberName: string;
    contact?: string;
  }) => { ok: boolean; error?: string };
}

export function JoinInviteModal({
  isOpen,
  initialCode,
  invites,
  onClose,
  onAcceptInvite,
}: JoinInviteModalProps) {
  const [code, setCode] = useState(initialCode);
  const [memberName, setMemberName] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCode(initialCode);
    const matched = invites.find(
      (i) => i.code.toUpperCase() === initialCode.trim().toUpperCase() && !i.acceptedByUserId
    );
    setMemberName(matched?.suggestedName ?? '');
    setContact(matched?.contact ?? '');
    setError(null);
  }, [isOpen, initialCode, invites]);

  if (!isOpen) return null;

  const matchedInvite = invites.find(
    (i) => i.code.toUpperCase() === code.trim().toUpperCase() && !i.acceptedByUserId
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Taklif kodini kiriting.');
      return;
    }
    if (!memberName.trim()) {
      setError("Iltimos, ismingizni kiriting.");
      return;
    }
    const res = onAcceptInvite({
      code: code.trim().toUpperCase(),
      memberName: memberName.trim(),
      contact: contact.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error ?? "Taklifni qabul qilib bo'lmadi.");
      return;
    }
    onClose();
  };

  return (
    <ModalShell
      title="Oila guruhiga qo'shilish"
      accentClass="bg-[#7C3AED] dark:bg-[#A78BFA]"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="join-code"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            Taklif kodi <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
          </label>
          <input
            id="join-code"
            type="text"
            maxLength={10}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="Masalan: K7M4P9"
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 font-mono text-[15px] tracking-wider text-[#132033] uppercase focus:border-[#7C3AED] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
          />
        </div>

        {matchedInvite && (
          <div className="rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] px-3.5 py-2.5 text-[13.5px] text-[#4C1D95] dark:border-[#5A4796] dark:bg-[#2E2552] dark:text-[#DDD6FE]">
            Guruh: <strong>{matchedInvite.groupName}</strong> · Rol:{' '}
            <strong>{matchedInvite.role === 'admin' ? 'Admin' : "A'zo"}</strong> · Taklif
            qildi: {matchedInvite.invitedByName}
          </div>
        )}

        <div>
          <label
            htmlFor="join-name"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            Sizning ismingiz <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
          </label>
          <input
            id="join-name"
            type="text"
            maxLength={40}
            value={memberName}
            onChange={(e) => {
              setMemberName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Masalan: Oyingiz yoki Dilnoza"
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] focus:border-[#7C3AED] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
          />
        </div>

        <div>
          <label
            htmlFor="join-contact"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            Telefon yoki email (ixtiyoriy)
          </label>
          <input
            id="join-contact"
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="+998 90 ... yoki email"
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] focus:border-[#7C3AED] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
          />
        </div>

        {error && (
          <p className="text-[13px] text-[#BE123C] dark:text-[#FDA4AF]">{error}</p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] hover:bg-[#EFF3F9] dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56]"
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#6D28D9] px-5 text-[14px] font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#8B5CF6]"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Qo'shilish</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ---------- 4. Guruh a'zolarini boshqarish, chiqish va o'chirish ---------- */

interface ManageGroupModalProps {
  isOpen: boolean;
  group: FamilyGroup | null;
  currentUserId: string;
  onClose: () => void;
  onChangeRole: (memberUserId: string, role: MemberRole) => void;
  onRemoveMember: (memberUserId: string) => void;
  onLeaveGroup: () => void;
  onDeleteGroup: () => void;
  onOpenInvite: () => void;
}

export function ManageGroupModal({
  isOpen,
  group,
  currentUserId,
  onClose,
  onChangeRole,
  onRemoveMember,
  onLeaveGroup,
  onDeleteGroup,
  onOpenInvite,
}: ManageGroupModalProps) {
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmRemoveId(null);
      setConfirmLeave(false);
      setConfirmDelete(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!confirmRemoveId && !confirmLeave && !confirmDelete) return;
    const t = window.setTimeout(() => {
      setConfirmRemoveId(null);
      setConfirmLeave(false);
      setConfirmDelete(false);
    }, 4000);
    return () => window.clearTimeout(t);
  }, [confirmRemoveId, confirmLeave, confirmDelete]);

  if (!isOpen || !group) return null;

  const myMember = group.members.find((m) => m.userId === currentUserId);
  const isAdmin = myMember?.role === 'admin';

  return (
    <ModalShell
      title={`${group.name} — a'zolar`}
      accentClass="bg-[#0D9488] dark:bg-[#2DD4BF]"
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13.5px] text-[#52627A] dark:text-[#A9B9D1]">
            Jami {group.members.length} nafar a'zo
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInvite();
              }}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-[13px] font-medium text-white hover:bg-[#1E40AF] dark:bg-[#2563EB]"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>A'zo taklif qilish</span>
            </button>
          )}
        </div>

        <ul className="divide-y divide-[#E8EEF6] rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] dark:divide-[#31405A] dark:border-[#31405A] dark:bg-[#1B2436]">
          {group.members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const isOwner = member.userId === group.ownerId;
            const isConfirming = confirmRemoveId === member.userId;

            return (
              <li
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#132033] dark:text-[#F1F5FB]">
                    <span className="truncate">{member.name}</span>
                    {isSelf && (
                      <span className="text-[12px] font-normal text-[#52627A] dark:text-[#9AAACA]">
                        (siz)
                      </span>
                    )}
                    {isOwner && (
                      <Crown
                        className="h-3.5 w-3.5 shrink-0 text-[#D97706] dark:text-[#FBBF24]"
                        aria-label="Guruh egasi"
                      />
                    )}
                  </p>
                  <p className="text-[12.5px] text-[#5B6B82] dark:text-[#9AAACA]">
                    <span>{member.role === 'admin' ? 'Admin' : "A'zo"}</span>
                    {member.contact && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{member.contact}</span>
                      </>
                    )}
                  </p>
                </div>

                {isAdmin && !isSelf && !isOwner && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`${member.name} roli`}
                      value={member.role}
                      onChange={(e) =>
                        onChangeRole(member.userId, e.target.value as MemberRole)
                      }
                      className="min-h-[36px] rounded-lg border border-[#CDD7E5] bg-white px-2.5 text-[12.5px] font-medium text-[#132033] dark:border-[#3A4B69] dark:bg-[#222D42] dark:text-[#EDF2FA]"
                    >
                      <option value="member">A'zo</option>
                      <option value="admin">Admin</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        if (!isConfirming) {
                          setConfirmRemoveId(member.userId);
                          return;
                        }
                        onRemoveMember(member.userId);
                        setConfirmRemoveId(null);
                      }}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                        isConfirming
                          ? 'bg-[#DC2626] text-white'
                          : 'text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#BE123C] dark:text-[#9AAACA] dark:hover:bg-[#4A2030] dark:hover:text-[#FDA4AF]'
                      }`}
                    >
                      {isConfirming ? (
                        <>
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Yana bosing</span>
                        </>
                      ) : (
                        <span>Chiqarish</span>
                      )}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
          <button
            type="button"
            onClick={() => {
              if (!confirmLeave) {
                setConfirmLeave(true);
                return;
              }
              onLeaveGroup();
              onClose();
            }}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium transition-colors ${
              confirmLeave
                ? 'bg-[#DC2626] text-white'
                : 'text-[#BE123C] hover:bg-[#FFE4E6] dark:text-[#FDA4AF] dark:hover:bg-[#4A2030]'
            }`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{confirmLeave ? 'Yana bosing' : 'Guruhdan chiqish'}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                onDeleteGroup();
                onClose();
              }}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium transition-colors ${
                confirmDelete
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-[#64748B] hover:bg-[#FFE4E6] hover:text-[#BE123C] dark:text-[#9AAACA] dark:hover:bg-[#4A2030] dark:hover:text-[#FDA4AF]'
              }`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{confirmDelete ? 'Yana bosing' : "Guruhni o'chirish"}</span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------- 5. Akkaunt / Profil almashtirish ---------- */

interface AccountModalProps {
  isOpen: boolean;
  users: UserProfile[];
  currentUserId: string;
  onClose: () => void;
  onSwitchUser: (userId: string) => void;
  onUpdateProfile: (name: string, contact?: string) => void;
  onOpenJoinInvite: () => void;
}

export function AccountModal({
  isOpen,
  users,
  currentUserId,
  onClose,
  onSwitchUser,
  onUpdateProfile,
  onOpenJoinInvite,
}: AccountModalProps) {
  const currentUser = users.find((u) => u.id === currentUserId);
  const [name, setName] = useState(currentUser?.name ?? '');
  const [contact, setContact] = useState(currentUser?.contact ?? '');

  useEffect(() => {
    if (isOpen && currentUser) {
      setName(currentUser.name);
      setContact(currentUser.contact ?? '');
    }
  }, [isOpen, currentUser]);

  if (!isOpen || !currentUser) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile(name.trim(), contact.trim() || undefined);
    onClose();
  };

  return (
    <ModalShell
      title="Akkaunt va profillar"
      accentClass="bg-[#4F46E5] dark:bg-[#818CF8]"
      onClose={onClose}
    >
      <div className="space-y-5">
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label
              htmlFor="account-name"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Ismingiz
            </label>
            <input
              id="account-name"
              type="text"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] focus:border-[#4F46E5] focus:bg-white focus:outline-none dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
            />
          </div>
          <div>
            <label
              htmlFor="account-contact"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              Telefon yoki email (ixtiyoriy)
            </label>
            <input
              id="account-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="+998 90 ... yoki email"
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] focus:border-[#4F46E5] focus:bg-white focus:outline-none dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] w-full cursor-pointer rounded-lg bg-[#4338CA] px-4 text-[14px] font-semibold text-white hover:bg-[#3730A3] dark:bg-[#4F46E5]"
          >
            Profilni saqlash
          </button>
        </form>

        {users.length > 1 && (
          <div className="border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
            <h3 className="mb-2 text-[13px] font-semibold text-[#334155] dark:text-[#C4D0E4]">
              Shu qurilmadagi profillar
            </h3>
            <ul className="space-y-1.5">
              {users.map((u) => {
                const isCurrent = u.id === currentUserId;
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchUser(u.id);
                        onClose();
                      }}
                      className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-lg px-3.5 text-left text-[14px] transition-colors ${
                        isCurrent
                          ? 'bg-[#E9ECFF] font-semibold text-[#4338CA] dark:bg-[#282F5E] dark:text-[#A5B4FC]'
                          : 'bg-[#F8FAFD] font-medium text-[#334155] hover:bg-[#EFF3F9] dark:bg-[#1B2436] dark:text-[#C4D0E4] dark:hover:bg-[#2B3852]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <UserRound className="h-4 w-4" aria-hidden="true" />
                        <span>{u.name}</span>
                      </span>
                      {isCurrent && <span className="text-[12px]">Faol</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenJoinInvite();
            }}
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#C4B5FD] bg-[#F5F3FF] px-4 text-[13.5px] font-semibold text-[#6D28D9] hover:bg-[#EDE9FE] dark:border-[#5A4796] dark:bg-[#2D2552] dark:text-[#C4B5FD]"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Taklif kodi bilan qo'shilish</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
