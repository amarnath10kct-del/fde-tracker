// Streak milestones (badges) and the 7-day dot strip shown on the streak cards.

export type Milestone = { days: number; icon: string; name: string };

export const MILESTONES: Milestone[] = [
  { days: 3, icon: '🌱', name: 'Spark' },
  { days: 7, icon: '🥉', name: 'One week' },
  { days: 14, icon: '⭐', name: 'Two weeks' },
  { days: 30, icon: '🥈', name: 'One month' },
  { days: 50, icon: '💎', name: 'Fifty days' },
  { days: 100, icon: '🥇', name: 'Hundred days' },
  { days: 168, icon: '🏆', name: 'Full roadmap' },
];

/** First milestone above `streak`, or null once every badge is earned. */
export const nextMilestone = (streak: number): Milestone | null => MILESTONES.find((m) => m.days > streak) ?? null;

/** The milestone reached exactly at `streak` (used to announce a new badge). */
export const milestoneAt = (streak: number): Milestone | null => MILESTONES.find((m) => m.days === streak) ?? null;

/** Progress 0..1 from the previous milestone (or 0) to the next one. */
export function milestoneProgress(streak: number): number {
  const next = nextMilestone(streak);
  if (!next) return 1;
  const prev = [...MILESTONES].reverse().find((m) => m.days <= streak)?.days ?? 0;
  return (streak - prev) / (next.days - prev);
}

/** Badges earned with a best streak of `best`. */
export const earnedMilestones = (best: number): Milestone[] => MILESTONES.filter((m) => m.days <= best);

/**
 * done: counted for the streak · late: done, but too late for the streak (LeetCode catch-up)
 * missed: past and not done · today: today, not done yet · none: before the roadmap started
 */
export type DotState = 'done' | 'late' | 'missed' | 'today' | 'none';

/** Roadmap day numbers of the last `n` days, ending today (can be < 1 near the start). */
export const lastDays = (today: number, n = 7): number[] => Array.from({ length: n }, (_, i) => today - n + 1 + i);
