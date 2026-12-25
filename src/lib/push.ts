import { deleteToken, getMessaging, getToken, isSupported as isFcmSupported } from 'firebase/messaging';
import { getApp } from 'firebase/app';
import { TRANSLATIONS, type Language } from './i18n';

const FIREBASE_VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() ?? '';

export function isVapidConfigured(): boolean {
  return FIREBASE_VAPID_KEY.length > 0;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch {
    return null;
  }
}

export async function subscribeToFcm(lang: Language = 'ar'): Promise<{ token: string | null; error: string | null }> {
  const msgs = TRANSLATIONS[lang].pushErrors;
  if (!isPushSupported()) {
    return { token: null, error: msgs.notSupported };
  }

  const supported = await isFcmSupported().catch(() => false);
  if (!supported) {
    return { token: null, error: msgs.fcmNotSupported };
  }

  if (!isVapidConfigured()) {
    return {
      token: null,
      error: msgs.vapidMissing,
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { token: null, error: msgs.permissionDenied };
  }

  const registration = (await navigator.serviceWorker.getRegistration('./')) ?? (await registerServiceWorker());
  if (!registration) {
    return { token: null, error: msgs.swFailed };
  }

  try {
    const messaging = getMessaging(getApp());
    const token = await getToken(messaging, {
      vapidKey: FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    if (!token) {
      return { token: null, error: msgs.noToken };
    }
    return { token, error: null };
  } catch (err) {
    return {
      token: null,
      error: err instanceof Error ? err.message : msgs.failed,
    };
  }
}

export async function unsubscribeFromFcm(): Promise<boolean> {
  const supported = await isFcmSupported().catch(() => false);
  if (!supported) return false;
  try {
    const messaging = getMessaging(getApp());
    return await deleteToken(messaging);
  } catch {
    return false;
  }
}

/** Deterministic Firestore-safe document ID derived from an FCM token string */
export function tokenDocId(token: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < token.length; i++) {
    const ch = token.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `tok_${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`;
}
