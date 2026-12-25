import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, firebaseInitError, googleProvider } from '../lib/firebase';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  redirecting?: boolean;
}

const MAX_DISPLAY_NAME = 120;
const MAX_EMAIL = 254;
const MAX_PHOTO_URL = 1000;

function isInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function mapFirebaseAuthError(err: unknown, context: 'email' | 'google' | 'reset' = 'email'): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل. حاول تسجيل الدخول بدلاً من إنشاء حساب جديد.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة. يجب أن تحتوي على 6 أحرف على الأقل.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/missing-email':
      return 'يرجى إدخال البريد الإلكتروني.';
    case 'auth/missing-password':
      return 'يرجى إدخال كلمة المرور.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب. تواصل مع الدعم أو استخدم حساباً آخر.';
    case 'auth/account-exists-with-different-credential':
      return 'هذا البريد مسجل بالفعل بطريقة دخول أخرى. جرّب تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'هذا النطاق';
      return `النطاق (${host}) غير مضاف ضمن النطاقات المصرح بها في Firebase. أضفه من: Firebase Console > Authentication > Settings > Authorized domains.`;
    }
    case 'auth/too-many-requests':
      return 'محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول بحساب Google قبل إتمام العملية.';
    case 'auth/cancelled-popup-request':
      return 'تم إلغاء طلب تسجيل الدخول السابق. حاول مرة أخرى.';
    case 'auth/popup-blocked':
      return 'قام المتصفح بحجب نافذة Google المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع أو استخدم البريد الإلكتروني وكلمة المرور.';
    case 'auth/operation-not-allowed':
      return context === 'google'
        ? 'تسجيل الدخول بحساب Google غير مفعّل في لوحة Firebase. فعّله من: Authentication > Sign-in method > Google.'
        : 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور غير مفعّل في لوحة Firebase. فعّله من: Authentication > Sign-in method > Email/Password.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بخدمة المصادقة. تحقق من اتصال الإنترنت ثم أعد المحاولة.';
    case 'auth/invalid-api-key':
      return 'مفتاح إعداد Firebase غير صالح. تحقق من ملف firebase-applet-config.json.';
    default:
      return err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء المصادقة.';
  }
}

async function syncUserProfileSafe(
  user: User,
  provider: 'google.com' | 'password',
  explicitName?: string
): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', user.uid);
  const email = (user.email ?? '').slice(0, MAX_EMAIL);
  const displayName = (explicitName ?? user.displayName ?? email.split('@')[0] ?? '')
    .trim()
    .slice(0, MAX_DISPLAY_NAME);
  const photoURL = user.photoURL ? user.photoURL.slice(0, MAX_PHOTO_URL) : null;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        photoURL,
        provider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email,
        displayName: displayName || (snap.data().displayName as string) || '',
        photoURL,
        provider,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    // Do not block a successful Firebase Authentication login if Firestore profile sync encounters a transient error
    console.warn('Firestore profile sync skipped:', err instanceof Error ? err.message : String(err));
  }
}

export function useFirebaseAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(Boolean(firebaseInitError || !auth));
  const [redirectError, setRedirectError] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseInitError || !auth) {
      setAuthReady(true);
      return;
    }

    let active = true;

    // Recover any Google signInWithRedirect result or error when returning to the app
    void getRedirectResult(auth)
      .then((result) => {
        if (!active || !result?.user) return;
        const usedGoogle = result.user.providerData.some((p) => p.providerId === 'google.com');
        void syncUserProfileSafe(result.user, usedGoogle ? 'google.com' : 'password');
      })
      .catch((err) => {
        if (!active) return;
        setRedirectError(mapFirebaseAuthError(err, 'google'));
      });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const clearRedirectError = useCallback(() => {
    setRedirectError(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? 'Firebase غير مهيأ.' };
    }
    setRedirectError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserProfileSafe(cred.user, 'google.com');
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      // On standalone hosts (like GitHub Pages), fall back to redirect when a popup is blocked
      if (code === 'auth/popup-blocked' && !isInIframe()) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return { ok: true, redirecting: true };
        } catch (redirectErr) {
          return { ok: false, error: mapFirebaseAuthError(redirectErr, 'google') };
        }
      }
      return { ok: false, error: mapFirebaseAuthError(err, 'google') };
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? 'Firebase غير مهيأ.' };
    }
    setRedirectError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserProfileSafe(cred.user, 'password');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err, 'email') };
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthActionResult> => {
      if (firebaseInitError || !auth) {
        return { ok: false, error: firebaseInitError ?? 'Firebase غير مهيأ.' };
      }
      setRedirectError(null);
      try {
        const cleanName = name.trim().slice(0, MAX_DISPLAY_NAME);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (cleanName) {
          try {
            await updateProfile(cred.user, { displayName: cleanName });
          } catch {
            // Profile display name update is non-critical
          }
        }
        await syncUserProfileSafe(cred.user, 'password', cleanName);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapFirebaseAuthError(err, 'email') };
      }
    },
    []
  );

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? 'Firebase غير مهيأ.' };
    }
    setRedirectError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err, 'reset') };
    }
  }, []);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? 'Firebase غير مهيأ.' };
    }
    setRedirectError(null);
    try {
      await firebaseSignOut(auth);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'تعذر تسجيل الخروج.' };
    }
  }, []);

  return {
    user,
    authReady,
    redirectError,
    clearRedirectError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    signOut,
  };
}
