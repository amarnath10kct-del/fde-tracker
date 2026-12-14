// Numbers for the phone home-screen widget (served by api/widget.ts).
// Imports use .js extensions so the Vercel function can load these files as ES modules.
import { TOTAL_DAYS, rawDayNumber, todayDayNumber, weekOf } from './dates.js';
import { dayKey, dayResults, leetStreak, localDateKey, planProgress, type LeetPlan, type Solves } from './leetcode.js';
import { currentStreak, daysDone, isDone, longestStreak, missedYesterday } from './stats.js';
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
  text: string; // ready-made widget text, all of the above in 2-3 lines
};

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

  const w: Omit<Widget, 'text'> = {
    day: today,
    week: weekOf(today),
    fde_streak: currentStreak(logs, today),
    fde_best: longestStreak(logs),
    fde_done: fdeDone,
    fde_total: TOTAL_DAYS,
    fde_pct: Math.round((fdeDone / TOTAL_DAYS) * 100),
    fde_today: fdeToday ? '✓' : '–',
    leet_streak: leetStreak(results, today),
    leet_solved: lc.solved,
    leet_total: lc.total,
    leet_today: !lcToday ? '–' : lcTodayDone ? '✓' : `${lcToday.done}/${lcToday.total}`,
    alert,
    updated: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  };
  const lines = [
    `🔥 ${w.fde_streak} FDE streak · Day ${w.day} ${w.fde_today} · ${w.fde_pct}%`,
    `⚡ ${w.leet_streak} LeetCode streak · today ${w.leet_today} · ${w.leet_solved}/${w.leet_total}`,
  ];
  if (alert) lines.push(`⚠ ${alert}`);
  return { ...w, text: lines.join('\n') };
}
