import React, { useMemo, useState } from 'react';
import type { Habit, HabitCompletion, WorkoutSession, WorkoutSetLog } from '../types/database';
import { ARABIC_DAYS_SHORT, formatShortDate, isHabitScheduledOn, shiftDate, toLocalDateString } from '../lib/dates';

interface StatisticsPageProps {
  habits: Habit[];
  completions: HabitCompletion[];
  workoutSessions: WorkoutSession[];
  setLogs: WorkoutSetLog[];
  loading: boolean;
}

export const StatisticsPage: React.FC<StatisticsPageProps> = ({
  habits,
  completions,
  workoutSessions,
  setLogs,
  loading,
}) => {
  const todayStr = toLocalDateString();
  const [selectedExercise, setSelectedExercise] = useState('');

  const completionSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of completions) s.add(`${c.habit_id}::${c.completed_date}`);
    return s;
  }, [completions]);

  const completedSessions = useMemo(
    () => workoutSessions.filter((s) => s.status === 'completed'),
    [workoutSessions]
  );

  const completedSessionIds = useMemo(() => new Set(completedSessions.map((s) => s.id)), [completedSessions]);

  const verifiedLogs = useMemo(
    () => setLogs.filter((l) => completedSessionIds.has(l.session_id)),
    [setLogs, completedSessionIds]
  );

  const calcPeriodHabits = (days: number) => {
    let scheduled = 0;
    let done = 0;
    for (let i = 0; i < days; i++) {
      const dateStr = shiftDate(todayStr, -i);
      for (const h of habits) {
        if (isHabitScheduledOn(h, dateStr)) {
          scheduled += 1;
          if (completionSet.has(`${h.id}::${dateStr}`)) done += 1;
        }
      }
    }
    return { scheduled, done, pct: scheduled > 0 ? Math.round((done / scheduled) * 100) : null };
  };

  const dailyStats = useMemo(() => calcPeriodHabits(1), [habits, completionSet, todayStr]);
  const weeklyStats = useMemo(() => calcPeriodHabits(7), [habits, completionSet, todayStr]);
  const monthlyStats = useMemo(() => calcPeriodHabits(30), [habits, completionSet, todayStr]);

  const last7DaysHabits = useMemo(() => {
    const rows: Array<{ dateStr: string; dayLabel: string; done: number; scheduled: number; pct: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = shiftDate(todayStr, -i);
      const dow = new Date(`${dateStr}T12:00:00`).getDay();
      let scheduled = 0;
      let done = 0;
      for (const h of habits) {
        if (isHabitScheduledOn(h, dateStr)) {
          scheduled += 1;
          if (completionSet.has(`${h.id}::${dateStr}`)) done += 1;
        }
      }
      rows.push({
        dateStr,
        dayLabel: ARABIC_DAYS_SHORT[dow],
        done,
        scheduled,
        pct: scheduled > 0 ? Math.round((done / scheduled) * 100) : 0,
      });
    }
    return rows;
  }, [habits, completionSet, todayStr]);

  const workoutCountLast7 = useMemo(() => {
    const cutoff = shiftDate(todayStr, -6);
    return completedSessions.filter((s) => (s.completed_at ?? s.started_at).slice(0, 10) >= cutoff).length;
  }, [completedSessions, todayStr]);

  const workoutCountLast30 = useMemo(() => {
    const cutoff = shiftDate(todayStr, -29);
    return completedSessions.filter((s) => (s.completed_at ?? s.started_at).slice(0, 10) >= cutoff).length;
  }, [completedSessions, todayStr]);

  const workoutsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of completedSessions) {
      const d = (s.completed_at ?? s.started_at).slice(0, 10);
      map.set(d, (map.get(d) ?? 0) + 1);
    }
    return map;
  }, [completedSessions]);

  const habitsDoneByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of completions) {
      map.set(c.completed_date, (map.get(c.completed_date) ?? 0) + 1);
    }
    return map;
  }, [completions]);

  // Real 28-day consistency grid
  const consistencyDays = useMemo(() => {
    const arr: Array<{ dateStr: string; habitDone: number; workouts: number }> = [];
    for (let i = 27; i >= 0; i--) {
      const dateStr = shiftDate(todayStr, -i);
      arr.push({
        dateStr,
        habitDone: habitsDoneByDate.get(dateStr) ?? 0,
        workouts: workoutsByDate.get(dateStr) ?? 0,
      });
    }
    return arr;
  }, [todayStr, habitsDoneByDate, workoutsByDate]);

  // Selectable exercise progression based exclusively on real set logs
  const loggedExerciseNames = useMemo(() => {
    const set = new Set<string>();
    for (const l of verifiedLogs) set.add(l.exercise_name);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [verifiedLogs]);

  const activeExName = selectedExercise && loggedExerciseNames.includes(selectedExercise)
    ? selectedExercise
    : loggedExerciseNames[0] ?? '';

  const exerciseSeries = useMemo(() => {
    if (!activeExName) return [];
    const byDate = new Map<string, { value: number; sets: number; type: 'reps' | 'timed' }>();
    for (const l of verifiedLogs) {
      if (l.exercise_name !== activeExName) continue;
      const d = l.completed_at.slice(0, 10);
      const metric = l.exercise_type === 'reps' ? l.actual_reps ?? 0 : l.duration_seconds ?? 0;
      const cur = byDate.get(d);
      if (cur) {
        cur.value += metric;
        cur.sets += 1;
      } else {
        byDate.set(d, { value: metric, sets: 1, type: l.exercise_type });
      }
    }
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([dateStr, info]) => ({ dateStr, ...info }));
  }, [verifiedLogs, activeExName]);

  const maxSeriesValue = exerciseSeries.length > 0 ? Math.max(...exerciseSeries.map((e) => e.value), 1) : 1;

  const hasHabitData = habits.length > 0 && completions.length > 0;
  const hasWorkoutData = completedSessions.length > 0;
  const hasAnyData = hasHabitData || hasWorkoutData;

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
        <div className="h-32 animate-pulse rounded-xl border border-white/[0.07] bg-[#0e0e12]/70 backdrop-blur-md" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <header className="border-b border-white/[0.08] pb-5 sm:pb-6">
        <h1 className="text-2xl font-semibold text-[#f5f5f4] sm:text-3xl">الإحصائيات</h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          جميع المؤشرات محسوبة حصرياً من السجلات الفعلية المحفوظة في Firebase.
        </p>
      </header>

      {!hasAnyData ? (
        <div className="mt-8 rounded-xl border border-white/[0.08] bg-[#0d0d11]/80 px-5 py-20 text-center backdrop-blur-md sm:mt-10">
          <p className="text-base font-medium text-zinc-200">لا توجد بيانات كافية بعد لعرض الإحصائيات.</p>
          <p className="mt-2 text-sm text-zinc-500">
            أكمل عادة يومية أو أنهِ تمريناً حقيقياً وستظهر الإحصائيات الفعلية هنا تلقائياً.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6 sm:mt-8 sm:space-y-8">
          {/* Core Real Metrics Row */}
          <section className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-5">
              <p className="text-xs text-zinc-400">إنجاز العادات اليوم</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                {dailyStats.pct !== null ? `${dailyStats.pct}%` : '—'}
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-zinc-500">
                {dailyStats.scheduled > 0 ? `${dailyStats.done} / ${dailyStats.scheduled}` : 'لا توجد عادات مجدولة'}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-5">
              <p className="text-xs text-zinc-400">آخر 7 أيام (العادات)</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                {weeklyStats.pct !== null ? `${weeklyStats.pct}%` : '—'}
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-zinc-500">
                {weeklyStats.scheduled > 0 ? `${weeklyStats.done} / ${weeklyStats.scheduled}` : 'لا توجد بيانات'}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-5">
              <p className="text-xs text-zinc-400">التمارين المكتملة</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                {completedSessions.length}
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-zinc-500">
                آخر 7 أيام: {workoutCountLast7} · آخر 30 يوماً: {workoutCountLast30}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-5">
              <p className="text-xs text-zinc-400">إجمالي المجموعات المكتملة</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                {verifiedLogs.length}
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-zinc-500">
                آخر 30 يوماً (عادات): {monthlyStats.pct !== null ? `${monthlyStats.pct}%` : '—'}
              </p>
            </div>
          </section>

          {/* 7-Day Habits Completion Bar Chart */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-6">
            <h2 className="text-sm font-semibold text-white">إنجاز العادات خلال آخر 7 أيام</h2>
            {!hasHabitData ? (
              <p className="py-10 text-center text-sm text-zinc-500">لم يتم تسجيل إنجازات عادات بعد.</p>
            ) : (
              <div className="mt-6 grid h-40 grid-cols-7 items-end gap-1.5 sm:gap-3">
                {last7DaysHabits.map((day) => (
                  <div key={day.dateStr} className="flex h-full flex-col items-center justify-end gap-2">
                    <span className="font-mono text-[10px] tabular-nums text-zinc-400 sm:text-[11px]">
                      {day.scheduled > 0 ? `${day.done}/${day.scheduled}` : '—'}
                    </span>
                    <div className="relative flex w-full max-w-[36px] flex-1 items-end overflow-hidden rounded-md bg-white/[0.06]">
                      {day.scheduled > 0 && (
                        <div
                          className="w-full rounded-md bg-red-600 transition-all duration-300"
                          style={{ height: `${day.pct}%` }}
                        />
                      )}
                    </div>
                    <span className="truncate max-w-full text-[10px] text-zinc-400 sm:text-xs">{day.dayLabel}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Exercise Performance Progress */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold text-white">تطور أداء التمارين</h2>
              {loggedExerciseNames.length > 0 && (
                <select
                  value={activeExName}
                  onChange={(e) => setSelectedExercise(e.target.value)}
                  className="h-9 w-full max-w-full rounded-lg border border-white/[0.1] bg-[#080809]/90 px-3 text-xs text-zinc-200 focus:border-red-600 focus:outline-none sm:w-auto"
                >
                  {loggedExerciseNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {exerciseSeries.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">لا توجد مجموعات تمارين مكتملة بعد.</p>
            ) : (
              <div className="mt-5 space-y-3">
                {exerciseSeries.map((pt) => {
                  const widthPct = Math.max(4, Math.round((pt.value / maxSeriesValue) * 100));
                  return (
                    <div key={pt.dateStr} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400 font-mono tabular-nums">
                          {formatShortDate(pt.dateStr)} · {pt.sets} مجموعات
                        </span>
                        <span className="font-mono tabular-nums text-zinc-200">
                          {pt.type === 'reps' ? `${pt.value} تكرار` : `${pt.value} ثانية`}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#18181d]">
                        <div
                          className="h-full rounded-full bg-red-600"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 28-Day Real Consistency Matrix */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 p-4 backdrop-blur-md sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">الاستمرارية خلال آخر 28 يوماً</h2>
              <span className="text-xs text-zinc-500">اللون الأحمر يشير إلى يوم فيه إنجاز فعلي مسجل</span>
            </div>

            <div className="mt-5 grid grid-cols-7 gap-1.5 sm:grid-cols-14 sm:gap-2">
              {consistencyDays.map((day) => {
                const activity = day.habitDone + day.workouts;
                const tone =
                  activity === 0
                    ? 'bg-[#17171c]'
                    : activity === 1
                    ? 'bg-red-950/90'
                    : activity <= 3
                    ? 'bg-red-800/80'
                    : 'bg-red-600';
                return (
                  <div
                    key={day.dateStr}
                    title={`${day.dateStr} — عادات: ${day.habitDone} | تمارين: ${day.workouts}`}
                    className={`aspect-square rounded-md border border-[#222228] ${tone}`}
                  />
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
