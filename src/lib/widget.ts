// Numbers for the phone home-screen widget (served by api/widget.ts).
// Imports use .js extensions so the Vercel function can load these files as ES modules.
import { TOTAL_DAYS, rawDayNumber, todayDayNumber, weekOf } from './dates.js';
import { dayKey, dayResults, leetStreak, localDateKey, planProgress, type LeetPlan, type Solves } from './leetcode.js';
import { currentStreak, daysDone, isDone, longestStreak, missedYesterday } from './stats.js';
import { lastDays, nextMilestone, type DotState } from './streaks.js';
import type { DayLogMap } from './types';

/** What the widget_data() database function returns. */
export type WidgetData = {
  github_repo: string;
  leetcode_username: string;
  days: { day: number; done: boolean }[];
  solves: { slug: string; solved_on: string }[];
  plan: LeetPlan[];
};

/** Fresh data fetched by the function, so the widget is right even if the app wasn't opened. */
export type WidgetLive = {
  commitDays?: number[]; // roadmap days with a push to the learning repo
  recent?: { slug: string; timestamp: number }[]; // recent accepted LeetCode solves (ms)
};

export type Widget = {
  day: number;
  week: number;
  fde_streak: number;
  fde_best: number;
  fde_done: number;
  fde_total: number;
  fde_pct: number;
  fde_today: string; // "✓" or "–"
  leet_streak: number;
  leet_solved: number;
  leet_total: number;
  leet_today: string; // "1/2", "✓" when complete
  alert: string;
  updated: string; // "21:30"
  // Streak card as text: last 7 days (🔥 done, ✓ late, ✕ missed, ○ today, · before start), message, next badge
  fde_dots: string;
  fde_msg: string;
  fde_next: string;
  leet_best: number;
  leet_dots: string;
  leet_msg: string;
  leet_next: string;
};

const DOT_CHAR: Record<DotState, string> = { done: '🔥', late: '✓', missed: '✕', today: '○', none: '·' };

const dots = (today: number, stateOf: (day: number) => DotState): string =>
  lastDays(today)
    .map((d) => DOT_CHAR[d < 1 ? 'none' : stateOf(d)])
    .join(' ');

const message = (streak: number, todayDone: boolean, unit: string): string =>
  todayDone
    ? "Today's done. See you tomorrow."
    : streak > 0
      ? `Finish today's ${unit} to make it ${streak + 1}.`
      : `Finish today's ${unit} to start a streak.`;

const nextBadge = (streak: number): string => {
  const next = nextMilestone(streak);
  return next ? `Next: ${next.icon} ${next.name} · ${next.days - streak} to go` : '🏆 Every badge earned';
};

/** Longest run of on-time LeetCode days. */
function longestOnTime(statuses: string[]): number {
  let best = 0;
  let run = 0;
  for (const s of statuses) {
    run = s === 'ontime' ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function buildWidget(data: WidgetData, live: WidgetLive = {}, now: Date = new Date()): Widget {
  const today = todayDayNumber(now);
  const started = rawDayNumber(now) >= 1;

  const logs: DayLogMap = {};
  const mark = (day: number, done: boolean) => {
    logs[day] = { day, done, hours: 0, note: '', proof_url: '', verified: false, commits: 0 };
  };
  for (const d of data.days) mark(d.day, d.done);
  for (const d of live.commitDays ?? []) if (d >= 1 && d <= today) mark(d, true);

  const solves: Solves = {};
  const addSolve = (slug: string, key: string) => {
    const list = (solves[slug] ??= []);
    if (!list.includes(key)) list.push(key);
  };
  for (const s of data.solves) addSolve(s.slug, s.solved_on);
  const startKey = dayKey(1);
  for (const r of live.recent ?? []) {
    const key = localDateKey(new Date(r.timestamp));
    if (key >= startKey) addSolve(r.slug, key);
  }
  for (const list of Object.values(solves)) list.sort();

  const results = dayResults(data.plan, solves, localDateKey(now));
  const lc = planProgress(results);
  const lcToday = results[today - 1];
  const fdeDone = daysDone(logs);
  const fdeToday = isDone(logs, today);
  const lcTodayDone = lcToday ? lcToday.done >= lcToday.total : true;

  let alert = '';
  if (started && !fdeToday && missedYesterday(logs, today)) alert = "Don't skip 2 days!";
  else if (started && (!fdeToday || !lcTodayDone)) alert = !fdeToday && !lcTodayDone ? 'Task + LeetCode left' : !fdeToday ? 'Task left today' : 'LeetCode left today';

  const fdeStreak = currentStreak(logs, today);
  const lcStreak = leetStreak(results, today);
  const lcStatus = (d: number) => results[d - 1]?.status;

  return {
    day: today,
    week: weekOf(today),
    fde_streak: fdeStreak,
    fde_best: longestStreak(logs),
    fde_done: fdeDone,
    fde_total: TOTAL_DAYS,
    fde_pct: Math.round((fdeDone / TOTAL_DAYS) * 100),
    fde_today: fdeToday ? '✓' : '–',
    leet_streak: lcStreak,
    leet_solved: lc.solved,
    leet_total: lc.total,
    leet_today: !lcToday ? '–' : lcTodayDone ? '✓' : `${lcToday.done}/${lcToday.total}`,
    alert,
    updated: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    fde_dots: dots(today, (d) => (isDone(logs, d) ? 'done' : d < today ? 'missed' : 'today')),
    fde_msg: message(fdeStreak, fdeToday, 'task'),
    fde_next: nextBadge(fdeStreak),
    leet_best: longestOnTime(results.map((r) => r.status)),
    leet_dots: dots(today, (d) => {
      const s = lcStatus(d);
      return s === 'ontime' ? 'done' : s === 'caughtup' ? 'late' : s === 'missed' ? 'missed' : d === today ? 'today' : 'none';
    }),
    leet_msg: message(lcStreak, lcStatus(today) === 'ontime', 'problems'),
    leet_next: nextBadge(lcStreak),
  };
}
