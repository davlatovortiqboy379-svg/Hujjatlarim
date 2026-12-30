import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../i18n';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const { t } = useLanguage();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2 text-[12.5px] font-semibold text-[#92400E] shadow-lg lg:right-auto lg:bottom-5 lg:left-5 lg:translate-x-0 dark:border-[#B45309] dark:bg-[#4A3214] dark:text-[#FDE68A]"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{t.offlineBanner}</span>
    </div>
  );
}
