import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, Plus, SkipForward, Square, Timer } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type { WorkoutExercise, WorkoutSession, WorkoutSetLog } from '../types/database';
import { playTimerChime, unlockAudio } from '../lib/sound';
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
  onFinishSession: (sessionId: string, elapsedSeconds: number, totalSetsCompleted: number) => Promise<ActionResult>;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ActiveWorkoutPanel: React.FC<ActiveWorkoutPanelProps> = ({
  session,
  exercises,
  sessionLogs,
  onLogSet,
  onUpdateSession,
  onFinishSession,
}) => {
  const totalPlannedSets = useMemo(
    () => exercises.reduce((sum, ex) => sum + Math.max(1, ex.sets_count), 0),
    [exercises]
  );

  const safeExerciseIndex = Math.min(Math.max(0, session.current_exercise_index), Math.max(0, exercises.length - 1));
  const currentExercise = exercises[safeExerciseIndex] ?? null;
  const nextExercise = exercises[safeExerciseIndex + 1] ?? null;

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
      ? currentExercise.duration_seconds ?? 30
      : null;

  const remainingSetsForCurrent = currentExercise
    ? Math.max(0, currentExercise.sets_count - currentSetIndex)
    : 0;

  const [paused, setPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(session.elapsed_seconds);

  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restActive, setRestActive] = useState<boolean>(false);
  const [restLabel, setRestLabel] = useState<string>('راحة بين المجموعات');

  const [exerciseTimerRemaining, setExerciseTimerRemaining] = useState<number>(targetDurationForSet ?? 0);
  const [exerciseTimerRunning, setExerciseTimerRunning] = useState<boolean>(false);
  const [exerciseTimerFinished, setExerciseTimerFinished] = useState<boolean>(false);

  const [actualRepsInput, setActualRepsInput] = useState<string>(targetRepsForSet ? String(targetRepsForSet) : '');
  const [busy, setBusy] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);
  const [allExercisesDone, setAllExercisesDone] = useState(
    exercises.length > 0 && session.current_exercise_index >= exercises.length
  );

  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;

  // Sync actual reps input and timed exercise countdown when exercise/set changes
  useEffect(() => {
    setActualRepsInput(targetRepsForSet ? String(targetRepsForSet) : '');
    setExerciseTimerRemaining(targetDurationForSet ?? 0);
    setExerciseTimerRunning(false);
    setExerciseTimerFinished(false);
  }, [currentExercise?.id, currentSetIndex, targetRepsForSet, targetDurationForSet]);

  // Global workout elapsed clock
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  // Periodically sync elapsed seconds to Firebase (every 15 seconds) so refresh restores close to exact time
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      void onUpdateSession(session.id, { elapsed_seconds: elapsedRef.current }, true);
    }, 15000);
    return () => window.clearInterval(id);
  }, [paused, session.id, onUpdateSession]);

  // Rest timer countdown
  useEffect(() => {
    if (!restActive || paused) return;
    const id = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestActive(false);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restActive, paused]);

  // Timed exercise countdown (never auto-completes the set!)
  useEffect(() => {
    if (!exerciseTimerRunning || paused) return;
    const id = window.setInterval(() => {
      setExerciseTimerRemaining((prev) => {
        if (prev <= 1) {
          setExerciseTimerRunning(false);
          setExerciseTimerFinished(true);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [exerciseTimerRunning, paused]);

  const completedSetsCount = sessionLogs.length;
  const progressPct = totalPlannedSets > 0 ? Math.min(100, Math.round((completedSetsCount / totalPlannedSets) * 100)) : 0;

  const handleCompleteSet = async () => {
    if (!currentExercise || busy) return;
    unlockAudio();

    const parsedReps =
      currentExercise.exercise_type === 'reps'
        ? Math.max(0, Number(actualRepsInput) || targetRepsForSet || 0)
        : null;

    const isLastSetOfExercise = currentSetIndex + 1 >= currentExercise.sets_count;
    const isLastExercise = safeExerciseIndex + 1 >= exercises.length;

    let nextExerciseIndex = safeExerciseIndex;
    let nextSetIndex = currentSetIndex + 1;
    let nextRestSeconds = currentExercise.rest_between_sets_seconds;
    let nextRestLabel = 'راحة بين المجموعات';

    if (isLastSetOfExercise) {
      if (isLastExercise) {
        nextExerciseIndex = exercises.length;
        nextSetIndex = 0;
        nextRestSeconds = 0;
      } else {
        nextExerciseIndex = safeExerciseIndex + 1;
        nextSetIndex = 0;
        nextRestSeconds = currentExercise.rest_between_exercises_seconds;
        nextRestLabel = 'راحة قبل التمرين التالي';
      }
    }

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
        total_sets_completed: completedSetsCount + 1,
      });

      if (res.ok) {
        setExerciseTimerRunning(false);
        setExerciseTimerFinished(false);
        if (isLastSetOfExercise && isLastExercise) {
          setAllExercisesDone(true);
          setRestActive(false);
          setRestRemaining(0);
        } else if (nextRestSeconds > 0) {
          setRestLabel(nextRestLabel);
          setRestRemaining(nextRestSeconds);
          setRestActive(true);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleNextExercise = async () => {
    if (!nextExercise || busy) return;
    unlockAudio();
    setRestActive(false);
    setRestRemaining(0);
    setBusy(true);
    try {
      await onUpdateSession(session.id, {
        current_exercise_index: safeExerciseIndex + 1,
        current_set_index: 0,
        elapsed_seconds: elapsedRef.current,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddExtraRest = (seconds: number) => {
    unlockAudio();
    setRestRemaining((prev) => prev + seconds);
    setRestActive(true);
  };

  const handleSkipRest = () => {
    setRestActive(false);
    setRestRemaining(0);
  };

  const handleTogglePause = () => {
    unlockAudio();
    setPaused((prev) => {
      const next = !prev;
      if (next) {
        void onUpdateSession(session.id, { elapsed_seconds: elapsedRef.current }, true);
      }
      return next;
    });
  };

  if (exercises.length === 0) {
    return (
      <div className="rounded-xl border border-[#222228] bg-[#0e0e11] p-8 text-center">
        <p className="text-base font-medium text-zinc-200">لا توجد تمارين مرتبطة بهذا البرنامج.</p>
        <p className="mt-2 text-sm text-zinc-500">يمكنك إنهاء الجلسة الحالية والعودة للبرامج.</p>
        <button
          type="button"
          onClick={() => void onFinishSession(session.id, elapsedSeconds, completedSetsCount)}
          className="mt-6 min-h-[42px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
        >
          إنهاء الجلسة
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Progress Header */}
      <div className="rounded-xl border border-[#222228] bg-[#111114] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-400">التمرين النشط</p>
            <h2 className="mt-1 text-xl font-semibold text-white">{session.routine_name}</h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-left">
              <p className="text-xs text-zinc-500">المدة</p>
              <p className="font-mono text-lg font-medium tabular-nums text-white" dir="ltr">
                {formatMMSS(elapsedSeconds)}
              </p>
            </div>
            <div className="h-8 w-px bg-[#27272e]" />
            <div className="text-left">
              <p className="text-xs text-zinc-500">المجموعات</p>
              <p className="font-mono text-lg font-medium tabular-nums text-white" dir="ltr">
                {completedSetsCount}/{totalPlannedSets}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[#1f1f26]">
          <div
            className="h-full origin-right rounded-full bg-red-600 transition-transform duration-300"
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
          <span>
            التقدم الكلي: <span className="font-mono tabular-nums text-zinc-300">{progressPct}%</span>
          </span>
          {paused && <span className="font-medium text-red-400">متوقف مؤقتاً</span>}
        </div>
      </div>

      {/* Rest Timer Banner */}
      {restActive && (
        <div className="rounded-xl border border-red-900/60 bg-[#170b0d] p-6 text-center">
          <p className="text-xs font-medium text-red-300">{restLabel}</p>
          <p className="mt-2 font-mono text-5xl font-light tracking-wider tabular-nums text-white" dir="ltr">
            {formatMMSS(restRemaining)}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => handleAddExtraRest(15)}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-red-900/70 bg-black/30 px-3.5 text-xs font-medium text-zinc-100 hover:bg-red-950/50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              15 ثانية
            </button>
            <button
              type="button"
              onClick={() => handleAddExtraRest(30)}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-red-900/70 bg-black/30 px-3.5 text-xs font-medium text-zinc-100 hover:bg-red-950/50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              30 ثانية
            </button>
            <button
              type="button"
              onClick={handleSkipRest}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
            >
              <SkipForward className="h-3.5 w-3.5" />
              تخطي الراحة
            </button>
          </div>
        </div>
      )}

      {/* Completion Ready State or Active Exercise Card */}
      {allExercisesDone ? (
        <div className="rounded-xl border border-[#222228] bg-[#111114] p-8 text-center">
          <h3 className="text-xl font-semibold text-white">أنهيت جميع التمارين المجدولة</h3>
          <p className="mt-2 text-sm text-zinc-400">
            تم تأكيد <span className="font-mono tabular-nums text-white">{completedSetsCount}</span> مجموعة. اضغط إنهاء التمرين لحفظ الجلسة في سجل التمارين.
          </p>
          <button
            type="button"
            onClick={() => void onFinishSession(session.id, elapsedSeconds, completedSetsCount)}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-6 text-sm font-medium text-white hover:bg-red-700"
          >
            <Check className="h-4 w-4" />
            إنهاء التمرين وحفظه
          </button>
        </div>
      ) : (
        currentExercise && (
          <div className="rounded-xl border border-[#222228] bg-[#0e0e11] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1d1d22] pb-5">
              <div>
                <p className="text-xs text-zinc-500">
                  التمرين <span className="font-mono tabular-nums">{safeExerciseIndex + 1}</span> من{' '}
                  <span className="font-mono tabular-nums">{exercises.length}</span>
                </p>
                <h3 className="mt-1 text-2xl font-semibold text-white">{currentExercise.name}</h3>
                {currentExercise.notes && (
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{currentExercise.notes}</p>
                )}
              </div>

              <div className="text-left text-xs text-zinc-400">
                <p>
                  المجموعة الحالية:{' '}
                  <span className="font-mono text-sm font-semibold tabular-nums text-white">
                    {currentSetNumber}/{currentExercise.sets_count}
                  </span>
                </p>
                <p className="mt-1">
                  المتبقي:{' '}
                  <span className="font-mono tabular-nums text-zinc-200">{remainingSetsForCurrent}</span>
                </p>
              </div>
            </div>

            {/* Target & Timed / Reps Input */}
            <div className="py-8 text-center">
              {currentExercise.exercise_type === 'reps' ? (
                <div className="space-y-4">
                  <p className="text-sm text-zinc-400">
                    الهدف لهذه المجموعة:{' '}
                    <span className="font-mono text-lg font-semibold tabular-nums text-white">
                      {targetRepsForSet}
                    </span>{' '}
                    تكرار
                  </p>
                  <div className="mx-auto max-w-[200px]">
                    <label htmlFor="actual-reps" className="mb-1.5 block text-xs text-zinc-500">
                      التكرارات الفعلية (قبل التأكيد)
                    </label>
                    <input
                      id="actual-reps"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={actualRepsInput}
                      onChange={(e) => setActualRepsInput(e.target.value)}
                      className="h-14 w-full rounded-xl border border-[#2c2c34] bg-[#080809] text-center font-mono text-2xl font-medium tabular-nums text-white focus:border-red-600 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-zinc-400">
                    المدة المستهدفة:{' '}
                    <span className="font-mono tabular-nums text-zinc-200">{targetDurationForSet} ثانية</span>
                  </p>
                  <p
                    className={`font-mono text-6xl font-light tracking-wider tabular-nums ${
                      exerciseTimerFinished ? 'text-red-500' : 'text-white'
                    }`}
                    dir="ltr"
                  >
                    {formatMMSS(exerciseTimerRemaining)}
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        unlockAudio();
                        setExerciseTimerFinished(false);
                        setExerciseTimerRunning((v) => !v);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#2e2e36] bg-[#16161b] px-4 text-sm font-medium text-white hover:border-red-600/60"
                    >
                      <Timer className="h-4 w-4 text-red-500" />
                      {exerciseTimerRunning ? 'إيقاف المؤقت' : 'تشغيل المؤقت'}
                    </button>
                    {exerciseTimerFinished && (
                      <span className="text-xs font-medium text-red-400">
                        انتهى الوقت — أكّد إكمال المجموعة أدناه
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Primary Action */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-center">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCompleteSet()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-red-600 px-8 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                <Check className="h-4 w-4 stroke-[2.5]" />
                إكمال المجموعة {currentSetNumber}
              </button>
            </div>

            {/* Next Exercise Preview */}
            {nextExercise && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#1d1d22] pt-4 text-sm">
                <span className="text-zinc-400">
                  التمرين التالي: <strong className="font-medium text-zinc-200">{nextExercise.name}</strong>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleNextExercise()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#27272e] px-3.5 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-white whitespace-nowrap"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  التمرين التالي
                </button>
              </div>
            )}
          </div>
        )
      )}

      {/* Session Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleTogglePause}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#27272e] bg-[#111114] px-4 text-sm font-medium text-zinc-200 hover:border-zinc-600 hover:text-white whitespace-nowrap"
        >
          {paused ? <Play className="h-4 w-4 text-red-500" /> : <Pause className="h-4 w-4 text-red-500" />}
          {paused ? 'استئناف التمرين' : 'إيقاف مؤقت'}
        </button>

        <button
          type="button"
          onClick={() => setFinishConfirmOpen(true)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-red-900/60 bg-[#1a0b0d] px-4 text-sm font-medium text-red-200 hover:bg-red-950/60 whitespace-nowrap"
        >
          <Square className="h-3.5 w-3.5" />
          إنهاء التمرين
        </button>
      </div>

      {/* Confirm Finish */}
      <ConfirmDialog
        open={finishConfirmOpen}
        title="إنهاء التمرين"
        confirmLabel="إنهاء وحفظ"
        description={
          completedSetsCount > 0
            ? `تم تسجيل ${completedSetsCount} مجموعة مؤكدة. سيتم حفظ التمرين في سجل التمارين.`
            : 'لم تكمل أي مجموعة بعد. لن يُضاف هذا التمرين إلى سجل التمارين المكتملة.'
        }
        onCancel={() => setFinishConfirmOpen(false)}
        onConfirm={async () => {
          setFinishConfirmOpen(false);
          await onFinishSession(session.id, elapsedSeconds, completedSetsCount);
        }}
      />
    </div>
  );
};
