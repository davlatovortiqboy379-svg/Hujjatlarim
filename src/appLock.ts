/*
 * Ixtiyoriy kirish paroli moduli (App Lock).
 * Parol hech qachon ochiq matn ko'rinishida saqlanmaydi:
 * Web Crypto PBKDF2-HMAC-SHA256 (tasodifiy 16 baytli tuz, 210 000 iteratsiya)
 * bilan xeshlanadi va faqat egasining o'ziga ochiq private/appLock hujjatida saqlanadi.
 */

import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export const AUTO_LOCK_OPTIONS = [0, 1, 5, 15, 30] as const;
export type AutoLockMinutes = (typeof AUTO_LOCK_OPTIONS)[number];

export const APP_LOCK_MIN_LENGTH = 4;
export const APP_LOCK_MAX_LENGTH = 64;
const DEFAULT_ITERATIONS = 210_000;
const SALT_BYTE_LENGTH = 16;
const DERIVED_KEY_BITS = 256;
const MAX_FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_SECONDS = 30;
const MAX_LOCKOUT_SECONDS = 300;
const BASE64_REGEX = /^[A-Za-z0-9+/=]+$/;

export interface AppLockConfig {
  uid: string;
  salt: string;
  hash: string;
  iterations: number;
  autoLockMinutes: AutoLockMinutes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function toAutoLockMinutes(val: unknown): AutoLockMinutes {
  const num = Number(val);
  if (AUTO_LOCK_OPTIONS.includes(num as AutoLockMinutes)) {
    return num as AutoLockMinutes;
  }
  return 5;
}

async function derivePasswordHash(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Brauzer xavfsiz shifrlashni qo‘llamaydi.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBuffer = new Uint8Array(salt).buffer;
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    DERIVED_KEY_BITS
  );
  return new Uint8Array(bits);
}

export function isValidAppLockPassword(password: string): boolean {
  return password.length >= APP_LOCK_MIN_LENGTH && password.length <= APP_LOCK_MAX_LENGTH;
}

export async function fetchAppLockConfig(uid: string): Promise<AppLockConfig | null> {
  const path = `users/${uid}/private/appLock`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'appLock'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const salt = typeof data.salt === 'string' ? data.salt : '';
    const hash = typeof data.hash === 'string' ? data.hash : '';
    const iterations = Number(data.iterations);
    if (
      salt.length < 16 ||
      salt.length > 64 ||
      !BASE64_REGEX.test(salt) ||
      hash.length < 32 ||
      hash.length > 128 ||
      !BASE64_REGEX.test(hash) ||
      !Number.isInteger(iterations) ||
      iterations < 100_000 ||
      iterations > 1_000_000
    ) {
      return null;
    }
    return {
      uid,
      salt,
      hash,
      iterations,
      autoLockMinutes: toAutoLockMinutes(data.autoLockMinutes),
    };
  } catch (err) {
    console.warn('Kirish parolini o‘qishda xatolik:', path, err);
    return null;
  }
}

export async function saveAppLockPassword(
  uid: string,
  password: string,
  autoLockMinutes: AutoLockMinutes
): Promise<AppLockConfig> {
  if (!isValidAppLockPassword(password)) {
    throw new Error(
      `Parol ${APP_LOCK_MIN_LENGTH} dan ${APP_LOCK_MAX_LENGTH} tagacha belgidan iborat bo‘lishi kerak.`
    );
  }
  const saltBytes = new Uint8Array(SALT_BYTE_LENGTH);
  crypto.getRandomValues(saltBytes);
  const hashBytes = await derivePasswordHash(password, saltBytes, DEFAULT_ITERATIONS);
  const salt = bytesToBase64(saltBytes);
  const hash = bytesToBase64(hashBytes);
  const safeAutoLock = toAutoLockMinutes(autoLockMinutes);

  const ref = doc(db, 'users', uid, 'private', 'appLock');
  try {
    await setDoc(ref, {
      uid,
      salt,
      hash,
      iterations: DEFAULT_ITERATIONS,
      autoLockMinutes: safeAutoLock,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/appLock`);
  }

  return {
    uid,
    salt,
    hash,
    iterations: DEFAULT_ITERATIONS,
    autoLockMinutes: safeAutoLock,
  };
}

export async function updateAppLockAutoLock(
  uid: string,
  autoLockMinutes: AutoLockMinutes
): Promise<AutoLockMinutes> {
  const safeAutoLock = toAutoLockMinutes(autoLockMinutes);
  const ref = doc(db, 'users', uid, 'private', 'appLock');
  try {
    await updateDoc(ref, {
      autoLockMinutes: safeAutoLock,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/appLock`);
  }
  return safeAutoLock;
}

export async function removeAppLockPassword(uid: string): Promise<void> {
  const ref = doc(db, 'users', uid, 'private', 'appLock');
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/private/appLock`);
  }
}

export async function verifyAppLockPassword(
  password: string,
  config: AppLockConfig
): Promise<boolean> {
  if (!password || password.length > APP_LOCK_MAX_LENGTH) return false;
  try {
    const saltBytes = base64ToBytes(config.salt);
    const expectedHash = base64ToBytes(config.hash);
    const derived = await derivePasswordHash(password, saltBytes, config.iterations);
    return timingSafeEqualBytes(derived, expectedHash);
  } catch {
    return false;
  }
}

/* ---------- Ko'p noto'g'ri urinishlardan himoya (vaqtinchalik bloklash) ---------- */

interface AttemptGuard {
  count: number;
  until: number;
}

function guardKey(uid: string): string {
  return `hujjatlarim_lock_guard_${uid}`;
}

function readGuard(uid: string): AttemptGuard {
  try {
    const raw = window.localStorage.getItem(guardKey(uid));
    if (!raw) return { count: 0, until: 0 };
    const parsed = JSON.parse(raw) as Partial<AttemptGuard>;
    const count = typeof parsed.count === 'number' && parsed.count >= 0 ? Math.floor(parsed.count) : 0;
    const until = typeof parsed.until === 'number' && parsed.until >= 0 ? parsed.until : 0;
    return { count, until };
  } catch {
    return { count: 0, until: 0 };
  }
}

function writeGuard(uid: string, guard: AttemptGuard): void {
  try {
    window.localStorage.setItem(guardKey(uid), JSON.stringify(guard));
  } catch {
    // ignore storage errors
  }
}

export function getLockoutRemainingSec(uid: string): number {
  const guard = readGuard(uid);
  const remainingMs = guard.until - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export function recordFailedUnlock(uid: string): number {
  const prev = readGuard(uid);
  const nextCount = prev.count + 1;
  let until = 0;
  if (nextCount >= MAX_FREE_ATTEMPTS) {
    const step = Math.floor((nextCount - MAX_FREE_ATTEMPTS) / 2);
    const sec = Math.min(MAX_LOCKOUT_SECONDS, BASE_LOCKOUT_SECONDS * 2 ** step);
    until = Date.now() + sec * 1000;
  }
  writeGuard(uid, { count: nextCount, until });
  return until > 0 ? Math.ceil((until - Date.now()) / 1000) : 0;
}

export function clearUnlockFailures(uid: string): void {
  try {
    window.localStorage.removeItem(guardKey(uid));
  } catch {
    // ignore
  }
}
