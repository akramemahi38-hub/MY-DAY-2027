import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type { ExerciseType, WorkoutExercise, WorkoutRoutine, WorkoutSession, WorkoutSetLog } from '../types/database';
import { formatArabicDate, formatShortDate } from '../lib/dates';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ActiveWorkoutPanel } from '../components/ActiveWorkoutPanel';

interface WorkoutsPageProps {
  routines: WorkoutRoutine[];
  exercises: WorkoutExercise[];
  sessions: WorkoutSession[];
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
    patch: Partial<Pick<WorkoutSession, 'current_exercise_index' | 'current_set_index' | 'elapsed_seconds'>>,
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
  onFinishSession: (sessionId: string, elapsedSeconds: number, totalSetsCompleted: number) => Promise<ActionResult>;
  onDeleteSession: (id: string) => Promise<ActionResult>;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s} ث`;
  if (s === 0) return `${m} د`;
  return `${m} د ${s} ث`;
}

export const WorkoutsPage: React.FC<WorkoutsPageProps> = ({
  routines,
  exercises,
  sessions,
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
  onDeleteSession,
}) => {
  const activeSession = useMemo(() => sessions.find((s) => s.status === 'active') ?? null, [sessions]);
  const completedSessions = useMemo(() => sessions.filter((s) => s.status === 'completed'), [sessions]);

  const [tab, setTab] = useState<'routines' | 'active' | 'history'>(activeSession ? 'active' : 'routines');

  // Auto-open active tab when a persisted active session is restored after refresh
  useEffect(() => {
    if (activeSession) setTab('active');
  }, [activeSession?.id]);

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

  // History expanded sessions + exercise progress selector
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [selectedProgressEx, setSelectedProgressEx] = useState<string>('');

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

  const logsBySession = useMemo(() => {
    const map = new Map<string, WorkoutSetLog[]>();
    for (const log of setLogs) {
      const list = map.get(log.session_id) ?? [];
      list.push(log);
      map.set(log.session_id, list);
    }
    return map;
  }, [setLogs]);

  const loggedExerciseNames = useMemo(() => {
    const completedIds = new Set(completedSessions.map((s) => s.id));
    const names = new Set<string>();
    for (const log of setLogs) {
      if (completedIds.has(log.session_id)) names.add(log.exercise_name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [completedSessions, setLogs]);

  const activeProgressLogs = useMemo(() => {
    const target = selectedProgressEx || loggedExerciseNames[0];
    if (!target) return [];
    const completedIds = new Set(completedSessions.map((s) => s.id));
    return setLogs.filter((l) => completedIds.has(l.session_id) && l.exercise_name === target);
  }, [completedSessions, loggedExerciseNames, selectedProgressEx, setLogs]);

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
      setRoutineError('أدخل اسم البرنامج التدريبي.');
      return;
    }
    const res = editingRoutine
      ? await onUpdateRoutine(editingRoutine.id, { name: routineName, notes: routineNotes || null })
      : await onCreateRoutine({ name: routineName, notes: routineNotes || null });

    if (res.ok) resetRoutineForm();
    else setRoutineError(res.error ?? 'تعذر حفظ البرنامج.');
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
      setExError('أدخل اسم التمرين.');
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
    else setExError(res.error ?? 'تعذر حفظ التمرين.');
  };

  const handleStartRoutine = async (routine: WorkoutRoutine) => {
    const res = await onStartSession(routine);
    if (res.ok) setTab('active');
  };

  const activeRoutineExercises = useMemo(() => {
    if (!activeSession || !activeSession.routine_id) return [];
    return exercisesByRoutine.get(activeSession.routine_id) ?? [];
  }, [activeSession, exercisesByRoutine]);

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1d1d22] pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#f5f5f4] sm:text-3xl">الرياضة</h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            إدارة البرامج التدريبية ووضع التمرين النشط وسجل الجلسات.
          </p>
        </div>

        {tab === 'routines' && (
          <button
            type="button"
            onClick={() => {
              resetRoutineForm();
              setRoutineFormOpen(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            برنامج جديد
          </button>
        )}
      </header>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg border border-[#222228] bg-[#0e0e11] p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('routines')}
          className={`min-h-[36px] rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'routines' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          البرامج التدريبية
        </button>
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`min-h-[36px] rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'active' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          {activeSession ? 'التمرين النشط · جاري' : 'التمرين النشط'}
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`min-h-[36px] rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'history' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          سجل التمارين
        </button>
      </div>

      <div className="mt-6">
        {/* ==================== TAB 1: ROUTINES ==================== */}
        {tab === 'routines' && (
          <div className="space-y-6">
            {routineFormOpen && (
              <form
                onSubmit={handleRoutineSubmit}
                className="space-y-4 rounded-xl border border-[#222228] bg-[#111114] p-6"
              >
                <div className="flex items-center justify-between border-b border-[#222228] pb-3">
                  <h2 className="text-base font-semibold text-white">
                    {editingRoutine ? 'تعديل البرنامج التدريبي' : 'برنامج تدريبي جديد'}
                  </h2>
                  <button
                    type="button"
                    onClick={resetRoutineForm}
                    aria-label="إغلاق"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label htmlFor="routine-name" className="mb-1.5 block text-sm text-zinc-300">
                    اسم البرنامج
                  </label>
                  <input
                    id="routine-name"
                    type="text"
                    required
                    value={routineName}
                    onChange={(e) => setRoutineName(e.target.value)}
                    placeholder="مثال: يوم الصدر والكتف"
                    className="w-full rounded-lg border border-[#27272e] bg-[#080809] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="routine-notes" className="mb-1.5 block text-sm text-zinc-300">
                    ملاحظات (اختياري)
                  </label>
                  <input
                    id="routine-notes"
                    type="text"
                    value={routineNotes}
                    onChange={(e) => setRoutineNotes(e.target.value)}
                    placeholder="ملاحظة قصيرة حول البرنامج"
                    className="w-full rounded-lg border border-[#27272e] bg-[#080809] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>

                {routineError && <p className="text-sm text-red-400">{routineError}</p>}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={resetRoutineForm}
                    className="min-h-[40px] rounded-lg border border-[#27272e] px-4 text-sm text-zinc-300 hover:text-white"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
                  >
                    {editingRoutine ? 'حفظ التعديل' : 'إنشاء البرنامج'}
                  </button>
                </div>
              </form>
            )}

            {loading ? (
              <div className="h-28 animate-pulse rounded-xl border border-[#1d1d22] bg-[#111114]" />
            ) : routines.length === 0 ? (
              <div className="rounded-xl border border-[#1d1d22] bg-[#0e0e11] px-6 py-16 text-center">
                <p className="text-base font-medium text-zinc-200">لا توجد برامج تدريبية بعد.</p>
                <p className="mt-2 text-sm text-zinc-500">أنشئ برنامجك الأول وأضف التمارين التي تناسبك.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {routines.map((routine) => {
                  const list = exercisesByRoutine.get(routine.id) ?? [];
                  const isAddingHere = exerciseRoutineId === routine.id;

                  return (
                    <section
                      key={routine.id}
                      className="rounded-xl border border-[#1f1f26] bg-[#0e0e11] p-5 sm:p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1d1d22] pb-4">
                        <div className="min-w-0">
                          <h2 className="text-lg font-semibold text-white">{routine.name}</h2>
                          <p className="mt-1 text-xs text-zinc-500">
                            <span className="font-mono tabular-nums">{list.length}</span> تمارين
                            {routine.notes && (
                              <>
                                <span className="mx-2 text-zinc-700">·</span>
                                <span className="text-zinc-400">{routine.notes}</span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={list.length === 0 || Boolean(activeSession)}
                            onClick={() => void handleStartRoutine(routine)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-40 whitespace-nowrap"
                          >
                            <Play className="h-3.5 w-3.5" />
                            بدء التمرين
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              resetExerciseForm();
                              setExerciseRoutineId(routine.id);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#27272e] px-3 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:text-white whitespace-nowrap"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            إضافة تمرين
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRoutine(routine);
                              setRoutineName(routine.name);
                              setRoutineNotes(routine.notes ?? '');
                              setRoutineFormOpen(true);
                            }}
                            aria-label="تعديل البرنامج"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: 'حذف البرنامج التدريبي',
                                description: `سيؤدي حذف "${routine.name}" إلى حذف جميع التمارين داخله. سيبقى سجل التمارين السابقة محفوظاً.`,
                                onConfirm: async () => {
                                  await onDeleteRoutine(routine.id);
                                },
                              })
                            }
                            aria-label="حذف البرنامج"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-950/60 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Exercise Add/Edit Form */}
                      {isAddingHere && (
                        <form
                          onSubmit={handleExerciseSubmit}
                          className="mt-5 space-y-4 rounded-xl border border-[#27272e] bg-[#141418] p-5"
                        >
                          <div className="flex items-center justify-between border-b border-[#222228] pb-2.5">
                            <h3 className="text-sm font-semibold text-white">
                              {editingExercise ? 'تعديل التمرين' : 'إضافة تمرين جديد'}
                            </h3>
                            <button
                              type="button"
                              onClick={resetExerciseForm}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 block text-xs text-zinc-400">اسم التمرين</label>
                              <input
                                type="text"
                                required
                                value={exName}
                                onChange={(e) => setExName(e.target.value)}
                                placeholder="مثال: ضغط الصدر"
                                className="h-10 w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="mb-1.5 block text-xs text-zinc-400">نوع التمرين</label>
                              <div className="flex rounded-lg border border-[#2c2c34] bg-[#080809] p-1">
                                <button
                                  type="button"
                                  onClick={() => setExType('reps')}
                                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                                    exType === 'reps' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  تكرارات
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExType('timed')}
                                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                                    exType === 'timed' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  مؤقت (زمن)
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                              <label className="mb-1.5 block text-xs text-zinc-400">عدد المجموعات</label>
                              <input
                                type="number"
                                min={1}
                                max={20}
                                dir="ltr"
                                value={exSetsCount}
                                onChange={(e) => handleSetsCountChange(Number(e.target.value))}
                                className="h-10 w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1.5 block text-xs text-zinc-400">الراحة بين المجموعات (ثانية)</label>
                              <input
                                type="number"
                                min={0}
                                dir="ltr"
                                value={exRestSets}
                                onChange={(e) => setExRestSets(e.target.value)}
                                className="h-10 w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1.5 block text-xs text-zinc-400">الراحة بين التمارين (ثانية)</label>
                              <input
                                type="number"
                                min={0}
                                dir="ltr"
                                value={exRestExercises}
                                onChange={(e) => setExRestExercises(e.target.value)}
                                className="h-10 w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                              />
                            </div>
                          </div>

                          {exType === 'reps' ? (
                            <div>
                              <p className="mb-2 text-xs text-zinc-400">التكرارات المستهدفة لكل مجموعة</p>
                              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                                {exRepsList.slice(0, exSetsCount).map((val, idx) => (
                                  <div key={idx}>
                                    <label className="mb-1 block text-[11px] text-zinc-500">مجموعة {idx + 1}</label>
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
                                      className="h-9 w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-2 text-center text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="max-w-xs">
                              <label className="mb-1.5 block text-xs text-zinc-400">مدة كل مجموعة (ثانية)</label>
                              <input
                                type="number"
                                min={1}
                                dir="ltr"
                                value={exDuration}
                                onChange={(e) => setExDuration(e.target.value)}
                                className="h-10 w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
                              />
                            </div>
                          )}

                          <div>
                            <label className="mb-1.5 block text-xs text-zinc-400">ملاحظات (اختياري)</label>
                            <input
                              type="text"
                              value={exNotes}
                              onChange={(e) => setExNotes(e.target.value)}
                              placeholder="تعليمات الأداء أو الوزن..."
                              className="w-full rounded-lg border border-[#2c2c34] bg-[#080809] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                            />
                          </div>

                          {exError && <p className="text-xs text-red-400">{exError}</p>}

                          <div className="flex justify-end gap-2.5">
                            <button
                              type="button"
                              onClick={resetExerciseForm}
                              className="min-h-[38px] rounded-lg border border-[#2c2c34] px-4 text-xs text-zinc-300 hover:text-white"
                            >
                              إلغاء
                            </button>
                            <button
                              type="submit"
                              className="min-h-[38px] rounded-lg bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700"
                            >
                              {editingExercise ? 'حفظ التعديل' : 'حفظ التمرين'}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Exercise List */}
                      {list.length === 0 ? (
                        <p className="pt-5 text-sm text-zinc-500">لا توجد تمارين في هذا البرنامج بعد.</p>
                      ) : (
                        <ul className="mt-4 divide-y divide-[#1d1d22]">
                          {list.map((ex, idx) => (
                            <li key={ex.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-zinc-100">
                                  <span className="ml-2 font-mono text-xs tabular-nums text-zinc-500">{idx + 1}.</span>
                                  {ex.name}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                                  <span className="font-mono tabular-nums">{ex.sets_count} مجموعات</span>
                                  <span aria-hidden="true">·</span>
                                  {ex.exercise_type === 'reps' ? (
                                    <span className="font-mono tabular-nums">
                                      التكرارات: {(ex.target_reps ?? []).slice(0, ex.sets_count).join(' / ')}
                                    </span>
                                  ) : (
                                    <span className="font-mono tabular-nums">
                                      المدة: {ex.duration_seconds ?? 30} ث
                                    </span>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    راحة: {ex.rest_between_sets_seconds}ث / {ex.rest_between_exercises_seconds}ث
                                  </span>
                                  {ex.notes && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-zinc-400">{ex.notes}</span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void onReorderExercises(routine.id, ex.id, 'up')}
                                  aria-label="تحريك لأعلى"
                                  className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === list.length - 1}
                                  onClick={() => void onReorderExercises(routine.id, ex.id, 'down')}
                                  aria-label="تحريك لأسفل"
                                  className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditExercise(ex)}
                                  aria-label={`تعديل ${ex.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-white"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmState({
                                      title: 'حذف التمرين',
                                      description: `هل تريد حذف "${ex.name}" من هذا البرنامج؟`,
                                      onConfirm: async () => {
                                        await onDeleteExercise(ex.id);
                                      },
                                    })
                                  }
                                  aria-label={`حذف ${ex.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-red-950/60 hover:text-red-400"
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
        )}

        {/* ==================== TAB 2: ACTIVE WORKOUT ==================== */}
        {tab === 'active' &&
          (activeSession ? (
            <ActiveWorkoutPanel
              session={activeSession}
              exercises={activeRoutineExercises}
              sessionLogs={logsBySession.get(activeSession.id) ?? []}
              onLogSet={onLogSet}
              onUpdateSession={onUpdateSession}
              onFinishSession={async (id, elapsed, total) => {
                const res = await onFinishSession(id, elapsed, total);
                if (res.ok) setTab(total > 0 ? 'history' : 'routines');
                return res;
              }}
            />
          ) : (
            <div className="rounded-xl border border-[#1d1d22] bg-[#0e0e11] px-6 py-16 text-center">
              <p className="text-base font-medium text-zinc-200">لا يوجد تمرين نشط حالياً.</p>
              <p className="mt-2 text-sm text-zinc-500">
                اختر برنامجاً من قسم «البرامج التدريبية» واضغط «بدء التمرين».
              </p>
            </div>
          ))}

        {/* ==================== TAB 3: HISTORY ==================== */}
        {tab === 'history' && (
          <div className="space-y-8">
            {completedSessions.length === 0 ? (
              <div className="rounded-xl border border-[#1d1d22] bg-[#0e0e11] px-6 py-16 text-center">
                <p className="text-base font-medium text-zinc-200">لا توجد تمارين مكتملة مسجلة بعد.</p>
                <p className="mt-2 text-sm text-zinc-500">ستظهر هنا الجلسات والمجموعات التي أكملتها فعلياً فقط.</p>
              </div>
            ) : (
              <>
                <ul className="space-y-3">
                  {completedSessions.map((sess) => {
                    const logs = logsBySession.get(sess.id) ?? [];
                    const expanded = expandedSessionId === sess.id;
                    const dateStr = (sess.completed_at ?? sess.started_at).slice(0, 10);

                    return (
                      <li key={sess.id} className="rounded-xl border border-[#1f1f26] bg-[#0e0e11]">
                        <div className="flex items-center justify-between gap-3 px-5 py-4">
                          <button
                            type="button"
                            onClick={() => setExpandedSessionId(expanded ? null : sess.id)}
                            className="flex min-w-0 flex-1 items-center justify-between gap-4 text-right"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-base font-semibold text-white">{sess.routine_name}</p>
                              <p className="mt-1 text-xs text-zinc-500">
                                <span>{formatArabicDate(dateStr)}</span>
                                <span className="mx-2 text-zinc-700">·</span>
                                <span className="font-mono tabular-nums">{logs.length} مجموعات</span>
                                <span className="mx-2 text-zinc-700">·</span>
                                <span className="font-mono tabular-nums">{formatDuration(sess.elapsed_seconds)}</span>
                              </p>
                            </div>
                            {expanded ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-zinc-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: 'حذف سجل التمرين',
                                description: `هل تريد حذف جلسة "${sess.routine_name}" نهائياً من السجل؟`,
                                onConfirm: async () => {
                                  await onDeleteSession(sess.id);
                                },
                              })
                            }
                            aria-label="حذف السجل"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-950/60 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {expanded && (
                          <div className="border-t border-[#1d1d22] px-5 py-4">
                            {logs.length === 0 ? (
                              <p className="text-xs text-zinc-500">لا توجد تفاصيل مجموعات مسجلة.</p>
                            ) : (
                              <ul className="divide-y divide-[#1a1a1f] text-sm">
                                {logs.map((log) => (
                                  <li key={log.id} className="flex items-center justify-between gap-4 py-2.5">
                                    <span className="text-zinc-200">
                                      {log.exercise_name}{' '}
                                      <span className="text-xs text-zinc-500">· مجموعة {log.set_number}</span>
                                    </span>
                                    <span className="font-mono text-xs tabular-nums text-zinc-300">
                                      {log.exercise_type === 'reps'
                                        ? `${log.actual_reps ?? 0} تكرار (الهدف ${log.target_reps ?? 0})`
                                        : `${log.duration_seconds ?? 0} ثانية`}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Exercise Progress Review */}
                {loggedExerciseNames.length > 0 && (
                  <section className="rounded-xl border border-[#1f1f26] bg-[#0e0e11] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1d1d22] pb-4">
                      <h2 className="text-sm font-semibold text-white">تقدم الأداء لكل تمرين</h2>
                      <select
                        value={selectedProgressEx || loggedExerciseNames[0]}
                        onChange={(e) => setSelectedProgressEx(e.target.value)}
                        className="h-9 rounded-lg border border-[#27272e] bg-[#080809] px-3 text-xs text-zinc-200 focus:border-red-600 focus:outline-none"
                      >
                        {loggedExerciseNames.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>

                    <ul className="mt-3 divide-y divide-[#1a1a1f] text-sm">
                      {activeProgressLogs.map((log) => (
                        <li key={log.id} className="flex items-center justify-between py-2.5">
                          <span className="text-xs text-zinc-400 font-mono tabular-nums">
                            {formatShortDate(log.completed_at.slice(0, 10))} · مجموعة {log.set_number}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-zinc-200">
                            {log.exercise_type === 'reps'
                              ? `${log.actual_reps ?? 0} تكرار`
                              : `${log.duration_seconds ?? 0} ثانية`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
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
