import { useEffect, useState } from 'react';
import {
  Download,
  Share,
  PlusSquare,
  MoreVertical,
  ExternalLink,
  MonitorDown,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n';

interface InstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
}

export function InstallGuideModal({
  isOpen,
  onClose,
  isIOS,
  isAndroid,
  isInAppBrowser,
}: InstallGuideModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const title = isInAppBrowser
    ? t.inAppGuideTitle
    : isIOS
      ? t.iosGuideTitle
      : isAndroid
        ? t.androidGuideTitle
        : t.desktopGuideTitle;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2D47]/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-vault-scale w-full max-w-sm rounded-3xl border border-[#E4E8F8] bg-white p-6 shadow-[0_24px_50px_-12px_rgba(31,45,71,0.35)] dark:border-[#3D477A] dark:bg-[#262C5A]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/assets/hujjatlarim-logo.png"
              alt={t.appName}
              className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)]"
            />
            <h3 className="text-[17px] leading-tight font-bold text-[#1A1D38] dark:text-white">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#F1F4FF] text-[#474F73] hover:bg-[#E4E9FF] dark:bg-[#323A73] dark:text-[#DCE3FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="mt-4 space-y-3 text-[13.5px] leading-relaxed text-[#474F73] dark:text-[#C8D0F0]">
          {isInAppBrowser ? (
            <>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#353C7A] dark:text-[#A5B4FC]">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{t.inAppStep1}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#3C2E6E] dark:text-[#C4B5FD]">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{t.inAppStep2}</span>
              </li>
            </>
          ) : isIOS ? (
            <>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#353C7A] dark:text-[#A5B4FC]">
                  <Share className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>
                  {t.iosStep1Prefix}
                  <strong className="font-semibold text-[#1A1D38] dark:text-white">
                    {t.iosStep1Bold}
                  </strong>
                  {t.iosStep1Suffix}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#3C2E6E] dark:text-[#C4B5FD]">
                  <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>
                  {t.iosStep2Prefix}
                  <strong className="font-semibold text-[#1A1D38] dark:text-white">
                    {t.iosStep2Bold}
                  </strong>
                  {t.iosStep2Suffix}
                </span>
              </li>
            </>
          ) : isAndroid ? (
            <>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#353C7A] dark:text-[#A5B4FC]">
                  <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>
                  {t.androidStep1Prefix}
                  <strong className="font-semibold text-[#1A1D38] dark:text-white">
                    {t.androidStep1Bold}
                  </strong>
                  {t.androidStep1Suffix}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#3C2E6E] dark:text-[#C4B5FD]">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>
                  {t.androidStep2Prefix}
                  <strong className="font-semibold text-[#1A1D38] dark:text-white">
                    {t.androidStep2Bold}
                  </strong>
                  {t.androidStep2Suffix}
                </span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#353C7A] dark:text-[#A5B4FC]">
                  <MonitorDown className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{t.desktopStep1}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#3C2E6E] dark:text-[#C4B5FD]">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{t.desktopStep2}</span>
              </li>
            </>
          )}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[42px] w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] hover:opacity-95"
        >
          {t.gotItBtn}
        </button>
      </div>
    </div>
  );
}

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClass =
    variant === 'compact'
      ? 'inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-2.5 min-[410px]:px-3 text-[12.5px] font-semibold text-white shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)] transition-transform active:scale-95 whitespace-nowrap'
      : 'flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 text-center text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.5)] transition-opacity hover:opacity-95';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label={t.installAppBtn}
        className={buttonClass}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span
          className={
            variant === 'compact' ? 'hidden truncate min-[410px]:inline' : 'truncate'
          }
        >
          {variant === 'compact'
            ? t.installShortBtn
            : isIOS && !isInstallable
              ? t.installIosBtn
              : t.installAppBtn}
        </span>
      </button>

      <InstallGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInAppBrowser={isInAppBrowser}
      />
    </>
  );
}
