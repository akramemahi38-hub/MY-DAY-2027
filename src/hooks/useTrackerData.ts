import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { tokenDocId } from '../lib/push';
import { getDeviceTimezone } from '../lib/dates';
import type {
  ExerciseType,
  Habit,
  HabitCompletion,
  HabitFrequency,
  NotificationPreferences,
  SaveStatus,
  WorkoutExercise,
  WorkoutRoutine,
  WorkoutSession,
  WorkoutSetLog,
} from '../types/database';

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const DEFAULT_PREFS = (userId: string): NotificationPreferences => ({
  user_id: userId,
  daily_reminder_enabled: false,
  daily_reminder_time: '20:00',
  timezone: getDeviceTimezone(),
});

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function makeSafeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function useTrackerData(user: User | null) {
  const uid = user?.uid ?? null;

  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences | null>(null);
  const [fcmTokens, setFcmTokens] = useState<string[]>([]);

  const [routines, setRoutines] = useState<WorkoutRoutine[]>([]);
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [workoutSessions, setWorkoutSessions] = useState<WorkoutSession[]>([]);
  const [setLogs, setSetLogs] = useState<WorkoutSetLog[]>([]);

  const scheduleIdle = useCallback((ms = 2200) => {
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    clearTimerRef.current = window.setTimeout(() => {
      setSaveStatus('idle');
      setSaveMessage(null);
    }, ms);
  }, []);

  const reportSaving = useCallback(() => {
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    setSaveStatus('saving');
    setSaveMessage('جاري الحفظ...');
  }, []);

  const reportSaved = useCallback(
    (msg = 'تم الحفظ في Firebase') => {
      setSaveStatus('saved');
      setSaveMessage(msg);
      scheduleIdle(2200);
    },
    [scheduleIdle]
  );

  const reportError = useCallback((msg: string) => {
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    setSaveStatus('error');
    setSaveMessage(msg);
  }, []);

  const clearSaveNotice = useCallback(() => {
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    setSaveStatus('idle');
    setSaveMessage(null);
  }, []);

  const ensureUid = useCallback((): string | null => {
    if (!uid) {
      reportError('يرجى تسجيل الدخول أولاً لحفظ التغييرات في حسابك.');
      return null;
    }
    return uid;
  }, [reportError, uid]);

  // Load all authenticated user data from Firestore (owner-scoped subcollections)
  const refreshAll = useCallback(async () => {
    if (!uid) {
      setHabits([]);
      setCompletions([]);
      setNotifPrefs(null);
      setFcmTokens([]);
      setRoutines([]);
      setExercises([]);
      setWorkoutSessions([]);
      setSetLogs([]);
      setLoadError(null);
      return;
    }

    setDataLoading(true);
    setLoadError(null);

    try {
      const [
        habitsSnap,
        completionsSnap,
        prefsSnap,
        tokensSnap,
        routinesSnap,
        exercisesSnap,
        sessionsSnap,
        setLogsSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'users', uid, 'habits'), orderBy('createdAt', 'asc'), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'habit_completions'), orderBy('completed_date', 'desc'), limit(500))),
        getDoc(doc(db, 'users', uid, 'preferences', 'notifications')),
        getDocs(query(collection(db, 'users', uid, 'fcm_tokens'), limit(20))),
        getDocs(query(collection(db, 'users', uid, 'workout_routines'), orderBy('createdAt', 'asc'), limit(50))),
        getDocs(query(collection(db, 'users', uid, 'workout_exercises'), orderBy('position', 'asc'), limit(300))),
        getDocs(query(collection(db, 'users', uid, 'workout_sessions'), orderBy('started_at', 'desc'), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'workout_set_logs'), orderBy('completed_at', 'asc'), limit(1000))),
      ]);

      setHabits(
        habitsSnap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              user_id: uid,
              name: String(raw.name ?? ''),
              frequency: (raw.frequency === 'custom' ? 'custom' : 'daily') as HabitFrequency,
              days_of_week: Array.isArray(raw.days_of_week) ? (raw.days_of_week as number[]) : [0, 1, 2, 3, 4, 5, 6],
              reminder_enabled: Boolean(raw.reminder_enabled),
              reminder_time: (raw.reminder_time as string | null | undefined) ?? null,
              archived: Boolean(raw.archived),
              created_at: toIso(raw.createdAt),
              updated_at: toIso(raw.updatedAt),
            };
          })
          .filter((h) => !h.archived)
      );

      setCompletions(
        completionsSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            user_id: uid,
            habit_id: String(raw.habit_id ?? ''),
            completed_date: String(raw.completed_date ?? ''),
            created_at: toIso(raw.createdAt),
          };
        })
      );

      if (prefsSnap.exists()) {
        const raw = prefsSnap.data();
        setNotifPrefs({
          user_id: uid,
          daily_reminder_enabled: Boolean(raw.daily_reminder_enabled),
          daily_reminder_time: String(raw.daily_reminder_time ?? '20:00'),
          timezone: String(raw.timezone ?? getDeviceTimezone()),
          updated_at: toIso(raw.updatedAt),
        });
      } else {
        setNotifPrefs(DEFAULT_PREFS(uid));
      }

      setFcmTokens(tokensSnap.docs.map((d) => String(d.data().token ?? '')).filter(Boolean));

      setRoutines(
        routinesSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            user_id: uid,
            name: String(raw.name ?? ''),
            notes: (raw.notes as string | null | undefined) ?? null,
            created_at: toIso(raw.createdAt),
            updated_at: toIso(raw.updatedAt),
          };
        })
      );

      setExercises(
        exercisesSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            user_id: uid,
            routine_id: String(raw.routine_id ?? ''),
            name: String(raw.name ?? ''),
            exercise_type: (raw.exercise_type === 'timed' ? 'timed' : 'reps') as ExerciseType,
            sets_count: Number(raw.sets_count ?? 1),
            target_reps: Array.isArray(raw.target_reps) ? (raw.target_reps as number[]) : [10],
            duration_seconds: typeof raw.duration_seconds === 'number' ? raw.duration_seconds : null,
            rest_between_sets_seconds: Number(raw.rest_between_sets_seconds ?? 60),
            rest_between_exercises_seconds: Number(raw.rest_between_exercises_seconds ?? 90),
            notes: (raw.notes as string | null | undefined) ?? null,
            position: Number(raw.position ?? 0),
            created_at: toIso(raw.createdAt),
            updated_at: toIso(raw.updatedAt),
          };
        })
      );

      setWorkoutSessions(
        sessionsSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            user_id: uid,
            routine_id: (raw.routine_id as string | null | undefined) ?? null,
            routine_name: String(raw.routine_name ?? ''),
            status: (raw.status as WorkoutSession['status']) ?? 'active',
            started_at: String(raw.started_at ?? new Date().toISOString()),
            completed_at: (raw.completed_at as string | null | undefined) ?? null,
            current_exercise_index: Number(raw.current_exercise_index ?? 0),
            current_set_index: Number(raw.current_set_index ?? 0),
            elapsed_seconds: Number(raw.elapsed_seconds ?? 0),
            total_sets_completed: Number(raw.total_sets_completed ?? 0),
            notes: (raw.notes as string | null | undefined) ?? null,
            created_at: toIso(raw.createdAt),
            updated_at: toIso(raw.updatedAt),
          };
        })
      );

      setSetLogs(
        setLogsSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            user_id: uid,
            session_id: String(raw.session_id ?? ''),
            exercise_id: (raw.exercise_id as string | null | undefined) ?? null,
            exercise_name: String(raw.exercise_name ?? ''),
            exercise_type: (raw.exercise_type === 'timed' ? 'timed' : 'reps') as ExerciseType,
            set_number: Number(raw.set_number ?? 1),
            target_reps: typeof raw.target_reps === 'number' ? raw.target_reps : null,
            actual_reps: typeof raw.actual_reps === 'number' ? raw.actual_reps : null,
            duration_seconds: typeof raw.duration_seconds === 'number' ? raw.duration_seconds : null,
            completed_at: String(raw.completed_at ?? new Date().toISOString()),
          };
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل البيانات من Firestore.';
      setLoadError(msg);
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}`);
      } catch {
        // Error surfaced cleanly via loadError state
      }
    } finally {
      setDataLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // ---------------------------------------------------------------------------
  // HABITS
  // ---------------------------------------------------------------------------
  const createHabit = async (input: {
    name: string;
    frequency: HabitFrequency;
    days_of_week: number[];
    reminder_enabled: boolean;
    reminder_time: string | null;
  }): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    const cleanName = input.name.trim().slice(0, 160);
    if (!cleanName) return { ok: false, error: 'أدخل اسم العادة.' };

    const id = makeSafeId('habit');
    const path = `users/${activeUid}/habits/${id}`;
    const days = input.frequency === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : input.days_of_week.slice(0, 7);
    const reminderTime = input.reminder_enabled && input.reminder_time ? input.reminder_time.slice(0, 8) : null;

    reportSaving();
    try {
      await setDoc(doc(db, 'users', activeUid, 'habits', id), {
        name: cleanName,
        frequency: input.frequency,
        days_of_week: days,
        reminder_enabled: input.reminder_enabled,
        reminder_time: reminderTime,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nowIso = new Date().toISOString();
      setHabits((prev) => [
        ...prev,
        {
          id,
          user_id: activeUid,
          name: cleanName,
          frequency: input.frequency,
          days_of_week: days,
          reminder_enabled: input.reminder_enabled,
          reminder_time: reminderTime,
          archived: false,
          created_at: nowIso,
          updated_at: nowIso,
        },
      ]);
      reportSaved('تمت إضافة العادة وحفظها');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ العادة.';
      reportError(`فشل حفظ العادة: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const updateHabit = async (
    id: string,
    patch: {
      name: string;
      frequency: HabitFrequency;
      days_of_week: number[];
      reminder_enabled: boolean;
      reminder_time: string | null;
    }
  ): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    const cleanName = patch.name.trim().slice(0, 160);
    if (!cleanName) return { ok: false, error: 'اسم العادة لا يمكن أن يكون فارغاً.' };

    const path = `users/${activeUid}/habits/${id}`;
    const days = patch.frequency === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : patch.days_of_week.slice(0, 7);
    const reminderTime = patch.reminder_enabled && patch.reminder_time ? patch.reminder_time.slice(0, 8) : null;

    reportSaving();
    try {
      await updateDoc(doc(db, 'users', activeUid, 'habits', id), {
        name: cleanName,
        frequency: patch.frequency,
        days_of_week: days,
        reminder_enabled: patch.reminder_enabled,
        reminder_time: reminderTime,
        updatedAt: serverTimestamp(),
      });
      setHabits((prev) =>
        prev.map((h) =>
          h.id === id
            ? {
                ...h,
                name: cleanName,
                frequency: patch.frequency,
                days_of_week: days,
                reminder_enabled: patch.reminder_enabled,
                reminder_time: reminderTime,
                updated_at: new Date().toISOString(),
              }
            : h
        )
      );
      reportSaved('تم حفظ تعديل العادة');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تحديث العادة.';
      reportError(`فشل تحديث العادة: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const deleteHabit = async (id: string): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const path = `users/${activeUid}/habits/${id}`;
    reportSaving();
    try {
      await deleteDoc(doc(db, 'users', activeUid, 'habits', id));
      const matchingCompletions = completions.filter((c) => c.habit_id === id);
      if (matchingCompletions.length > 0) {
        const batch = writeBatch(db);
        matchingCompletions.forEach((c) => {
          batch.delete(doc(db, 'users', activeUid, 'habit_completions', c.id));
        });
        await batch.commit();
      }
      setHabits((prev) => prev.filter((h) => h.id !== id));
      setCompletions((prev) => prev.filter((c) => c.habit_id !== id));
      reportSaved('تم حذف العادة');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حذف العادة.';
      reportError(`فشل حذف العادة: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const toggleHabitCompletion = async (
    habitId: string,
    dateStr: string,
    currentlyCompleted: boolean
  ): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const completionId = sanitizeDocId(`${habitId}_${dateStr}`);
    const path = `users/${activeUid}/habit_completions/${completionId}`;
    reportSaving();

    try {
      if (currentlyCompleted) {
        await deleteDoc(doc(db, 'users', activeUid, 'habit_completions', completionId));
        setCompletions((prev) => prev.filter((c) => !(c.habit_id === habitId && c.completed_date === dateStr)));
        reportSaved('تم التراجع عن الإنجاز');
        return { ok: true };
      }

      await setDoc(doc(db, 'users', activeUid, 'habit_completions', completionId), {
        habit_id: habitId,
        completed_date: dateStr,
        createdAt: serverTimestamp(),
      });
      setCompletions((prev) => {
        const filtered = prev.filter((c) => !(c.habit_id === habitId && c.completed_date === dateStr));
        return [
          {
            id: completionId,
            user_id: activeUid,
            habit_id: habitId,
            completed_date: dateStr,
            created_at: new Date().toISOString(),
          },
          ...filtered,
        ];
      });
      reportSaved('تم تسجيل إنجاز العادة');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ إنجاز العادة.';
      reportError(msg);
      try {
        handleFirestoreError(err, currentlyCompleted ? OperationType.DELETE : OperationType.CREATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  // ---------------------------------------------------------------------------
  // WORKOUT ROUTINES
  // ---------------------------------------------------------------------------
  const createRoutine = async (input: { name: string; notes: string | null }): Promise<ActionResult<WorkoutRoutine>> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    const cleanName = input.name.trim().slice(0, 160);
    if (!cleanName) return { ok: false, error: 'أدخل اسم البرنامج التدريبي.' };

    const id = makeSafeId('routine');
    const cleanNotes = input.notes?.trim().slice(0, 1000) || null;
    const path = `users/${activeUid}/workout_routines/${id}`;

    reportSaving();
    try {
      await setDoc(doc(db, 'users', activeUid, 'workout_routines', id), {
        name: cleanName,
        notes: cleanNotes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nowIso = new Date().toISOString();
      const created: WorkoutRoutine = {
        id,
        user_id: activeUid,
        name: cleanName,
        notes: cleanNotes,
        created_at: nowIso,
        updated_at: nowIso,
      };
      setRoutines((prev) => [...prev, created]);
      reportSaved('تم إنشاء البرنامج التدريبي');
      return { ok: true, data: created };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ البرنامج.';
      reportError(`فشل حفظ البرنامج: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const updateRoutine = async (id: string, input: { name: string; notes: string | null }): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    const cleanName = input.name.trim().slice(0, 160);
    if (!cleanName) return { ok: false, error: 'اسم البرنامج لا يمكن أن يكون فارغاً.' };

    const cleanNotes = input.notes?.trim().slice(0, 1000) || null;
    const path = `users/${activeUid}/workout_routines/${id}`;

    reportSaving();
    try {
      await updateDoc(doc(db, 'users', activeUid, 'workout_routines', id), {
        name: cleanName,
        notes: cleanNotes,
        updatedAt: serverTimestamp(),
      });
      setRoutines((prev) =>
        prev.map((r) => (r.id === id ? { ...r, name: cleanName, notes: cleanNotes, updated_at: new Date().toISOString() } : r))
      );
      reportSaved('تم حفظ تعديل البرنامج');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تحديث البرنامج.';
      reportError(`فشل تحديث البرنامج: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const deleteRoutine = async (id: string): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const path = `users/${activeUid}/workout_routines/${id}`;
    reportSaving();
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', activeUid, 'workout_routines', id));
      exercises
        .filter((ex) => ex.routine_id === id)
        .forEach((ex) => batch.delete(doc(db, 'users', activeUid, 'workout_exercises', ex.id)));
      await batch.commit();

      setRoutines((prev) => prev.filter((r) => r.id !== id));
      setExercises((prev) => prev.filter((ex) => ex.routine_id !== id));
      reportSaved('تم حذف البرنامج');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حذف البرنامج.';
      reportError(`فشل حذف البرنامج: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  // ---------------------------------------------------------------------------
  // WORKOUT EXERCISES
  // ---------------------------------------------------------------------------
  const createExercise = async (input: {
    routine_id: string;
    name: string;
    exercise_type: ExerciseType;
    sets_count: number;
    target_reps: number[];
    duration_seconds: number | null;
    rest_between_sets_seconds: number;
    rest_between_exercises_seconds: number;
    notes: string | null;
  }): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    const cleanName = input.name.trim().slice(0, 160);
    if (!cleanName) return { ok: false, error: 'أدخل اسم التمرين.' };

    const routineExercises = exercises.filter((e) => e.routine_id === input.routine_id);
    const nextPos = routineExercises.length > 0 ? Math.max(...routineExercises.map((e) => e.position)) + 1 : 0;
    const id = makeSafeId('ex');
    const path = `users/${activeUid}/workout_exercises/${id}`;
    const safeSets = Math.min(50, Math.max(1, Math.round(input.sets_count)));
    const safeReps = input.target_reps.slice(0, 50).map((r) => Math.min(10000, Math.max(1, Math.round(r))));
    const durationVal = input.exercise_type === 'timed' && input.duration_seconds ? Math.max(1, Math.round(input.duration_seconds)) : null;
    const cleanNotes = input.notes?.trim().slice(0, 1000) || null;

    reportSaving();
    try {
      await setDoc(doc(db, 'users', activeUid, 'workout_exercises', id), {
        routine_id: input.routine_id,
        name: cleanName,
        exercise_type: input.exercise_type,
        sets_count: safeSets,
        target_reps: safeReps.length > 0 ? safeReps : [10],
        duration_seconds: durationVal,
        rest_between_sets_seconds: Math.max(0, Math.round(input.rest_between_sets_seconds)),
        rest_between_exercises_seconds: Math.max(0, Math.round(input.rest_between_exercises_seconds)),
        notes: cleanNotes,
        position: nextPos,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nowIso = new Date().toISOString();
      setExercises((prev) => [
        ...prev,
        {
          id,
          user_id: activeUid,
          routine_id: input.routine_id,
          name: cleanName,
          exercise_type: input.exercise_type,
          sets_count: safeSets,
          target_reps: safeReps.length > 0 ? safeReps : [10],
          duration_seconds: durationVal,
          rest_between_sets_seconds: Math.max(0, Math.round(input.rest_between_sets_seconds)),
          rest_between_exercises_seconds: Math.max(0, Math.round(input.rest_between_exercises_seconds)),
          notes: cleanNotes,
          position: nextPos,
          created_at: nowIso,
          updated_at: nowIso,
        },
      ]);
      reportSaved('تمت إضافة التمرين');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ التمرين.';
      reportError(`فشل حفظ التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const updateExercise = async (
    id: string,
    patch: {
      name: string;
      exercise_type: ExerciseType;
      sets_count: number;
      target_reps: number[];
      duration_seconds: number | null;
      rest_between_sets_seconds: number;
      rest_between_exercises_seconds: number;
      notes: string | null;
    }
  ): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };
    const cleanName = patch.name.trim().slice(0, 160);
    if (!cleanName) return { ok: false, error: 'اسم التمرين لا يمكن أن يكون فارغاً.' };

    const path = `users/${activeUid}/workout_exercises/${id}`;
    const safeSets = Math.min(50, Math.max(1, Math.round(patch.sets_count)));
    const safeReps = patch.target_reps.slice(0, 50).map((r) => Math.min(10000, Math.max(1, Math.round(r))));
    const durationVal = patch.exercise_type === 'timed' && patch.duration_seconds ? Math.max(1, Math.round(patch.duration_seconds)) : null;
    const cleanNotes = patch.notes?.trim().slice(0, 1000) || null;

    reportSaving();
    try {
      await updateDoc(doc(db, 'users', activeUid, 'workout_exercises', id), {
        name: cleanName,
        exercise_type: patch.exercise_type,
        sets_count: safeSets,
        target_reps: safeReps.length > 0 ? safeReps : [10],
        duration_seconds: durationVal,
        rest_between_sets_seconds: Math.max(0, Math.round(patch.rest_between_sets_seconds)),
        rest_between_exercises_seconds: Math.max(0, Math.round(patch.rest_between_exercises_seconds)),
        notes: cleanNotes,
        updatedAt: serverTimestamp(),
      });
      setExercises((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                name: cleanName,
                exercise_type: patch.exercise_type,
                sets_count: safeSets,
                target_reps: safeReps.length > 0 ? safeReps : [10],
                duration_seconds: durationVal,
                rest_between_sets_seconds: Math.max(0, Math.round(patch.rest_between_sets_seconds)),
                rest_between_exercises_seconds: Math.max(0, Math.round(patch.rest_between_exercises_seconds)),
                notes: cleanNotes,
                updated_at: new Date().toISOString(),
              }
            : e
        )
      );
      reportSaved('تم حفظ تعديل التمرين');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تحديث التمرين.';
      reportError(`فشل تحديث التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const deleteExercise = async (id: string): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const path = `users/${activeUid}/workout_exercises/${id}`;
    reportSaving();
    try {
      await deleteDoc(doc(db, 'users', activeUid, 'workout_exercises', id));
      setExercises((prev) => prev.filter((e) => e.id !== id));
      reportSaved('تم حذف التمرين');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حذف التمرين.';
      reportError(`فشل حذف التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const reorderExercises = async (
    routineId: string,
    exerciseId: string,
    direction: 'up' | 'down'
  ): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const list = exercises.filter((e) => e.routine_id === routineId).sort((a, b) => a.position - b.position);
    const idx = list.findIndex((e) => e.id === exerciseId);
    if (idx === -1) return { ok: false, error: 'التمرين غير موجود.' };
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return { ok: true };

    const reordered = [...list];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, item);

    reportSaving();
    try {
      const batch = writeBatch(db);
      reordered.forEach((ex, pos) => {
        batch.update(doc(db, 'users', activeUid, 'workout_exercises', ex.id), {
          position: pos,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();

      const posMap = new Map(reordered.map((ex, pos) => [ex.id, pos]));
      setExercises((prev) =>
        prev
          .map((ex) => (posMap.has(ex.id) ? { ...ex, position: posMap.get(ex.id)! } : ex))
          .sort((a, b) => a.position - b.position)
      );
      reportSaved('تم تحديث ترتيب التمارين');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل إعادة الترتيب.';
      reportError(`فشل إعادة الترتيب: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${activeUid}/workout_exercises`);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  // ---------------------------------------------------------------------------
  // ACTIVE WORKOUT SESSIONS & HISTORY
  // ---------------------------------------------------------------------------
  const startWorkoutSession = async (routine: WorkoutRoutine): Promise<ActionResult<WorkoutSession>> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const existingActive = workoutSessions.find((s) => s.status === 'active');
    if (existingActive) {
      return { ok: false, error: 'يوجد تمرين نشط حالياً. أنهِه أو ألغِه قبل بدء تمرين جديد.' };
    }

    const id = makeSafeId('sess');
    const startedAt = new Date().toISOString();
    const path = `users/${activeUid}/workout_sessions/${id}`;

    reportSaving();
    try {
      await setDoc(doc(db, 'users', activeUid, 'workout_sessions', id), {
        routine_id: routine.id,
        routine_name: routine.name.slice(0, 160),
        status: 'active',
        started_at: startedAt,
        current_exercise_index: 0,
        current_set_index: 0,
        elapsed_seconds: 0,
        total_sets_completed: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created: WorkoutSession = {
        id,
        user_id: activeUid,
        routine_id: routine.id,
        routine_name: routine.name,
        status: 'active',
        started_at: startedAt,
        completed_at: null,
        current_exercise_index: 0,
        current_set_index: 0,
        elapsed_seconds: 0,
        total_sets_completed: 0,
        notes: null,
        created_at: startedAt,
        updated_at: startedAt,
      };
      setWorkoutSessions((prev) => [created, ...prev]);
      reportSaved('بدأ التمرين وحُفظ في Firebase');
      return { ok: true, data: created };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل بدء التمرين.';
      reportError(`فشل بدء التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const updateWorkoutSession = async (
    id: string,
    patch: Partial<
      Pick<
        WorkoutSession,
        'current_exercise_index' | 'current_set_index' | 'elapsed_seconds' | 'total_sets_completed' | 'notes'
      >
    >,
    silent = false
  ): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const path = `users/${activeUid}/workout_sessions/${id}`;
    if (!silent) reportSaving();
    try {
      await updateDoc(doc(db, 'users', activeUid, 'workout_sessions', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      setWorkoutSessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...patch, updated_at: new Date().toISOString() } : s))
      );
      if (!silent) reportSaved('تم حفظ التقدم');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ تقدم التمرين.';
      reportError(`فشل حفظ تقدم التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const logCompletedSet = async (input: {
    session_id: string;
    exercise_id: string | null;
    exercise_name: string;
    exercise_type: ExerciseType;
    set_number: number;
    target_reps: number | null;
    actual_reps: number | null;
    duration_seconds: number | null;
    next_exercise_index: number;
    next_set_index: number;
    elapsed_seconds: number;
    total_sets_completed: number;
  }): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const logId = sanitizeDocId(`${input.session_id}_${input.exercise_id ?? 'ex'}_${input.set_number}`);
    const completedAt = new Date().toISOString();
    const path = `users/${activeUid}/workout_set_logs/${logId}`;

    reportSaving();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', activeUid, 'workout_set_logs', logId), {
        session_id: input.session_id,
        exercise_id: input.exercise_id,
        exercise_name: input.exercise_name.slice(0, 160),
        exercise_type: input.exercise_type,
        set_number: input.set_number,
        target_reps: input.target_reps,
        actual_reps: input.actual_reps,
        duration_seconds: input.duration_seconds,
        completed_at: completedAt,
      });
      batch.update(doc(db, 'users', activeUid, 'workout_sessions', input.session_id), {
        current_exercise_index: input.next_exercise_index,
        current_set_index: input.next_set_index,
        elapsed_seconds: input.elapsed_seconds,
        total_sets_completed: input.total_sets_completed,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const newLog: WorkoutSetLog = {
        id: logId,
        user_id: activeUid,
        session_id: input.session_id,
        exercise_id: input.exercise_id,
        exercise_name: input.exercise_name,
        exercise_type: input.exercise_type,
        set_number: input.set_number,
        target_reps: input.target_reps,
        actual_reps: input.actual_reps,
        duration_seconds: input.duration_seconds,
        completed_at: completedAt,
      };
      setSetLogs((prev) => [...prev.filter((l) => l.id !== logId), newLog]);
      setWorkoutSessions((prev) =>
        prev.map((s) =>
          s.id === input.session_id
            ? {
                ...s,
                current_exercise_index: input.next_exercise_index,
                current_set_index: input.next_set_index,
                elapsed_seconds: input.elapsed_seconds,
                total_sets_completed: input.total_sets_completed,
                updated_at: completedAt,
              }
            : s
        )
      );
      reportSaved('تم حفظ المجموعة المكتملة');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تسجيل المجموعة.';
      reportError(`فشل تسجيل المجموعة: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const finishWorkoutSession = async (
    sessionId: string,
    elapsedSeconds: number,
    totalSetsCompleted: number
  ): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const nextStatus = totalSetsCompleted > 0 ? 'completed' : 'abandoned';
    const completedAt = nextStatus === 'completed' ? new Date().toISOString() : null;
    const path = `users/${activeUid}/workout_sessions/${sessionId}`;

    reportSaving();
    try {
      await updateDoc(doc(db, 'users', activeUid, 'workout_sessions', sessionId), {
        status: nextStatus,
        completed_at: completedAt,
        elapsed_seconds: Math.max(0, Math.round(elapsedSeconds)),
        total_sets_completed: Math.max(0, Math.round(totalSetsCompleted)),
        updatedAt: serverTimestamp(),
      });
      setWorkoutSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                status: nextStatus,
                completed_at: completedAt,
                elapsed_seconds: Math.max(0, Math.round(elapsedSeconds)),
                total_sets_completed: Math.max(0, Math.round(totalSetsCompleted)),
                updated_at: new Date().toISOString(),
              }
            : s
        )
      );
      reportSaved(
        nextStatus === 'completed'
          ? 'تم إنهاء التمرين وحفظه في السجل'
          : 'تم إغلاق التمرين دون حفظه في السجل لعدم إكمال أي مجموعة'
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل إنهاء التمرين.';
      reportError(`فشل إنهاء التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const deleteWorkoutSession = async (id: string): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const path = `users/${activeUid}/workout_sessions/${id}`;
    reportSaving();
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', activeUid, 'workout_sessions', id));
      setLogs
        .filter((l) => l.session_id === id)
        .forEach((l) => batch.delete(doc(db, 'users', activeUid, 'workout_set_logs', l.id)));
      await batch.commit();

      setWorkoutSessions((prev) => prev.filter((s) => s.id !== id));
      setSetLogs((prev) => prev.filter((l) => l.session_id !== id));
      reportSaved('تم حذف سجل التمرين');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حذف سجل التمرين.';
      reportError(`فشل حذف سجل التمرين: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  // ---------------------------------------------------------------------------
  // NOTIFICATION PREFERENCES & FCM TOKENS
  // ---------------------------------------------------------------------------
  const saveNotificationPreferences = async (patch: {
    daily_reminder_enabled: boolean;
    daily_reminder_time: string;
    timezone: string;
  }): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const path = `users/${activeUid}/preferences/notifications`;
    reportSaving();
    try {
      await setDoc(doc(db, 'users', activeUid, 'preferences', 'notifications'), {
        daily_reminder_enabled: patch.daily_reminder_enabled,
        daily_reminder_time: patch.daily_reminder_time.slice(0, 8),
        timezone: (patch.timezone || getDeviceTimezone()).slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setNotifPrefs({
        user_id: activeUid,
        daily_reminder_enabled: patch.daily_reminder_enabled,
        daily_reminder_time: patch.daily_reminder_time,
        timezone: patch.timezone || getDeviceTimezone(),
        updated_at: new Date().toISOString(),
      });
      reportSaved('تم حفظ إعدادات التذكير');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ تفضيلات التذكير.';
      reportError(`فشل حفظ تفضيلات التذكير: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const saveFcmToken = async (token: string): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const id = tokenDocId(token);
    const path = `users/${activeUid}/fcm_tokens/${id}`;
    reportSaving();
    try {
      const existingSnap = await getDoc(doc(db, 'users', activeUid, 'fcm_tokens', id));
      if (existingSnap.exists()) {
        await updateDoc(doc(db, 'users', activeUid, 'fcm_tokens', id), {
          token: token.slice(0, 1024),
          user_agent: (typeof navigator !== 'undefined' ? navigator.userAgent : '').slice(0, 512),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', activeUid, 'fcm_tokens', id), {
          token: token.slice(0, 1024),
          user_agent: (typeof navigator !== 'undefined' ? navigator.userAgent : '').slice(0, 512),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setFcmTokens((prev) => (prev.includes(token) ? prev : [...prev, token]));
      reportSaved('تم تفعيل إشعارات FCM لهذا الجهاز');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل حفظ رمز FCM.';
      reportError(`فشل حفظ رمز FCM: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  const removeFcmToken = async (token: string): Promise<ActionResult> => {
    const activeUid = ensureUid();
    if (!activeUid) return { ok: false, error: 'يرجى تسجيل الدخول أولاً.' };

    const id = tokenDocId(token);
    const path = `users/${activeUid}/fcm_tokens/${id}`;
    reportSaving();
    try {
      await deleteDoc(doc(db, 'users', activeUid, 'fcm_tokens', id));
      setFcmTokens((prev) => prev.filter((t) => t !== token));
      reportSaved('تم إلغاء اشتراك الإشعارات');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل إلغاء اشتراك الإشعارات.';
      reportError(`فشل إلغاء اشتراك الإشعارات: ${msg}`);
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // surfaced cleanly
      }
      return { ok: false, error: msg };
    }
  };

  return {
    dataLoading,
    loadError,
    saveStatus,
    saveMessage,
    clearSaveNotice,
    refreshAll,
    habits,
    completions,
    notifPrefs,
    fcmTokens,
    routines,
    exercises,
    workoutSessions,
    setLogs,
    createHabit,
    updateHabit,
    deleteHabit,
    toggleHabitCompletion,
    createRoutine,
    updateRoutine,
    deleteRoutine,
    createExercise,
    updateExercise,
    deleteExercise,
    reorderExercises,
    startWorkoutSession,
    updateWorkoutSession,
    logCompletedSet,
    finishWorkoutSession,
    deleteWorkoutSession,
    saveNotificationPreferences,
    saveFcmToken,
    removeFcmToken,
  };
}
