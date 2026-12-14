import { describe, expect, it } from 'vitest';
import { longestLeetStreak, type DayResult } from './leetcode';
import { earnedMilestones, lastDays, milestoneAt, milestoneProgress, nextMilestone } from './streaks';

describe('milestones', () => {
  it('finds the next badge and progress towards it', () => {
    expect(nextMilestone(0)?.days).toBe(3);
    expect(nextMilestone(3)?.days).toBe(7);
    expect(nextMilestone(168)).toBeNull();
    expect(milestoneProgress(0)).toBe(0);
    expect(milestoneProgress(5)).toBe(0.5); // 3 -> 7
    expect(milestoneProgress(200)).toBe(1);
  });

  it('announces a badge only on the exact day', () => {
    expect(milestoneAt(7)?.icon).toBe('🥉');
    expect(milestoneAt(8)).toBeNull();
    expect(earnedMilestones(14).map((m) => m.days)).toEqual([3, 7, 14]);
  });

  it('lists the last 7 days ending today', () => {
    expect(lastDays(2)).toEqual([-4, -3, -2, -1, 0, 1, 2]);
    expect(lastDays(10)).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });
});

describe('longestLeetStreak', () => {
  const r = (status: DayResult['status']): DayResult => ({ day: 0, status, done: 0, total: 1, items: [] });
  it('counts only on-time runs', () => {
    expect(longestLeetStreak([r('ontime'), r('ontime'), r('caughtup'), r('ontime'), r('pending')])).toBe(2);
    expect(longestLeetStreak([])).toBe(0);
  });
});
