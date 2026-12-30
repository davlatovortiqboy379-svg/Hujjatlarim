/*
 * Bepul va maxfiylikni saqlaydigan Firebase Analytics (GA4) moduli.
 * Faqat umumiy ilova statistikasini yuboradi (o'rnatishlar, kirishlar, til,
 * bo'limlar, surat studiyasi). Hech qachon hujjat nomi, matni, rasmi, email
 * yoki taklif kodi kabi shaxsiy ma'lumotlar yuborilmaydi!
 *
 * measurementId bo'sh bo'lsa ham ilova xatosiz ishlaydi; Firebase Console'dan
 * Google Analytics yoqilib, measurementId (G-XXXXXXXXXX) qo'yilishi bilan
 * barcha statistika avtomatik ko'rina boshlaydi.
 */

import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import { app } from './firebase';
import firebaseConfig from '../firebase-applet-config.json';

let analyticsPromise: Promise<Analytics | null> | null = null;

function hasMeasurementId(): boolean {
  const id = (firebaseConfig as { measurementId?: unknown }).measurementId;
  return typeof id === 'string' && /^G-[A-Z0-9]+$/i.test(id.trim());
}

export function isAnalyticsConfigured(): boolean {
  return hasMeasurementId();
}

function getAnalyticsInstance(): Promise<Analytics | null> {
  if (!hasMeasurementId()) {
    return Promise.resolve(null);
  }
  if (!analyticsPromise) {
    analyticsPromise = (async () => {
      try {
        const supported = await isSupported();
        if (!supported) return null;
        return getAnalytics(app);
      } catch {
        return null;
      }
    })();
  }
  return analyticsPromise;
}

export type AnalyticsEventParams = Record<string, string | number | boolean>;

export function trackEvent(eventName: string, params?: AnalyticsEventParams): void {
  if (!hasMeasurementId()) return;
  void getAnalyticsInstance()
    .then((analytics) => {
      if (!analytics) return;
      logEvent(analytics, eventName, params);
    })
    .catch(() => {
      // Analytics xatolari ilova ishiga hech qachon ta'sir qilmaydi
    });
}

// Ilova ochilganda bitta marta ishga tushirish
export function initAnalytics(): void {
  if (!hasMeasurementId()) return;
  void getAnalyticsInstance();
}
