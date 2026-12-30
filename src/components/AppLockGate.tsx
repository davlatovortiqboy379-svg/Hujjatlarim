/*
 * Ixtiyoriy kirish paroli ekrani (App Lock Gate).
 * Qulflangan holatda hujjatlar, rasmlar va guruhlar DOM ga umuman yuklanmaydi.
 */

import { useEffect, useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import {
  getLockoutRemainingSec,
  clearUnlockFailures,
  recordFailedUnlock,
  verifyAppLockPassword,
  type AppLockConfig,
} from '../appLock';
import { useLanguage } from '../i18n';

interface AppLockGateProps {
  uid: string;
  displayName: string;
  userEmail?: string | null;
  lockConfig: AppLockConfig;
  onUnlock: () => void;
  onResetViaGoogle: () => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => void;
}

export function AppLockGate({
  uid,
  displayName,
  userEmail,
  lockConfig,
  onUnlock,
  onResetViaGoogle,
  onSignOut,
}: AppLockGateProps) {
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState<number>(() => getLockoutRemainingSec(uid));

  useEffect(() => {
    setCooldownSec(getLockoutRemainingSec(uid));
  }, [uid]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      const next = getLockoutRemainingSec(uid);
      setCooldownSec(next);
      if (next <= 0) {
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec, uid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeCooldown = getLockoutRemainingSec(uid);
    if (activeCooldown > 0) {
      setCooldownSec(activeCooldown);
      setError(t.appLockCooldownError(activeCooldown));
      return;
    }
    if (!password) {
      setError(t.appLockEmptyError);
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const ok = await verifyAppLockPassword(password, lockConfig);
      if (ok) {
        clearUnlockFailures(uid);
        setPassword('');
        onUnlock();
      } else {
        const waitSec = recordFailedUnlock(uid);
        setPassword('');
        if (waitSec > 0) {
          setCooldownSec(waitSec);
          setError(t.appLockCooldownError(waitSec));
        } else {
          setError(t.appLockWrongError);
        }
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleRecover = async () => {
    setRecovering(true);
    setError(null);
    try {
      const res = await onResetViaGoogle();
      if (res.ok) {
        clearUnlockFailures(uid);
        setPassword('');
        setCooldownSec(0);
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setRecovering(false);
    }
  };

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] px-4 py-8 dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E]">
      <div className="animate-vault-scale w-full max-w-md rounded-3xl border border-white/80 bg-white/95 p-6 shadow-[0_24px_65px_-20px_rgba(79,70,229,0.32)] backdrop-blur-md sm:p-8 dark:border-[#424C84] dark:bg-[#232952]/95">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F46E5] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_12px_28px_-8px_rgba(79,70,229,0.65)]">
            <Lock className="h-7 w-7" aria-hidden="true" />
            <span className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#10B981] text-white dark:border-[#232952]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <h1 className="text-[21px] font-bold tracking-[-0.02em] text-[#1A1D38] dark:text-white">
            {t.appLockGateTitle}
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#646B8E] dark:text-[#B1BAE0]">
            {t.appLockGateSubtitle}
          </p>

          <div className="mt-4 inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#E4E8F8] bg-[#F5F7FF] py-1.5 pr-4 pl-1.5 dark:border-[#3D477A] dark:bg-[#2D3466]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#EC4899] text-[11px] font-bold text-white">
              {initials}
            </span>
            <span className="truncate text-[13px] font-medium text-[#1A1D38] dark:text-[#EDF2FA]">
              {userEmail || displayName}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="app-lock-unlock-input"
              className="mb-1.5 block text-[13px] font-medium text-[#334155] dark:text-[#D1DCF0]"
            >
              {t.appLockPasswordLabel}
            </label>
            <div className="relative">
              <input
                id="app-lock-unlock-input"
                type={showPassword ? 'text' : 'password'}
                autoFocus
                autoComplete="current-password"
                maxLength={64}
                disabled={cooldownSec > 0 || verifying || recovering}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error && cooldownSec <= 0) setError(null);
                }}
                placeholder={t.appLockPasswordPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-[#CDD7E5] bg-[#F8FAFD] py-2 pr-12 pl-4 text-[15px] text-[#132033] placeholder:text-[#8292A8] transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 disabled:opacity-60 dark:border-[#3A4B69] dark:bg-[#1B2436] dark:text-[#EDF2FA] dark:placeholder:text-[#7D90AD] dark:focus:border-[#818CF8] dark:focus:bg-[#222E44] dark:focus:ring-[#818CF8]/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t.appLockHidePassword : t.appLockShowPassword}
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E8EEF7] hover:text-[#132033] dark:text-[#9FB0CB] dark:hover:bg-[#2D3A54] dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-[13px] text-[#BE123C] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={cooldownSec > 0 || verifying || recovering}
            className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 text-[14.5px] font-semibold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.65)] transition-all hover:from-[#4338CA] hover:to-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {verifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t.appLockChecking}</span>
              </>
            ) : cooldownSec > 0 ? (
              <span>{t.appLockCooldownBtn(cooldownSec)}</span>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{t.appLockUnlockBtn}</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-5 space-y-2 border-t border-[#E8ECFA] pt-4 dark:border-[#353E72]">
          <button
            type="button"
            disabled={recovering || verifying}
            onClick={() => void handleRecover()}
            className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#DCE2F5] bg-[#F5F7FF] px-3 text-[13px] font-medium text-[#4338CA] transition-colors hover:bg-[#E8ECFF] disabled:opacity-55 dark:border-[#3D477A] dark:bg-[#2D3466] dark:text-[#C7D2FE] dark:hover:bg-[#38417E]"
          >
            {recovering && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{t.appLockForgotResetBtn}</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-medium text-[#646B8E] transition-colors hover:bg-[#FFF1F2] hover:text-[#BE123C] dark:text-[#A5B0DA] dark:hover:bg-[#4A2034] dark:hover:text-[#FECDD3]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.signOutBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
