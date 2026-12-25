/**
 * Firebase Cloud Function (v2) — Scheduled FCM Habit Reminders
 *
 * Requires Firebase Blaze (pay-as-you-go) plan for Cloud Scheduler + Cloud Functions.
 * Deploy from a local machine with Firebase CLI:
 *   cd functions && npm install
 *   firebase deploy --only functions
 *
 * Checks every minute for users with registered FCM tokens and dispatches:
 *   1. Daily summary reminder if scheduled habits for today remain incomplete.
 *   2. Individual habit reminders only when that habit is scheduled today and NOT yet completed.
 * Deduplicates sends via /users/{uid}/notification_logs/{dedupeId}.
 */

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-myday-c71eece3-c2df-47ce-a4eb-1d48cbd7c912';
const db = getFirestore(DATABASE_ID);

function getLocalClock(timezone) {
  const now = new Date();
  let tz = timezone || 'UTC';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
  } catch {
    tz = 'UTC';
  }
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const timeHHMM = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const weekdayName = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(now);
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dateStr, timeHHMM, dayOfWeek: weekdayMap[weekdayName] ?? now.getUTCDay() };
}

function isTimeMatch(target, currentHHMM) {
  return typeof target === 'string' && target.slice(0, 5) === currentHHMM;
}

async function sendOnce(uid, dedupeId, tokens, title, body, url) {
  if (tokens.length === 0) return;
  const logRef = db.collection('users').doc(uid).collection('notification_logs').doc(dedupeId);
  const existing = await logRef.get();
  if (existing.exists) return;

  await logRef.set({ createdAt: FieldValue.serverTimestamp(), kind: dedupeId });

  const response = await getMessaging().sendEachForMulticast({
    tokens: tokens.map((t) => t.token),
    notification: { title, body },
    webpush: {
      fcmOptions: { link: url },
      notification: {
        dir: 'rtl',
        lang: 'ar',
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: dedupeId,
      },
    },
  });

  // Remove invalid/unregistered FCM tokens automatically
  const deletes = [];
  response.responses.forEach((res, idx) => {
    if (!res.success) {
      const code = res.error?.code;
      if (
        code === 'messaging/invalid-registration-token' ||
        code === 'messaging/registration-token-not-registered'
      ) {
        deletes.push(tokens[idx].ref.delete());
      }
    }
  });
  await Promise.all(deletes);
}

exports.sendHabitReminders = onSchedule('every 1 minutes', async () => {
  const usersSnap = await db.collection('users').get();

  for (const userDoc of usersSnap.docs) {
    const uid = userDoc.id;
    const tokensSnap = await userDoc.ref.collection('fcm_tokens').get();
    if (tokensSnap.empty) continue;

    const tokens = tokensSnap.docs.map((d) => ({ token: d.data().token, ref: d.ref }));
    const prefsSnap = await userDoc.ref.collection('preferences').doc('notifications').get();
    const prefs = prefsSnap.exists ? prefsSnap.data() : { daily_reminder_enabled: false, timezone: 'UTC' };
    const { dateStr, timeHHMM, dayOfWeek } = getLocalClock(prefs.timezone);

    const habitsSnap = await userDoc.ref.collection('habits').where('archived', '==', false).get();
    const scheduledToday = habitsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((h) => h.frequency === 'daily' || (Array.isArray(h.days_of_week) && h.days_of_week.includes(dayOfWeek)));

    const completionsSnap = await userDoc.ref
      .collection('habit_completions')
      .where('completed_date', '==', dateStr)
      .get();
    const completedIds = new Set(completionsSnap.docs.map((d) => d.data().habit_id));
    const incomplete = scheduledToday.filter((h) => !completedIds.has(h.id));

    if (prefs.daily_reminder_enabled && isTimeMatch(prefs.daily_reminder_time, timeHHMM) && incomplete.length > 0) {
      await sendOnce(
        uid,
        `daily_${dateStr}`,
        tokens,
        'My Day — تذكير العادات اليومية',
        `لا يزال لديك ${incomplete.length} من العادات غير المكتملة اليوم.`,
        '/?page=habits'
      );
    }

    for (const habit of incomplete) {
      if (habit.reminder_enabled && isTimeMatch(habit.reminder_time, timeHHMM)) {
        await sendOnce(
          uid,
          `habit_${habit.id}_${dateStr}`,
          tokens,
          'تذكير عادة يومية',
          `حان وقت: ${habit.name}`,
          '/?page=habits'
        );
      }
    }
  }
});
