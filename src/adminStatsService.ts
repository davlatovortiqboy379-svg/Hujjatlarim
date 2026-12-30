/*
 * Faqat ilova egasiga ko'rinadigan anonim statistika moduli.
 * Shaxsiy hujjatlar, rasmlar, nomlar, email yoki taklif kodlari HECH QACHON yozilmaydi.
 * O'qish huquqi server tarafida (firestore.rules: isAppAdmin) faqat
 * davlatovortiqboy379@gmail.com tasdiqlangan akkauntiga berilgan.
 */

import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';

export const OWNER_ADMIN_EMAIL = 'davlatovortiqboy379@gmail.com';

export function isOwnerAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === OWNER_ADMIN_EMAIL
  );
}

export type DailyCounterField =
  | 'activeUsers'
  | 'newUsers'
  | 'installs'
  | 'docsSaved'
  | 'photosSaved'
  | 'studioExports'
  | 'groupsCreated'
  | 'langUz'
  | 'langEn'
  | 'langRu';

export interface DailyStatRow {
  dateKey: string;
  activeUsers: number;
  newUsers: number;
  installs: number;
  docsSaved: number;
  photosSaved: number;
  studioExports: number;
  groupsCreated: number;
  langUz: number;
  langEn: number;
  langRu: number;
}

export interface OwnerStatsSummary {
  totalUsers: number;
  activeToday: number;
  active7d: number;
  installedUsers: number;
  uzUsers: number;
  enUsers: number;
  ruUsers: number;
  today: DailyStatRow;
  totals14d: Omit<DailyStatRow, 'dateKey'>;
  recentDays: DailyStatRow[];
  fetchedAt: string;
}

function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function isStandaloneInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function readLs(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLs(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

/**
 * Bugungi kunlik umumiy hisoblagichni xavfsiz +1 oshiradi.
 * Barcha xatolar jim yutiladi — foydalanuvchi ishiga hech qachon xalaqit bermaydi.
 */
export async function recordDailyCounter(
  user: User | null,
  field: DailyCounterField
): Promise<void> {
  if (!user || !user.emailVerified) return;
  const dateKey = getUtcDateKey();
  try {
    await setDoc(
      doc(db, 'appStatsDaily', dateKey),
      {
        dateKey,
        [field]: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Silent best-effort analytics
  }
}

/**
 * Foydalanuvchi ilovaga kirganda anonim heartbeat va kunlik faollikni bir marta yozadi.
 */
export async function recordUserHeartbeat(
  user: User,
  lang: 'uz' | 'en' | 'ru'
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = user.uid;
  const today = getUtcDateKey();
  const installed = isStandaloneInstalled();

  const seenKey = `hujjatlarim_stat_seen_${uid}`;
  const langKey = `hujjatlarim_stat_lang_${uid}`;
  const installKey = `hujjatlarim_stat_inst_${uid}`;

  const lastSeenDay = readLs(seenKey);
  const lastRecordedLang = readLs(langKey);
  const alreadyRecordedInstall = readLs(installKey) === '1';

  const needsDailyActive = lastSeenDay !== today;
  const needsLangUpdate = lastRecordedLang !== lang;
  const needsInstallUpdate = installed && !alreadyRecordedInstall;

  if (!needsDailyActive && !needsLangUpdate && !needsInstallUpdate) {
    return;
  }

  try {
    const userStatRef = doc(db, 'appStatsUsers', uid);
    const snap = await getDoc(userStatRef);
    const isNewUser = !snap.exists();

    if (isNewUser) {
      await setDoc(userStatRef, {
        uid,
        firstSeenAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
        installed,
        lastLang: lang,
      });
    } else {
      const existingInstalled = snap.data().installed === true;
      await updateDoc(userStatRef, {
        lastSeenAt: serverTimestamp(),
        installed: existingInstalled || installed,
        lastLang: lang,
      });
    }

    const dailyPayload: Record<string, unknown> = {
      dateKey: today,
      updatedAt: serverTimestamp(),
    };
    let shouldWriteDaily = false;

    if (needsDailyActive) {
      dailyPayload.activeUsers = increment(1);
      shouldWriteDaily = true;
    }
    if (isNewUser) {
      dailyPayload.newUsers = increment(1);
      shouldWriteDaily = true;
    }
    if (needsInstallUpdate) {
      dailyPayload.installs = increment(1);
      shouldWriteDaily = true;
    }
    if (needsLangUpdate) {
      const langField: DailyCounterField =
        lang === 'en' ? 'langEn' : lang === 'ru' ? 'langRu' : 'langUz';
      dailyPayload[langField] = increment(1);
      shouldWriteDaily = true;
    }

    if (shouldWriteDaily) {
      await setDoc(doc(db, 'appStatsDaily', today), dailyPayload, { merge: true });
    }

    writeLs(seenKey, today);
    writeLs(langKey, lang);
    if (installed) writeLs(installKey, '1');
  } catch {
    // Silent best-effort analytics
  }
}

/**
 * PWA telefon yoki kompyuterga o'rnatilganda bir marta sanaydi.
 */
export async function recordAppInstalled(user: User | null): Promise<void> {
  if (!user || !user.emailVerified) return;
  const installKey = `hujjatlarim_stat_inst_${user.uid}`;
  if (readLs(installKey) === '1') return;

  try {
    const userStatRef = doc(db, 'appStatsUsers', user.uid);
    const snap = await getDoc(userStatRef);
    if (snap.exists()) {
      const rawLang = snap.data().lastLang;
      await updateDoc(userStatRef, {
        lastSeenAt: serverTimestamp(),
        installed: true,
        lastLang: rawLang === 'en' || rawLang === 'ru' ? rawLang : 'uz',
      });
    }
    await recordDailyCounter(user, 'installs');
    writeLs(installKey, '1');
  } catch {
    // ignore
  }
}

function emptyDayRow(dateKey: string): DailyStatRow {
  return {
    dateKey,
    activeUsers: 0,
    newUsers: 0,
    installs: 0,
    docsSaved: 0,
    photosSaved: 0,
    studioExports: 0,
    groupsCreated: 0,
    langUz: 0,
    langEn: 0,
    langRu: 0,
  };
}

function toInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

/**
 * Faqat ilova egasi uchun jami va kunlik statistikani o'qib keladi.
 * Server tarafida firestore.rules (isAppAdmin) barcha boshqa akkauntlarni rad etadi.
 */
export async function fetchOwnerStatistics(): Promise<OwnerStatsSummary> {
  const now = new Date();
  const todayKey = getUtcDateKey(now);
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  );
  const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

  const usersCol = collection(db, 'appStatsUsers');
  const [
    totalSnap,
    activeTodaySnap,
    active7dSnap,
    installedSnap,
    uzSnap,
    enSnap,
    ruSnap,
    dailySnap,
  ] = await Promise.all([
    getCountFromServer(usersCol),
    getCountFromServer(
      query(usersCol, where('lastSeenAt', '>=', Timestamp.fromDate(startOfToday)))
    ),
    getCountFromServer(
      query(usersCol, where('lastSeenAt', '>=', Timestamp.fromDate(sevenDaysAgo)))
    ),
    getCountFromServer(query(usersCol, where('installed', '==', true))),
    getCountFromServer(query(usersCol, where('lastLang', '==', 'uz'))),
    getCountFromServer(query(usersCol, where('lastLang', '==', 'en'))),
    getCountFromServer(query(usersCol, where('lastLang', '==', 'ru'))),
    getDocs(query(collection(db, 'appStatsDaily'), orderBy('dateKey', 'desc'), limit(14))),
  ]);

  const byKey = new Map<string, DailyStatRow>();
  dailySnap.forEach((docSnap) => {
    const d = docSnap.data();
    const key = typeof d.dateKey === 'string' ? d.dateKey : docSnap.id;
    byKey.set(key, {
      dateKey: key,
      activeUsers: toInt(d.activeUsers),
      newUsers: toInt(d.newUsers),
      installs: toInt(d.installs),
      docsSaved: toInt(d.docsSaved),
      photosSaved: toInt(d.photosSaved),
      studioExports: toInt(d.studioExports),
      groupsCreated: toInt(d.groupsCreated),
      langUz: toInt(d.langUz),
      langEn: toInt(d.langEn),
      langRu: toInt(d.langRu),
    });
  });

  // Oxirgi 14 kunlik to'liq jadval (bo'sh kunlar 0 bilan to'ldiriladi)
  const recentDays: DailyStatRow[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(startOfToday.getTime() - i * 24 * 60 * 60 * 1000);
    const key = getUtcDateKey(d);
    recentDays.push(byKey.get(key) ?? emptyDayRow(key));
  }

  const totals14d = recentDays.reduce(
    (acc, row) => ({
      activeUsers: acc.activeUsers + row.activeUsers,
      newUsers: acc.newUsers + row.newUsers,
      installs: acc.installs + row.installs,
      docsSaved: acc.docsSaved + row.docsSaved,
      photosSaved: acc.photosSaved + row.photosSaved,
      studioExports: acc.studioExports + row.studioExports,
      groupsCreated: acc.groupsCreated + row.groupsCreated,
      langUz: acc.langUz + row.langUz,
      langEn: acc.langEn + row.langEn,
      langRu: acc.langRu + row.langRu,
    }),
    {
      activeUsers: 0,
      newUsers: 0,
      installs: 0,
      docsSaved: 0,
      photosSaved: 0,
      studioExports: 0,
      groupsCreated: 0,
      langUz: 0,
      langEn: 0,
      langRu: 0,
    }
  );

  return {
    totalUsers: totalSnap.data().count,
    activeToday: activeTodaySnap.data().count,
    active7d: active7dSnap.data().count,
    installedUsers: installedSnap.data().count,
    uzUsers: uzSnap.data().count,
    enUsers: enSnap.data().count,
    ruUsers: ruSnap.data().count,
    today: byKey.get(todayKey) ?? emptyDayRow(todayKey),
    totals14d,
    recentDays,
    fetchedAt: new Date().toISOString(),
  };
}
