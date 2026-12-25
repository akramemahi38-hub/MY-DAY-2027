import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Check, ChevronLeft, ChevronRight, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ActionResult } from '../hooks/useTrackerData';
import type { Habit, HabitCompletion, HabitFrequency } from '../types/database';
import {
  formatDisplayDate,
  formatShortDate,
  formatTimeShort,
  getDaysShort,
  isHabitScheduledOn,
  shiftDate,
} from '../lib/dates';
import { useLanguage } from '../lib/i18n';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface HabitsPageProps {
  todayStr: string;
  habits: Habit[];
  habitNameMap: Record<string, string>;
  completions: HabitCompletion[];
  loading: boolean;
  onCreateHabit: (
    input: {
      name: string;
      frequency: HabitFrequency;
      days_of_week: number[];
      reminder_enabled: boolean;
      reminder_time: string | null;
    },
    targetDate?: string
  ) => Promise<ActionResult>;
  onUpdateHabit: (
    id: string,
    patch: {
      name: string;
      frequency: HabitFrequency;
      days_of_week: number[];
      reminder_enabled: boolean;
      reminder_time: string | null;
    },
    targetDate?: string
  ) => Promise<ActionResult>;
  onDeleteHabit: (id: string, targetDate?: string) => Promise<ActionResult>;
  onToggleCompletion: (habitId: string, dateStr: string, currentlyCompleted: boolean) => Promise<ActionResult>;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const HabitsPage: React.FC<HabitsPageProps> = ({
  todayStr,
  habits,
  habitNameMap,
  completions,
  loading,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit,
  onToggleCompletion,
}) => {
  const { lang, isRtl, t } = useLanguage();
  const daysShort = getDaysShort(lang);
  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;
  const separator = lang === 'ar' ? '، ' : ', ';

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMode, setViewMode] = useState<'today' | 'history'>('today');

  const isToday = selectedDate === todayStr;
  const isPast = selectedDate < todayStr;
  const isFuture = selectedDate > todayStr;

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

  // Immediately close any editing/deleting UI if the selected date is not today
  useEffect(() => {
    if (!isToday) {
      setFormOpen(false);
      setEditingHabit(null);
      setFormError(null);
      setDeleteTarget(null);
    }
  }, [isToday]);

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
    if (!isToday) return;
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

    if (!isToday) {
      setFormError(isPast ? t.tracker.onlyTodayPast : t.tracker.onlyTodayFuture);
      return;
    }
    if (!name.trim()) {
      setFormError(t.habits.errEnterName);
      return;
    }
    if (frequency === 'custom' && daysOfWeek.length === 0) {
      setFormError(t.habits.errPickDay);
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
        ? await onUpdateHabit(editingHabit.id, payload, selectedDate)
        : await onCreateHabit(payload, selectedDate);

      if (res.ok) {
        resetForm();
      } else {
        setFormError(res.error ?? t.habits.errSaveFailed);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.1] pb-5 sm:pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#f5f5f4] sm:text-3xl">{t.habits.title}</h1>
          <p className="mt-1.5 text-sm text-zinc-300">
            {formatDisplayDate(selectedDate, lang)}
            {completionPercentage !== null && (
              <>
                <span className="mx-2 text-zinc-500">·</span>
                <span className="font-mono tabular-nums text-zinc-100">
                  {completedForDateCount}/{scheduledForDate.length} ({completionPercentage}%)
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          disabled={!isToday}
          title={isPast ? t.habits.lockedPastTooltip : isFuture ? t.habits.lockedFutureTooltip : undefined}
          onClick={() => {
            if (!isToday) return;
            resetForm();
            setFormOpen(true);
          }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          {isToday ? <Plus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {t.habits.addHabit}
        </button>
      </header>

      {/* Toolbar: Segmented view switch + date selector */}
      <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="flex w-full rounded-lg border border-white/[0.1] bg-[#18181f]/82 p-1 backdrop-blur-md sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('today')}
            className={`min-h-[40px] flex-1 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap sm:min-h-[36px] sm:flex-none ${
              viewMode === 'today' ? 'bg-red-600 text-white' : 'text-zinc-300 hover:text-white'
            }`}
          >
            {t.habits.todayTab}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`min-h-[40px] flex-1 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap sm:min-h-[36px] sm:flex-none ${
              viewMode === 'history' ? 'bg-red-600 text-white' : 'text-zinc-300 hover:text-white'
            }`}
          >
            {t.habits.historyTab}
          </button>
        </div>

        {viewMode === 'today' && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              aria-label={t.habits.prevDay}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#18181f]/82 text-zinc-200 backdrop-blur-md transition-colors hover:border-zinc-500 hover:text-white"
            >
              <PrevChevron className="h-4 w-4" />
            </button>
            <input
              type="date"
              dir="ltr"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-[#18181f]/82 px-3 text-sm font-mono tabular-nums text-zinc-100 backdrop-blur-md focus:border-red-600 focus:outline-none sm:flex-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              aria-label={t.habits.nextDay}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#18181f]/82 text-zinc-200 backdrop-blur-md transition-colors hover:border-zinc-500 hover:text-white"
            >
              <NextChevron className="h-4 w-4" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="min-h-[40px] shrink-0 rounded-lg border border-white/[0.12] bg-[#18181f]/85 px-3 text-xs font-medium text-zinc-100 backdrop-blur-md transition-colors hover:border-red-600/60 hover:text-white whitespace-nowrap"
              >
                {t.habits.todayBtn}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Read-only notice for past and future days */}
      {viewMode === 'today' && !isToday && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.11] bg-[#1a1a22]/85 px-4 py-3 text-xs text-zinc-200 backdrop-blur-md sm:text-sm"
        >
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{isPast ? t.habits.pastBanner : t.habits.futureBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDate(todayStr)}
            className="shrink-0 text-xs font-medium text-red-400 underline underline-offset-4 hover:text-red-300 whitespace-nowrap"
          >
            {t.habits.backToToday}
          </button>
        </div>
      )}

      {/* Create / Edit Habit Form — ONLY allowed on current day */}
      {formOpen && isToday && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-5 rounded-xl border border-white/[0.12] bg-[#18181f]/90 p-4 backdrop-blur-lg sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-white/[0.09] pb-3">
            <h2 className="text-base font-semibold text-[#f5f5f4]">
              {editingHabit ? t.habits.editHabit : t.habits.newHabit}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              aria-label={t.common.cancel}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label htmlFor="habit-name" className="mb-1.5 block text-sm text-zinc-200">
              {t.habits.habitName}
            </label>
            <input
              id="habit-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.habits.habitNamePlaceholder}
              className="w-full rounded-lg border border-white/[0.12] bg-[#121217] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="space-y-3">
            <span className="block text-sm text-zinc-200">{t.habits.frequency}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFrequency('daily')}
                className={`min-h-[40px] rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  frequency === 'daily'
                    ? 'border-red-600 bg-red-600/20 text-white'
                    : 'border-white/[0.12] bg-[#121217] text-zinc-300 hover:text-white'
                }`}
              >
                {t.habits.daily}
              </button>
              <button
                type="button"
                onClick={() => setFrequency('custom')}
                className={`min-h-[40px] rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  frequency === 'custom'
                    ? 'border-red-600 bg-red-600/20 text-white'
                    : 'border-white/[0.12] bg-[#121217] text-zinc-300 hover:text-white'
                }`}
              >
                {t.habits.custom}
              </button>
            </div>

            {frequency === 'custom' && (
              <div className="flex flex-wrap gap-2 pt-1">
                {daysShort.map((dayLabel, idx) => {
                  const selected = daysOfWeek.includes(idx);
                  return (
                    <button
                      key={dayLabel}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`min-h-[40px] min-w-[58px] rounded-lg border px-3 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-white/[0.12] bg-[#121217] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {dayLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              <span>{t.habits.reminderToggle}</span>
            </label>

            {reminderEnabled && (
              <input
                type="time"
                dir="ltr"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="h-10 rounded-lg border border-white/[0.12] bg-[#121217] px-3 text-sm font-mono tabular-nums text-white focus:border-red-600 focus:outline-none"
              />
            )}
          </div>

          {formError && <p className="text-sm text-red-400">{formError}</p>}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 text-sm text-zinc-200 transition-colors hover:text-white whitespace-nowrap"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60 whitespace-nowrap"
            >
              {editingHabit ? t.habits.saveChanges : t.habits.addHabitSubmit}
            </button>
          </div>
        </form>
      )}

      {/* Progress Bar — shown only when real scheduled habits exist */}
      {viewMode === 'today' && scheduledForDate.length > 0 && completionPercentage !== null && (
        <div className="mt-6">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
            <div
              className={`h-full rounded-full bg-red-600 transition-transform duration-300 ${
                isRtl ? 'origin-right' : 'origin-left'
              }`}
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
              <div key={i} className="h-16 animate-pulse rounded-xl border border-white/[0.09] bg-[#18181f]/75 backdrop-blur-md" />
            ))}
          </div>
        ) : viewMode === 'today' ? (
          habits.length === 0 ? (
            <div className="rounded-xl border border-white/[0.1] bg-[#18181f]/82 px-5 py-16 text-center backdrop-blur-md">
              <p className="text-base font-medium text-zinc-100">{t.habits.emptyHabitsTitle}</p>
              <p className="mt-2 text-sm text-zinc-400">{t.habits.emptyHabitsDesc}</p>
            </div>
          ) : scheduledForDate.length === 0 ? (
            <div className="rounded-xl border border-white/[0.1] bg-[#18181f]/82 px-5 py-14 text-center backdrop-blur-md">
              <p className="text-base font-medium text-zinc-100">{t.habits.emptyScheduledTitle}</p>
              <p className="mt-2 text-sm text-zinc-400">{t.habits.emptyScheduledDesc}</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.1] bg-[#18181f]/84 backdrop-blur-md">
              {scheduledForDate.map((habit) => {
                const done = completionSet.has(`${habit.id}::${selectedDate}`);
                const freqText =
                  habit.frequency === 'daily'
                    ? t.habits.daily
                    : (habit.days_of_week ?? []).map((d) => daysShort[d]).join(separator);
                return (
                  <li
                    key={habit.id}
                    className={`flex items-center justify-between gap-2.5 px-4 py-3.5 transition-colors sm:gap-4 sm:px-5 sm:py-4 ${
                      isToday ? 'hover:bg-white/[0.04]' : 'opacity-90'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!isToday}
                      aria-disabled={!isToday}
                      title={!isToday ? (isPast ? t.habits.lockedPastTooltip : t.habits.lockedFutureTooltip) : undefined}
                      onClick={() => {
                        if (!isToday) return;
                        void onToggleCompletion(habit.id, selectedDate, done);
                      }}
                      className={`flex min-w-0 flex-1 items-center gap-4 text-start ${
                        isToday ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          done
                            ? 'border-red-600 bg-red-600 text-white'
                            : isToday
                            ? 'border-zinc-500 bg-transparent text-transparent hover:border-red-500'
                            : 'border-zinc-600 bg-transparent text-transparent opacity-60'
                        }`}
                      >
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium sm:text-base ${
                            done ? 'text-zinc-400 line-through' : 'text-[#f5f5f4]'
                          }`}
                        >
                          {habit.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                          <span>{freqText}</span>
                          {habit.reminder_enabled && habit.reminder_time && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Bell className="h-3 w-3 text-red-500/85" />
                                {formatTimeShort(habit.reminder_time)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    {isToday ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(habit)}
                          aria-label={t.habits.editAria(habit.name)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(habit)}
                          aria-label={t.habits.deleteAria(habit.name)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-red-950/60 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <span
                        title={isPast ? t.habits.lockedPastTooltip : t.habits.lockedFutureTooltip}
                        aria-label={t.habits.readOnlyDayAria}
                        className="flex h-9 w-9 shrink-0 items-center justify-center text-zinc-500"
                      >
                        <Lock className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )
        ) : historyByDate.length === 0 ? (
          <div className="rounded-xl border border-white/[0.1] bg-[#18181f]/82 px-5 py-16 text-center backdrop-blur-md">
            <p className="text-base font-medium text-zinc-100">{t.habits.emptyHistoryTitle}</p>
            <p className="mt-2 text-sm text-zinc-400">{t.habits.emptyHistoryDesc}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {historyByDate.map(([dateStr, records]) => {
              const isRecordToday = dateStr === todayStr;
              return (
                <div key={dateStr} className="rounded-xl border border-white/[0.1] bg-[#18181f]/84 px-4 py-4 backdrop-blur-md sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                    <span className="text-sm font-semibold text-zinc-100">{formatDisplayDate(dateStr, lang)}</span>
                    <span className="text-xs font-mono tabular-nums text-zinc-300">
                      {formatShortDate(dateStr, lang)} · {records.length}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {records.map((rec) => (
                      <li key={rec.id} className="flex items-center justify-between gap-3 text-sm text-zinc-200">
                        <span className="truncate">{habitNameMap[rec.habit_id] ?? t.habits.deletedHabit}</span>
                        {isRecordToday ? (
                          <button
                            type="button"
                            onClick={() => void onToggleCompletion(rec.habit_id, rec.completed_date, true)}
                            className="shrink-0 text-xs text-zinc-400 transition-colors hover:text-red-400"
                          >
                            {t.habits.undo}
                          </button>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-500">
                            <Lock className="h-3 w-3" />
                            {t.common.readOnly}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Show all habits outside today's schedule so user can manage them on the current day */}
      {viewMode === 'today' && habits.length > scheduledForDate.length && (
        <section className="mt-10 border-t border-white/[0.1] pt-6">
          <h2 className="text-sm font-medium text-zinc-300">{t.habits.unscheduledTitle}</h2>
          <ul className="mt-3 divide-y divide-white/[0.07] rounded-xl border border-white/[0.09] bg-[#16161d]/78 backdrop-blur-md">
            {habits
              .filter((h) => !isHabitScheduledOn(h, selectedDate))
              .map((habit) => (
                <li key={habit.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-zinc-200">{habit.name}</p>
                    <p className="text-xs text-zinc-400">
                      {(habit.days_of_week ?? []).map((d) => daysShort[d]).join(separator)}
                    </p>
                  </div>
                  {isToday ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(habit)}
                        aria-label={t.habits.editAria(habit.name)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(habit)}
                        aria-label={t.habits.deleteAria(habit.name)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-950/60 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-label={t.habits.readOnlyDayAria} />
                  )}
                </li>
              ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={deleteTarget !== null && isToday}
        title={t.habits.deleteTitle}
        description={t.habits.deleteDesc(deleteTarget?.name ?? '')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget && isToday) {
            await onDeleteHabit(deleteTarget.id, selectedDate);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
