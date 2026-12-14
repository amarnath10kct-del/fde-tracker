import { dayToDate } from '../lib/dates';
import { lastDays, milestoneProgress, nextMilestone, type DotState } from '../lib/streaks';
import { IconCheck } from './Icons';
import { ProgressBar } from './ProgressBar';

const DOT: Record<DotState, string> = {
  done: 'bg-warn text-white',
  late: 'bg-accent/20 text-accent',
  missed: 'bg-bad/15 text-bad',
  today: 'border-2 border-dashed border-warn/70 text-warn',
  none: 'bg-card2 text-mute/40',
};
const DOT_LABEL: Record<DotState, string> = {
  done: 'done',
  late: 'done late (not counted)',
  missed: 'missed',
  today: 'today, not done yet',
  none: 'before the start',
};

/** Big streak number, the last 7 days as dots, best streak and the next badge. */
export function StreakCard({
  label,
  streak,
  best,
  today,
  todayDone,
  stateOf,
  unit,
}: {
  label: string;
  streak: number;
  best: number;
  today: number;
  todayDone: boolean;
  stateOf: (day: number) => DotState;
  unit: string; // "task", "problems"
}) {
  const next = nextMilestone(streak);
  const message = todayDone
    ? "Today's done. See you tomorrow."
    : streak > 0
      ? `Finish today's ${unit} to make it ${streak + 1}.`
      : `Finish today's ${unit} to start a streak.`;

  return (
    <section className="rounded-2xl bg-card p-4" aria-label={label}>
      <div className="flex items-center gap-4">
        <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl ${streak > 0 ? 'bg-warn/15' : 'bg-card2'}`}>
          <span className={`text-4xl ${streak > 0 ? (todayDone ? 'flame-flicker' : '') : 'opacity-40 grayscale'}`} aria-hidden>
            🔥
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-mute">{label}</p>
          <p className="leading-none">
            <span className="text-4xl font-extrabold tabular-nums">{streak}</span>{' '}
            <span className="text-sm font-medium text-mute">{streak === 1 ? 'day' : 'days'}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] font-medium uppercase tracking-wide text-mute">Best</p>
          <p className="text-xl font-bold tabular-nums">{best}</p>
        </div>
      </div>

      <p className={`mt-3 text-sm ${todayDone ? 'text-accent' : streak > 0 ? 'text-warn' : 'text-mute'}`}>{message}</p>

      <ol className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Last 7 days">
        {lastDays(today).map((d) => {
          const s: DotState = d < 1 ? 'none' : stateOf(d);
          return (
            <li key={d} className="flex flex-col items-center gap-1" aria-label={`Day ${d}: ${DOT_LABEL[s]}`}>
              <span className={`text-[10px] ${d === today ? 'font-bold text-ink' : 'text-mute'}`}>
                {dayToDate(d).toLocaleDateString(undefined, { weekday: 'narrow' })}
              </span>
              <span className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${DOT[s]}`}>
                {s === 'done' ? '🔥' : s === 'late' ? <IconCheck className="h-4 w-4" /> : s === 'missed' ? '✕' : ''}
              </span>
            </li>
          );
        })}
      </ol>

      {next && (
        <div className="mt-4">
          <div className="flex justify-between gap-2 text-xs">
            <span>
              Next badge: <span aria-hidden>{next.icon}</span> <b>{next.name}</b> ({next.days} days)
            </span>
            <span className="shrink-0 text-mute">{next.days - streak} to go</span>
          </div>
          <ProgressBar value={milestoneProgress(streak)} className="mt-1.5 h-1.5" />
        </div>
      )}
    </section>
  );
}
