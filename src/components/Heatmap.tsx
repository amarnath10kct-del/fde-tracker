import { TOTAL_DAYS, TOTAL_MONTHS, formatDay } from '../lib/dates';
import type { DayLogMap } from '../lib/types';

function cellClass(day: number, today: number, logs: DayLogMap): string {
  const log = logs[day];
  if (log?.done) {
    const h = Number(log.hours) || 0;
    if (h >= 2) return 'bg-accent';
    if (h >= 1) return 'bg-accent/70';
    return 'bg-accent/40';
  }
  if (day < today) return 'bg-bad/30';
  return 'bg-card2';
}

/** 168 days as 24 week-columns x 7 weekday-rows, like GitHub's contribution graph. */
export function Heatmap({
  logs,
  today,
  selected,
  onSelect,
}: {
  logs: DayLogMap;
  today: number;
  selected: number | null;
  onSelect: (day: number) => void;
}) {
  return (
    <div>
      <div className="grid grid-flow-col grid-cols-[repeat(24,minmax(0,1fr))] grid-rows-7 gap-[3px]">
        {Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1).map((day) => (
          <button
            key={day}
            type="button"
            aria-label={`Day ${day}, ${formatDay(day)}`}
            onClick={() => onSelect(day)}
            className={`relative aspect-square rounded-[3px] ${cellClass(day, today, logs)} ${
              day === selected ? 'ring-2 ring-ink' : day === today ? 'ring-1 ring-accent' : ''
            }`}
          >
            {logs[day]?.done && logs[day]?.verified && (
              <span className="absolute inset-[32%] rounded-full bg-on-accent/80" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-6 text-center text-[10px] text-mute">
        {Array.from({ length: TOTAL_MONTHS }, (_, i) => (
          <span key={i}>M{i + 1}</span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute">
        <Legend cls="bg-card2" text="Upcoming" />
        <Legend cls="bg-bad/30" text="Missed" />
        <Legend cls="bg-accent/40" text="< 1h" />
        <Legend cls="bg-accent/70" text="1–2h" />
        <Legend cls="bg-accent" text="2h+" />
        <span className="flex items-center gap-1">
          <span className="relative inline-block h-2.5 w-2.5 rounded-[2px] bg-accent">
            <span className="absolute inset-[30%] rounded-full bg-on-accent/80" />
          </span>
          GitHub push
        </span>
      </div>
    </div>
  );
}

const Legend = ({ cls, text }: { cls: string; text: string }) => (
  <span className="flex items-center gap-1">
    <span className={`inline-block h-2.5 w-2.5 rounded-[2px] ${cls}`} />
    {text}
  </span>
);
