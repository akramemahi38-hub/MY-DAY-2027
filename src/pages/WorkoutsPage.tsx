import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type { ExerciseType, WorkoutExercise, WorkoutRoutine } from '../types/database';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface WorkoutsPageProps {
  routines: WorkoutRoutine[];
  exercises: WorkoutExercise[];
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
}

export const WorkoutsPage: React.FC<WorkoutsPageProps> = ({
  routines,
  exercises,
  loading,
  onCreateRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onCreateExercise,
  onUpdateExercise,
  onDeleteExercise,
  onReorderExercises,
}) => {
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

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5 sm:pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#f5f5f4] sm:text-3xl">البرامج التدريبية</h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            أنشئ برامجك التدريبية وأدر تمارينك بكل سهولة.
          </p>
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
          برنامج جديد
        </button>
      </header>

      <div className="mt-6 space-y-6">
        {routineFormOpen && (
          <form
            onSubmit={handleRoutineSubmit}
            className="space-y-4 rounded-xl border border-white/[0.09] bg-[#101014]/88 p-4 backdrop-blur-lg sm:p-6"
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
          <div className="h-28 animate-pulse rounded-xl border border-white/[0.07] bg-[#0e0e12]/70 backdrop-blur-md" />
        ) : routines.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/80 px-5 py-16 text-center backdrop-blur-md">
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
                  className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4 sm:gap-4">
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
                            description: `سيؤدي حذف "${routine.name}" إلى حذف جميع التمارين داخله.`,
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
                      className="mt-5 space-y-4 rounded-xl border border-white/[0.09] bg-[#131318]/90 p-4 backdrop-blur-md sm:p-5"
                    >
                      <div className="flex items-center justify-between border-b border-[#222228] pb-2.5">
                        <h3 className="text-sm font-semibold text-white">
                          {editingExercise ? 'تعديل التمرين' : 'إضافة تمرين جديد'}
                        </h3>
                        <button
                          type="button"
                          onClick={resetExerciseForm}
                          aria-label="إغلاق"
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
                          <div className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 sm:grid-cols-6">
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
                    <ul className="mt-4 divide-y divide-white/[0.06]">
                      {list.map((ex, idx) => (
                        <li key={ex.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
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
