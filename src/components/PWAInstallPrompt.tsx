import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n';
import { InstallGuideModal } from './PWAInstallButton';

const DISMISS_KEY = 'hujjatlarim_install_prompt_dismissed';

interface PWAInstallPromptProps {
  /** Pastki mobil menyu ko'rinib turgan bo'lsa bannerni undan yuqoriga ko'tarish */
  hasBottomNav?: boolean;
}

export function PWAInstallPrompt({ hasBottomNav = false }: PWAInstallPromptProps) {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (isInstalled) {
      setVisible(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === '1') {
        return;
      }
    } catch {
      // sessionStorage bloklangan bo'lsa ham ko'rsataveramiz
    }
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [isInstalled]);

  if (isInstalled) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // e'tibor bermaymiz
    }
  };

  const handleInstall = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setVisible(false);
      }
      return;
    }
    setVisible(false);
    setShowGuide(true);
  };

  return (
    <>
      {visible && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label={t.installPromptTitle}
          className={`animate-vault-scale fixed right-3 left-3 z-50 mx-auto max-w-md rounded-3xl border border-[#DCE3F8] bg-white/98 p-4 shadow-[0_22px_50px_-14px_rgba(49,46,129,0.42)] backdrop-blur-md lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-[372px] dark:border-[#4B5591] dark:bg-[#262D5E]/98 ${
            hasBottomNav ? 'bottom-20' : 'bottom-4'
          }`}
        >
          <div className="flex items-start gap-3">
            <img
              src="/assets/hujjatlarim-logo.png"
              alt={t.appName}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-[0_8px_18px_-6px_rgba(79,70,229,0.55)]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[15px] leading-snug font-bold text-[#1A1D38] dark:text-white">
                  {t.installPromptTitle}
                </h3>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label={t.closeModalAria}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#646B8E] hover:bg-[#F1F4FF] dark:text-[#B1BAE0] dark:hover:bg-[#343E78]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#525A7B] dark:text-[#C5CEEE]">
                {t.installPromptBody}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleInstall()}
              className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] px-4 text-[13.5px] font-semibold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.65)] transition-transform active:scale-[0.98]"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.installPromptBtn}</span>
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="min-h-[42px] shrink-0 cursor-pointer rounded-xl bg-[#F3F5FF] px-3.5 text-[13px] font-medium text-[#474F73] hover:bg-[#E7EBFF] dark:bg-[#323B72] dark:text-[#D5DCF5] dark:hover:bg-[#3D4787]"
            >
              {t.installLaterBtn}
            </button>
          </div>
        </div>
      )}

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
