/** Hours per week, one bar per week, with a dashed weekly goal line. */
export function BarChart({ values, current, goal = 14 }: { values: number[]; current: number; goal?: number }) {
  const max = Math.max(goal * 1.15, ...values);
  const goalPct = (goal / max) * 100;

  return (
    <div>
      <div className="relative flex h-32 items-end gap-[3px]">
        <div
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-mute/50"
          style={{ bottom: `${goalPct}%` }}
        >
          <span className="absolute -top-4 right-0 text-[10px] text-mute">goal {goal}h</span>
        </div>
        {values.map((v, i) => (
          <div
            key={i}
            title={`Week ${i + 1}: ${v}h`}
            className={`flex-1 rounded-t-[3px] ${i + 1 === current ? 'bg-accent' : v > 0 ? 'bg-accent/55' : 'bg-card2'}`}
            style={{ height: `${Math.max(v > 0 ? 3 : 2, (v / max) * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-mute">
        <span>W1</span>
        <span>W12</span>
        <span>W24</span>
      </div>
    </div>
  );
}
