import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Square,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type { WorkoutExercise, WorkoutSession, WorkoutSetLog } from '../types/database';
import { useLanguage } from '../lib/i18n';
import {
  getSoundPreferences,
  playCountdownTick,
  playHoldCompleteSound,
  playRestEndSound,
  playSetConfirmSound,
  playStartSignal,
  playWorkoutCompleteSound,
  saveSoundPreferences,
  unlockAudio,
  type SoundPreferences,
} from '../lib/sound';
import { ConfirmDialog } from './ConfirmDialog';

interface ActiveWorkoutPanelProps {
  session: WorkoutSession;
  exercises: WorkoutExercise[];
  sessionLogs: WorkoutSetLog[];
  onLogSet: (input: {
    session_id: string;
    exercise_id: string | null;
    exercise_name: string;
    exercise_type: 'reps' | 'timed';
    set_number: number;
    target_reps: number | null;
    actual_reps: number | null;
    duration_seconds: number | null;
    next_exercise_index: number;
    next_set_index: number;
    elapsed_seconds: number;
    total_sets_completed: number;
  }) => Promise<ActionResult>;
  onUpdateSession: (
    id: string,
    patch: Partial<
      Pick<WorkoutSession, 'current_exercise_index' | 'current_set_index' | 'elapsed_seconds'>
    >,
    silent?: boolean
  ) => Promise<ActionResult>;
  onFinishSession: (
    sessionId: string,
    elapsedSeconds: number,
    totalSetsCompleted: number
  ) => Promise<ActionResult>;
  onCollapseToPrograms?: () => void;
}

interface PersistedRestState {
  endAtMs: number | null;
  remainingMs: number;
  totalSeconds: number;
  paused: boolean;
  kind: 'set' | 'exercise';
  upNextText: string;
}

function getRestStorageKey(sessionId: string): string {
  return `myday_active_rest_${sessionId}`;
}

function readPersistedRest(sessionId: string): PersistedRestState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getRestStorageKey(sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedRestState;
    if (!parsed || typeof parsed.totalSeconds !== 'number') return null;
    if (parsed.paused) {
      return parsed.remainingMs > 0 ? parsed : null;
    }
    if (typeof parsed.endAtMs === 'number' && parsed.endAtMs > Date.now()) {
      return parsed;
    }
    window.localStorage.removeItem(getRestStorageKey(sessionId));
    return null;
  } catch {
    return null;
  }
}

function writePersistedRest(sessionId: string, state: PersistedRestState | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getRestStorageKey(sessionId);
    if (!state) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors
  }
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const RING_RADIUS = 84;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const ActiveWorkoutPanel: React.FC<ActiveWorkoutPanelProps> = ({
  session,
  exercises,
  sessionLogs,
  onLogSet,
  onUpdateSession,
  onFinishSession,
  onCollapseToPrograms,
}) => {
  const { t, isRtl } = useLanguage();

  const totalPlannedSets = useMemo(
    () => exercises.reduce((sum, ex) => sum + Math.max(1, ex.sets_count), 0),
    [exercises]
  );

  // Map confirmed sets per exercise for accurate progress badges
  const confirmedSetsByExercise = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const log of sessionLogs) {
      if (!log.exercise_id) continue;
      const set = map.get(log.exercise_id) ?? new Set<number>();
      set.add(log.set_number);
      map.set(log.exercise_id, set);
    }
    return map;
  }, [sessionLogs]);

  const allExercisesDone = exercises.length > 0 && session.current_exercise_index >= exercises.length;

  const safeExerciseIndex = allExercisesDone
    ? Math.max(0, exercises.length - 1)
    : Math.min(Math.max(0, session.current_exercise_index), Math.max(0, exercises.length - 1));
  const currentExercise = allExercisesDone ? null : exercises[safeExerciseIndex] ?? null;
  const nextExercise = allExercisesDone ? null : exercises[safeExerciseIndex + 1] ?? null;

  const currentSetIndex = currentExercise
    ? Math.min(Math.max(0, session.current_set_index), Math.max(0, currentExercise.sets_count - 1))
    : 0;
  const currentSetNumber = currentSetIndex + 1;

  const targetRepsForSet =
    currentExercise && currentExercise.exercise_type === 'reps'
      ? currentExercise.target_reps?.[currentSetIndex] ?? currentExercise.target_reps?.[0] ?? 10
      : null;

  const targetDurationForSet =
    currentExercise && currentExercise.exercise_type === 'timed'
      ? Math.max(1, currentExercise.duration_seconds ?? 30)
      : null;

  const remainingSetsForCurrent = currentExercise
    ? Math.max(0, currentExercise.sets_count - currentSetIndex)
    : 0;

  const nextRestForCurrent = currentExercise
    ? currentSetIndex + 1 < currentExercise.sets_count
      ? currentExercise.rest_between_sets_seconds
      : nextExercise
        ? currentExercise.rest_between_exercises_seconds
        : 0
    : 0;

  // Audio preferences (persisted in localStorage)
  const [soundPrefs, setSoundPrefs] = useState<SoundPreferences>(() => getSoundPreferences());
  const soundPrefsRef = useRef(soundPrefs);
  soundPrefsRef.current = soundPrefs;

  const updateSoundPrefs = (next: SoundPreferences) => {
    const saved = saveSoundPreferences(next);
    setSoundPrefs(saved);
  };

  // Global workout pause & elapsed time
  const [paused, setPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(session.elapsed_seconds);
  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;

  // Hold timer state (deadline-based for accuracy across tab switches)
  const [holdRemainingSec, setHoldRemainingSec] = useState<number>(targetDurationForSet ?? 0);
  const [holdRunning, setHoldRunning] = useState<boolean>(false);
  const [holdStarted, setHoldStarted] = useState<boolean>(false);
  const [holdFinished, setHoldFinished] = useState<boolean>(false);
  const holdEndMsRef = useRef<number | null>(null);
  const holdRemainingMsRef = useRef<number>((targetDurationForSet ?? 0) * 1000);
  const holdLastWarnSecRef = useRef<number | null>(null);

  // Rest timer state (deadline-based + persisted across page refresh)
  const initialRest = useMemo(() => readPersistedRest(session.id), [session.id]);
  const [restActive, setRestActive] = useState<boolean>(() => Boolean(initialRest));
  const [restPaused, setRestPaused] = useState<boolean>(() => Boolean(initialRest?.paused));
  const [restTotalSec, setRestTotalSec] = useState<number>(() => initialRest?.totalSeconds ?? 0);
  const [restRemainingSec, setRestRemainingSec] = useState<number>(() => {
    if (!initialRest) return 0;
    if (initialRest.paused) return Math.ceil(initialRest.remainingMs / 1000);
    return Math.max(0, Math.ceil(((initialRest.endAtMs ?? Date.now()) - Date.now()) / 1000));
  });
  const [restKind, setRestKind] = useState<'set' | 'exercise'>(() => initialRest?.kind ?? 'set');
  const [restUpNext, setRestUpNext] = useState<string>(() => initialRest?.upNextText ?? '');
  const [restJustEnded, setRestJustEnded] = useState<boolean>(false);

  const restEndMsRef = useRef<number | null>(initialRest && !initialRest.paused ? initialRest.endAtMs : null);
  const restRemainingMsRef = useRef<number>(
    initialRest
      ? initialRest.paused
        ? initialRest.remainingMs
        : Math.max(0, (initialRest.endAtMs ?? Date.now()) - Date.now())
      : 0
  );
  const restLastWarnSecRef = useRef<number | null>(null);

  // Reps input & UI state
  const [actualRepsInput, setActualRepsInput] = useState<string>(
    targetRepsForSet ? String(targetRepsForSet) : ''
  );
  const [busy, setBusy] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);

  const persistRest = useCallback(
    (next: PersistedRestState | null) => {
      writePersistedRest(session.id, next);
    },
    [session.id]
  );

  // Reset per-set inputs and hold timer when exercise or set changes
  useEffect(() => {
    setActualRepsInput(targetRepsForSet ? String(targetRepsForSet) : '');
    const dur = targetDurationForSet ?? 0;
    setHoldRemainingSec(dur);
    setHoldRunning(false);
    setHoldStarted(false);
    setHoldFinished(false);
    holdEndMsRef.current = null;
    holdRemainingMsRef.current = dur * 1000;
    holdLastWarnSecRef.current = null;
  }, [currentExercise?.id, currentSetIndex, targetRepsForSet, targetDurationForSet]);

  // Keep elapsed synced when session prop updates from initial load
  useEffect(() => {
    setElapsedSeconds((prev) => Math.max(prev, session.elapsed_seconds));
  }, [session.id, session.elapsed_seconds]);

  // Global workout elapsed clock
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  // Periodically persist elapsed_seconds to Firestore (every 15s) and on tab hide
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      void onUpdateSession(session.id, { elapsed_seconds: elapsedRef.current }, true);
    }, 15000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        void onUpdateSession(session.id, { elapsed_seconds: elapsedRef.current }, true);
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [paused, session.id, onUpdateSession]);

  // Accurate deadline-based HOLD countdown (NEVER auto-completes the set!)
  useEffect(() => {
    if (!holdRunning || paused) return;

    const tick = () => {
      if (holdEndMsRef.current === null) return;
      const remainingMs = Math.max(0, holdEndMsRef.current - Date.now());
      holdRemainingMsRef.current = remainingMs;
      const ceilSec = Math.ceil(remainingMs / 1000);
      setHoldRemainingSec(ceilSec);

      if (ceilSec >= 1 && ceilSec <= 3 && holdLastWarnSecRef.current !== ceilSec) {
        holdLastWarnSecRef.current = ceilSec;
        playCountdownTick(ceilSec, soundPrefsRef.current);
      }

      if (remainingMs <= 0) {
        holdEndMsRef.current = null;
        setHoldRunning(false);
        setHoldFinished(true);
        setHoldRemainingSec(0);
        playHoldCompleteSound(soundPrefsRef.current);
      }
    };

    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [holdRunning, paused]);

  // Accurate deadline-based REST countdown
  useEffect(() => {
    if (!restActive || restPaused || paused) return;

    const tick = () => {
      if (restEndMsRef.current === null) return;
      const remainingMs = Math.max(0, restEndMsRef.current - Date.now());
      restRemainingMsRef.current = remainingMs;
      const ceilSec = Math.ceil(remainingMs / 1000);
      setRestRemainingSec(ceilSec);

      if (ceilSec >= 1 && ceilSec <= 3 && restLastWarnSecRef.current !== ceilSec) {
        restLastWarnSecRef.current = ceilSec;
        playCountdownTick(ceilSec, soundPrefsRef.current);
      }

      if (remainingMs <= 0) {
        restEndMsRef.current = null;
        restRemainingMsRef.current = 0;
        setRestActive(false);
        setRestPaused(false);
        setRestRemainingSec(0);
        setRestJustEnded(true);
        persistRest(null);
        playRestEndSound(soundPrefsRef.current);
      }
    };

    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [restActive, restPaused, paused, persistRest]);

  // Hold timer controls
  const startOrResumeHoldTimer = () => {
    if (!targetDurationForSet) return;
    unlockAudio();
    setRestJustEnded(false);

    if (holdFinished || holdRemainingMsRef.current <= 0) {
      holdRemainingMsRef.current = targetDurationForSet * 1000;
      setHoldRemainingSec(targetDurationForSet);
      holdLastWarnSecRef.current = null;
      setHoldFinished(false);
    }

    holdEndMsRef.current = Date.now() + holdRemainingMsRef.current;
    setHoldStarted(true);
    setHoldRunning(true);
    if (paused) setPaused(false);
    playStartSignal(soundPrefsRef.current);
  };

  const pauseHoldTimer = () => {
    if (holdEndMsRef.current !== null) {
      holdRemainingMsRef.current = Math.max(0, holdEndMsRef.current - Date.now());
      holdEndMsRef.current = null;
      setHoldRemainingSec(Math.ceil(holdRemainingMsRef.current / 1000));
    }
    setHoldRunning(false);
  };

  const repeatHoldTimer = () => {
    if (!targetDurationForSet) return;
    unlockAudio();
    setRestJustEnded(false);
    holdRemainingMsRef.current = targetDurationForSet * 1000;
    setHoldRemainingSec(targetDurationForSet);
    holdLastWarnSecRef.current = null;
    setHoldFinished(false);
    holdEndMsRef.current = Date.now() + holdRemainingMsRef.current;
    setHoldStarted(true);
    setHoldRunning(true);
    if (paused) setPaused(false);
    playStartSignal(soundPrefsRef.current);
  };

  // Start configured rest countdown
  const startRestCountdown = (seconds: number, kind: 'set' | 'exercise', upNextText: string) => {
    const safeSec = Math.max(0, Math.round(seconds));
    if (safeSec <= 0) {
      setRestActive(false);
      setRestPaused(false);
      setRestRemainingSec(0);
      setRestTotalSec(0);
      restEndMsRef.current = null;
      restRemainingMsRef.current = 0;
      persistRest(null);
      return;
    }
    const endAtMs = Date.now() + safeSec * 1000;
    restEndMsRef.current = endAtMs;
    restRemainingMsRef.current = safeSec * 1000;
    restLastWarnSecRef.current = null;
    setRestKind(kind);
    setRestUpNext(upNextText);
    setRestTotalSec(safeSec);
    setRestRemainingSec(safeSec);
    setRestPaused(false);
    setRestJustEnded(false);
    setRestActive(true);
    persistRest({
      endAtMs,
      remainingMs: safeSec * 1000,
      totalSeconds: safeSec,
      paused: false,
      kind,
      upNextText,
    });
  };

  const togglePauseRest = () => {
    unlockAudio();
    if (!restActive) return;
    if (restPaused) {
      const endAtMs = Date.now() + Math.max(1000, restRemainingMsRef.current);
      restEndMsRef.current = endAtMs;
      setRestPaused(false);
      persistRest({
        endAtMs,
        remainingMs: restRemainingMsRef.current,
        totalSeconds: restTotalSec,
        paused: false,
        kind: restKind,
        upNextText: restUpNext,
      });
    } else {
      const remainingMs =
        restEndMsRef.current !== null
          ? Math.max(0, restEndMsRef.current - Date.now())
          : restRemainingMsRef.current;
      restEndMsRef.current = null;
      restRemainingMsRef.current = remainingMs;
      setRestRemainingSec(Math.ceil(remainingMs / 1000));
      setRestPaused(true);
      persistRest({
        endAtMs: null,
        remainingMs,
        totalSeconds: restTotalSec,
        paused: true,
        kind: restKind,
        upNextText: restUpNext,
      });
    }
  };

  const handleAddExtraRest = (seconds: number) => {
    unlockAudio();
    const extraMs = seconds * 1000;
    const baseRemainingMs =
      restPaused || restEndMsRef.current === null
        ? restRemainingMsRef.current
        : Math.max(0, restEndMsRef.current - Date.now());
    const nextRemainingMs = baseRemainingMs + extraMs;
    const nextTotalSec = Math.max(restTotalSec + seconds, Math.ceil(nextRemainingMs / 1000));
    restRemainingMsRef.current = nextRemainingMs;
    restLastWarnSecRef.current = null;
    setRestTotalSec(nextTotalSec);
    setRestRemainingSec(Math.ceil(nextRemainingMs / 1000));
    setRestJustEnded(false);

    if (restPaused) {
      persistRest({
        endAtMs: null,
        remainingMs: nextRemainingMs,
        totalSeconds: nextTotalSec,
        paused: true,
        kind: restKind,
        upNextText: restUpNext,
      });
    } else {
      const endAtMs = Date.now() + nextRemainingMs;
      restEndMsRef.current = endAtMs;
      setRestActive(true);
      persistRest({
        endAtMs,
        remainingMs: nextRemainingMs,
        totalSeconds: nextTotalSec,
        paused: false,
        kind: restKind,
        upNextText: restUpNext,
      });
    }
  };

  const handleSkipRest = () => {
    unlockAudio();
    restEndMsRef.current = null;
    restRemainingMsRef.current = 0;
    restLastWarnSecRef.current = null;
    setRestActive(false);
    setRestPaused(false);
    setRestRemainingSec(0);
    setRestJustEnded(false);
    persistRest(null);
  };

  // Global workout pause/resume (properly freezes & resumes running timers)
  const handleTogglePause = () => {
    unlockAudio();
    setPaused((prev) => {
      const next = !prev;
      if (next) {
        if (holdRunning && holdEndMsRef.current !== null) {
          holdRemainingMsRef.current = Math.max(0, holdEndMsRef.current - Date.now());
          holdEndMsRef.current = null;
          setHoldRemainingSec(Math.ceil(holdRemainingMsRef.current / 1000));
        }
        if (restActive && !restPaused && restEndMsRef.current !== null) {
          restRemainingMsRef.current = Math.max(0, restEndMsRef.current - Date.now());
          restEndMsRef.current = null;
          setRestRemainingSec(Math.ceil(restRemainingMsRef.current / 1000));
        }
        void onUpdateSession(session.id, { elapsed_seconds: elapsedRef.current }, true);
      } else {
        if (holdRunning && holdRemainingMsRef.current > 0) {
          holdEndMsRef.current = Date.now() + holdRemainingMsRef.current;
        }
        if (restActive && !restPaused && restRemainingMsRef.current > 0) {
          const endAtMs = Date.now() + restRemainingMsRef.current;
          restEndMsRef.current = endAtMs;
          persistRest({
            endAtMs,
            remainingMs: restRemainingMsRef.current,
            totalSeconds: restTotalSec,
            paused: false,
            kind: restKind,
            upNextText: restUpNext,
          });
        }
      }
      return next;
    });
  };

  const completedSetsCount = sessionLogs.length;
  const progressPct =
    totalPlannedSets > 0 ? Math.min(100, Math.round((completedSetsCount / totalPlannedSets) * 100)) : 0;
  const skippedOrRemainingCount = Math.max(0, totalPlannedSets - completedSetsCount);

  // Manual set confirmation (the ONLY way a set is recorded!)
  const handleConfirmSet = async () => {
    if (!currentExercise || busy) return;
    unlockAudio();

    const parsedReps =
      currentExercise.exercise_type === 'reps'
        ? Math.max(0, Math.round(Number(actualRepsInput) || targetRepsForSet || 0))
        : null;

    const isLastSetOfExercise = currentSetIndex + 1 >= currentExercise.sets_count;
    const isLastExercise = safeExerciseIndex + 1 >= exercises.length;

    let nextExerciseIndex = safeExerciseIndex;
    let nextSetIndex = currentSetIndex + 1;
    let nextRestSeconds = currentExercise.rest_between_sets_seconds;
    let nextRestKind: 'set' | 'exercise' = 'set';
    let nextUpNextText = t.workouts.upNextSet(nextSetIndex + 1, currentExercise.name);

    if (isLastSetOfExercise) {
      if (isLastExercise) {
        nextExerciseIndex = exercises.length;
        nextSetIndex = 0;
        nextRestSeconds = 0;
      } else {
        const upcoming = exercises[safeExerciseIndex + 1];
        nextExerciseIndex = safeExerciseIndex + 1;
        nextSetIndex = 0;
        nextRestSeconds = currentExercise.rest_between_exercises_seconds;
        nextRestKind = 'exercise';
        nextUpNextText = t.workouts.upNextExercise(upcoming.name);
      }
    }

    // Stop any running hold timer before advancing
    holdEndMsRef.current = null;
    setHoldRunning(false);
    setHoldFinished(false);
    setRestJustEnded(false);

    // Count unique set logs accurately (re-confirming the same set shouldn't inflate count)
    const alreadyLoggedForThisSet = Boolean(
      confirmedSetsByExercise.get(currentExercise.id)?.has(currentSetNumber)
    );
    const nextTotalCompleted = alreadyLoggedForThisSet
      ? completedSetsCount
      : completedSetsCount + 1;

    setBusy(true);
    try {
      const res = await onLogSet({
        session_id: session.id,
        exercise_id: currentExercise.id,
        exercise_name: currentExercise.name,
        exercise_type: currentExercise.exercise_type,
        set_number: currentSetNumber,
        target_reps: targetRepsForSet,
        actual_reps: parsedReps,
        duration_seconds: currentExercise.exercise_type === 'timed' ? targetDurationForSet : null,
        next_exercise_index: nextExerciseIndex,
        next_set_index: nextSetIndex,
        elapsed_seconds: elapsedRef.current,
        total_sets_completed: nextTotalCompleted,
      });

      if (res.ok) {
        playSetConfirmSound(soundPrefsRef.current);
        if (isLastSetOfExercise && isLastExercise) {
          handleSkipRest();
        } else if (nextRestSeconds > 0) {
          startRestCountdown(nextRestSeconds, nextRestKind, nextUpNextText);
        } else {
          handleSkipRest();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  // Skip current set WITHOUT logging or counting it as completed
  const handleSkipSet = async () => {
    if (!currentExercise || busy) return;
    unlockAudio();
    handleSkipRest();
    holdEndMsRef.current = null;
    setHoldRunning(false);
    setHoldFinished(false);

    const isLastSetOfExercise = currentSetIndex + 1 >= currentExercise.sets_count;
    const isLastExercise = safeExerciseIndex + 1 >= exercises.length;

    const nextExerciseIndex = isLastSetOfExercise
      ? isLastExercise
        ? exercises.length
        : safeExerciseIndex + 1
      : safeExerciseIndex;
    const nextSetIndex = isLastSetOfExercise ? 0 : currentSetIndex + 1;

    setBusy(true);
    try {
      await onUpdateSession(session.id, {
        current_exercise_index: nextExerciseIndex,
        current_set_index: nextSetIndex,
        elapsed_seconds: elapsedRef.current,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJumpToExercise = async (targetIdx: number) => {
    if (busy || targetIdx < 0 || targetIdx >= exercises.length) return;
    unlockAudio();
    handleSkipRest();
    holdEndMsRef.current = null;
    setHoldRunning(false);
    setHoldFinished(false);

    // Pick first unconfirmed set in that exercise, otherwise set 1
    const targetEx = exercises[targetIdx];
    const doneSetNums = confirmedSetsByExercise.get(targetEx.id);
    let nextSetIdx = 0;
    if (doneSetNums) {
      for (let i = 0; i < targetEx.sets_count; i++) {
        if (!doneSetNums.has(i + 1)) {
          nextSetIdx = i;
          break;
        }
      }
    }

    setBusy(true);
    try {
      await onUpdateSession(session.id, {
        current_exercise_index: targetIdx,
        current_set_index: nextSetIdx,
        elapsed_seconds: elapsedRef.current,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmFinish = async () => {
    setFinishConfirmOpen(false);
    unlockAudio();
    persistRest(null);
    holdEndMsRef.current = null;
    restEndMsRef.current = null;
    setHoldRunning(false);
    setRestActive(false);

    const res = await onFinishSession(session.id, elapsedRef.current, completedSetsCount);
    if (res.ok && completedSetsCount > 0) {
      playWorkoutCompleteSound(soundPrefsRef.current);
    }
  };

  const adjustReps = (delta: number) => {
    const current = Number(actualRepsInput);
    const base = Number.isFinite(current) ? current : targetRepsForSet ?? 0;
    const next = Math.max(0, Math.round(base + delta));
    setActualRepsInput(String(next));
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  if (exercises.length === 0) {
    return (
      <div className="rounded-xl border border-white/[0.1] bg-[#18181f]/90 p-8 text-center backdrop-blur-md">
        <p className="text-base font-medium text-zinc-100">{t.workouts.emptySessionTitle}</p>
        <p className="mt-2 text-sm text-zinc-400">{t.workouts.emptySessionDesc}</p>
        <button
          type="button"
          onClick={() => void handleConfirmFinish()}
          className="mt-6 min-h-[42px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
        >
          {t.workouts.finishSession}
        </button>
      </div>
    );
  }

  // Ring progress math
  const holdFraction =
    targetDurationForSet && targetDurationForSet > 0
      ? Math.min(1, Math.max(0, holdRemainingSec / targetDurationForSet))
      : 0;
  const holdDashOffset = RING_CIRCUMFERENCE * (1 - holdFraction);

  const restFraction =
    restTotalSec > 0 ? Math.min(1, Math.max(0, restRemainingSec / restTotalSec)) : 0;
  const restDashOffset = RING_CIRCUMFERENCE * (1 - restFraction);

  const isCurrentSetAlreadyLogged = currentExercise
    ? Boolean(confirmedSetsByExercise.get(currentExercise.id)?.has(currentSetNumber))
    : false;

  return (
    <div className="space-y-5">
      {/* Top Progress Header */}
      <div className="rounded-xl border border-white/[0.12] bg-[#18181f]/92 p-4 backdrop-blur-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {onCollapseToPrograms && (
                <button
                  type="button"
                  onClick={onCollapseToPrograms}
                  className="inline-flex items-center gap-1 rounded-md border border-white/[0.12] bg-[#121217] px-2.5 py-1 text-xs text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
                >
                  <BackIcon className="h-3.5 w-3.5" />
                  {t.workouts.viewPrograms}
                </button>
              )}
              <span className="text-xs font-medium text-red-400">{t.workouts.activeWorkoutLabel}</span>
            </div>
            <h2 className="mt-2 truncate text-xl font-semibold text-white sm:text-2xl">
              {session.routine_name}
            </h2>
          </div>

          <div className="flex items-center gap-4 sm:gap-5">
            <div className="text-end">
              <p className="text-[11px] text-zinc-400">{t.workouts.durationLabel}</p>
              <p className="font-mono text-lg font-medium tabular-nums text-white sm:text-xl" dir="ltr">
                {formatMMSS(elapsedSeconds)}
              </p>
            </div>
            <div className="h-9 w-px bg-white/[0.12]" />
            <div className="text-end">
              <p className="text-[11px] text-zinc-400">{t.workouts.setsLabel}</p>
              <p className="font-mono text-lg font-medium tabular-nums text-white sm:text-xl" dir="ltr">
                {completedSetsCount}/{totalPlannedSets}
              </p>
            </div>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className={`h-full rounded-full bg-red-600 transition-transform duration-300 ${
              isRtl ? 'origin-right' : 'origin-left'
            }`}
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <span>
            {t.workouts.overallProgress}:{' '}
            <span className="font-mono tabular-nums text-zinc-200">{progressPct}%</span>
          </span>
          {paused && <span className="font-medium text-red-400">{t.workouts.pausedBadge}</span>}
        </div>

        {/* Sound Controls Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                const next = { ...soundPrefs, enabled: !soundPrefs.enabled };
                updateSoundPrefs(next);
                if (next.enabled) playStartSignal(next);
              }}
              aria-label={soundPrefs.enabled ? t.workouts.soundOff : t.workouts.soundOn}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                soundPrefs.enabled
                  ? 'border-white/[0.14] bg-[#121217] text-zinc-100 hover:border-red-600/60'
                  : 'border-red-900/50 bg-red-950/30 text-red-300 hover:bg-red-950/50'
              }`}
            >
              {soundPrefs.enabled ? (
                <Volume2 className="h-3.5 w-3.5 text-red-500" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{t.workouts.soundTitle}</span>
            </button>

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                dir="ltr"
                aria-label={t.workouts.volumeLabel}
                value={soundPrefs.enabled ? Math.round(soundPrefs.volume * 100) : 0}
                onChange={(e) => {
                  const vol = Number(e.target.value) / 100;
                  updateSoundPrefs({ enabled: vol > 0, volume: vol > 0 ? vol : soundPrefs.volume });
                }}
                className="h-1.5 w-20 cursor-pointer appearance-none rounded-full bg-white/[0.15] accent-red-600 sm:w-28"
              />
              <span className="w-8 font-mono text-[11px] tabular-nums text-zinc-400" dir="ltr">
                {soundPrefs.enabled ? `${Math.round(soundPrefs.volume * 100)}%` : '0%'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={!soundPrefs.enabled}
            onClick={() => {
              unlockAudio();
              playHoldCompleteSound(soundPrefsRef.current);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] px-2.5 text-xs text-zinc-300 transition-colors hover:border-white/[0.25] hover:text-white disabled:opacity-40"
          >
            <BellRing className="h-3.5 w-3.5 text-red-400" />
            {t.workouts.testSound}
          </button>
        </div>
      </div>

      {/* Rest Complete Subtle Notice */}
      {restJustEnded && !restActive && !allExercisesDone && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-950/35 px-4 py-3 text-sm text-red-100">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-4 w-4 shrink-0 text-red-400" />
            <span className="font-medium">{t.workouts.restCompleteNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setRestJustEnded(false)}
            className="text-xs text-red-200 underline-offset-2 hover:underline"
          >
            {t.common.close}
          </button>
        </div>
      )}

      {/* Rest Timer Panel */}
      {restActive && (
        <div className="rounded-xl border border-red-600/45 bg-[#1a1114]/95 p-5 text-center shadow-[0_16px_48px_rgba(220,38,38,0.12)] backdrop-blur-md sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-300">
            {restKind === 'exercise'
              ? t.workouts.restBeforeNextExerciseTitle
              : t.workouts.restBetweenSetsTitle}
          </p>

          {/* Circular Rest Countdown */}
          <div className="relative mx-auto mt-4 flex h-44 w-44 items-center justify-center sm:h-48 sm:w-48">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
              <circle
                cx="100"
                cy="100"
                r={RING_RADIUS}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="8"
              />
              <circle
                cx="100"
                cy="100"
                r={RING_RADIUS}
                fill="none"
                stroke={restRemainingSec <= 3 ? '#f87171' : '#dc2626'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={restDashOffset}
                className="transition-[stroke-dashoffset] duration-150 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-mono text-4xl font-light tracking-wider tabular-nums sm:text-5xl ${
                  restRemainingSec <= 3 ? 'text-red-300' : 'text-white'
                }`}
                dir="ltr"
              >
                {formatMMSS(restRemainingSec)}
              </span>
              {(restPaused || paused) && (
                <span className="mt-1 text-[11px] font-medium text-red-400">
                  {t.workouts.pausedBadge}
                </span>
              )}
            </div>
          </div>

          {restUpNext && <p className="mt-3 text-sm text-zinc-200">{restUpNext}</p>}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={togglePauseRest}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/[0.15] bg-[#121217] px-4 text-xs font-medium text-white transition-colors hover:border-red-500/60 whitespace-nowrap"
            >
              {restPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-red-500" />
                  {t.workouts.resumeRest}
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-red-500" />
                  {t.workouts.pauseRest}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleAddExtraRest(15)}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-red-900/70 bg-black/35 px-3.5 text-xs font-mono font-medium tabular-nums text-zinc-100 hover:bg-red-950/50 whitespace-nowrap"
              dir="ltr"
            >
              {t.workouts.addRestSeconds(15)}
            </button>
            <button
              type="button"
              onClick={() => handleAddExtraRest(30)}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-red-900/70 bg-black/35 px-3.5 text-xs font-mono font-medium tabular-nums text-zinc-100 hover:bg-red-950/50 whitespace-nowrap"
              dir="ltr"
            >
              {t.workouts.addRestSeconds(30)}
            </button>
            <button
              type="button"
              onClick={handleSkipRest}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
            >
              <SkipForward className="h-3.5 w-3.5" />
              {t.workouts.skipRest}
            </button>
          </div>
        </div>
      )}

      {/* Main Active Card or End-of-Queue Summary */}
      {allExercisesDone ? (
        <div className="rounded-xl border border-white/[0.12] bg-[#18181f]/92 p-6 text-center backdrop-blur-md sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-600/40 bg-red-950/40">
            <CheckCircle2 className="h-6 w-6 text-red-500" />
          </div>
          <h3 className="mt-4 text-xl font-semibold text-white">
            {t.workouts.allExercisesReachedTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-300">
            {t.workouts.allExercisesReachedDesc(completedSetsCount, totalPlannedSets)}
          </p>
          {skippedOrRemainingCount > 0 && (
            <p className="mx-auto mt-3 max-w-md rounded-lg border border-white/[0.08] bg-[#121217] px-3.5 py-2 text-xs text-zinc-400">
              {t.workouts.unconfirmedWarning(skippedOrRemainingCount)}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleConfirmFinish()}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-red-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              <Check className="h-4 w-4 stroke-[2.5]" />
              {t.workouts.finishAndSave}
            </button>
          </div>
        </div>
      ) : (
        currentExercise && (
          <div className="rounded-xl border border-white/[0.12] bg-[#18181f]/92 p-5 backdrop-blur-md sm:p-8">
            {/* Exercise Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.09] pb-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span className="font-mono tabular-nums">
                    {t.workouts.exerciseOfTotal(safeExerciseIndex + 1, exercises.length)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-400">
                    {currentExercise.exercise_type === 'timed'
                      ? t.workouts.holdTypeBadge
                      : t.workouts.repsTypeBadge}
                  </span>
                </div>
                <h3 className="mt-1.5 text-2xl font-semibold text-white sm:text-3xl">
                  {currentExercise.name}
                </h3>
                {currentExercise.notes && (
                  <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                    {currentExercise.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-start gap-1 text-xs text-zinc-300 sm:items-end">
                <p>
                  {t.workouts.currentSetLabel}:{' '}
                  <span className="font-mono text-base font-semibold tabular-nums text-white" dir="ltr">
                    {currentSetNumber}/{currentExercise.sets_count}
                  </span>
                </p>
                <p className="text-zinc-400">
                  {t.workouts.remainingSetsLabel}:{' '}
                  <span className="font-mono tabular-nums text-zinc-200">{remainingSetsForCurrent}</span>
                </p>
                <p className="text-zinc-400">
                  {t.workouts.restDurationLabel(nextRestForCurrent)}
                </p>
              </div>
            </div>

            {/* Interactive Exercise Area */}
            <div className="py-7 text-center sm:py-9">
              {currentExercise.exercise_type === 'reps' ? (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs text-zinc-400">{t.workouts.targetRepsLabel}</p>
                    <p className="mt-2 flex items-baseline justify-center gap-2">
                      <span className="font-mono text-6xl font-light tabular-nums text-white sm:text-7xl" dir="ltr">
                        {targetRepsForSet}
                      </span>
                      <span className="text-base text-zinc-400">{t.workouts.repsUnit}</span>
                    </p>
                  </div>

                  <div className="mx-auto max-w-[260px] pt-1">
                    <label htmlFor="actual-reps" className="mb-2 block text-xs text-zinc-400">
                      {t.workouts.actualRepsLabel}
                    </label>
                    <div className="flex items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => adjustReps(-1)}
                        aria-label={t.workouts.decreaseReps}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#121217] text-zinc-200 transition-colors hover:border-red-600/60 hover:text-white"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        id="actual-reps"
                        type="number"
                        min={0}
                        dir="ltr"
                        value={actualRepsInput}
                        onChange={(e) => setActualRepsInput(e.target.value)}
                        className="h-12 w-24 rounded-xl border border-white/[0.14] bg-[#121217] text-center font-mono text-2xl font-medium tabular-nums text-white focus:border-red-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => adjustReps(1)}
                        aria-label={t.workouts.increaseReps}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#121217] text-zinc-200 transition-colors hover:border-red-600/60 hover:text-white"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <p className="text-sm text-zinc-300">
                    {t.workouts.targetHoldLabel}:{' '}
                    <span className="font-mono font-semibold tabular-nums text-white" dir="ltr">
                      {targetDurationForSet}
                    </span>{' '}
                    {t.workouts.secondsUnit}
                  </p>

                  {/* Circular Hold Countdown Dial */}
                  <div className="relative mx-auto flex h-52 w-52 items-center justify-center sm:h-60 sm:w-60">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
                      <circle
                        cx="100"
                        cy="100"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="100"
                        cy="100"
                        r={RING_RADIUS}
                        fill="none"
                        stroke={holdFinished ? '#ef4444' : '#dc2626'}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={holdDashOffset}
                        className="transition-[stroke-dashoffset] duration-150 ease-linear"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span
                        className={`font-mono text-5xl font-light tracking-wider tabular-nums sm:text-6xl ${
                          holdFinished ? 'text-red-400' : 'text-white'
                        }`}
                        dir="ltr"
                      >
                        {formatMMSS(holdRemainingSec)}
                      </span>
                      <span className="mt-1.5 text-[11px] font-medium text-zinc-400">
                        {holdFinished
                          ? t.workouts.timerFinishedShort
                          : holdRunning
                            ? paused
                              ? t.workouts.pausedBadge
                              : `${currentSetNumber}/${currentExercise.sets_count}`
                            : holdStarted
                              ? t.workouts.pausedBadge
                              : t.workouts.holdTypeBadge}
                      </span>
                    </div>
                  </div>

                  {/* Finished Timer Alert — NEVER auto-completes! */}
                  {holdFinished ? (
                    <div className="mx-auto max-w-md rounded-xl border border-red-500/50 bg-red-950/40 px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-2 text-sm font-semibold text-red-200">
                        <BellRing className="h-4 w-4 text-red-400" />
                        <span>{t.workouts.timerFinishedTitle}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                        {t.workouts.timerFinishedPrompt}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400">
                      {holdRunning && !paused
                        ? t.workouts.timerHintRunning
                        : holdStarted
                          ? t.workouts.timerHintPaused
                          : t.workouts.timerHintReady}
                    </p>
                  )}

                  {/* Hold Timer Controls */}
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {!holdFinished && (
                      <button
                        type="button"
                        onClick={holdRunning ? pauseHoldTimer : startOrResumeHoldTimer}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/[0.15] bg-[#121217] px-5 text-sm font-medium text-white transition-colors hover:border-red-600/70"
                      >
                        {holdRunning ? (
                          <>
                            <Pause className="h-4 w-4 text-red-500" />
                            {t.workouts.pauseTimer}
                          </>
                        ) : (
                          <>
                            <Timer className="h-4 w-4 text-red-500" />
                            {holdStarted ? t.workouts.resumeTimer : t.workouts.startTimer}
                          </>
                        )}
                      </button>
                    )}

                    {(holdStarted || holdFinished) && (
                      <button
                        type="button"
                        onClick={repeatHoldTimer}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/[0.14] bg-[#121217] px-4 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                      >
                        <RotateCcw className="h-4 w-4 text-zinc-300" />
                        {t.workouts.repeatTimer}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Primary Manual Confirmation Action */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:justify-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmSet()}
                  className={`inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-8 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                    holdFinished
                      ? 'bg-red-600 shadow-[0_0_24px_rgba(220,38,38,0.4)] hover:bg-red-500'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  <Check className="h-5 w-5 stroke-[2.5]" />
                  {t.workouts.confirmSetBtn(currentSetNumber)}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSkipSet()}
                  className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#121217] px-4 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-50 whitespace-nowrap"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {t.workouts.skipSetBtn}
                </button>
              </div>

              <p className="text-[11px] text-zinc-500">
                {isCurrentSetAlreadyLogged
                  ? t.workouts.exerciseSetsDone(
                      confirmedSetsByExercise.get(currentExercise.id)?.size ?? 0,
                      currentExercise.sets_count
                    )
                  : t.workouts.manualConfirmNote}
              </p>
            </div>

            {/* Previous / Next Exercise Row */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs sm:text-sm">
              <button
                type="button"
                disabled={busy || safeExerciseIndex === 0}
                onClick={() => void handleJumpToExercise(safeExerciseIndex - 1)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-30 whitespace-nowrap"
              >
                {t.workouts.previousExerciseBtn}
              </button>

              {nextExercise && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-zinc-400">
                    {t.workouts.nextExerciseLabel}:{' '}
                    <strong className="font-medium text-zinc-200">{nextExercise.name}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleJumpToExercise(safeExerciseIndex + 1)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] px-3.5 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white whitespace-nowrap"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    {t.workouts.skipExerciseBtn}
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* Compact Exercise Queue */}
      <div className="rounded-xl border border-white/[0.09] bg-[#18181f]/82 p-4 backdrop-blur-md sm:p-5">
        <p className="mb-3 text-xs font-medium text-zinc-400">{t.workouts.sessionQueueTitle}</p>
        <div className="flex flex-wrap gap-2">
          {exercises.map((ex, idx) => {
            const doneCount = confirmedSetsByExercise.get(ex.id)?.size ?? 0;
            const isDone = doneCount >= ex.sets_count;
            const isCurrent = !allExercisesDone && idx === safeExerciseIndex;
            return (
              <button
                key={ex.id}
                type="button"
                disabled={busy}
                onClick={() => void handleJumpToExercise(idx)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                  isCurrent
                    ? 'border-red-600/80 bg-red-950/35 text-white'
                    : isDone
                      ? 'border-white/[0.14] bg-white/[0.05] text-zinc-200 hover:border-zinc-500'
                      : 'border-white/[0.08] bg-[#121217] text-zinc-300 hover:border-zinc-500 hover:text-white'
                }`}
              >
                {isDone && <Check className="h-3.5 w-3.5 text-red-400" />}
                <span className="font-medium">{ex.name}</span>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400" dir="ltr">
                  {doneCount}/{ex.sets_count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Session Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleTogglePause}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/[0.12] bg-[#18181f] px-4 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap"
        >
          {paused ? (
            <>
              <Play className="h-4 w-4 text-red-500" />
              {t.workouts.resumeWorkoutBtn}
            </>
          ) : (
            <>
              <Pause className="h-4 w-4 text-red-500" />
              {t.workouts.pauseWorkout}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setFinishConfirmOpen(true)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-red-900/60 bg-[#221215] px-4 text-sm font-medium text-red-200 transition-colors hover:bg-red-950/70 whitespace-nowrap"
        >
          <Square className="h-3.5 w-3.5" />
          {t.workouts.finishWorkout}
        </button>
      </div>

      {/* Confirm Finish Dialog */}
      <ConfirmDialog
        open={finishConfirmOpen}
        title={t.workouts.confirmFinishTitle}
        confirmLabel={t.workouts.confirmFinishBtn}
        description={
          completedSetsCount > 0
            ? t.workouts.confirmFinishWithSets(completedSetsCount, totalPlannedSets)
            : t.workouts.confirmFinishNoSets
        }
        onCancel={() => setFinishConfirmOpen(false)}
        onConfirm={() => void handleConfirmFinish()}
      />
    </div>
  );
};
