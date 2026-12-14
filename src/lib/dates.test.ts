import { describe, expect, it } from 'vitest';
import { dayToDate, monthOf, rawDayNumber, todayDayNumber, weekOf } from './dates';

const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe('dates', () => {
  it('maps day 1 and day 168 to the sheet dates', () => {
    expect(ymd(dayToDate(1))).toEqual([2026, 12, 14]);
    expect(ymd(dayToDate(168))).toEqual([2027, 5, 30]);
  });

  it('day 7 is a Sunday (weekly review)', () => {
    expect(dayToDate(7).getDay()).toBe(0);
  });

  it('computes the day number from a date, ignoring time of day', () => {
    expect(rawDayNumber(new Date(2026, 11, 14, 23, 59))).toBe(1);
    expect(rawDayNumber(new Date(2027, 0, 10, 0, 1))).toBe(28);
    expect(rawDayNumber(new Date(2027, 3, 1, 12))).toBe(109); // across DST change in many zones
  });

  it('clamps today to 1..168', () => {
    expect(todayDayNumber(new Date(2026, 0, 1))).toBe(1);
    expect(todayDayNumber(new Date(2028, 0, 1))).toBe(168);
  });

  it('derives week and month', () => {
    expect(weekOf(1)).toBe(1);
    expect(weekOf(7)).toBe(1);
    expect(weekOf(8)).toBe(2);
    expect(monthOf(28)).toBe(1);
    expect(monthOf(29)).toBe(2);
    expect(monthOf(168)).toBe(6);
  });
});
