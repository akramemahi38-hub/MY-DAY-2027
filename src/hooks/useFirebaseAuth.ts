import { useCallback, useEffect, useRef, useState } from 'react';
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
import { TRANSLATIONS, useLanguage, type Language } from '../lib/i18n';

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

function mapFirebaseAuthError(
  err: unknown,
  context: 'email' | 'google' | 'reset' = 'email',
  lang: Language = 'ar'
): string {
  const m = TRANSLATIONS[lang].firebaseAuthErrors;
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return m.invalidCredential;
    case 'auth/email-already-in-use':
      return m.emailInUse;
    case 'auth/weak-password':
      return m.weakPassword;
    case 'auth/invalid-email':
      return m.invalidEmail;
    case 'auth/missing-email':
      return m.missingEmail;
    case 'auth/missing-password':
      return m.missingPassword;
    case 'auth/user-disabled':
      return m.userDisabled;
    case 'auth/account-exists-with-different-credential':
      return m.differentCredential;
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return m.unauthorizedDomain(host);
    }
    case 'auth/too-many-requests':
      return m.tooManyRequests;
    case 'auth/popup-closed-by-user':
      return m.popupClosed;
    case 'auth/cancelled-popup-request':
      return m.popupCancelled;
    case 'auth/popup-blocked':
      return m.popupBlocked;
    case 'auth/operation-not-allowed':
      return context === 'google' ? m.googleNotAllowed : m.emailNotAllowed;
    case 'auth/network-request-failed':
      return m.networkFailed;
    case 'auth/invalid-api-key':
      return m.invalidApiKey;
    default:
      return err instanceof Error ? err.message : m.unexpected;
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
    console.warn('Firestore profile sync skipped:', err instanceof Error ? err.message : String(err));
  }
}

export function useFirebaseAuth() {
  const { lang, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const tRef = useRef(t);
  tRef.current = t;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(Boolean(firebaseInitError || !auth));
  const [redirectError, setRedirectError] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseInitError || !auth) {
      setAuthReady(true);
      return;
    }

    let active = true;

    void getRedirectResult(auth)
      .then((result) => {
        if (!active || !result?.user) return;
        const usedGoogle = result.user.providerData.some((p) => p.providerId === 'google.com');
        void syncUserProfileSafe(result.user, usedGoogle ? 'google.com' : 'password');
      })
      .catch((err) => {
        if (!active) return;
        setRedirectError(mapFirebaseAuthError(err, 'google', langRef.current));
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
      return { ok: false, error: firebaseInitError ?? tRef.current.app.firebaseNotReady };
    }
    setRedirectError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserProfileSafe(cred.user, 'google.com');
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked' && !isInIframe()) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return { ok: true, redirecting: true };
        } catch (redirectErr) {
          return { ok: false, error: mapFirebaseAuthError(redirectErr, 'google', langRef.current) };
        }
      }
      return { ok: false, error: mapFirebaseAuthError(err, 'google', langRef.current) };
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? tRef.current.app.firebaseNotReady };
    }
    setRedirectError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserProfileSafe(cred.user, 'password');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err, 'email', langRef.current) };
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthActionResult> => {
      if (firebaseInitError || !auth) {
        return { ok: false, error: firebaseInitError ?? tRef.current.app.firebaseNotReady };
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
        return { ok: false, error: mapFirebaseAuthError(err, 'email', langRef.current) };
      }
    },
    []
  );

  const resetPassword = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? tRef.current.app.firebaseNotReady };
    }
    setRedirectError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err, 'reset', langRef.current) };
    }
  }, []);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (firebaseInitError || !auth) {
      return { ok: false, error: firebaseInitError ?? tRef.current.app.firebaseNotReady };
    }
    setRedirectError(null);
    try {
      await firebaseSignOut(auth);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : tRef.current.auth.errSignOutFailed };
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
