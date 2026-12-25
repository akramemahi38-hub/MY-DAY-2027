import type { Language } from './i18n';

export const CASABLANCA_TIMEZONE = 'Africa/Casablanca';

export const ARABIC_DAYS_SHORT = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] as const;
export const ARABIC_DAYS_FULL = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] as const;

export const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

export const ENGLISH_DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const ENGLISH_DAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const ENGLISH_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function getDaysShort(lang: Language): readonly string[] {
  return lang === 'en' ? ENGLISH_DAYS_SHORT : ARABIC_DAYS_SHORT;
}

export function getCasablancaDateString(input: Date | number = Date.now()): string {
  const date = typeof input === 'number' ? new Date(input) : input;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: CASABLANCA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC ISO date (Africa/Casablanca is permanently UTC+0 since 2026-09-20)
  }
  return date.toISOString().slice(0, 10);
}

export function toLocalDateString(date: Date = new Date()): string {
  return getCasablancaDateString(date);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getDayOfWeek(dateStr: string): number {
  return parseLocalDate(dateStr).getDay();
}

export function shiftDate(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatArabicDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return `${ARABIC_DAYS_FULL[d.getDay()]}، ${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDisplayDate(dateStr: string, lang: Language = 'ar'): string {
  const d = parseLocalDate(dateStr);
  if (lang === 'en') {
    return `${ENGLISH_DAYS_FULL[d.getDay()]}, ${ENGLISH_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }
  return formatArabicDate(dateStr);
}

export function formatShortDate(dateStr: string, lang: Language = 'ar'): string {
  const d = parseLocalDate(dateStr);
  if (lang === 'en') {
    return `${ENGLISH_MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
  }
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]}`;
}

export function formatTimeShort(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  return timeStr.slice(0, 5);
}

export function isHabitScheduledOn(
  habit: { frequency: 'daily' | 'custom'; days_of_week: number[] },
  dateStr: string
): boolean {
  if (habit.frequency === 'daily') return true;
  const dow = getDayOfWeek(dateStr);
  return Array.isArray(habit.days_of_week) && habit.days_of_week.includes(dow);
}

export interface CalendarCell {
  dateStr: string;
  day: number;
  inCurrentMonth: boolean;
}

export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = firstDay.getDay(); // 0 = Sunday
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const cells: CalendarCell[] = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const d = new Date(year, monthIndex - 1, day);
    cells.push({ dateStr: fmtLocal(d), day, inCurrentMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({ dateStr: fmtLocal(d), day, inCurrentMonth: true });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let day = 1; day <= remaining; day++) {
    const d = new Date(year, monthIndex + 1, day);
    cells.push({ dateStr: fmtLocal(d), day, inCurrentMonth: false });
  }

  return cells;
}

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || CASABLANCA_TIMEZONE;
  } catch {
    return CASABLANCA_TIMEZONE;
  }
}
