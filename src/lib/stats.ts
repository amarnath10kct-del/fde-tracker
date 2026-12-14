import { TOTAL_DAYS, TOTAL_WEEKS, weekDays } from './dates.js';
import type { DayLogMap, WeekLogMap } from './types';

export const isDone = (logs: DayLogMap, day: number): boolean => logs[day]?.done === true;

/** Consecutive done days ending today (or yesterday, if today isn't ticked yet). */
export function currentStreak(logs: DayLogMap, today: number): number {
  let d = isDone(logs, today) ? today : today - 1;
  let n = 0;
  while (d >= 1 && isDone(logs, d)) {
    n++;
    d--;
  }
  return n;
}

export function longestStreak(logs: DayLogMap): number {
  let best = 0;
  let run = 0;
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    run = isDone(logs, d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Rule 1: yesterday was not done. */
export const missedYesterday = (logs: DayLogMap, today: number): boolean => today > 1 && !isDone(logs, today - 1);

/** Past days (before today) that are not done yet. */
export function pendingDays(logs: DayLogMap, today: number): number[] {
  const out: number[] = [];
  for (let d = 1; d < today && d <= TOTAL_DAYS; d++) if (!isDone(logs, d)) out.push(d);
  return out;
}

export function daysDone(logs: DayLogMap): number {
  let n = 0;
  for (let d = 1; d <= TOTAL_DAYS; d++) if (isDone(logs, d)) n++;
  return n;
}

export const verifiedDays = (logs: DayLogMap): number =>
  Object.values(logs).filter((l) => l.done && l.verified).length;

export const totalHours =(logs: DayLogMap): number =>
  Object.values(logs).reduce((sum, l) => sum + (Number(l.hours) || 0), 0);

export const weeksTicked = (weeks: WeekLogMap): number => Object.values(weeks).filter((w) => w.done).length;

/** Same as the sheet: done days within the month's 4 weeks / 28. */
export function monthPercent(logs: DayLogMap, month: number): number {
  const start = (month - 1) * 28 + 1;
  let n = 0;
  for (let d = start; d < start + 28; d++) if (isDone(logs, d)) n++;
  return n / 28;
}

export const weekDaysDone = (logs: DayLogMap, week: number): number =>
  weekDays(week).filter((d) => isDone(logs, d)).length;

export const weekHours = (logs: DayLogMap, week: number): number =>
  weekDays(week).reduce((sum, d) => sum + (Number(logs[d]?.hours) || 0), 0);

export const hoursByWeek = (logs: DayLogMap): number[] =>
  Array.from({ length: TOTAL_WEEKS }, (_, i) => weekHours(logs, i + 1));
