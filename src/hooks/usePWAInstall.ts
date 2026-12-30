import { useEffect, useState } from 'react';
import { trackEvent } from '../analytics';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Modul darajasida beforeinstallprompt ni darhol ushlab qolish —
// komponentlar mount bo'lishidan oldin kelgan hodisa ham yo'qolmaydi.
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedInstalled = false;
let listenersAttached = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  for (const fn of subscribers) fn();
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function attachGlobalListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;
  sharedInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    sharedInstalled = true;
    sharedDeferredPrompt = null;
    trackEvent('app_installed');
    notifySubscribers();
  });

  try {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = () => {
      if (mq.matches) {
        sharedInstalled = true;
        sharedDeferredPrompt = null;
        notifySubscribers();
      }
    };
    mq.addEventListener?.('change', onChange);
  } catch {
    // eski brauzerlarda e'tibor bermaymiz
  }
}

attachGlobalListeners();

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [platform, setPlatform] = useState({
    isIOS: false,
    isAndroid: false,
    isInAppBrowser: false,
  });

  useEffect(() => {
    attachGlobalListeners();
    const forceUpdate = () => setTick((t) => t + 1);
    subscribers.add(forceUpdate);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isAndroid = /android/.test(ua);
    const isInAppBrowser =
      /telegram|instagram|fbav|fban|messenger|line|micromessenger|snapchat|tiktok|; wv\)/.test(ua);

    setPlatform({ isIOS, isAndroid, isInAppBrowser });
    if (detectStandalone() && !sharedInstalled) {
      sharedInstalled = true;
      forceUpdate();
    }

    return () => {
      subscribers.delete(forceUpdate);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!sharedDeferredPrompt) return false;
    try {
      await sharedDeferredPrompt.prompt();
      const { outcome } = await sharedDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        sharedInstalled = true;
        sharedDeferredPrompt = null;
        notifySubscribers();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: Boolean(sharedDeferredPrompt),
    isInstalled: sharedInstalled,
    isIOS: platform.isIOS,
    isAndroid: platform.isAndroid,
    isInAppBrowser: platform.isInAppBrowser,
    install,
  };
}
