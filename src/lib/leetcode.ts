import type { LeetResponse } from '../../api/leetcode';
import { TOTAL_DAYS, dayToDate, weekDays, weekOf } from './dates.js';

export type { LeetResponse };

/** One row of the 'LeetCode plan' sheet. Review days have no slugs and ask for `resolve_count` re-solves. */
export type LeetPlan = {
  day: number;
  pattern: string;
  level: string;
  note: string;
  is_revision: boolean;
  resolve_count: number;
  slugs: string[];
  titles: string[];
};

export type LeetProblem = {
  slug: string;
  title: string;
  difficulty: string;
  topics: string[];
  notes: string;
  revise: boolean;
  revise_stage: number;
  next_review: string | null; // YYYY-MM-DD
};

/** slug -> sorted list of local dates (YYYY-MM-DD) it was accepted. */
export type Solves = Record<string, string[]>;

/** ontime: solved on/before its day · caughtup: solved later · missed: day passed, unsolved · pending: today/future */
export type PlanStatus = 'ontime' | 'caughtup' | 'missed' | 'pending';

export const problemUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;

// ---------- dates ----------
const pad = (n: number) => String(n).padStart(2, '0');

export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const dayKey = (day: number): string => localDateKey(dayToDate(day));

export function addDaysKey(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return localDateKey(new Date(y, m - 1, d + n));
}

// ---------- plan vs solves ----------
export type ItemResult = { slug: string; title: string; status: PlanStatus };
/** A day's result: `done` of `total` problems (review days: re-solves made that day of the `total` asked). */
export type DayResult = { day: number; status: PlanStatus; done: number; total: number; items: ItemResult[] };

const isDoneStatus = (s: PlanStatus) => s === 'ontime' || s === 'caughtup';

/**
 * Check every plan day against your accepted solves.
 * - A problem counts from the day after its previous appearance in the plan (so repeats need a fresh solve).
 * - Solved on/before its day (solving ahead counts) = on time; later = caught up; day passed = missed.
 * - Review days: re-solve `resolve_count` of that week's problems on the day itself
 *   (the final day: any planned problems).
 */
export function dayResults(plan: LeetPlan[], solves: Solves, todayKey: string): DayResult[] {
  const lastSeen = new Map<string, number>(); // slug -> previous plan day it appeared on
  const allSlugs = new Set(plan.flatMap((p) => p.slugs));

  return plan.map((p) => {
    const due = dayKey(p.day);
    const pastDue = due < todayKey;

    if (p.is_revision) {
      const scope =
        p.day === TOTAL_DAYS
          ? [...allSlugs]
          : [...new Set(weekDays(weekOf(p.day)).flatMap((d) => plan[d - 1]?.slugs ?? []))];
      const done = scope.filter((s) => solves[s]?.includes(due)).length;
      const total = Math.max(1, p.resolve_count);
      const status: PlanStatus = done >= total ? 'ontime' : pastDue ? 'missed' : 'pending';
      return { day: p.day, status, done: Math.min(done, total), total, items: [] };
    }

    const items = p.slugs.map((slug, i): ItemResult => {
      const prev = lastSeen.get(slug);
      const from = prev ? dayKey(prev + 1) : '';
      const first = solves[slug]?.find((k) => k >= from);
      const status: PlanStatus = first ? (first <= due ? 'ontime' : 'caughtup') : pastDue ? 'missed' : 'pending';
      return { slug, title: p.titles[i] ?? slug, status };
    });
    for (const s of p.slugs) lastSeen.set(s, p.day);

    const done = items.filter((it) => isDoneStatus(it.status)).length;
    const status: PlanStatus =
      done === items.length
        ? items.every((it) => it.status === 'ontime')
          ? 'ontime'
          : 'caughtup'
        : pastDue
          ? 'missed'
          : 'pending';
    return { day: p.day, status, done, total: items.length, items };
  });
}

/** Consecutive days completed on time, ending today (or yesterday if today isn't done yet). */
export function leetStreak(results: DayResult[], today: number): number {
  const ok = (d: number) => results[d - 1]?.status === 'ontime';
  let d = ok(today) ? today : today - 1;
  let n = 0;
  while (d >= 1 && ok(d)) {
    n++;
    d--;
  }
  return n;
}

/** Longest run of on-time days anywhere in the plan. */
export function longestLeetStreak(results: DayResult[]): number {
  let best = 0;
  let run = 0;
  for (const r of results) {
    run = r.status === 'ontime' ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Solved problems that are not anywhere in the plan. */
export function extraSlugs(plan: LeetPlan[], solves: Solves): string[] {
  const planned = new Set(plan.flatMap((p) => p.slugs));
  return Object.keys(solves).filter((s) => !planned.has(s));
}

/** Planned problems (repeats included) and how many of them are done. */
export function planProgress(results: DayResult[]): { solved: number; total: number; reviewsDone: number; reviews: number } {
  let solved = 0;
  let total = 0;
  let reviewsDone = 0;
  let reviews = 0;
  for (const r of results) {
    if (r.items.length) {
      total += r.total;
      solved += r.done;
    } else {
      reviews++;
      if (r.status === 'ontime') reviewsDone++;
    }
  }
  return { solved, total, reviewsDone, reviews };
}

/** Count of (problem, date) solves whose date falls in each roadmap week. */
export function solvesByWeek(solves: Solves): number[] {
  const out = Array.from({ length: Math.ceil(TOTAL_DAYS / 7) }, () => 0);
  const start = dayKey(1);
  const end = dayKey(TOTAL_DAYS);
  for (const dates of Object.values(solves)) {
    for (const k of dates) {
      if (k < start || k > end) continue;
      const [y, m, d] = k.split('-').map(Number);
      const day = Math.round((new Date(y, m - 1, d).getTime() - dayToDate(1).getTime()) / 86_400_000) + 1;
      out[weekOf(day) - 1]++;
    }
  }
  return out;
}

export type NextItem = { day: number; slug: string; title: string };

/** What to do after today's problems: the oldest missed problem, then the next unsolved one ahead. */
export function nextUp(results: DayResult[], today: number): { missed?: NextItem; ahead?: NextItem } {
  const pick = (pred: (r: DayResult, it: ItemResult) => boolean): NextItem | undefined => {
    for (const r of results)
      for (const it of r.items) if (pred(r, it)) return { day: r.day, slug: it.slug, title: it.title };
    return undefined;
  };
  return {
    missed: pick((_r, it) => it.status === 'missed'),
    ahead: pick((r, it) => r.day > today && it.status === 'pending'),
  };
}

/** Every planned problem that is past due and still unsolved, oldest first. */
export const missedItems = (results: DayResult[]): NextItem[] =>
  results.flatMap((r) => r.items.filter((it) => it.status === 'missed').map((it) => ({ day: r.day, slug: it.slug, title: it.title })));

// ---------- revision (spaced repetition 3 -> 7 -> 21 days) ----------
export type ReviewAction = 'start' | 'ok' | 'again' | 'stop';
export type ReviewState = Pick<LeetProblem, 'revise' | 'revise_stage' | 'next_review'>;

const GAPS = [3, 7, 21];

export function nextReview(stage: number, action: ReviewAction, todayKey: string): ReviewState {
  if (action === 'stop') return { revise: false, revise_stage: 0, next_review: null };
  if (action === 'start' || action === 'again') return { revise: true, revise_stage: 1, next_review: addDaysKey(todayKey, GAPS[0]) };
  // ok
  if (stage >= GAPS.length) return { revise: false, revise_stage: 0, next_review: null };
  return { revise: true, revise_stage: stage + 1, next_review: addDaysKey(todayKey, GAPS[stage]) };
}

export const isDue = (p: LeetProblem, todayKey: string): boolean =>
  p.revise && !!p.next_review && p.next_review <= todayKey;

// ---------- stats ----------
export function difficultyCounts(problems: LeetProblem[]): { Easy: number; Medium: number; Hard: number } {
  const out = { Easy: 0, Medium: 0, Hard: 0 };
  for (const p of problems) if (p.difficulty in out) out[p.difficulty as keyof typeof out]++;
  return out;
}

export function topicCounts(problems: LeetProblem[], limit = 8): [string, number][] {
  const m = new Map<string, number>();
  for (const p of problems) for (const t of p.topics) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

// ---------- API ----------
export async function fetchLeetcode(username: string): Promise<LeetResponse> {
  let res: Response;
  try {
    res = await fetch(`/api/leetcode?username=${encodeURIComponent(username)}`);
  } catch {
    throw new Error("Couldn't reach the server. Check your connection.");
  }
  const body = (await res.json().catch(() => ({}))) as Partial<LeetResponse> & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `LeetCode check failed (${res.status}).`);
  return body as LeetResponse;
}
