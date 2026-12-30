import { useState } from 'react';
import { Loader2, ShieldCheck, Users, Smartphone, AlertTriangle } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { useLanguage } from '../i18n';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  loading?: boolean;
  error?: string | null;
}

export function AuthGate({ onGoogleSignIn, loading = false, error }: AuthGateProps) {
  const { lang, setLang, t } = useLanguage();
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    setSubmitting(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = loading || submitting;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#D9EAFF] via-[#EDE6FF] to-[#FFE5DC] px-4 py-8 text-[#1A1D38] dark:from-[#1D2047] dark:via-[#262357] dark:to-[#2F254E] dark:text-[#F1F5FF]">
      <div className="relative w-full max-w-[440px] rounded-[28px] border border-white/80 bg-white/95 p-6 shadow-[0_24px_65px_-20px_rgba(79,70,229,0.3)] backdrop-blur-md sm:p-8 dark:border-[#424C84]/75 dark:bg-[#252B58]/95">
        <div
          role="group"
          aria-label={t.languageLabel}
          className="absolute top-4 right-4 flex items-center rounded-xl border border-[#E4E8F8] bg-[#F5F7FF] p-0.5 dark:border-[#424C84] dark:bg-[#2D356B]"
        >
          <button
            type="button"
            onClick={() => setLang('uz')}
            aria-pressed={lang === 'uz'}
            className={`cursor-pointer rounded-lg px-2 py-1 text-[11.5px] font-bold transition-colors ${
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
            className={`cursor-pointer rounded-lg px-2 py-1 text-[11.5px] font-bold transition-colors ${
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
            className={`cursor-pointer rounded-lg px-2 py-1 text-[11.5px] font-bold transition-colors ${
              lang === 'en'
                ? 'bg-white text-[#7C3AED] shadow-sm dark:bg-[#46529A] dark:text-white'
                : 'text-[#646B8E] hover:text-[#1A1D38] dark:text-[#B1BAE0]'
            }`}
          >
            EN
          </button>
        </div>

        <div className="flex flex-col items-center pt-4 text-center sm:pt-0">
          <img
            src="/assets/hujjatlarim-logo.png"
            alt={t.appName}
            className="h-20 w-20 rounded-2xl object-cover shadow-[0_14px_30px_-8px_rgba(79,70,229,0.6)]"
          />
          <h1 className="mt-4 text-[26px] font-bold tracking-[-0.025em] text-[#1A1D38] dark:text-white">
            {t.appName}
          </h1>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[#5B6387] dark:text-[#BAC3E8]">
            {t.authSubtitle}
          </p>
        </div>

        <ul className="mt-6 space-y-2.5">
          <li className="flex items-center gap-3 rounded-2xl bg-[#EEF4FF] px-3.5 py-2.5 dark:bg-[#2E386E]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#38BDF8] to-[#4F46E5] text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[13.5px] font-medium text-[#1E2A52] dark:text-[#E8ECFF]">
              {t.authFeaturePrivate}
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-2xl bg-[#E8FBF4] px-3.5 py-2.5 dark:bg-[#1E4742]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#34D399] to-[#0D9488] text-white">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[13.5px] font-medium text-[#134E4A] dark:text-[#CCFBF1]">
              {t.authFeatureFamily}
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-2xl bg-[#F3EDFF] px-3.5 py-2.5 dark:bg-[#3A2E6A]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A78BFA] to-[#EC4899] text-white">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[13.5px] font-medium text-[#4C1D95] dark:text-[#EDE9FE]">
              {t.authFeatureSync}
            </span>
          </li>
        </ul>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-[13px] text-[#9F1239] dark:border-[#9F1239] dark:bg-[#4A2034] dark:text-[#FECDD3]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleSignIn()}
          className="mt-6 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] px-5 text-[14.5px] font-semibold text-white shadow-[0_12px_24px_-8px_rgba(79,70,229,0.6)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>{t.signingIn}</span>
            </>
          ) : (
            <>
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>{t.signInGoogle}</span>
            </>
          )}
        </button>

        <div className="mt-3 flex justify-center">
          <PWAInstallButton variant="sidebar" />
        </div>
      </div>
    </div>
  );
}
