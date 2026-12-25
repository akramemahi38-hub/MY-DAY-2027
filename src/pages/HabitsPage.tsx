import React, { useMemo, useState } from 'react';
import { Bell, Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type { Habit, HabitCompletion, HabitFrequency } from '../types/database';
import {
  ARABIC_DAYS_SHORT,
  formatArabicDate,
  formatShortDate,
  formatTimeShort,
  isHabitScheduledOn,
  shiftDate,
  toLocalDateString,
} from '../lib/dates';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface HabitsPageProps {
  habits: Habit[];
  completions: HabitCompletion[];
  loading: boolean;
  onCreateHabit: (input: {
    name: string;
    frequency: HabitFrequency;
    days_of_week: number[];
    reminder_enabled: boolean;
    reminder_time: string | null;
  }) => Promise<ActionResult>;
  onUpdateHabit: (
    id: string,
    patch: {
      name: string;
      frequency: HabitFrequency;
      days_of_week: number[];
      reminder_enabled: boolean;
      reminder_time: string | null;
    }
  ) => Promise<ActionResult>;
  onDeleteHabit: (id: string) => Promise<ActionResult>;
  onToggleCompletion: (habitId: string, dateStr: string, currentlyCompleted: boolean) => Promise<ActionResult>;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const HabitsPage: React.FC<HabitsPageProps> = ({
  habits,
  completions,
  loading,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit,
  onToggleCompletion,
}) => {
  const todayStr = toLocalDateString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMode, setViewMode] = useState<'today' | 'history'>('today');

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(ALL_DAYS);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('09:00');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null);

  const completionSet = useMemo(() => {
    const map = new Set<string>();
    for (const c of completions) {
      map.add(`${c.habit_id}::${c.completed_date}`);
    }
    return map;
  }, [completions]);

  const scheduledForDate = useMemo(
    () => habits.filter((h) => isHabitScheduledOn(h, selectedDate)),
    [habits, selectedDate]
  );

  const completedForDateCount = useMemo(
    () => scheduledForDate.filter((h) => completionSet.has(`${h.id}::${selectedDate}`)).length,
    [scheduledForDate, completionSet, selectedDate]
  );

  const completionPercentage =
    scheduledForDate.length > 0 ? Math.round((completedForDateCount / scheduledForDate.length) * 100) : null;

  const historyByDate = useMemo(() => {
    const groups = new Map<string, HabitCompletion[]>();
    for (const c of completions) {
      const list = groups.get(c.completed_date) ?? [];
      list.push(c);
      groups.set(c.completed_date, list);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [completions]);

  const habitNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of habits) map.set(h.id, h.name);
    return map;
  }, [habits]);

  const resetForm = () => {
    setEditingHabit(null);
    setName('');
    setFrequency('daily');
    setDaysOfWeek(ALL_DAYS);
    setReminderEnabled(false);
    setReminderTime('09:00');
    setFormError(null);
    setFormOpen(false);
  };

  const openEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setName(habit.name);
    setFrequency(habit.frequency);
    setDaysOfWeek(habit.days_of_week?.length ? habit.days_of_week : ALL_DAYS);
    setReminderEnabled(habit.reminder_enabled);
    setReminderTime(formatTimeShort(habit.reminder_time) || '09:00');
    setFormError(null);
    setFormOpen(true);
  };

  const toggleDay = (dayIndex: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('أدخل اسم العادة.');
      return;
    }
    if (frequency === 'custom' && daysOfWeek.length === 0) {
      setFormError('اختر يوماً واحداً على الأقل.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        frequency,
        days_of_week: frequency === 'daily' ? ALL_DAYS : daysOfWeek,
        reminder_enabled: reminderEnabled,
        reminder_time: reminderEnabled ? reminderTime : null,
      };
      const res = editingHabit
        ? await onUpdateHabit(editingHabit.id, payload)
        : await onCreateHabit(payload);

      if (res.ok) {
        resetForm();
      } else {
        setFormError(res.error ?? 'تعذر حفظ العادة.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5 sm:pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#f5f5f4] sm:text-3xl">العادات اليومية</h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            {formatArabicDate(selectedDate)}
            {completionPercentage !== null && (
              <>
                <span className="mx-2 text-zinc-600">·</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {completedForDateCount}/{scheduledForDate.length} ({completionPercentage}%)
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setFormOpen(true);
          }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          إضافة عادة
        </button>
      </header>

      {/* Toolbar: Segmented view switch + date selector */}
      <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="flex w-full rounded-lg border border-white/[0.08] bg-[#0d0d11]/80 p-1 backdrop-blur-md sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('today')}
            className={`min-h-[40px] flex-1 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap sm:min-h-[36px] sm:flex-none ${
              viewMode === 'today' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            عادات اليوم
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`min-h-[40px] flex-1 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap sm:min-h-[36px] sm:flex-none ${
              viewMode === 'history' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            سجل الإنجاز
          </button>
        </div>

        {viewMode === 'today' && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              aria-label="اليوم السابق"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0d0d11]/80 text-zinc-200 backdrop-blur-md transition-colors hover:border-zinc-600 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <input
              type="date"
              dir="ltr"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border border-white/[0.08] bg-[#0d0d11]/80 px-3 text-sm font-mono tabular-nums text-zinc-200 backdrop-blur-md focus:border-red-600 focus:outline-none sm:flex-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              aria-label="اليوم التالي"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0d0d11]/80 text-zinc-200 backdrop-blur-md transition-colors hover:border-zinc-600 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="min-h-[40px] shrink-0 rounded-lg border border-white/[0.08] bg-[#0d0d11]/80 px-3 text-xs font-medium text-zinc-200 backdrop-blur-md transition-colors hover:text-white whitespace-nowrap"
              >
                اليوم
              </button>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Habit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-5 rounded-xl border border-white/[0.09] bg-[#101014]/88 p-4 backdrop-blur-lg sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-[#222228] pb-3">
            <h2 className="text-base font-semibold text-[#f5f5f4]">
              {editingHabit ? 'تعديل العادة' : 'عادة جديدة'}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              aria-label="إلغاء"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label htmlFor="habit-name" className="mb-1.5 block text-sm text-zinc-300">
              اسم العادة
            </label>
            <input
              id="habit-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: قراءة ٢٠ دقيقة"
              className="w-full rounded-lg border border-[#27272e] bg-[#080809] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="space-y-3">
            <span className="block text-sm text-zinc-300">التكرار</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFrequency('daily')}
                className={`min-h-[40px] rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  frequency === 'daily'
                    ? 'border-red-600 bg-red-600/15 text-white'
                    : 'border-[#27272e] bg-[#080809] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                يومياً
              </button>
              <button
                type="button"
                onClick={() => setFrequency('custom')}
                className={`min-h-[40px] rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  frequency === 'custom'
                    ? 'border-red-600 bg-red-600/15 text-white'
                    : 'border-[#27272e] bg-[#080809] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                أيام محددة
              </button>
            </div>

            {frequency === 'custom' && (
              <div className="flex flex-wrap gap-2 pt-1">
                {ARABIC_DAYS_SHORT.map((dayLabel, idx) => {
                  const selected = daysOfWeek.includes(idx);
                  return (
                    <button
                      key={dayLabel}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`min-h-[40px] min-w-[60px] rounded-lg border px-3 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-[#27272e] bg-[#080809] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {dayLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#222228] pt-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              <span>تفعيل تذكير لهذه العادة</span>
            </label>

            {reminderEnabled && (
              <input
                type="time"
                dir="ltr"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="h-10 rounded-lg border border-[#27272e] bg-[#080809] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
              />
            )}
          </div>

          {formError && <p className="text-sm text-red-400">{formError}</p>}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] rounded-lg border border-[#27272e] px-4 text-sm text-zinc-300 transition-colors hover:text-white whitespace-nowrap"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60 whitespace-nowrap"
            >
              {editingHabit ? 'حفظ التعديل' : 'إضافة العادة'}
            </button>
          </div>
        </form>
      )}

      {/* Progress Bar — shown only when real scheduled habits exist */}
      {viewMode === 'today' && scheduledForDate.length > 0 && completionPercentage !== null && (
        <div className="mt-6">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1b1b20]">
            <div
              className="h-full rounded-full bg-red-600 transition-transform duration-300 origin-right"
              style={{ transform: `scaleX(${completionPercentage / 100})` }}
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="mt-6">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl border border-white/[0.07] bg-[#0e0e12]/70 backdrop-blur-md" />
            ))}
          </div>
        ) : viewMode === 'today' ? (
          habits.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/80 px-5 py-16 text-center backdrop-blur-md">
              <p className="text-base font-medium text-zinc-200">لا توجد عادات بعد.</p>
              <p className="mt-2 text-sm text-zinc-500">أضف أول عادة لتبدأ تتبع يومك بوضوح.</p>
            </div>
          ) : scheduledForDate.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/80 px-5 py-14 text-center backdrop-blur-md">
              <p className="text-base font-medium text-zinc-200">لا توجد عادات مجدولة لهذا اليوم.</p>
              <p className="mt-2 text-sm text-zinc-500">اختر يوماً آخر أو عدّل أيام تكرار عاداتك.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 backdrop-blur-md">
              {scheduledForDate.map((habit) => {
                const done = completionSet.has(`${habit.id}::${selectedDate}`);
                const freqText =
                  habit.frequency === 'daily'
                    ? 'يومياً'
                    : (habit.days_of_week ?? []).map((d) => ARABIC_DAYS_SHORT[d]).join('، ');
                return (
                  <li
                    key={habit.id}
                    className="flex items-center justify-between gap-2.5 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-5 sm:py-4"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCompletion(habit.id, selectedDate, done)}
                      className="flex min-w-0 flex-1 items-center gap-4 text-right"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          done
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-zinc-600 bg-transparent text-transparent hover:border-red-500'
                        }`}
                      >
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium sm:text-base ${
                            done ? 'text-zinc-500 line-through' : 'text-[#f5f5f4]'
                          }`}
                        >
                          {habit.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                          <span>{freqText}</span>
                          {habit.reminder_enabled && habit.reminder_time && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Bell className="h-3 w-3 text-red-500/80" />
                                {formatTimeShort(habit.reminder_time)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(habit)}
                        aria-label={`تعديل ${habit.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(habit)}
                        aria-label={`حذف ${habit.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-950/60 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : historyByDate.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/80 px-5 py-16 text-center backdrop-blur-md">
            <p className="text-base font-medium text-zinc-200">لم يتم تسجيل أي إنجاز بعد.</p>
            <p className="mt-2 text-sm text-zinc-500">ستظهر السجلات السابقة هنا فور إكمال أي عادة.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {historyByDate.map(([dateStr, records]) => (
              <div key={dateStr} className="rounded-xl border border-white/[0.08] bg-[#0d0d11]/82 px-4 py-4 backdrop-blur-md sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                  <span className="text-sm font-semibold text-zinc-100">{formatArabicDate(dateStr)}</span>
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    {formatShortDate(dateStr)} · {records.length}
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {records.map((rec) => (
                    <li key={rec.id} className="flex items-center justify-between text-sm text-zinc-300">
                      <span>{habitNameById.get(rec.habit_id) ?? 'عادة محذوفة'}</span>
                      <button
                        type="button"
                        onClick={() => onToggleCompletion(rec.habit_id, rec.completed_date, true)}
                        className="text-xs text-zinc-500 transition-colors hover:text-red-400"
                      >
                        تراجع
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Show all habits outside today's schedule so user can always manage/edit them */}
      {viewMode === 'today' && habits.length > scheduledForDate.length && (
        <section className="mt-10 border-t border-white/[0.08] pt-6">
          <h2 className="text-sm font-medium text-zinc-400">عادات غير مجدولة في هذا اليوم</h2>
          <ul className="mt-3 divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0b0b0f]/75 backdrop-blur-md">
            {habits
              .filter((h) => !isHabitScheduledOn(h, selectedDate))
              .map((habit) => (
                <li key={habit.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div>
                    <p className="text-sm text-zinc-300">{habit.name}</p>
                    <p className="text-xs text-zinc-500">
                      {(habit.days_of_week ?? []).map((d) => ARABIC_DAYS_SHORT[d]).join('، ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(habit)}
                      aria-label={`تعديل ${habit.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(habit)}
                      aria-label={`حذف ${habit.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-950/60 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="حذف العادة"
        description={`سيؤدي حذف "${deleteTarget?.name ?? ''}" إلى إزالة سجل إنجازها المرتبط بها نهائياً. هل تريد المتابعة؟`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteHabit(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
