import { describe, expect, it } from 'vitest';
import { dayKey, type LeetPlan } from './leetcode';
import { dayToDate } from './dates';
import { buildWidget, type WidgetData } from './widget';

const day = (d: number, slugs: string[]): LeetPlan => ({
  day: d,
  pattern: 'Arrays',
  level: 'Easy',
  note: '',
  is_revision: false,
  resolve_count: 0,
  slugs,
  titles: slugs,
});
const plan = [day(1, ['a', 'b']), day(2, ['c']), day(3, ['d'])];
const at = (d: number, h = 21) => {
  const t = dayToDate(d);
  t.setHours(h, 30);
  return t;
};
const base: WidgetData = { github_repo: '', leetcode_username: '', days: [], solves: [], plan };

describe('buildWidget', () => {
  it('counts FDE and LeetCode streaks from saved data', () => {
    const w = buildWidget(
      {
        ...base,
        days: [
          { day: 1, done: true },
          { day: 2, done: true },
        ],
        solves: [
          { slug: 'a', solved_on: dayKey(1) },
          { slug: 'b', solved_on: dayKey(1) },
          { slug: 'c', solved_on: dayKey(2) },
        ],
      },
      {},
      at(3),
    );
    expect(w).toMatchObject({
      day: 3,
      fde_streak: 2,
      fde_done: 2,
      fde_total: 168,
      fde_pct: 1,
      fde_today: '–',
      leet_streak: 2,
      leet_solved: 3,
      leet_total: 4,
      leet_today: '0/1',
      alert: 'Task + LeetCode left',
      updated: '21:30',
    });
  });

  it('adds live GitHub pushes and LeetCode solves', () => {
    const w = buildWidget(base, { commitDays: [1, 2, 9], recent: [{ slug: 'c', timestamp: at(2).getTime() }] }, at(2));
    expect(w.fde_streak).toBe(2); // day 9 is in the future: ignored
    expect(w.fde_today).toBe('✓');
    expect(w.leet_today).toBe('✓');
    expect(w.alert).toBe('');
  });

  it('ignores LeetCode solves from before the roadmap started', () => {
    const before = new Date(dayToDate(1).getTime() - 3_600_000).getTime();
    const w = buildWidget(base, { recent: [{ slug: 'a', timestamp: before }] }, at(1));
    expect(w.leet_today).toBe('0/2');
  });

  it('describes the streak card: dots, message and next badge', () => {
    const w = buildWidget(
      {
        ...base,
        days: [{ day: 1, done: true }],
        solves: [
          { slug: 'a', solved_on: dayKey(1) },
          { slug: 'b', solved_on: dayKey(1) },
          { slug: 'c', solved_on: dayKey(3) }, // day 2's problem, solved late
        ],
      },
      {},
      at(3),
    );
    expect(w.fde_dots).toBe('· · · · 🔥 ✕ ○');
    expect(w.fde_msg).toBe("Finish today's task to start a streak.");
    expect(w.fde_next).toBe('Next: 🌱 Spark · 3 to go');
    expect(w.leet_dots).toBe('· · · · 🔥 ✓ ○');
    expect(w.leet_best).toBe(1);
    expect(w.leet_msg).toBe("Finish today's problems to start a streak.");
  });

  it('warns after a missed day', () => {
    const w = buildWidget({ ...base, days: [{ day: 1, done: true }] }, {}, at(3));
    expect(w.alert).toBe("Don't skip 2 days!");
    expect(w.fde_streak).toBe(0);
  });
});
