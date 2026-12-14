import { useEffect, useRef } from 'react';
import { IconCheck } from '../components/Icons';
import { fmtHours } from '../components/HoursStepper';
import { ProgressBar } from '../components/ProgressBar';
import { emptyWeek, useTracker } from '../hooks/useTracker';
import { todayDayNumber, weekOf } from '../lib/dates';
import { isUrl } from '../lib/github';
import { weekDaysDone, weekHours, weeksTicked } from '../lib/stats';

export function Weeks() {
  const { weeks, dayLogs, weekLogs, updateWeek } = useTracker();
  const currentWeek = weekOf(todayDayNumber());
  const currentRef = useRef<HTMLElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
  }, []);

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Weekly proof</h1>
        <p className="text-sm text-mute">{weeksTicked(weekLogs)} of 24 weeks ticked</p>
      </div>

      {weeks.map((w) => {
        const log = weekLogs[w.week] ?? emptyWeek(w.week);
        const done = weekDaysDone(dayLogs, w.week);
        const isCurrent = w.week === currentWeek;
        return (
          <article
            key={w.week}
            ref={isCurrent ? currentRef : undefined}
            className={`scroll-mt-16 rounded-2xl bg-card p-4 ${isCurrent ? 'ring-2 ring-accent/60' : ''} ${
              w.week > currentWeek ? 'opacity-70' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-mute">
                  Week {w.week} · Month {w.month} {isCurrent && <span className="text-accent">· now</span>}
                </p>
                <h2 className="font-semibold leading-snug">{w.focus}</h2>
              </div>
              {log.done && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                  <IconCheck className="h-3.5 w-3.5" /> Done
                </span>
              )}
            </div>

            <p className="mt-2 text-sm leading-snug">{w.goal}</p>
            <p className="mt-2 rounded-xl bg-card2 px-3 py-2 text-sm">
              <span className="text-xs font-medium uppercase tracking-wide text-mute">Proof it's done</span>
              <br />
              {w.proof}
            </p>

            <div className="mt-3 flex items-center gap-2 text-xs text-mute">
              <ProgressBar value={done / 7} />
              <span className="shrink-0 tabular-nums">
                {done}/7 · {fmtHours(weekHours(dayLogs, w.week))}
              </span>
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="url"
                inputMode="url"
                value={log.proof_url}
                onChange={(e) => updateWeek(w.week, { proof_url: e.target.value })}
                placeholder="Proof link (GitHub, demo…)"
                aria-label={`Proof link for week ${w.week}`}
                className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-card2 px-3 text-[16px] outline-none placeholder:text-mute/70 focus:border-accent"
              />
              {isUrl(log.proof_url) && (
                <a
                  href={log.proof_url.trim()}
                  target="_blank"
                  rel="noreferrer"
                  className="grid h-12 shrink-0 place-items-center rounded-xl bg-card2 px-3 text-sm font-medium text-accent"
                >
                  Open
                </a>
              )}
            </div>

            <button
              type="button"
              aria-pressed={log.done}
              onClick={() => updateWeek(w.week, { done: !log.done })}
              className={`mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] ${
                log.done ? 'bg-accent text-on-accent' : 'border-2 border-dashed border-line'
              }`}
            >
              {log.done ? (
                <>
                  <IconCheck /> Proof done
                </>
              ) : (
                'Mark proof done'
              )}
            </button>
          </article>
        );
      })}
    </div>
  );
}
