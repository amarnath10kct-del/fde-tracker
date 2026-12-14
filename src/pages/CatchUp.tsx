import { useState } from 'react';
import { DayEditor } from '../components/DayEditor';
import { IconCheck, IconChevron } from '../components/Icons';
import { useTracker } from '../hooks/useTracker';
import { formatDay, todayDayNumber, weekOf } from '../lib/dates';
import { pendingDays } from '../lib/stats';

export function CatchUp() {
  const { days, weeks, dayLogs, updateDay } = useTracker();
  const today = todayDayNumber();
  const pending = pendingDays(dayLogs, today);
  const [open, setOpen] = useState<number | null>(null);

  const byWeek = new Map<number, number[]>();
  for (const d of pending) byWeek.set(weekOf(d), [...(byWeek.get(weekOf(d)) ?? []), d]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Catch-up</h1>
        <p className="text-sm text-mute">Rule 2: behind schedule? Use Sunday to catch up instead of skipping topics.</p>
      </div>

      {pending.length === 0 ? (
        <div className="rounded-2xl bg-card p-8 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-accent text-on-accent">
            <IconCheck className="h-7 w-7" />
          </div>
          <p className="font-semibold">All caught up</p>
          <p className="mt-1 text-sm text-mute">Every past day is done. Keep the streak going.</p>
        </div>
      ) : (
        [...byWeek.entries()].map(([week, list]) => (
          <section key={week}>
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-mute">
              Week {week} · {weeks[week - 1]?.focus}
            </h2>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
              {list.map((d) => (
                <li key={d}>
                  <div className="flex items-center gap-3 px-3 py-2">
                    <button
                      type="button"
                      aria-label={`Mark day ${d} done`}
                      onClick={() => updateDay(d, { done: true })}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-line text-transparent active:bg-accent active:text-on-accent"
                    >
                      <IconCheck />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(open === d ? null : d)}
                      className="flex min-h-11 flex-1 items-center gap-2 text-left"
                    >
                      <span className="flex-1">
                        <span className="block text-xs text-mute">
                          Day {d} · {formatDay(d)}
                        </span>
                        <span className="block text-sm leading-snug">{days[d - 1]?.task}</span>
                      </span>
                      <IconChevron className={`h-5 w-5 shrink-0 text-mute transition ${open === d ? 'rotate-90' : ''}`} />
                    </button>
                  </div>
                  {open === d && (
                    <div className="border-t border-line bg-card2/40 p-3">
                      <DayEditor day={d} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
