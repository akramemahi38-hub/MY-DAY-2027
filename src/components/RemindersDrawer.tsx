import React, { useEffect, useState } from 'react';
import { Bell, BellOff, X, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import {
  getNotificationPermission,
  isPushSupported,
  isVapidConfigured,
  subscribeToFcm,
  unsubscribeFromFcm,
} from '../lib/push';
import { getDeviceTimezone } from '../lib/dates';
import { useLanguage } from '../lib/i18n';
import type { NotificationPreferences } from '../types/database';

interface RemindersDrawerProps {
  open: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  prefs: NotificationPreferences | null;
  savedTokens: string[];
  onSavePrefs: (patch: {
    daily_reminder_enabled: boolean;
    daily_reminder_time: string;
    timezone: string;
  }) => Promise<ActionResult>;
  onSaveToken: (token: string) => Promise<ActionResult>;
  onRemoveToken: (token: string) => Promise<ActionResult>;
}

export const RemindersDrawer: React.FC<RemindersDrawerProps> = ({
  open,
  onClose,
  isAuthenticated,
  prefs,
  savedTokens,
  onSavePrefs,
  onSaveToken,
  onRemoveToken,
}) => {
  const { lang, t } = useLanguage();
  const [dailyEnabled, setDailyEnabled] = useState(prefs?.daily_reminder_enabled ?? false);
  const [dailyTime, setDailyTime] = useState((prefs?.daily_reminder_time ?? '20:00').slice(0, 5));
  const [timezone, setTimezone] = useState(prefs?.timezone ?? getDeviceTimezone());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [currentToken, setCurrentToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setDailyEnabled(prefs?.daily_reminder_enabled ?? false);
    setDailyTime((prefs?.daily_reminder_time ?? '20:00').slice(0, 5));
    setTimezone(prefs?.timezone ?? getDeviceTimezone());
    setPermission(getNotificationPermission());
    setFeedback(null);
  }, [open, prefs]);

  if (!open) return null;

  const pushSupported = isPushSupported();
  const vapidReady = isVapidConfigured();
  const hasRegisteredDevice = savedTokens.length > 0;

  const handleEnableFcm = async () => {
    setFeedback(null);
    if (!isAuthenticated) {
      setFeedback({ type: 'err', text: t.reminders.errSignInFirst });
      return;
    }
    setBusy(true);
    try {
      const { token, error } = await subscribeToFcm(lang);
      setPermission(getNotificationPermission());
      if (error || !token) {
        setFeedback({ type: 'err', text: error ?? t.reminders.errEnableFailed });
        return;
      }
      const res = await onSaveToken(token);
      if (res.ok) {
        setCurrentToken(token);
        setFeedback({
          type: 'ok',
          text: t.reminders.noticeTokenSaved,
        });
      } else {
        setFeedback({ type: 'err', text: res.error ?? t.reminders.errTokenSaveFailed });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDisableFcm = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      await unsubscribeFromFcm();
      const target = currentToken ?? savedTokens[0];
      if (target) {
        await onRemoveToken(target);
      }
      setCurrentToken(null);
      setFeedback({ type: 'ok', text: t.reminders.noticeUnsubscribed });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await onSavePrefs({
        daily_reminder_enabled: dailyEnabled,
        daily_reminder_time: dailyTime,
        timezone,
      });
      if (res.ok) {
        setFeedback({ type: 'ok', text: t.reminders.noticePrefsSaved });
      } else {
        setFeedback({ type: 'err', text: res.error ?? t.reminders.errPrefsSaveFailed });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-s border-white/[0.11] bg-[#18181f]/94 backdrop-blur-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.09] px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-red-500" />
            <h2 className="text-base font-semibold text-[#f5f5f4]">{t.reminders.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <section className="space-y-3 border-b border-white/[0.08] pb-6">
            <h3 className="text-sm font-semibold text-zinc-100">{t.reminders.fcmTitle}</h3>
            <p className="text-xs leading-relaxed text-zinc-300">{t.reminders.fcmDesc}</p>

            <div className="space-y-1.5 pt-1 text-xs text-zinc-400">
              <div className="flex items-center justify-between">
                <span>{t.reminders.browserSupport}</span>
                <span className="text-zinc-200">{pushSupported ? t.reminders.supported : t.reminders.unsupported}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t.reminders.browserPermission}</span>
                <span className="text-zinc-200">
                  {permission === 'granted'
                    ? t.reminders.permGranted
                    : permission === 'denied'
                    ? t.reminders.permDenied
                    : permission === 'unsupported'
                    ? t.reminders.permUnsupported
                    : t.reminders.permDefault}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t.reminders.vapidKey}</span>
                <span className={vapidReady ? 'text-zinc-200' : 'text-red-400'}>
                  {vapidReady ? t.reminders.configured : t.reminders.notConfigured}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t.reminders.registeredDevices}</span>
                <span className="font-mono tabular-nums text-zinc-200">{savedTokens.length}</span>
              </div>
            </div>

            <div className="pt-2">
              {hasRegisteredDevice ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDisableFcm}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-white/[0.12] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 disabled:opacity-50"
                >
                  <BellOff className="h-4 w-4" />
                  {t.reminders.disableFcm}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !pushSupported}
                  onClick={handleEnableFcm}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                >
                  <Bell className="h-4 w-4" />
                  {t.reminders.enableFcm}
                </button>
              )}
            </div>
          </section>

          <form onSubmit={handleSaveDaily} className="space-y-4 border-b border-white/[0.08] pb-6">
            <h3 className="text-sm font-semibold text-zinc-100">{t.reminders.dailySectionTitle}</h3>
            <p className="text-xs leading-relaxed text-zinc-300">{t.reminders.dailySectionDesc}</p>

            <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
              <span className="text-sm text-zinc-200">{t.reminders.enableDailyToggle}</span>
              <input
                type="checkbox"
                checked={dailyEnabled}
                onChange={(e) => setDailyEnabled(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="daily-reminder-time" className="mb-1 block text-xs text-zinc-300">
                  {t.reminders.reminderTime}
                </label>
                <input
                  id="daily-reminder-time"
                  type="time"
                  dir="ltr"
                  value={dailyTime}
                  onChange={(e) => setDailyTime(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 py-2 text-sm text-white font-mono tabular-nums focus:border-red-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="daily-reminder-tz" className="mb-1 block text-xs text-zinc-300">
                  {t.reminders.timezone}
                </label>
                <input
                  id="daily-reminder-tz"
                  type="text"
                  dir="ltr"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 py-2 text-sm text-white font-mono focus:border-red-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] w-full rounded-lg border border-white/[0.14] bg-[#202028] px-4 py-2 text-sm font-medium text-white transition-colors hover:border-red-600/60 hover:bg-red-600/15 disabled:opacity-50"
            >
              {t.reminders.savePrefs}
            </button>
          </form>

          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3.5 py-3 text-xs leading-relaxed ${
                feedback.type === 'ok'
                  ? 'border-zinc-600 bg-zinc-900/90 text-zinc-200'
                  : 'border-red-900/60 bg-[#241316] text-red-200'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <section className="space-y-2 rounded-lg border border-white/[0.09] bg-[#141419] p-4 text-xs leading-relaxed text-zinc-300">
            <div className="flex items-center gap-2 font-medium text-zinc-100">
              <Info className="h-4 w-4 shrink-0 text-red-500" />
              <span>{t.reminders.bgReqTitle}</span>
            </div>
            <p>
              {t.reminders.bgReqBeforeVapid}{' '}
              <span className="font-mono text-zinc-100" dir="ltr">
                VITE_FIREBASE_VAPID_KEY
              </span>{' '}
              {t.reminders.bgReqAfterVapid}{' '}
              <span className="text-zinc-100">Blaze</span> {t.reminders.bgReqAfterBlaze}{' '}
              <span className="font-mono text-zinc-100" dir="ltr">
                Cloud Scheduler
              </span>{' '}
              {t.reminders.bgReqAfterScheduler}{' '}
              <span className="font-mono text-zinc-100" dir="ltr">
                functions/index.js
              </span>{' '}
              {t.reminders.bgReqEnd}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
