import { IconClose } from './Icons';

const ROUTINE = [
  ['Learn', '45 min', "Read or watch today's topic"],
  ['Practice', '60 min', "Write the code yourself; don't just copy"],
  ['Log', '15 min', 'Tick Done, enter hours, write one line on what you learned or where you got stuck'],
  ['Sunday', '1.5–2 h', 'Weekly review: redo weak spots, push to GitHub, tick the week'],
];

const RULES = [
  'Never skip two days in a row; a 20-minute day still counts.',
  'Behind schedule? Use Sunday to catch up instead of skipping topics.',
  'Push code to GitHub every day you code: your green squares are proof.',
  'Stuck for more than 30 minutes? Ask Claude, then write the fix in your notes.',
];

export function RulesSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Goal, routine and rules"
        className="pb-safe mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Become a Forward Deployed Engineer in 24 weeks</h2>
            <p className="mt-1 text-sm text-mute">
              Go from zero to job-ready for junior FDE / AI FDE roles by 30 May 2027: 3 deployed portfolio projects, strong
              Python + integration + applied-AI skills, and interview practice done.
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card2">
            <IconClose />
          </button>
        </div>

        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">Daily routine (about 2 hours)</h3>
        <ul className="mb-5 space-y-2">
          {ROUTINE.map(([name, time, what]) => (
            <li key={name} className="rounded-xl bg-card2 p-3 text-sm">
              <div className="flex justify-between font-semibold">
                <span>{name}</span>
                <span className="text-accent">{time}</span>
              </div>
              <p className="mt-0.5 text-mute">{what}</p>
            </li>
          ))}
        </ul>

        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">Rules</h3>
        <ol className="space-y-2">
          {RULES.map((r, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-on-accent">{i + 1}</span>
              <span className="pt-0.5">{r}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
