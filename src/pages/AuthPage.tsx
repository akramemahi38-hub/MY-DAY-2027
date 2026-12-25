import React, { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AuthActionResult } from '../hooks/useFirebaseAuth';

interface AuthPageProps {
  user: User | null;
  authReady: boolean;
  externalError?: string | null;
  onClearExternalError?: () => void;
  onBackHome: () => void;
  onSignInGoogle: () => Promise<AuthActionResult>;
  onSignInEmail: (email: string, password: string) => Promise<AuthActionResult>;
  onSignUpEmail: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  onResetPassword: (email: string) => Promise<AuthActionResult>;
  onSignOut: () => Promise<AuthActionResult>;
}

type AuthMode = 'login' | 'signup' | 'reset';

export const AuthPage: React.FC<AuthPageProps> = ({
  user,
  authReady,
  externalError,
  onClearExternalError,
  onBackHome,
  onSignInGoogle,
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onSignOut,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeError = error ?? externalError ?? null;

  const clearFeedback = () => {
    setError(null);
    setNotice(null);
    onClearExternalError?.();
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    clearFeedback();
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleGoogle = async () => {
    clearFeedback();
    setGoogleSubmitting(true);
    try {
      const res = await onSignInGoogle();
      if (!res.ok) {
        setError(res.error ?? 'تعذر تسجيل الدخول عبر Google.');
      } else if (!res.redirecting) {
        onBackHome();
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    clearFeedback();

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('يرجى إدخال البريد الإلكتروني.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        const res = await onResetPassword(cleanEmail);
        if (!res.ok) setError(res.error ?? 'تعذر إرسال رابط استعادة كلمة المرور.');
        else setNotice('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('يرجى إدخال اسمك.');
        return;
      }
      if (password.length < 6) {
        setError('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await onSignUpEmail(displayName, cleanEmail, password);
        if (!res.ok) {
          setError(res.error ?? 'تعذر إنشاء الحساب.');
        } else {
          setDisplayName('');
          setEmail('');
          setPassword('');
          setConfirmPassword('');
          onBackHome();
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('يرجى إدخال كلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSignInEmail(cleanEmail, password);
      if (!res.ok) {
        setError(res.error ?? 'تعذر تسجيل الدخول.');
      } else {
        setPassword('');
        onBackHome();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-[calc(100dvh-5rem)] items-center justify-center px-6">
        <Loader2 className="h-6 w-6 animate-spin text-red-500" />
      </div>
    );
  }

  const providerLabel = user?.providerData?.some((p) => p.providerId === 'google.com')
    ? 'حساب Google'
    : 'البريد الإلكتروني وكلمة المرور';

  return (
    <section className="relative flex min-h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:min-h-dvh">
      <div className="relative w-full max-w-md">
        {user && (
          <button
            type="button"
            onClick={onBackHome}
            className="mb-5 inline-flex min-h-[40px] items-center gap-2 text-sm text-zinc-300 transition-colors hover:text-white"
          >
            <ArrowRight className="h-4 w-4" />
            العودة إلى الرئيسية
          </button>
        )}

        <div className="rounded-2xl border border-white/[0.1] bg-[#0d0d11]/82 p-5 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.68)] sm:p-8">
          <div className="text-center">
            <p
              dir="ltr"
              className="font-display text-2xl font-light tracking-[0.22em] text-[#f5f5f4]"
            >
              My <span className="font-medium text-red-600">Day</span>
            </p>
            <h1 className="mt-4 text-xl font-semibold text-white">
              {user
                ? 'حسابك مسجل حالياً'
                : mode === 'login'
                ? 'تسجيل الدخول'
                : mode === 'signup'
                ? 'إنشاء حساب جديد'
                : 'استعادة كلمة المرور'}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              {user
                ? `متصل عبر ${providerLabel}`
                : mode === 'login'
                ? 'ادخل ببريدك الإلكتروني وكلمة المرور.'
                : mode === 'signup'
                ? 'أنشئ حسابك الشخصي للبدء.'
                : 'أدخل بريدك الإلكتروني لإرسال رابط إعادة التعيين.'}
            </p>
          </div>

          {user ? (
            <div className="mt-7 space-y-5">
              <div className="flex items-center gap-3.5 rounded-xl border border-white/[0.08] bg-[#141418]/90 p-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'صورة الحساب'}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-full border border-white/[0.12] object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-600/20 text-base font-semibold text-red-400">
                    {(user.displayName || user.email || 'M').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  {user.displayName && (
                    <p className="truncate text-sm font-semibold text-white">{user.displayName}</p>
                  )}
                  <p className="truncate text-xs text-zinc-400" dir="ltr">
                    {user.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onSignOut()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-red-900/60 bg-[#1a0b0d]/90 px-4 text-sm font-medium text-red-200 transition-colors hover:bg-red-950/70"
              >
                <LogOut className="h-4 w-4" />
                تسجيل الخروج
              </button>
            </div>
          ) : (
            <div className="mt-7 space-y-5">
              {/* Mode Toggle */}
              {mode !== 'reset' && (
                <div className="flex rounded-lg border border-white/[0.08] bg-[#080809]/80 p-1">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`min-h-[40px] flex-1 rounded-md text-sm font-medium transition-colors ${
                      mode === 'login' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`min-h-[40px] flex-1 rounded-md text-sm font-medium transition-colors ${
                      mode === 'signup' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    إنشاء حساب
                  </button>
                </div>
              )}

              {/* Primary Email / Password Form — NEVER redirects to Google */}
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="fb-name" className="mb-1.5 block text-sm text-zinc-300">
                      الاسم
                    </label>
                    <input
                      id="fb-name"
                      type="text"
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={120}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="اسمك الكامل"
                      className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#080809]/90 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="fb-email" className="mb-1.5 block text-sm text-zinc-300">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="fb-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#080809]/90 px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="fb-password" className="text-sm text-zinc-300">
                        كلمة المرور
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs text-zinc-400 transition-colors hover:text-red-400"
                        >
                          نسيت كلمة المرور؟
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="fb-password"
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        required
                        minLength={6}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#080809]/90 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-zinc-400 transition-colors hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label htmlFor="fb-confirm" className="mb-1.5 block text-sm text-zinc-300">
                      تأكيد كلمة المرور
                    </label>
                    <div className="relative">
                      <input
                        id="fb-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        name="confirm-password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        dir="ltr"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#080809]/90 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-zinc-400 transition-colors hover:text-white"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {activeError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-900/60 bg-[#1a0b0d]/90 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <span>{activeError}</span>
                  </div>
                )}

                {notice && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-white/[0.12] bg-zinc-900/90 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    <span>{notice}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || googleSubmitting}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === 'login'
                    ? submitting
                      ? 'جاري تسجيل الدخول...'
                      : 'تسجيل الدخول'
                    : mode === 'signup'
                    ? submitting
                      ? 'جاري إنشاء الحساب...'
                      : 'إنشاء الحساب'
                    : submitting
                    ? 'جاري الإرسال...'
                    : 'إرسال رابط الاستعادة'}
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="w-full py-1 text-center text-xs text-zinc-400 hover:text-white"
                  >
                    العودة لتسجيل الدخول
                  </button>
                )}
              </form>

              {/* Separate Google Sign-In Option (explicitly below Email/Password) */}
              {mode !== 'reset' && (
                <>
                  <div className="flex items-center gap-3 text-xs text-zinc-500">
                    <span className="h-px flex-1 bg-white/[0.08]" />
                    <span>أو</span>
                    <span className="h-px flex-1 bg-white/[0.08]" />
                  </div>

                  <button
                    type="button"
                    disabled={googleSubmitting || submitting}
                    onClick={() => void handleGoogle()}
                    className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-lg border border-white/[0.1] bg-[#16161b]/85 px-4 text-sm font-medium text-zinc-100 transition-colors hover:border-white/[0.22] hover:bg-[#1e1e24] disabled:opacity-60"
                  >
                    {googleSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                        />
                        <path
                          fill="#34A853"
                          d="M3.3 7.3l3.2 2.4C7.4 7.7 9.5 6.1 12 6.1c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.2 14.7 2.2 12 2.2 8.2 2.2 4.9 4.3 3.3 7.3z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.4 8.8 5.4z"
                        />
                        <path
                          fill="#4285F4"
                          d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.1 2.4-2.1 3.1l3 2.4c1.8-1.6 3-4.1 3-7.8z"
                        />
                      </svg>
                    )}
                    <span>{googleSubmitting ? 'جاري فتح Google...' : 'المتابعة بحساب Google'}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
