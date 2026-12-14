export const START_DATE = new Date(2026, 11, 14); // Mon 14 Dec 2026, local time
export const TOTAL_DAYS = 168;
export const TOTAL_WEEKS = 24;
export const TOTAL_MONTHS = 6;

const MS_DAY = 86_400_000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Calendar date of roadmap day N (1-based). */
export function dayToDate(day: number): Date {
  return new Date(START_DATE.getFullYear(), START_DATE.getMonth(), START_DATE.getDate() + day - 1);
}

/** Unclamped day number for `now` (can be < 1 before start or > 168 after the end). */
export function rawDayNumber(now: Date = new Date()): number {
  // Math.round absorbs the 1-hour shift on daylight-saving transitions
  return Math.round((startOfDay(now).getTime() - START_DATE.getTime()) / MS_DAY) + 1;
}

/** Today's roadmap day, clamped to 1..168. */
export function todayDayNumber(now: Date = new Date()): number {
  return Math.min(TOTAL_DAYS, Math.max(1, rawDayNumber(now)));
}

export const weekOf = (day: number): number => Math.ceil(day / 7);
export const monthOfWeek = (week: number): number => Math.ceil(week / 4);
export const monthOf = (day: number): number => monthOfWeek(weekOf(day));
export const weekDays = (week: number): number[] => Array.from({ length: 7 }, (_, i) => (week - 1) * 7 + i + 1);

export function formatDate(
  d: Date,
  opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' },
): string {
  return d.toLocaleDateString('en-GB', opts);
}

/** "just now", "5 min ago", "2 h ago", or a date. */
export function fmtAgo(ts: number, now: number = Date.now()): string {
  const min = Math.round((now - ts) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h ago`;
  return formatDate(new Date(ts));
}

export const formatDay =(day: number, opts?: Intl.DateTimeFormatOptions): string => formatDate(dayToDate(day), opts);
