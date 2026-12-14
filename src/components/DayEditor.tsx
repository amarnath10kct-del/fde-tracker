import { emptyDay, useTracker } from '../hooks/useTracker';
import { isUrl } from '../lib/github';
import { HoursStepper } from './HoursStepper';
import { IconCheck } from './Icons';

const label = 'mb-1.5 block text-xs font-medium uppercase tracking-wide text-mute';
const field =
  'w-full rounded-xl border border-line bg-card2 text-[16px] outline-none placeholder:text-mute/70 focus:border-accent';

/** Done toggle + proof + hours + note for one roadmap day. Saves automatically. */
export function DayEditor({ day, showTask = false }: { day: number; showTask?: boolean }) {
  const { days, dayLogs, updateDay } = useTracker();
  const plan = days[day - 1];
  const log = dayLogs[day] ?? emptyDay(day);

  return (
    <div className="space-y-4">
      {showTask && plan && <p className="text-[15px] leading-snug">{plan.task}</p>}

      <div>
        <button
          type="button"
          aria-pressed={log.done}
          onClick={() => updateDay(day, { done: !log.done })}
          className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-semibold transition active:scale-[.98] ${
            log.done ? 'bg-accent text-on-accent' : 'border-2 border-dashed border-line text-ink'
          }`}
        >
          {log.done ? (
            <>
              <IconCheck /> Done
            </>
          ) : (
            'Mark as done'
          )}
        </button>
        {log.done &&
          (log.verified ? (
            <a
              href={isUrl(log.proof_url) ? log.proof_url : undefined}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-accent"
            >
              <IconCheck className="h-3.5 w-3.5" /> Verified by GitHub · {log.commits} {log.commits === 1 ? 'commit' : 'commits'}
            </a>
          ) : (
            <p className="mt-2 text-center text-xs text-mute">Self-reported (no GitHub push found for this day)</p>
          ))}
      </div>

      <div>
        <label htmlFor={`proof-${day}`} className={label}>
          Proof link
        </label>
        <div className="flex gap-2">
          <input
            id={`proof-${day}`}
            type="url"
            inputMode="url"
            value={log.proof_url}
            onChange={(e) => updateDay(day, { proof_url: e.target.value })}
            placeholder="Filled automatically from your GitHub push"
            className={`${field} h-12 min-w-0 flex-1 px-3`}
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
      </div>

      <div>
        <span className={label}>Hours spent</span>
        <HoursStepper value={log.hours} onChange={(hours) => updateDay(day, { hours })} />
      </div>

      <div>
        <label htmlFor={`note-${day}`} className={label}>
          What I learned / where I got stuck
        </label>
        <textarea
          id={`note-${day}`}
          rows={3}
          value={log.note}
          onChange={(e) => updateDay(day, { note: e.target.value })}
          placeholder="One line is enough"
          className={`${field} resize-none p-3 leading-snug`}
        />
      </div>
    </div>
  );
}
