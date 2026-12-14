import { describe, expect, it } from 'vitest';
import {
  addDaysKey,
  dayKey,
  dayResults,
  extraSlugs,
  leetStreak,
  localDateKey,
  missedItems,
  nextReview,
  nextUp,
  planProgress,
  solvesByWeek,
  topicCounts,
  type LeetPlan,
  type LeetProblem,
  type Solves,
} from './leetcode';

// 14 days. Day 1 has two problems, other weekdays one; day 10 repeats p1; days 7 and 14 are reviews.
const day = (d: number, slugs: string[]): LeetPlan => ({
  day: d,
  pattern: 'Arrays',
  level: 'Easy',
  note: '',
  is_revision: false,
  resolve_count: 0,
  slugs,
  titles: slugs.map((s) => s.toUpperCase()),
});
const review = (d: number, n = 2): LeetPlan => ({ ...day(d, []), is_revision: true, resolve_count: n, pattern: 'REVIEW' });
const plan: LeetPlan[] = [
  day(1, ['p1', 'p2']),
  day(2, ['p3']),
  day(3, ['p4']),
  day(4, ['p5']),
  day(5, ['p6']),
  day(6, ['p7']),
  review(7),
  day(8, ['p8']),
  day(9, ['p9']),
  day(10, ['p1']),
  day(11, ['p10']),
  day(12, ['p11']),
  day(13, ['p12']),
  review(14),
];
const K = dayKey;

describe('date keys', () => {
  it('uses local dates (late night stays on the same day)', () => {
    expect(localDateKey(new Date(2026, 11, 14, 23, 30))).toBe('2026-12-14');
    expect(K(1)).toBe('2026-12-14');
    expect(addDaysKey('2026-12-30', 3)).toBe('2027-01-02');
  });
});

describe('dayResults', () => {
  it('two-problem day: partial, then caught up / on time', () => {
    let r = dayResults(plan, { p1: [K(1)] }, K(3));
    expect(r[0]).toMatchObject({ status: 'missed', done: 1, total: 2 });
    r = dayResults(plan, { p1: [K(1)], p2: [K(2)] }, K(3));
    expect(r[0]).toMatchObject({ status: 'caughtup', done: 2 });
    r = dayResults(plan, { p1: [K(1)], p2: [K(1)] }, K(3));
    expect(r[0].status).toBe('ontime');
    r = dayResults(plan, { p1: [K(1)] }, K(1));
    expect(r[0]).toMatchObject({ status: 'pending', done: 1 });
  });

  it('solving ahead counts on time; three solves in one day', () => {
    const today = K(5);
    const r = dayResults(plan, { p6: [today], p4: [today], p8: [today] }, today);
    expect(r[4].status).toBe('ontime'); // day 5 today
    expect(r[2].status).toBe('caughtup'); // day 3 was missed, now caught up
    expect(r[7].status).toBe('ontime'); // day 8 solved ahead
  });

  it('a repeated problem needs a fresh solve after its earlier appearance', () => {
    const r = dayResults(plan, { p1: [K(1)], p2: [K(1)] }, K(11));
    expect(r[0].status).toBe('ontime');
    expect(r[9].status).toBe('missed'); // day 10 repeats p1: the day-1 solve doesn't count
    const r2 = dayResults(plan, { p1: [K(1), K(10)], p2: [K(1)] }, K(11));
    expect(r2[9].status).toBe('ontime');
  });

  it('review day needs N re-solves of that week on the day', () => {
    const sun = K(7);
    expect(dayResults(plan, { p3: [K(2), sun], p4: [K(3), sun] }, K(8))[6]).toMatchObject({ status: 'ontime', done: 2 });
    expect(dayResults(plan, { p3: [K(2), sun] }, K(8))[6]).toMatchObject({ status: 'missed', done: 1, total: 2 });
    expect(dayResults(plan, { p9: [sun], p10: [sun] }, K(8))[6].status).toBe('missed'); // other week's problems
  });

  it('extras, progress, missed list', () => {
    const solves: Solves = { p1: [K(1)], p2: [K(1)], zzz: [K(1)] };
    const r = dayResults(plan, solves, K(3));
    expect(extraSlugs(plan, solves)).toEqual(['zzz']);
    expect(planProgress(r)).toEqual({ solved: 2, total: 13, reviewsDone: 0, reviews: 2 });
    expect(missedItems(r).map((m) => m.slug)).toEqual(['p3']);
  });
});

describe('streak and next up', () => {
  it('counts on-time days ending today or yesterday', () => {
    const solves: Solves = { p1: [K(1)], p2: [K(1)], p3: [K(2)], p4: [K(3)] };
    expect(leetStreak(dayResults(plan, solves, K(4)), 4)).toBe(3);
    expect(leetStreak(dayResults(plan, { p3: [K(2)], p4: [K(3)] }, K(4)), 4)).toBe(2);
  });

  it('suggests the oldest missed and the next problem ahead', () => {
    const r = dayResults(plan, { p1: [K(1)], p2: [K(1)], p4: [K(3)] }, K(4));
    const n = nextUp(r, 4);
    expect(n.missed).toMatchObject({ day: 2, slug: 'p3' });
    expect(n.ahead).toMatchObject({ day: 5, slug: 'p6' });
  });
});

describe('revision schedule', () => {
  const t = '2027-01-01';
  it('3 -> 7 -> 21 days, then done; again resets', () => {
    expect(nextReview(0, 'start', t)).toEqual({ revise: true, revise_stage: 1, next_review: '2027-01-04' });
    expect(nextReview(1, 'ok', t)).toEqual({ revise: true, revise_stage: 2, next_review: '2027-01-08' });
    expect(nextReview(2, 'ok', t)).toEqual({ revise: true, revise_stage: 3, next_review: '2027-01-22' });
    expect(nextReview(3, 'ok', t)).toEqual({ revise: false, revise_stage: 0, next_review: null });
    expect(nextReview(3, 'again', t).revise_stage).toBe(1);
  });
});

describe('stats', () => {
  it('topics and weekly solves', () => {
    const p = (topics: string[]): LeetProblem => ({
      slug: Math.random().toString(),
      title: '',
      difficulty: 'Easy',
      topics,
      notes: '',
      revise: false,
      revise_stage: 0,
      next_review: null,
    });
    expect(topicCounts([p(['Array', 'Hash Table']), p(['Array'])])).toEqual([
      ['Array', 2],
      ['Hash Table', 1],
    ]);
    const w = solvesByWeek({ a: [K(1), K(8)], b: [K(2)], c: ['2026-01-01'] });
    expect(w.slice(0, 2)).toEqual([2, 1]);
  });
});
