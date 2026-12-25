import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type {
  ExerciseType,
  WorkoutExercise,
  WorkoutRoutine,
  WorkoutSession,
  WorkoutSetLog,
} from '../types/database';
import { useLanguage } from '../lib/i18n';
import { playStartSignal, unlockAudio } from '../lib/sound';
import { ActiveWorkoutPanel } from '../components/ActiveWorkoutPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface WorkoutsPageProps {
  routines: WorkoutRoutine[];
  exercises: WorkoutExercise[];
  workoutSessions: WorkoutSession[];
  setLogs: WorkoutSetLog[];
  loading: boolean;
  onCreateRoutine: (input: { name: string; notes: string | null }) => Promise<ActionResult<WorkoutRoutine>>;
  onUpdateRoutine: (id: string, input: { name: string; notes: string | null }) => Promise<ActionResult>;
  onDeleteRoutine: (id: string) => Promise<ActionResult>;
  onCreateExercise: (input: {
    routine_id: string;
    name: string;
    exercise_type: ExerciseType;
    sets_count: number;
    target_reps: number[];
    duration_seconds: number | null;
    rest_between_sets_seconds: number;
    rest_between_exercises_seconds: number;
    notes: string | null;
  }) => Promise<ActionResult>;
  onUpdateExercise: (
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
  ) => Promise<ActionResult>;
  onDeleteExercise: (id: string) => Promise<ActionResult>;
  onReorderExercises: (routineId: string, exerciseId: string, direction: 'up' | 'down') => Promise<ActionResult>;
  onStartSession: (routine: WorkoutRoutine) => Promise<ActionResult<WorkoutSession>>;
  onUpdateSession: (
    id: string,
    patch: Partial<
      Pick<WorkoutSession, 'current_exercise_index' | 'current_set_index' | 'elapsed_seconds'>
    >,
    silent?: boolean
  ) => Promise<ActionResult>;
  onLogSet: (input: {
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
  }) => Promise<ActionResult>;
  onFinishSession: (
    sessionId: string,
    elapsedSeconds: number,
    totalSetsCompleted: number
  ) => Promise<ActionResult>;
}

export const WorkoutsPage: React.FC<WorkoutsPageProps> = ({
  routines,
  exercises,
  workoutSessions,
  setLogs,
  loading,
  onCreateRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onCreateExercise,
  onUpdateExercise,
  onDeleteExercise,
  onReorderExercises,
  onStartSession,
  onUpdateSession,
  onLogSet,
  onFinishSession,
}) => {
  const { t } = useLanguage();

  const [sessionCollapsed, setSessionCollapsed] = useState(false);
  const [startingRoutineId, setStartingRoutineId] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // Routine form
  const [routineFormOpen, setRoutineFormOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(null);
  const [routineName, setRoutineName] = useState('');
  const [routineNotes, setRoutineNotes] = useState('');
  const [routineError, setRoutineError] = useState<string | null>(null);

  // Exercise form
  const [exerciseRoutineId, setExerciseRoutineId] = useState<string | null>(null);
  const [editingExercise, setEditingExercise] = useState<WorkoutExercise | null>(null);
  const [exName, setExName] = useState('');
  const [exType, setExType] = useState<ExerciseType>('reps');
  const [exSetsCount, setExSetsCount] = useState<number>(3);
  const [exRepsList, setExRepsList] = useState<string[]>(['10', '10', '10']);
  const [exDuration, setExDuration] = useState<string>('45');
  const [exRestSets, setExRestSets] = useState<string>('60');
  const [exRestExercises, setExRestExercises] = useState<string>('90');
  const [exNotes, setExNotes] = useState('');
  const [exError, setExError] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const exercisesByRoutine = useMemo(() => {
    const map = new Map<string, WorkoutExercise[]>();
    for (const ex of exercises) {
      const list = map.get(ex.routine_id) ?? [];
      list.push(ex);
      map.set(ex.routine_id, list);
    }
    for (const [key, list] of map.entries()) {
      map.set(key, [...list].sort((a, b) => a.position - b.position));
    }
    return map;
  }, [exercises]);

  const activeSession = useMemo(
    () => workoutSessions.find((s) => s.status === 'active') ?? null,
    [workoutSessions]
  );

  const activeSessionExercises = useMemo(() => {
    if (!activeSession || !activeSession.routine_id) return [];
    return exercisesByRoutine.get(activeSession.routine_id) ?? [];
  }, [activeSession, exercisesByRoutine]);

  const activeSessionLogs = useMemo(() => {
    if (!activeSession) return [];
    return setLogs.filter((l) => l.session_id === activeSession.id);
  }, [activeSession, setLogs]);

  const handleStartRoutine = async (routine: WorkoutRoutine) => {
    setSessionNotice(null);
    if (activeSession) {
      if (activeSession.routine_id === routine.id) {
        setSessionCollapsed(false);
        return;
      }
      setSessionNotice(t.workouts.sessionActiveNotice);
      return;
    }
    const list = exercisesByRoutine.get(routine.id) ?? [];
    if (list.length === 0) {
      setSessionNotice(t.workouts.addExerciseToStart);
      return;
    }
    unlockAudio();
    setStartingRoutineId(routine.id);
    try {
      const res = await onStartSession(routine);
      if (res.ok) {
        playStartSignal();
        setSessionCollapsed(false);
      } else if (res.error) {
        setSessionNotice(res.error);
      }
    } finally {
      setStartingRoutineId(null);
    }
  };

  const resetRoutineForm = () => {
    setRoutineFormOpen(false);
    setEditingRoutine(null);
    setRoutineName('');
    setRoutineNotes('');
    setRoutineError(null);
  };

  const handleRoutineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoutineError(null);
    if (!routineName.trim()) {
      setRoutineError(t.workouts.errRoutineName);
      return;
    }
    const res = editingRoutine
      ? await onUpdateRoutine(editingRoutine.id, { name: routineName, notes: routineNotes || null })
      : await onCreateRoutine({ name: routineName, notes: routineNotes || null });

    if (res.ok) resetRoutineForm();
    else setRoutineError(res.error ?? t.workouts.errSaveRoutine);
  };

  const resetExerciseForm = () => {
    setExerciseRoutineId(null);
    setEditingExercise(null);
    setExName('');
    setExType('reps');
    setExSetsCount(3);
    setExRepsList(['10', '10', '10']);
    setExDuration('45');
    setExRestSets('60');
    setExRestExercises('90');
    setExNotes('');
    setExError(null);
  };

  const openEditExercise = (ex: WorkoutExercise) => {
    setExerciseRoutineId(ex.routine_id);
    setEditingExercise(ex);
    setExName(ex.name);
    setExType(ex.exercise_type);
    setExSetsCount(ex.sets_count);
    const list: string[] = [];
    for (let i = 0; i < ex.sets_count; i++) {
      list.push(String(ex.target_reps?.[i] ?? ex.target_reps?.[0] ?? 10));
    }
    setExRepsList(list);
    setExDuration(String(ex.duration_seconds ?? 45));
    setExRestSets(String(ex.rest_between_sets_seconds));
    setExRestExercises(String(ex.rest_between_exercises_seconds));
    setExNotes(ex.notes ?? '');
    setExError(null);
  };

  const handleSetsCountChange = (count: number) => {
    const safe = Math.min(20, Math.max(1, Math.round(count || 1)));
    setExSetsCount(safe);
    setExRepsList((prev) => {
      const next = [...prev];
      const fallback = next[next.length - 1] ?? '10';
      while (next.length < safe) next.push(fallback);
      return next.slice(0, safe);
    });
  };

  const handleExerciseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExError(null);
    if (!exerciseRoutineId) return;
    if (!exName.trim()) {
      setExError(t.workouts.errExerciseName);
      return;
    }

    const parsedReps = exRepsList.slice(0, exSetsCount).map((v) => Math.max(1, Math.round(Number(v) || 1)));
    const parsedDuration = exType === 'timed' ? Math.max(1, Math.round(Number(exDuration) || 30)) : null;
    const restSets = Math.max(0, Math.round(Number(exRestSets) || 0));
    const restEx = Math.max(0, Math.round(Number(exRestExercises) || 0));

    const payload = {
      name: exName.trim(),
      exercise_type: exType,
      sets_count: exSetsCount,
      target_reps: parsedReps,
      duration_seconds: parsedDuration,
      rest_between_sets_seconds: restSets,
      rest_between_exercises_seconds: restEx,
      notes: exNotes.trim() || null,
    };

    const res = editingExercise
      ? await onUpdateExercise(editingExercise.id, payload)
      : await onCreateExercise({ routine_id: exerciseRoutineId, ...payload });

    if (res.ok) resetExerciseForm();
    else setExError(res.error ?? t.workouts.errSaveExercise);
  };

  // Automatically display the active interactive workout session (including after page refresh)
  if (activeSession && !sessionCollapsed) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
        <ActiveWorkoutPanel
          session={activeSession}
          exercises={activeSessionExercises}
          sessionLogs={activeSessionLogs}
          onLogSet={onLogSet}
          onUpdateSession={onUpdateSession}
          onFinishSession={async (sessionId, elapsedSeconds, totalSetsCompleted) => {
            const res = await onFinishSession(sessionId, elapsedSeconds, totalSetsCompleted);
            if (res.ok) {
              setSessionCollapsed(false);
              setSessionNotice(null);
            }
            return res;
          }}
          onCollapseToPrograms={() => setSessionCollapsed(true)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.1] pb-5 sm:pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#f5f5f4] sm:text-3xl">{t.workouts.title}</h1>
          <p className="mt-1.5 text-sm text-zinc-300">{t.workouts.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetRoutineForm();
            setRoutineFormOpen(true);
          }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {t.workouts.newRoutine}
        </button>
      </header>

      <div className="mt-6 space-y-6">
        {activeSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-600/45 bg-[#1d1215]/95 p-4 backdrop-blur-md sm:p-5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                {t.workouts.activeSessionBannerTitle(activeSession.routine_name)}
              </p>
              <p className="mt-1 text-xs text-zinc-300">{t.workouts.activeSessionBannerDesc}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                setSessionCollapsed(false);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              {t.workouts.resumeWorkout}
            </button>
          </div>
        )}

        {sessionNotice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-900/60 bg-[#221215] px-4 py-3 text-sm text-red-200">
            <span>{sessionNotice}</span>
            <button
              type="button"
              onClick={() => setSessionNotice(null)}
              aria-label={t.common.close}
              className="rounded p-1 text-red-300 hover:bg-red-950/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {routineFormOpen && (
          <form
            onSubmit={handleRoutineSubmit}
            className="space-y-4 rounded-xl border border-white/[0.12] bg-[#18181f]/90 p-4 backdrop-blur-lg sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-white/[0.09] pb-3">
              <h2 className="text-base font-semibold text-white">
                {editingRoutine ? t.workouts.editRoutine : t.workouts.newRoutineTitle}
              </h2>
              <button
                type="button"
                onClick={resetRoutineForm}
                aria-label={t.common.close}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label htmlFor="routine-name" className="mb-1.5 block text-sm text-zinc-200">
                {t.workouts.routineName}
              </label>
              <input
                id="routine-name"
                type="text"
                required
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder={t.workouts.routineNamePlaceholder}
                className="w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="routine-notes" className="mb-1.5 block text-sm text-zinc-200">
                {t.workouts.notesOptional}
              </label>
              <input
                id="routine-notes"
                type="text"
                value={routineNotes}
                onChange={(e) => setRoutineNotes(e.target.value)}
                placeholder={t.workouts.routineNotesPlaceholder}
                className="w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
              />
            </div>

            {routineError && <p className="text-sm text-red-400">{routineError}</p>}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={resetRoutineForm}
                className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 text-sm text-zinc-200 hover:text-white"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
              >
                {editingRoutine ? t.workouts.saveChanges : t.workouts.createRoutine}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-28 animate-pulse rounded-xl border border-white/[0.09] bg-[#18181f]/75 backdrop-blur-md" />
        ) : routines.length === 0 ? (
          <div className="rounded-xl border border-white/[0.1] bg-[#18181f]/82 px-5 py-16 text-center backdrop-blur-md">
            <p className="text-base font-medium text-zinc-100">{t.workouts.emptyTitle}</p>
            <p className="mt-2 text-sm text-zinc-400">{t.workouts.emptyDesc}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {routines.map((routine) => {
              const list = exercisesByRoutine.get(routine.id) ?? [];
              const isAddingHere = exerciseRoutineId === routine.id;

              return (
                <section
                  key={routine.id}
                  className="rounded-xl border border-white/[0.1] bg-[#18181f]/84 p-4 backdrop-blur-md sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.09] pb-4 sm:gap-4">
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-white">{routine.name}</h2>
                      <p className="mt-1 text-xs text-zinc-400">
                        <span className="font-mono tabular-nums">{t.workouts.exercisesCount(list.length)}</span>
                        {routine.notes && (
                          <>
                            <span className="mx-2 text-zinc-600">·</span>
                            <span className="text-zinc-300">{routine.notes}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const isThisActive = activeSession?.routine_id === routine.id;
                        const blockedByOther = Boolean(activeSession && !isThisActive);
                        const isStarting = startingRoutineId === routine.id;
                        return (
                          <button
                            type="button"
                            disabled={isStarting || (!isThisActive && (list.length === 0 || blockedByOther))}
                            title={
                              list.length === 0
                                ? t.workouts.addExerciseToStart
                                : blockedByOther
                                  ? t.workouts.sessionActiveNotice
                                  : undefined
                            }
                            onClick={() => void handleStartRoutine(routine)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {isThisActive ? t.workouts.resumeWorkout : t.workouts.startWorkout}
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => {
                          resetExerciseForm();
                          setExerciseRoutineId(routine.id);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t.workouts.addExercise}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoutine(routine);
                          setRoutineName(routine.name);
                          setRoutineNotes(routine.notes ?? '');
                          setRoutineFormOpen(true);
                        }}
                        aria-label={t.workouts.editRoutineAria}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: t.workouts.deleteRoutineTitle,
                            description: t.workouts.deleteRoutineDesc(routine.name),
                            onConfirm: async () => {
                              await onDeleteRoutine(routine.id);
                            },
                          })
                        }
                        aria-label={t.workouts.deleteRoutineAria}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-red-950/60 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Exercise Add/Edit Form */}
                  {isAddingHere && (
                    <form
                      onSubmit={handleExerciseSubmit}
                      className="mt-5 space-y-4 rounded-xl border border-white/[0.11] bg-[#1e1e26]/92 p-4 backdrop-blur-md sm:p-5"
                    >
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                        <h3 className="text-sm font-semibold text-white">
                          {editingExercise ? t.workouts.editExerciseTitle : t.workouts.newExerciseTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={resetExerciseForm}
                          aria-label={t.common.close}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.exerciseName}</label>
                          <input
                            type="text"
                            required
                            value={exName}
                            onChange={(e) => setExName(e.target.value)}
                            placeholder={t.workouts.exerciseNamePlaceholder}
                            className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.exerciseType}</label>
                          <div className="flex rounded-lg border border-white/[0.12] bg-[#121217] p-1">
                            <button
                              type="button"
                              onClick={() => setExType('reps')}
                              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                                exType === 'reps' ? 'bg-red-600 text-white' : 'text-zinc-300 hover:text-white'
                              }`}
                            >
                              {t.workouts.reps}
                            </button>
                            <button
                              type="button"
                              onClick={() => setExType('timed')}
                              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                                exType === 'timed' ? 'bg-red-600 text-white' : 'text-zinc-300 hover:text-white'
                              }`}
                            >
                              {t.workouts.timed}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.setsCount}</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            dir="ltr"
                            value={exSetsCount}
                            onChange={(e) => handleSetsCountChange(Number(e.target.value))}
                            className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.restBetweenSets}</label>
                          <input
                            type="number"
                            min={0}
                            dir="ltr"
                            value={exRestSets}
                            onChange={(e) => setExRestSets(e.target.value)}
                            className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.restBetweenExercises}</label>
                          <input
                            type="number"
                            min={0}
                            dir="ltr"
                            value={exRestExercises}
                            onChange={(e) => setExRestExercises(e.target.value)}
                            className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                          />
                        </div>
                      </div>

                      {exType === 'reps' ? (
                        <div>
                          <p className="mb-2 text-xs text-zinc-300">{t.workouts.targetRepsTitle}</p>
                          <div className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 sm:grid-cols-6">
                            {exRepsList.slice(0, exSetsCount).map((val, idx) => (
                              <div key={idx}>
                                <label className="mb-1 block text-[11px] text-zinc-400">{t.workouts.setLabel(idx + 1)}</label>
                                <input
                                  type="number"
                                  min={1}
                                  dir="ltr"
                                  value={val}
                                  onChange={(e) => {
                                    const next = [...exRepsList];
                                    next[idx] = e.target.value;
                                    setExRepsList(next);
                                  }}
                                  className="h-9 w-full rounded-lg border border-white/[0.12] bg-[#121217] px-2 text-center text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="max-w-xs">
                          <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.durationPerSet}</label>
                          <input
                            type="number"
                            min={1}
                            dir="ltr"
                            value={exDuration}
                            onChange={(e) => setExDuration(e.target.value)}
                            className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="mb-1.5 block text-xs text-zinc-300">{t.workouts.notesOptional}</label>
                        <input
                          type="text"
                          value={exNotes}
                          onChange={(e) => setExNotes(e.target.value)}
                          placeholder={t.workouts.exerciseNotesPlaceholder}
                          className="w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
                        />
                      </div>

                      {exError && <p className="text-xs text-red-400">{exError}</p>}

                      <div className="flex justify-end gap-2.5">
                        <button
                          type="button"
                          onClick={resetExerciseForm}
                          className="min-h-[38px] rounded-lg border border-white/[0.12] px-4 text-xs text-zinc-200 hover:text-white"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="submit"
                          className="min-h-[38px] rounded-lg bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700"
                        >
                          {editingExercise ? t.workouts.saveChanges : t.workouts.saveExercise}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Exercise List */}
                  {list.length === 0 ? (
                    <p className="pt-5 text-sm text-zinc-400">{t.workouts.emptyExercises}</p>
                  ) : (
                    <ul className="mt-4 divide-y divide-white/[0.08]">
                      {list.map((ex, idx) => (
                        <li key={ex.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-zinc-100">
                              <span className="me-2 font-mono text-xs tabular-nums text-zinc-400">{idx + 1}.</span>
                              {ex.name}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                              <span className="font-mono tabular-nums">{t.workouts.setsSummary(ex.sets_count)}</span>
                              <span aria-hidden="true">·</span>
                              {ex.exercise_type === 'reps' ? (
                                <span className="font-mono tabular-nums">
                                  {t.workouts.repsSummary((ex.target_reps ?? []).slice(0, ex.sets_count).join(' / '))}
                                </span>
                              ) : (
                                <span className="font-mono tabular-nums">
                                  {t.workouts.durationSummary(ex.duration_seconds ?? 30)}
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {t.workouts.restSummary(ex.rest_between_sets_seconds, ex.rest_between_exercises_seconds)}
                              </span>
                              {ex.notes && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-zinc-300">{ex.notes}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => void onReorderExercises(routine.id, ex.id, 'up')}
                              aria-label={t.workouts.moveUp}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === list.length - 1}
                              onClick={() => void onReorderExercises(routine.id, ex.id, 'down')}
                              aria-label={t.workouts.moveDown}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditExercise(ex)}
                              aria-label={t.workouts.editAria(ex.name)}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-300 hover:bg-zinc-800 hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  title: t.workouts.deleteExerciseTitle,
                                  description: t.workouts.deleteExerciseDesc(ex.name),
                                  onConfirm: async () => {
                                    await onDeleteExercise(ex.id);
                                  },
                                })
                              }
                              aria-label={t.workouts.deleteAria(ex.name)}
                              className="flex h-8 w-8 items-center justify-center rounded text-zinc-300 hover:bg-red-950/60 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (confirmState) await confirmState.onConfirm();
          setConfirmState(null);
        }}
      />
    </div>
  );
};
