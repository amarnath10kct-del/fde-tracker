import { useEffect, useState } from 'react';
import { localDateKey } from '../lib/leetcode';
import { milestoneAt, type Milestone } from '../lib/streaks';

export type StreakWatch = { key: string; label: string; streak: number; todayDone: boolean };
type Party = { key: string; label: string; streak: number; badge: Milestone | null };

const CONFETTI_COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#a855f7', '#facc15'];

const cheer = (n: number) =>
  n === 1 ? 'Day one done. Starting is the hardest part.' : n === 2 ? "Two in a row. Don't break the chain." : `${n} days in a row. Keep it going!`;

function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 9) * 0.12}s`,
            animationDuration: `${2.4 + (i % 5) * 0.3}s`,
          }}
        />
      ))}
    </div>
  );
}

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(Math.max(0, to - 1));
  useEffect(() => {
    const t = setTimeout(() => setN(to), 550);
    return () => clearTimeout(t);
  }, [to]);
  return (
    <span key={n} className="number-tick">
      {n}
    </span>
  );
}

/**
 * Full-screen celebration the first time each streak goes up on a given day.
 * Remembers what it showed in localStorage, so it shows once per streak per day.
 */
export function StreakCelebration({ watch }: { watch: StreakWatch[] }) {
  const [queue, setQueue] = useState<Party[]>([]);
  const todayKey = localDateKey(new Date());
  const signature = watch.map((w) => `${w.key}:${w.streak}:${w.todayDone}`).join('|');

  useEffect(() => {
    const add: Party[] = [];
    for (const w of watch) {
      if (!w.todayDone || w.streak < 1) continue;
      const storeKey = `streak-celebrated:${w.key}`;
      if (localStorage.getItem(storeKey) === todayKey) continue;
      localStorage.setItem(storeKey, todayKey);
      add.push({ key: w.key, label: w.label, streak: w.streak, badge: milestoneAt(w.streak) });
    }
    if (add.length) {
      setQueue((q) => [...q, ...add]);
      navigator.vibrate?.([60, 40, 120]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- signature covers watch
  }, [signature, todayKey]);

  const cur = queue[0];
  useEffect(() => {
    if (!cur) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), 6000);
    return () => clearTimeout(t);
  }, [cur]);

  if (!cur) return null;
  const close = () => setQueue((q) => q.slice(1));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${cur.streak} ${cur.label}`}
      onClick={close}
      className="celebrate-in fixed inset-0 z-50 grid place-items-center bg-black/70 px-6 backdrop-blur-sm"
    >
      <Confetti />
      <div key={cur.key} className="celebrate-pop relative w-full max-w-xs rounded-3xl bg-card p-6 text-center shadow-2xl">
        <div className="flame-bounce text-7xl" aria-hidden>
          🔥
        </div>
        <p className="mt-3 text-6xl font-extrabold tabular-nums">
          <CountUp to={cur.streak} />
        </p>
        <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-mute">{cur.label}</p>
        {cur.badge ? (
          <div className="mt-4 rounded-2xl bg-warn/15 p-3">
            <div className="text-4xl" aria-hidden>
              {cur.badge.icon}
            </div>
            <p className="mt-1 font-semibold">Badge unlocked: {cur.badge.name}</p>
          </div>
        ) : (
          <p className="mt-4 text-sm leading-snug">{cheer(cur.streak)}</p>
        )}
        <button type="button" onClick={close} className="mt-5 h-11 w-full rounded-xl bg-accent font-semibold text-on-accent">
          Keep going
        </button>
      </div>
    </div>
  );
}
