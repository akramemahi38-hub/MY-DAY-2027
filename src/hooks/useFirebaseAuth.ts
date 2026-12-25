import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsEmailProviderSetup?: boolean;
}

const MAX_DISPLAY_NAME = 120;
const MAX_EMAIL = 254;
const MAX_PHOTO_URL = 1000;

function mapFirebaseAuthError(err: unknown): { message: string; needsEmailProviderSetup?: boolean } {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' };
    case 'auth/email-already-in-use':
      return { message: 'هذا البريد الإلكتروني مسجل بالفعل. حاول تسجيل الدخول.' };
    case 'auth/weak-password':
      return { message: 'كلمة المرور ضعيفة. يجب أن تحتوي على 6 أحرف على الأقل.' };
    case 'auth/invalid-email':
      return { message: 'صيغة البريد الإلكتروني غير صحيحة.' };
    case 'auth/too-many-requests':
      return { message: 'محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.' };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return { message: 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.' };
    case 'auth/popup-blocked':
      return { message: 'قام المتصفح بحجب نافذة Google. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.' };
    case 'auth/operation-not-allowed':
      return {
        message: 'طريقة الدخول بالبريد وكلمة المرور غير مفعّلة في لوحة Firebase بعد. فعّلها من Authentication > Sign-in method > Email/Password.',
        needsEmailProviderSetup: true,
      };
    case 'auth/network-request-failed':
      return { message: 'تعذر الاتصال بخدمة المصادقة. تحقق من اتصال الإنترنت.' };
    default:
      return { message: err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء المصادقة.' };
  }
}

async function syncUserProfile(user: User, provider: 'google.com' | 'password', explicitName?: string): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  const email = (user.email ?? '').slice(0, MAX_EMAIL);
  const displayName = (explicitName ?? user.displayName ?? email.split('@')[0] ?? '').trim().slice(0, MAX_DISPLAY_NAME);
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
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function useFirebaseAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserProfile(cred.user, 'google.com');
      return { ok: true };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, error: mapped.message, needsEmailProviderSetup: mapped.needsEmailProviderSetup };
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserProfile(cred.user, 'password');
      return { ok: true };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, error: mapped.message, needsEmailProviderSetup: mapped.needsEmailProviderSetup };
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthActionResult> => {
      try {
        const cleanName = name.trim().slice(0, MAX_DISPLAY_NAME);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        await syncUserProfile(cred.user, 'password', cleanName);
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, error: mapped.message, needsEmailProviderSetup: mapped.needsEmailProviderSetup };
      }
    },
    []
  );

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, error: mapped.message };
    }
  }, []);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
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
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    signOut,
  };
}
