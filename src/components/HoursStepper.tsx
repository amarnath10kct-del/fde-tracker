export const fmtHours = (h: number): string => `${Number.isInteger(h) ? h : Number(h.toFixed(2))} h`;

const QUICK = [0.5, 1, 2];

export function HoursStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(0, Math.min(12, Math.round(v * 4) / 4)));
  const btn = 'grid h-11 w-11 place-items-center rounded-xl bg-card2 text-xl font-semibold active:scale-95 transition';

  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Decrease hours" className={btn} onClick={() => set(value - 0.25)}>
        −
      </button>
      <div className="min-w-14 text-center text-lg font-semibold tabular-nums">{fmtHours(value)}</div>
      <button type="button" aria-label="Increase hours" className={btn} onClick={() => set(value + 0.25)}>
        +
      </button>
      <div className="ml-auto flex gap-1.5">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => set(q)}
            className={`h-11 rounded-xl px-3 text-sm font-medium transition active:scale-95 ${
              value === q ? 'bg-accent text-on-accent' : 'bg-card2 text-mute'
            }`}
          >
            {q}h
          </button>
        ))}
      </div>
    </div>
  );
}
