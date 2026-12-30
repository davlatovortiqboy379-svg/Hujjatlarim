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
  Loader2,
  Globe,
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  Share2,
  Send,
} from 'lucide-react';
import {
  type FamilyGroup,
  type InviteRecord,
  type MemberRole,
  type UserProfile,
} from '../types';
import {
  AUTO_LOCK_OPTIONS,
  isValidAppLockPassword,
  verifyAppLockPassword,
  type AppLockConfig,
  type AutoLockMinutes,
} from '../appLock';
import { useLanguage } from '../i18n';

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
  const { t } = useLanguage();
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
            aria-label={t.closeModalAria}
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
  onCreate: (groupName: string, shareAllDocs: boolean) => void;
}

export function CreateGroupModal({ isOpen, onClose, onCreate }: CreateGroupModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [shareAllDocs, setShareAllDocs] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setShareAllDocs(true);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.groupNameRequired);
      return;
    }
    onCreate(trimmed, shareAllDocs);
    onClose();
  };

  return (
    <ModalShell
      title={t.createNewFamily}
      accentClass="bg-[#0D9488] dark:bg-[#2DD4BF]"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-[14px] leading-relaxed text-[#52627A] dark:text-[#A9B9D1]">
          {t.createGroupDesc}
        </p>
        <div>
          <label
            htmlFor="family-group-name"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            {t.groupNameLabel} <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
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
            placeholder={t.groupNamePlaceholder}
            autoFocus
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#2DD4BF] dark:focus:bg-[#222E44]"
          />
          {error && (
            <p className="mt-1.5 text-[13px] text-[#BE123C] dark:text-[#FDA4AF]">{error}</p>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3.5 text-[13px] text-[#0F766E] dark:border-[#1F6F69] dark:bg-[#173F42] dark:text-[#CCFBF1]">
          <input
            type="checkbox"
            checked={shareAllDocs}
            onChange={(e) => setShareAllDocs(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#0D9488]"
          />
          <span className="leading-snug font-medium">{t.groupShareConsentLabel}</span>
        </label>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] hover:bg-[#EFF3F9] dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56]"
          >
            {t.cancelBtn}
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>{t.createGroupSubmit}</span>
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
    suggestedName?: string;
    role: MemberRole;
  }) => Promise<InviteRecord | null>;
  onRevokeInvite: (code: string) => void;
}

export function InviteMemberModal({
  isOpen,
  group,
  invites,
  onClose,
  onCreateInvite,
  onRevokeInvite,
}: InviteMemberModalProps) {
  const { t, lang, formatExpiryLocalized } = useLanguage();
  const [suggestedName, setSuggestedName] = useState('');
  const [role, setRole] = useState<MemberRole>('member');
  const [latestInvite, setLatestInvite] = useState<InviteRecord | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSuggestedName('');
      setRole('member');
      setLatestInvite(null);
      setCopiedKey(null);
      setCreating(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen || !group) return null;

  const groupInvites = invites.filter((i) => i.groupId === group.id && !i.acceptedByUserId);
  const activeInvite = latestInvite ?? null;

  const buildInviteUrl = (code: string) => {
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('invite', code);
    return url.toString();
  };

  const buildInviteMessage = (code: string, nameHint?: string) => {
    const link = buildInviteUrl(code);
    if (lang === 'en') {
      const greeting = nameHint ? `Hi ${nameHint}! ` : '';
      return `${greeting}Join my “${group.name}” family vault in Hujjatlarim:\n\n${link}\n\nInvite code: ${code}\nOpen the link, sign in with Google, and install the app on your phone.`;
    }
    if (lang === 'ru') {
      const greeting = nameHint ? `Привет, ${nameHint}! ` : '';
      return `${greeting}Присоединяйтесь к семейной группе «${group.name}» в Hujjatlarim:\n\n${link}\n\nКод приглашения: ${code}\nОткройте ссылку, войдите через Google и установите приложение на телефон.`;
    }
    const greeting = nameHint ? `Salom ${nameHint}! ` : '';
    return `${greeting}«${group.name}» oila guruhiga qo'shiling (Hujjatlarim):\n\n${link}\n\nTaklif kodi: ${code}\nHavolani oching, Google bilan kiring va ilovani telefoningizga o'rnatib oling.`;
  };

  const copyTextSafe = async (text: string, key: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopiedKey(key);
        window.setTimeout(() => setCopiedKey(null), 2200);
      } catch {
        setCopiedKey(null);
      }
    }
  };

  const handleNativeShare = async (inv: InviteRecord) => {
    const link = buildInviteUrl(inv.code);
    const text = buildInviteMessage(inv.code, inv.suggestedName);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: group.name,
          text,
          url: link,
        });
        return;
      } catch (err) {
        // Foydalanuvchi bekor qilgan bo'lsa xato chiqarmaymiz
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copyTextSafe(text, `msg:${inv.code}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await onCreateInvite({
        suggestedName: suggestedName.trim() || undefined,
        role,
      });
      if (!created) {
        setError(t.inviteCreateFailed);
        return;
      }
      setLatestInvite(created);
      setSuggestedName('');
    } finally {
      setCreating(false);
    }
  };

  const inviteTelegramUrl = (inv: InviteRecord) => {
    const url = buildInviteUrl(inv.code);
    const text =
      lang === 'en'
        ? `Join my “${group.name}” family vault in Hujjatlarim! Code: ${inv.code}`
        : lang === 'ru'
          ? `Присоединяйтесь к семейной группе «${group.name}» (Hujjatlarim)! Код: ${inv.code}`
          : `«${group.name}» oila guruhiga qo'shiling (Hujjatlarim)! Kod: ${inv.code}`;
    return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  };

  const inviteWhatsAppUrl = (inv: InviteRecord) =>
    `https://wa.me/?text=${encodeURIComponent(buildInviteMessage(inv.code, inv.suggestedName))}`;

  const inviteSmsBody = (inv: InviteRecord) =>
    buildInviteMessage(inv.code, inv.suggestedName);

  const inviteEmailSubject =
    lang === 'en'
      ? `Invite to ${group.name}`
      : lang === 'ru'
        ? `Приглашение в ${group.name}`
        : `${group.name} guruhiga taklif`;

  const inviteEmailBody = (inv: InviteRecord) =>
    buildInviteMessage(inv.code, inv.suggestedName);

  return (
    <ModalShell
      title={t.inviteModalTitle}
      accentClass="bg-[#2563EB] dark:bg-[#60A5FA]"
      onClose={onClose}
    >
      <div className="space-y-5">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <p className="text-[13.5px] leading-relaxed text-[#52627A] dark:text-[#A9B9D1]">
            {t.inviteDesc}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="invite-name"
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.suggestedNameLabel}
              </label>
              <input
                id="invite-name"
                type="text"
                maxLength={60}
                value={suggestedName}
                onChange={(e) => setSuggestedName(e.target.value)}
                placeholder={t.suggestedNamePlaceholder}
                className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
              />
            </div>

            <div>
              <label
                htmlFor="invite-role"
                className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
              >
                {t.roleLabel}
              </label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] font-medium text-[#132033] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:focus:border-[#60A5FA] dark:focus:bg-[#222E44]"
              >
                <option value="member">{t.roleMemberOption}</option>
                <option value="admin">{t.roleAdminOption}</option>
              </select>
            </div>
          </div>

          {error && (
            <p className="text-[13px] text-[#BE123C] dark:text-[#FDA4AF]">{error}</p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{creating ? t.creatingInviteBtn : t.createInviteBtn}</span>
          </button>
        </form>

        {/* Yangi yaratilgan havola va tayyor xabar */}
        {activeInvite && (
          <div className="space-y-3 rounded-2xl border border-[#93C5FD] bg-[#EFF6FF] p-4 dark:border-[#3B5B8C] dark:bg-[#203354]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                {t.inviteReady}
                {activeInvite.suggestedName ? ` · ${activeInvite.suggestedName}` : ''} ·{' '}
                <span className="font-mono">{activeInvite.code}</span>
              </p>
              <span className="text-[12px] text-[#3B5B8C] dark:text-[#BFDBFE]">
                {formatExpiryLocalized(activeInvite.expiresAt)}
              </span>
            </div>

            <div>
              <p className="mb-1 text-[12px] font-medium text-[#3B5B8C] dark:text-[#BFDBFE]">
                {t.inviteReadyMessageHint}
              </p>
              <p className="whitespace-pre-line break-words rounded-xl bg-white/95 px-3 py-2.5 text-[12.5px] leading-relaxed text-[#334155] dark:bg-[#1B2436] dark:text-[#CBD5E1]">
                {buildInviteMessage(activeInvite.code, activeInvite.suggestedName)}
              </p>
            </div>

            {/* Asosiy bir bosishda yuborish tugmasi */}
            <button
              type="button"
              onClick={() => void handleNativeShare(activeInvite)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[14px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-transform active:scale-[0.98]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.shareInviteBtn}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={inviteTelegramUrl(activeInvite)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#0088CC] px-3 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Telegram</span>
              </a>

              <a
                href={inviteWhatsAppUrl(activeInvite)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void copyTextSafe(
                    buildInviteMessage(activeInvite.code, activeInvite.suggestedName),
                    `msg:${activeInvite.code}`
                  )
                }
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-[12.5px] font-medium text-white hover:bg-[#1E40AF] dark:bg-[#2563EB]"
              >
                {copiedKey === `msg:${activeInvite.code}` ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{t.copiedBtn}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{t.copyMessageBtn}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  void copyTextSafe(
                    buildInviteUrl(activeInvite.code),
                    `link:${activeInvite.code}`
                  )
                }
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 text-[12.5px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50 dark:border-[#3B5B8C] dark:bg-[#222D42] dark:text-[#93C5FD]"
              >
                {copiedKey === `link:${activeInvite.code}` ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{t.copiedBtn}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{t.copyLinkBtn}</span>
                  </>
                )}
              </button>

              <a
                href={`sms:?body=${encodeURIComponent(inviteSmsBody(activeInvite))}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 text-[12.5px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50 dark:border-[#3B5B8C] dark:bg-[#222D42] dark:text-[#93C5FD]"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>SMS</span>
              </a>

              <a
                href={`mailto:?subject=${encodeURIComponent(
                  inviteEmailSubject
                )}&body=${encodeURIComponent(inviteEmailBody(activeInvite))}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 text-[12.5px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50 dark:border-[#3B5B8C] dark:bg-[#222D42] dark:text-[#93C5FD]"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email</span>
              </a>
            </div>
          </div>
        )}

        {/* Faol takliflar ro'yxati */}
        {groupInvites.length > 0 && (
          <div className="border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
            <h3 className="mb-2.5 text-[13px] font-semibold text-[#334155] dark:text-[#C4D0E4]">
              {t.pendingInvitesTitle(groupInvites.length)}
            </h3>
            <ul className="divide-y divide-[#EDF2F7] dark:divide-[#31405A]">
              {groupInvites.map((inv) => (
                <li
                  key={inv.code}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[#132033] dark:text-[#F1F5FB]">
                      {inv.suggestedName ?? t.defaultMemberLabel}
                    </p>
                    <p className="text-[12px] text-[#5B6B82] dark:text-[#9AAACA]">
                      <span className="font-mono">{inv.code}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{inv.role === 'admin' ? t.roleAdmin : t.roleMember}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatExpiryLocalized(inv.expiresAt)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLatestInvite(inv)}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-md bg-[#0088CC] px-2.5 text-[12px] font-semibold text-white hover:opacity-95 whitespace-nowrap"
                    >
                      <Send className="h-3 w-3" aria-hidden="true" />
                      <span>{t.sendBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyTextSafe(buildInviteUrl(inv.code), `link:${inv.code}`)
                      }
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-md bg-[#E6F0FF] px-2.5 text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap dark:bg-[#243B63] dark:text-[#93C5FD]"
                    >
                      {copiedKey === `link:${inv.code}` ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKey === `link:${inv.code}` ? t.copiedBtn : t.linkShortBtn}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRevokeInvite(inv.code)}
                      aria-label={t.revokeInviteAria}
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
  defaultMemberName: string;
  onClose: () => void;
  onLookupInvite: (code: string) => Promise<InviteRecord | null>;
  onAcceptInvite: (payload: {
    code: string;
    memberName: string;
    shareAllDocs: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function JoinInviteModal({
  isOpen,
  initialCode,
  defaultMemberName,
  onClose,
  onLookupInvite,
  onAcceptInvite,
}: JoinInviteModalProps) {
  const { t } = useLanguage();
  const [code, setCode] = useState(initialCode);
  const [memberName, setMemberName] = useState(defaultMemberName);
  const [shareAllDocs, setShareAllDocs] = useState(true);
  const [matchedInvite, setMatchedInvite] = useState<InviteRecord | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCode(initialCode);
    setMemberName(defaultMemberName);
    setShareAllDocs(true);
    setMatchedInvite(null);
    setError(null);
  }, [isOpen, initialCode, defaultMemberName]);

  useEffect(() => {
    if (!isOpen) return;
    const clean = code.trim().toUpperCase();
    if (clean.length < 6) {
      setMatchedInvite(null);
      return;
    }
    let cancelled = false;
    setLookingUp(true);
    void onLookupInvite(clean).then((found) => {
      if (cancelled) return;
      setLookingUp(false);
      if (found && !found.acceptedByUserId) {
        setMatchedInvite(found);
        if (found.suggestedName && !memberName.trim()) {
          setMemberName(found.suggestedName);
        }
      } else {
        setMatchedInvite(null);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, code]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError(t.joinErrCode);
      return;
    }
    if (!memberName.trim()) {
      setError(t.joinErrName);
      return;
    }
    setJoining(true);
    setError(null);
    try {
      const res = await onAcceptInvite({
        code: code.trim().toUpperCase(),
        memberName: memberName.trim(),
        shareAllDocs,
      });
      if (!res.ok) {
        setError(res.error ?? t.joinErrFailed);
        return;
      }
      onClose();
    } finally {
      setJoining(false);
    }
  };

  return (
    <ModalShell
      title={t.joinModalTitle}
      accentClass="bg-[#7C3AED] dark:bg-[#A78BFA]"
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label
            htmlFor="join-code"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            {t.joinCodeLabel} <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
          </label>
          <input
            id="join-code"
            type="text"
            maxLength={16}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
              if (error) setError(null);
            }}
            placeholder={t.joinCodePlaceholder}
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 font-mono text-[15px] tracking-wider text-[#132033] placeholder:text-[#8292A8] uppercase transition-colors focus:border-[#7C3AED] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#A78BFA] dark:focus:bg-[#222E44]"
          />
          {lookingUp && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#64748B]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t.checkingInvite}
            </p>
          )}
        </div>

        {matchedInvite && (
          <div className="rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] px-3.5 py-2.5 text-[13.5px] text-[#4C1D95] dark:border-[#5A4796] dark:bg-[#2E2552] dark:text-[#DDD6FE]">
            {t.joinPreview(
              matchedInvite.groupName,
              matchedInvite.role === 'admin' ? t.roleAdmin : t.roleMember,
              matchedInvite.invitedByName
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="join-name"
            className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
          >
            {t.displayNameInGroupLabel}{' '}
            <span className="text-[#E11D48] dark:text-[#FB7185]">*</span>
          </label>
          <input
            id="join-name"
            type="text"
            maxLength={60}
            value={memberName}
            onChange={(e) => {
              setMemberName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={t.displayNamePlaceholder}
            className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#7C3AED] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#A78BFA] dark:focus:bg-[#222E44]"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] p-3.5 text-[13px] text-[#4C1D95] dark:border-[#5A4796] dark:bg-[#2E2552] dark:text-[#DDD6FE]">
          <input
            type="checkbox"
            checked={shareAllDocs}
            onChange={(e) => setShareAllDocs(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#7C3AED]"
          />
          <span className="leading-snug font-medium">{t.groupShareConsentLabel}</span>
        </label>

        {error && (
          <p className="text-[13px] text-[#BE123C] dark:text-[#FDA4AF]">{error}</p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-lg px-4 text-[14px] font-medium text-[#475569] hover:bg-[#EFF3F9] dark:text-[#B6C5DC] dark:hover:bg-[#2E3C56]"
          >
            {t.cancelBtn}
          </button>
          <button
            type="submit"
            disabled={joining}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#6D28D9] px-5 text-[14px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60 dark:bg-[#7C3AED] dark:hover:bg-[#8B5CF6]"
          >
            {joining ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{joining ? t.joiningBtn : t.joinBtn}</span>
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
  onToggleShareAllDocs: (enabled: boolean) => void;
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
  onToggleShareAllDocs,
}: ManageGroupModalProps) {
  const { t } = useLanguage();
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
    const timer = window.setTimeout(() => {
      setConfirmRemoveId(null);
      setConfirmLeave(false);
      setConfirmDelete(false);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [confirmRemoveId, confirmLeave, confirmDelete]);

  if (!isOpen || !group) return null;

  const myMember = group.members.find((m) => m.userId === currentUserId);
  const isAdmin = myMember?.role === 'admin';
  const myShareEnabled = myMember ? myMember.shareAllDocs !== false : true;

  return (
    <ModalShell
      title={t.manageGroupTitle(group.name)}
      accentClass="bg-[#0D9488] dark:bg-[#2DD4BF]"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Bitta umumiy guruh ruxsati */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
            myShareEnabled
              ? 'border-[#5EEAD4] bg-[#F0FDFA] text-[#0F766E] dark:border-[#1F6F69] dark:bg-[#173F42] dark:text-[#CCFBF1]'
              : 'border-[#DCE4F0] bg-[#F8FAFD] text-[#334155] dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#E2E8F0]'
          }`}
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[14px] font-semibold">
              {myShareEnabled ? (
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{t.groupShareTitle}</span>
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed opacity-85">
              {t.groupShareDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleShareAllDocs(!myShareEnabled)}
            className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
              myShareEnabled
                ? 'bg-white text-[#BE123C] shadow-sm hover:bg-[#FFF1F2] dark:bg-[#222D42] dark:text-[#FDA4AF]'
                : 'bg-[#0D9488] text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#082F2C]'
            }`}
          >
            <span>{myShareEnabled ? t.groupShareOffBtn : t.groupShareOnBtn}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-[13.5px] text-[#52627A] dark:text-[#A9B9D1]">
            {t.totalMembers(group.members.length)}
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
              <span>{t.inviteMemberBtn}</span>
            </button>
          )}
        </div>

        <ul className="divide-y divide-[#E8EEF6] rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] dark:divide-[#31405A] dark:border-[#31405A] dark:bg-[#1B2436]">
          {group.members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const isOwner = member.userId === group.ownerId;
            const isConfirming = confirmRemoveId === member.userId;
            const memberSharing = member.shareAllDocs !== false;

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
                        {t.youSuffix}
                      </span>
                    )}
                    {isOwner && (
                      <Crown
                        className="h-3.5 w-3.5 shrink-0 text-[#D97706] dark:text-[#FBBF24]"
                        aria-label={t.groupOwnerAria}
                      />
                    )}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-[#5B6B82] dark:text-[#9AAACA]">
                    <span>{member.role === 'admin' ? t.roleAdmin : t.roleMember}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        memberSharing
                          ? 'font-medium text-[#0F766E] dark:text-[#5EEAD4]'
                          : 'font-medium text-[#64748B] dark:text-[#9AAACA]'
                      }
                    >
                      {memberSharing ? t.groupShareOnBadge : t.groupShareOffBadge}
                    </span>
                  </p>
                </div>

                {isAdmin && !isSelf && !isOwner && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`${member.name} ${t.roleLabel}`}
                      value={member.role}
                      onChange={(e) =>
                        onChangeRole(member.userId, e.target.value as MemberRole)
                      }
                      className="min-h-[36px] rounded-lg border border-[#CDD7E5] bg-white px-2.5 text-[12.5px] font-medium text-[#132033] transition-colors focus:border-[#0D9488] focus:bg-white focus:outline-none dark:border-[#3A4B69] dark:bg-[#222D42] dark:text-[#EDF2FA] dark:focus:bg-[#2A3650]"
                    >
                      <option value="member">{t.roleMember}</option>
                      <option value="admin">{t.roleAdmin}</option>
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
                          <span>{t.confirmDeleteBtn}</span>
                        </>
                      ) : (
                        <span>{t.removeMemberBtn}</span>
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
            <span>{confirmLeave ? t.confirmDeleteBtn : t.leaveGroupBtn}</span>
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
              <span>{confirmDelete ? t.confirmDeleteBtn : t.deleteGroupBtn}</span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------- 5. Akkaunt / Profil va til almashtirish ---------- */

interface AccountModalProps {
  isOpen: boolean;
  users: UserProfile[];
  currentUserId: string;
  userEmail?: string | null;
  appLockConfig: AppLockConfig | null;
  onClose: () => void;
  onUpdateProfile: (name: string, contact?: string) => void;
  onSaveAppLock: (
    password: string,
    autoLockMinutes: AutoLockMinutes
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAppLockTimeout: (
    autoLockMinutes: AutoLockMinutes
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveAppLock: () => Promise<{ ok: boolean; error?: string }>;
  onResetAppLockViaGoogle: () => Promise<{ ok: boolean; error?: string }>;
  onLockNow: () => void;
  onOpenJoinInvite: () => void;
  onSignOut: () => void;
}

export function AccountModal({
  isOpen,
  users,
  currentUserId,
  userEmail,
  appLockConfig,
  onClose,
  onUpdateProfile,
  onSaveAppLock,
  onUpdateAppLockTimeout,
  onRemoveAppLock,
  onResetAppLockViaGoogle,
  onLockNow,
  onOpenJoinInvite,
  onSignOut,
}: AccountModalProps) {
  const { lang, setLang, t } = useLanguage();
  const currentUser = users.find((u) => u.id === currentUserId);
  const [name, setName] = useState(currentUser?.name ?? '');
  const [contact, setContact] = useState(currentUser?.contact ?? '');
  const [lockMode, setLockMode] = useState<'idle' | 'set' | 'change' | 'disable'>('idle');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [timeoutMins, setTimeoutMins] = useState<AutoLockMinutes>(
    appLockConfig?.autoLockMinutes ?? 5
  );
  const [lockBusy, setLockBusy] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && currentUser) {
      setName(currentUser.name);
      setContact(currentUser.contact ?? '');
      setLockMode('idle');
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setShowPwd(false);
      setLockError(null);
      setTimeoutMins(appLockConfig?.autoLockMinutes ?? 5);
    }
  }, [isOpen, currentUser, appLockConfig]);

  if (!isOpen || !currentUser) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile(name.trim(), contact.trim() || undefined);
    onClose();
  };

  const resetLockForm = () => {
    setLockMode('idle');
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setLockError(null);
    setShowPwd(false);
  };

  const handleSaveLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);

    if (lockMode === 'change' && appLockConfig) {
      if (!currentPwd) {
        setLockError(t.appLockEmptyError);
        return;
      }
    }
    if (!isValidAppLockPassword(newPwd)) {
      setLockError(t.appLockMinError);
      return;
    }
    if (newPwd !== confirmPwd) {
      setLockError(t.appLockMismatchError);
      return;
    }

    setLockBusy(true);
    try {
      if (lockMode === 'change' && appLockConfig) {
        const match = await verifyAppLockPassword(currentPwd, appLockConfig);
        if (!match) {
          setLockError(t.appLockWrongError);
          return;
        }
      }
      const res = await onSaveAppLock(newPwd, timeoutMins);
      if (res.ok) {
        resetLockForm();
      } else if (res.error) {
        setLockError(res.error);
      }
    } finally {
      setLockBusy(false);
    }
  };

  const handleDisableLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appLockConfig) return;
    setLockError(null);
    if (!currentPwd) {
      setLockError(t.appLockEmptyError);
      return;
    }

    setLockBusy(true);
    try {
      const match = await verifyAppLockPassword(currentPwd, appLockConfig);
      if (!match) {
        setLockError(t.appLockWrongError);
        return;
      }
      const res = await onRemoveAppLock();
      if (res.ok) {
        resetLockForm();
      } else if (res.error) {
        setLockError(res.error);
      }
    } finally {
      setLockBusy(false);
    }
  };

  const handleTimeoutChange = async (next: AutoLockMinutes) => {
    setTimeoutMins(next);
    if (!appLockConfig) return;
    setLockBusy(true);
    setLockError(null);
    try {
      const res = await onUpdateAppLockTimeout(next);
      if (!res.ok && res.error) setLockError(res.error);
    } finally {
      setLockBusy(false);
    }
  };

  const handleGoogleReset = async () => {
    setLockBusy(true);
    setLockError(null);
    try {
      const res = await onResetAppLockViaGoogle();
      if (res.ok) {
        resetLockForm();
      } else if (res.error) {
        setLockError(res.error);
      }
    } finally {
      setLockBusy(false);
    }
  };

  return (
    <ModalShell
      title={t.accountModalTitle}
      accentClass="bg-[#4F46E5] dark:bg-[#818CF8]"
      onClose={onClose}
    >
      <div className="space-y-5">
        {userEmail && (
          <div className="flex items-center gap-2.5 rounded-xl bg-[#EEF2FF] px-3.5 py-2.5 text-[13px] text-[#3730A3] dark:bg-[#313870] dark:text-[#C7D2FE]">
            <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate font-medium">{userEmail}</span>
          </div>
        )}

        {/* Til tanlash: O'zbekcha, Русский, English */}
        <div>
          <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]">
            <Globe className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC]" aria-hidden="true" />
            <span>{t.languageLabel}</span>
          </span>
          <div
            role="group"
            aria-label={t.languageLabel}
            className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#DCE3EE] bg-[#F5F7FF] p-1 dark:border-[#3A4B69] dark:bg-[#1B2436]"
          >
            <button
              type="button"
              onClick={() => setLang('uz')}
              aria-pressed={lang === 'uz'}
              className={`min-h-[40px] cursor-pointer rounded-lg text-[13px] font-semibold transition-all ${
                lang === 'uz'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#132033] dark:text-[#B6C5DC] dark:hover:text-white'
              }`}
            >
              {t.langUz}
            </button>
            <button
              type="button"
              onClick={() => setLang('ru')}
              aria-pressed={lang === 'ru'}
              className={`min-h-[40px] cursor-pointer rounded-lg text-[13px] font-semibold transition-all ${
                lang === 'ru'
                  ? 'bg-gradient-to-r from-[#0D9488] to-[#0284C7] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#132033] dark:text-[#B6C5DC] dark:hover:text-white'
              }`}
            >
              {t.langRu}
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[40px] cursor-pointer rounded-lg text-[13px] font-semibold transition-all ${
                lang === 'en'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#132033] dark:text-[#B6C5DC] dark:hover:text-white'
              }`}
            >
              {t.langEn}
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label
              htmlFor="account-name"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              {t.yourNameLabel}
            </label>
            <input
              id="account-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#818CF8] dark:focus:bg-[#222E44] dark:focus:ring-[#818CF8]/25"
            />
          </div>
          <div>
            <label
              htmlFor="account-contact"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              {t.phoneOptionalLabel}
            </label>
            <input
              id="account-contact"
              type="text"
              maxLength={80}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="+998 90 ..."
              className="min-h-[44px] w-full rounded-lg border border-[#CDD7E5] bg-[#F8FAFD] px-3.5 text-[14.5px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#818CF8] dark:focus:bg-[#222E44] dark:focus:ring-[#818CF8]/25"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] w-full cursor-pointer rounded-lg bg-[#4338CA] px-4 text-[14px] font-semibold text-white hover:bg-[#3730A3] dark:bg-[#4F46E5]"
          >
            {t.saveProfileBtn}
          </button>
        </form>

        {/* Ixtiyoriy kirish paroli (App Lock) */}
        <div className="space-y-3 rounded-2xl border border-[#DCE2F5] bg-[#F5F7FF] p-3.5 dark:border-[#3A4B69] dark:bg-[#1B2436]">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  appLockConfig
                    ? 'bg-[#D1FAE5] text-[#059669] dark:bg-[#195046] dark:text-[#6EE7B7]'
                    : 'bg-[#E0E7FF] text-[#4338CA] dark:bg-[#313870] dark:text-[#C7D2FE]'
                }`}
              >
                {appLockConfig ? (
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[#1A1D38] dark:text-white">
                  {t.appLockSectionTitle}
                </p>
                <p
                  className={`text-[11.5px] font-medium ${
                    appLockConfig
                      ? 'text-[#059669] dark:text-[#6EE7B7]'
                      : 'text-[#646B8E] dark:text-[#98A3CF]'
                  }`}
                >
                  {appLockConfig ? t.appLockStatusOn : t.appLockStatusOff}
                </p>
              </div>
            </div>
            {appLockConfig && lockMode === 'idle' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C7D2FE] bg-white px-2.5 text-[12px] font-semibold text-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#4B5694] dark:bg-[#2A3163] dark:text-[#C7D2FE]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.appLockNowBtn}</span>
              </button>
            )}
          </div>

          <p className="text-[12px] leading-relaxed text-[#646B8E] dark:text-[#A5B0DA]">
            {t.appLockOptionalHint}
          </p>

          {appLockConfig && lockMode === 'idle' && (
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="account-autolock"
                  className="mb-1 block text-[12px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.appLockAutoLockLabel}
                </label>
                <select
                  id="account-autolock"
                  disabled={lockBusy}
                  value={timeoutMins}
                  onChange={(e) =>
                    void handleTimeoutChange(Number(e.target.value) as AutoLockMinutes)
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13px] font-medium text-[#132033] transition-colors focus:border-[#4F46E5] focus:outline-none dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#EDF2FA] dark:focus:border-[#818CF8]"
                >
                  {AUTO_LOCK_OPTIONS.map((mins) => (
                    <option key={mins} value={mins}>
                      {t.appLockAutoLockOption(mins)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLockError(null);
                    setLockMode('change');
                  }}
                  className="min-h-[38px] cursor-pointer rounded-lg border border-[#C7D2FE] bg-white px-3 text-[12.5px] font-semibold text-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#4B5694] dark:bg-[#2A3163] dark:text-[#C7D2FE]"
                >
                  {t.appLockChangeBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLockError(null);
                    setLockMode('disable');
                  }}
                  className="min-h-[38px] cursor-pointer rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 text-[12.5px] font-semibold text-[#BE123C] hover:bg-[#FFE4E6] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
                >
                  {t.appLockDisableBtn}
                </button>
              </div>
            </div>
          )}

          {!appLockConfig && lockMode === 'idle' && (
            <button
              type="button"
              onClick={() => {
                setLockError(null);
                setLockMode('set');
              }}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#C7D2FE] bg-white px-3.5 text-[13px] font-semibold text-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#4B5694] dark:bg-[#2A3163] dark:text-[#C7D2FE]"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>{t.appLockEnableBtn}</span>
            </button>
          )}

          {(lockMode === 'set' || lockMode === 'change') && (
            <form onSubmit={handleSaveLock} className="space-y-2.5 pt-1">
              {lockMode === 'change' && (
                <div>
                  <label
                    htmlFor="lock-current-pwd"
                    className="mb-1 block text-[12px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                  >
                    {t.appLockCurrentLabel}
                  </label>
                  <input
                    id="lock-current-pwd"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    maxLength={64}
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13.5px] text-[#132033] transition-colors focus:border-[#4F46E5] focus:outline-none dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#EDF2FA] dark:focus:border-[#818CF8]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="lock-new-pwd"
                  className="mb-1 block text-[12px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.appLockNewLabel}
                </label>
                <div className="relative">
                  <input
                    id="lock-new-pwd"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={64}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-white pr-10 pl-3 text-[13.5px] text-[#132033] transition-colors focus:border-[#4F46E5] focus:outline-none dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#EDF2FA] dark:focus:border-[#818CF8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? t.appLockHidePassword : t.appLockShowPassword}
                    className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#64748B] hover:text-[#132033] dark:text-[#9FB0CB] dark:hover:text-white"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="lock-confirm-pwd"
                  className="mb-1 block text-[12px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.appLockConfirmLabel}
                </label>
                <input
                  id="lock-confirm-pwd"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={64}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13.5px] text-[#132033] transition-colors focus:border-[#4F46E5] focus:outline-none dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#EDF2FA] dark:focus:border-[#818CF8]"
                />
              </div>

              <div>
                <label
                  htmlFor="lock-timeout-select"
                  className="mb-1 block text-[12px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.appLockAutoLockLabel}
                </label>
                <select
                  id="lock-timeout-select"
                  value={timeoutMins}
                  onChange={(e) => setTimeoutMins(Number(e.target.value) as AutoLockMinutes)}
                  className="min-h-[40px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13px] text-[#132033] focus:border-[#4F46E5] focus:outline-none dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#EDF2FA] dark:focus:border-[#818CF8]"
                >
                  {AUTO_LOCK_OPTIONS.map((mins) => (
                    <option key={mins} value={mins}>
                      {t.appLockAutoLockOption(mins)}
                    </option>
                  ))}
                </select>
              </div>

              {lockError && (
                <p className="flex items-start gap-1.5 text-[12px] text-[#BE123C] dark:text-[#FDA4AF]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{lockError}</span>
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={lockBusy}
                  onClick={resetLockForm}
                  className="min-h-[40px] cursor-pointer rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13px] font-medium text-[#475569] hover:bg-[#F8FAFD] dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#D1DCF0]"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={lockBusy}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4338CA] px-3 text-[13px] font-semibold text-white hover:bg-[#3730A3] disabled:opacity-60 dark:bg-[#4F46E5]"
                >
                  {lockBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{lockBusy ? t.appLockSavingBtn : t.appLockSaveBtn}</span>
                </button>
              </div>
            </form>
          )}

          {lockMode === 'disable' && (
            <form onSubmit={handleDisableLock} className="space-y-2.5 pt-1">
              <div>
                <label
                  htmlFor="lock-disable-pwd"
                  className="mb-1 block text-[12px] font-medium text-[#334155] dark:text-[#D1DCF0]"
                >
                  {t.appLockCurrentLabel}
                </label>
                <input
                  id="lock-disable-pwd"
                  type="password"
                  autoComplete="current-password"
                  maxLength={64}
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13.5px] text-[#132033] transition-colors focus:border-[#E11D48] focus:outline-none dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#EDF2FA] dark:focus:border-[#FB7185]"
                />
              </div>
              {lockError && (
                <p className="flex items-start gap-1.5 text-[12px] text-[#BE123C] dark:text-[#FDA4AF]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{lockError}</span>
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={lockBusy}
                  onClick={resetLockForm}
                  className="min-h-[40px] cursor-pointer rounded-lg border border-[#CDD7E5] bg-white px-3 text-[13px] font-medium text-[#475569] dark:border-[#3A4B69] dark:bg-[#222E44] dark:text-[#D1DCF0]"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={lockBusy}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#BE123C] px-3 text-[13px] font-semibold text-white hover:bg-[#9F1239] disabled:opacity-60"
                >
                  {lockBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t.appLockDisableBtn}</span>
                </button>
              </div>
              <button
                type="button"
                disabled={lockBusy}
                onClick={() => void handleGoogleReset()}
                className="w-full cursor-pointer rounded-lg py-1.5 text-center text-[12px] font-medium text-[#4338CA] hover:underline disabled:opacity-50 dark:text-[#A5B4FC]"
              >
                {t.appLockForgotResetBtn}
              </button>
            </form>
          )}
        </div>

        <div className="space-y-2.5 border-t border-[#E5EBF3] pt-4 dark:border-[#31405A]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenJoinInvite();
            }}
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#C4B5FD] bg-[#F5F3FF] px-4 text-[13.5px] font-semibold text-[#6D28D9] hover:bg-[#EDE9FE] dark:border-[#5A4796] dark:bg-[#2D2552] dark:text-[#C4B5FD]"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{t.joinWithCodeBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#FDA4AF] bg-[#FFF1F2] px-4 text-[13.5px] font-semibold text-[#BE123C] hover:bg-[#FFE4E6] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.signOutBtn}</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
