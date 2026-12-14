import { useEffect, useRef, useState } from 'react';
import { DayEditor } from '../components/DayEditor';
import { IconCheck, IconChevron } from '../components/Icons';
import { ProgressBar, pct } from '../components/ProgressBar';
import { useTracker } from '../hooks/useTracker';
import { formatDay, todayDayNumber, weekDays, weekOf } from '../lib/dates';
import { isDone, monthPercent, weekDaysDone } from '../lib/stats';

export function Plan() {
  const { months, weeks, days, dayLogs, weekLogs } = useTracker();
  const today = todayDayNumber();
  const currentWeek = weekOf(today);
  const [openWeek, setOpenWeek] = useState<number | null>(currentWeek);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Plan</h1>
      {months.map((m) => (
        <section key={m.month}>
          <div className="mb-2 px-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">
                Month {m.month}: {m.focus}
              </h2>
              <span className="shrink-0 text-xs text-mute">{m.dates}</span>
            </div>
            <p className="mt-0.5 text-sm text-mute">{m.outcome}</p>
            <div className="mt-2 flex items-center gap-2">
              <ProgressBar value={monthPercent(dayLogs, m.month)} />
              <span className="w-9 text-right text-xs tabular-nums text-mute">{pct(monthPercent(dayLogs, m.month))}</span>
            </div>
          </div>

          <div className="space-y-2">
            {weeks
              .filter((w) => w.month === m.month)
              .map((w) => {
                const open = openWeek === w.week;
                const done = weekDaysDone(dayLogs, w.week);
                const isCurrent = w.week === currentWeek;
                return (
                  <div
                    key={w.week}
                    ref={isCurrent ? currentRef : undefined}
                    className={`scroll-mt-16 overflow-hidden rounded-2xl bg-card ${isCurrent ? 'ring-2 ring-accent/60' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenWeek(open ? null : w.week)}
                      className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
                    >
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${
                          weekLogs[w.week]?.done ? 'bg-accent text-on-accent' : 'bg-card2'
                        }`}
                      >
                        {weekLogs[w.week]?.done ? <IconCheck className="h-4 w-4" /> : w.week}
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-medium leading-snug">{w.focus}</span>
                        <span className="block text-xs text-mute">
                          {done}/7 days {isCurrent && '· this week'}
                        </span>
                      </span>
                      <IconChevron className={`h-5 w-5 text-mute transition ${open ? 'rotate-90' : ''}`} />
                    </button>

                    {open && (
                      <ul className="divide-y divide-line border-t border-line">
                        {weekDays(w.week).map((d) => (
                          <li key={d}>
                            <button
                              type="button"
                              onClick={() => setOpenDay(openDay === d ? null : d)}
                              className="flex w-full items-start gap-3 px-4 py-3 text-left"
                            >
                              <span
                                className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                                  isDone(dayLogs, d)
                                    ? 'bg-accent text-on-accent'
                                    : d < today
                                      ? 'border-2 border-bad/60'
                                      : 'border-2 border-line'
                                }`}
                              >
                                {isDone(dayLogs, d) && <IconCheck className="h-3 w-3" />}
                              </span>
                              <span className="flex-1">
                                <span className={`block text-xs ${d === today ? 'font-semibold text-accent' : 'text-mute'}`}>
                                  Day {d} · {formatDay(d)} {d === today && '· today'}
                                </span>
                                <span className="block text-sm leading-snug">{days[d - 1]?.task}</span>
                              </span>
                            </button>
                            {openDay === d && (
                              <div className="bg-card2/40 px-4 pb-4 pt-1">
                                <DayEditor day={d} />
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
