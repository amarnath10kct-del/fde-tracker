import { describe, expect, it } from 'vitest';
import {
  currentStreak,
  daysDone,
  hoursByWeek,
  longestStreak,
  missedYesterday,
  monthPercent,
  pendingDays,
  totalHours,
} from './stats';
import type { DayLogMap } from './types';

const logs = (doneDays: number[], hours = 2): DayLogMap =>
  Object.fromEntries(
    doneDays.map((day) => [day, { day, done: true, hours, note: '', proof_url: '', verified: false, commits: 0 }]),
  );

describe('stats', () => {
  it('current streak counts back from today, or yesterday if today is open', () => {
    expect(currentStreak(logs([1, 2, 3]), 3)).toBe(3);
    expect(currentStreak(logs([1, 2, 3]), 4)).toBe(3);
    expect(currentStreak(logs([1, 3, 4]), 5)).toBe(2);
    expect(currentStreak(logs([1, 2]), 4)).toBe(0); // day 3 missed breaks it
  });

  it('longest streak', () => {
    expect(longestStreak(logs([1, 2, 3, 5, 6]))).toBe(3);
    expect(longestStreak({})).toBe(0);
  });

  it('flags a missed yesterday', () => {
    expect(missedYesterday(logs([1]), 3)).toBe(true);
    expect(missedYesterday(logs([2]), 3)).toBe(false);
    expect(missedYesterday({}, 1)).toBe(false);
  });

  it('lists pending past days', () => {
    expect(pendingDays(logs([1, 3]), 5)).toEqual([2, 4]);
  });

  it('month % matches the sheet formula (done in month / 28)', () => {
    expect(monthPercent(logs([1, 2, 28, 29]), 1)).toBeCloseTo(3 / 28);
    expect(monthPercent(logs([1, 2, 28, 29]), 2)).toBeCloseTo(1 / 28);
  });

  it('totals', () => {
    const l = logs([1, 2, 8], 1.5);
    expect(daysDone(l)).toBe(3);
    expect(totalHours(l)).toBe(4.5);
    expect(hoursByWeek(l).slice(0, 2)).toEqual([3, 1.5]);
  });
});
