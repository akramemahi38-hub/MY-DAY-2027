import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AuthActionResult } from '../hooks/useFirebaseAuth';
import { useLanguage } from '../lib/i18n';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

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
  const { isRtl, t } = useLanguage();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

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
        setError(res.error ?? t.auth.errGoogleFailed);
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
      setError(t.auth.errEnterEmail);
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        const res = await onResetPassword(cleanEmail);
        if (!res.ok) setError(res.error ?? t.auth.errResetFailed);
        else setNotice(t.auth.noticeResetSent);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError(t.auth.errEnterName);
        return;
      }
      if (password.length < 6) {
        setError(t.auth.errWeakPassword);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.auth.errPasswordMismatch);
        return;
      }
      setSubmitting(true);
      try {
        const res = await onSignUpEmail(displayName, cleanEmail, password);
        if (!res.ok) {
          setError(res.error ?? t.auth.errSignupFailed);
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
      setError(t.auth.errEnterPassword);
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSignInEmail(cleanEmail, password);
      if (!res.ok) {
        setError(res.error ?? t.auth.errLoginFailed);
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
    ? t.auth.providerGoogle
    : t.auth.providerEmail;

  return (
    <section className="relative flex min-h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:min-h-dvh">
      <div className="relative w-full max-w-md">
        <div className={`mb-5 flex items-center gap-3 ${user ? 'justify-between' : 'justify-end'}`}>
          {user && (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex min-h-[40px] items-center gap-2 text-sm text-zinc-200 transition-colors hover:text-white"
            >
              <BackArrow className="h-4 w-4" />
              {t.auth.backHome}
            </button>
          )}
          <LanguageSwitcher />
        </div>

        <div className="rounded-2xl border border-white/[0.12] bg-[#18181f]/86 p-5 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.52)] sm:p-8">
          <div className="text-center">
            <p
              dir="ltr"
              className="font-display text-2xl font-light tracking-[0.22em] text-[#f5f5f4]"
            >
              My <span className="font-medium text-red-600">Day</span>
            </p>
            <h1 className="mt-4 text-xl font-semibold text-white">
              {user
                ? t.auth.signedInTitle
                : mode === 'login'
                ? t.auth.loginTitle
                : mode === 'signup'
                ? t.auth.signupTitle
                : t.auth.resetTitle}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-300">
              {user
                ? t.auth.connectedVia(providerLabel)
                : mode === 'login'
                ? t.auth.loginSubtitle
                : mode === 'signup'
                ? t.auth.signupSubtitle
                : t.auth.resetSubtitle}
            </p>
          </div>

          {user ? (
            <div className="mt-7 space-y-5">
              <div className="flex items-center gap-3.5 rounded-xl border border-white/[0.1] bg-[#1e1e26]/90 p-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? t.auth.profileAlt}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-full border border-white/[0.14] object-cover"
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
                  <p className="truncate text-xs text-zinc-300" dir="ltr">
                    {user.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onSignOut()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-red-900/60 bg-[#241316]/90 px-4 text-sm font-medium text-red-200 transition-colors hover:bg-red-950/70"
              >
                <LogOut className="h-4 w-4" />
                {t.nav.signOut}
              </button>
            </div>
          ) : (
            <div className="mt-7 space-y-5">
              {/* Mode Toggle */}
              {mode !== 'reset' && (
                <div className="flex rounded-lg border border-white/[0.1] bg-[#121217]/85 p-1">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`min-h-[40px] flex-1 rounded-md text-sm font-medium transition-colors ${
                      mode === 'login' ? 'bg-red-600 text-white' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {t.auth.loginTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`min-h-[40px] flex-1 rounded-md text-sm font-medium transition-colors ${
                      mode === 'signup' ? 'bg-red-600 text-white' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {t.auth.signupTab}
                  </button>
                </div>
              )}

              {/* Primary Email / Password Form — NEVER redirects to Google */}
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="fb-name" className="mb-1.5 block text-sm text-zinc-200">
                      {t.auth.nameLabel}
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
                      placeholder={t.auth.namePlaceholder}
                      className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#121217]/90 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="fb-email" className="mb-1.5 block text-sm text-zinc-200">
                    {t.auth.emailLabel}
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
                    className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#121217]/90 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="fb-password" className="text-sm text-zinc-200">
                        {t.auth.passwordLabel}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs text-zinc-300 transition-colors hover:text-red-400"
                        >
                          {t.auth.forgotPassword}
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
                        className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#121217]/90 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-zinc-400 transition-colors hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label htmlFor="fb-confirm" className="mb-1.5 block text-sm text-zinc-200">
                      {t.auth.confirmPasswordLabel}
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
                        className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#121217]/90 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? t.auth.hideConfirmPassword : t.auth.showConfirmPassword}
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
                    className="flex items-start gap-2 rounded-lg border border-red-900/60 bg-[#241316]/90 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <span>{activeError}</span>
                  </div>
                )}

                {notice && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-white/[0.14] bg-zinc-800/90 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-100"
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
                      ? t.auth.loggingIn
                      : t.auth.submitLogin
                    : mode === 'signup'
                    ? submitting
                      ? t.auth.creatingAccount
                      : t.auth.submitSignup
                    : submitting
                    ? t.auth.sending
                    : t.auth.submitReset}
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="w-full py-1 text-center text-xs text-zinc-300 hover:text-white"
                  >
                    {t.auth.backToLogin}
                  </button>
                )}
              </form>

              {/* Separate Google Sign-In Option (explicitly below Email/Password) */}
              {mode !== 'reset' && (
                <>
                  <div className="flex items-center gap-3 text-xs text-zinc-400">
                    <span className="h-px flex-1 bg-white/[0.1]" />
                    <span>{t.auth.or}</span>
                    <span className="h-px flex-1 bg-white/[0.1]" />
                  </div>

                  <button
                    type="button"
                    disabled={googleSubmitting || submitting}
                    onClick={() => void handleGoogle()}
                    className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-lg border border-white/[0.12] bg-[#202028]/90 px-4 text-sm font-medium text-zinc-100 transition-colors hover:border-white/[0.24] hover:bg-[#282832] disabled:opacity-60"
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
                    <span>{googleSubmitting ? t.auth.openingGoogle : t.auth.continueWithGoogle}</span>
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
