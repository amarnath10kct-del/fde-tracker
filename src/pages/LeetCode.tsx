import { useMemo, useState } from 'react';
import { BarChart } from '../components/BarChart';
import { IconCheck, IconChevron } from '../components/Icons';
import { StreakCard } from '../components/StreakCard';
import { ProgressBar } from '../components/ProgressBar';
import { useLeetcode } from '../hooks/useLeetcode';
import { useTracker } from '../hooks/useTracker';
import { TOTAL_WEEKS, fmtAgo, formatDay, todayDayNumber, weekDays, weekOf } from '../lib/dates';
import {
  dayResults,
  difficultyCounts,
  extraSlugs,
  isDue,
  leetStreak,
  longestLeetStreak,
  localDateKey,
  missedItems,
  nextUp,
  planProgress,
  problemUrl,
  solvesByWeek,
  topicCounts,
  type DayResult,
  type LeetPlan,
  type LeetProblem,
  type NextItem,
  type PlanStatus,
} from '../lib/leetcode';

const card = 'rounded-2xl bg-card p-4';
const h2 = 'mb-2 text-xs font-semibold uppercase tracking-wide text-mute';

const DIFF_CLS: Record<string, string> = { Easy: 'text-accent', Medium: 'text-warn', Hard: 'text-bad' };
export const STATUS: Record<PlanStatus, { label: string; cls: string }> = {
  ontime: { label: '✓ On time', cls: 'bg-accent text-on-accent' },
  caughtup: { label: '✓ Caught up', cls: 'bg-accent/40 text-ink' },
  missed: { label: 'Missed', cls: 'bg-bad/15 text-bad' },
  pending: { label: 'To do', cls: 'bg-card2 text-mute' },
};

/** Colours "Easy", "Medium", "Hard" and mixed levels like "Easy + Medium". */
export function DiffChip({ d }: { d: string }) {
  if (!d) return null;
  const first = d.split(/\s*\+\s*/)[0];
  return <span className={`text-xs font-semibold ${DIFF_CLS[first] ?? 'text-mute'}`}>{d}</span>;
}

/** Status pill; shows "1/2" while a day is partly done. */
export function StatusPill({ r }: { r: DayResult }) {
  const partial = r.total > 1 && r.done > 0 && r.done < r.total;
  const label = r.status === 'pending' ? (partial ? `${r.done}/${r.total}` : 'Not yet') : partial && r.status === 'missed' ? `Missed ${r.done}/${r.total}` : STATUS[r.status].label;
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[r.status].cls}`}>{label}</span>;
}

/** The problems of one plan day as tappable rows with their own status. */
export function DayProblems({ p, r }: { p: LeetPlan; r: DayResult }) {
  return (
    <ul className="space-y-1.5">
      {r.items.map((it) => {
        const done = it.status === 'ontime' || it.status === 'caughtup';
        return (
          <li key={it.slug}>
            <a
              href={problemUrl(it.slug)}
              target="_blank"
              rel="noreferrer"
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 ${done ? 'bg-accent/15' : 'bg-card2'}`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                  done ? 'bg-accent text-on-accent' : 'border-2 border-line'
                }`}
              >
                {done && <IconCheck className="h-3.5 w-3.5" />}
              </span>
              <span className="flex-1 text-sm font-medium leading-snug">{it.title}</span>
              <span className="text-xs font-semibold text-accent">{done ? '' : 'Open ↗'}</span>
            </a>
          </li>
        );
      })}
      {p.is_revision && <li className="text-sm text-mute">{p.note}</li>}
    </ul>
  );
}

function SetupCard() {
  const { saveUsername } = useLeetcode();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <section className={card}>
      <h2 className="font-semibold">Connect LeetCode</h2>
      <p className="mt-1 text-sm text-mute">
        Enter your LeetCode username (public profile). Your accepted solutions are checked against the daily plan
        automatically.
      </p>
      <div className="mt-3 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="leetcode username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="LeetCode username"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-card2 px-3 text-[16px] outline-none focus:border-accent"
        />
        <button
          type="button"
          disabled={busy || !name.trim()}
          onClick={async () => {
            setBusy(true);
            setErr(await saveUsername(name));
            setBusy(false);
          }}
          className="h-12 shrink-0 rounded-xl bg-accent px-4 font-semibold text-on-accent disabled:opacity-40"
        >
          {busy ? '…' : 'Save'}
        </button>
      </div>
      {err && <p className="mt-2 text-sm text-bad">{err}</p>}
    </section>
  );
}

function ProblemRow({ p, dates }: { p: LeetProblem; dates: string[] }) {
  const { setNotes, review } = useLeetcode();
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="flex-1">
          <span className="block text-sm font-medium leading-snug">{p.title || p.slug}</span>
          <span className="flex items-center gap-2 text-xs text-mute">
            <DiffChip d={p.difficulty} />
            {dates.length > 0 && <span>solved {dates[dates.length - 1]}</span>}
            {p.revise && <span className="text-warn">· revise {p.next_review}</span>}
          </span>
        </span>
        <IconChevron className={`h-5 w-5 shrink-0 text-mute transition ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 bg-card2/40 px-4 pb-4 pt-1">
          {p.topics.length > 0 && <p className="text-xs text-mute">{p.topics.join(' · ')}</p>}
          <textarea
            rows={2}
            value={p.notes}
            onChange={(e) => setNotes(p.slug, e.target.value)}
            placeholder="Clue that told me the pattern · where I got stuck"
            aria-label={`Notes for ${p.title}`}
            className="w-full resize-none rounded-xl border border-line bg-card2 p-3 text-[16px] leading-snug outline-none focus:border-accent"
          />
          <div className="flex gap-2">
            <a
              href={problemUrl(p.slug)}
              target="_blank"
              rel="noreferrer"
              className="grid h-11 flex-1 place-items-center rounded-xl bg-card2 text-sm font-semibold text-accent"
            >
              Open
            </a>
            <button
              type="button"
              onClick={() => review(p.slug, p.revise ? 'stop' : 'start')}
              className={`h-11 flex-1 rounded-xl text-sm font-semibold ${p.revise ? 'bg-warn/20 text-warn' : 'bg-card2'}`}
            >
              {p.revise ? 'Stop revising' : 'Revise later'}
            </button>
          </div>
          <p className="text-xs text-mute">Solved on: {dates.join(', ') || '—'}</p>
        </div>
      )}
    </li>
  );
}

function NextLink({ item, tag }: { item: NextItem; tag: string }) {
  return (
    <a
      href={problemUrl(item.slug)}
      target="_blank"
      rel="noreferrer"
      className="mb-1.5 flex items-center justify-between gap-2 rounded-xl bg-card2 px-3 py-2.5"
    >
      <span>
        <span className="block text-xs text-mute">{tag}</span>
        <span className="text-sm font-medium">{item.title}</span>
      </span>
      <span className="text-xs font-semibold text-accent">Open ↗</span>
    </a>
  );
}

export function LeetCode() {
  const { plan, problems, solves, profile, loading, error, status, sync, review } = useLeetcode();
  const { settings } = useTracker();
  const today = todayDayNumber();
  const todayKey = localDateKey(new Date());
  const [week, setWeek] = useState(weekOf(today));
  const [filter, setFilter] = useState<'All' | 'Easy' | 'Medium' | 'Hard' | 'Revise'>('All');

  const results = useMemo(() => dayResults(plan, solves, todayKey), [plan, solves, todayKey]);
  const list = useMemo(() => Object.values(problems), [problems]);

  if (loading) return <p className="py-20 text-center text-sm text-mute">Loading LeetCode plan…</p>;
  if (error)
    return (
      <div className={`${card} mt-6 text-center`}>
        <p className="font-semibold text-bad">LeetCode isn't set up yet</p>
        <p className="mt-1 text-sm text-mute">{error}</p>
      </div>
    );

  const tp = plan[today - 1];
  const tr = results[today - 1];
  const done = tr && (tr.status === 'ontime' || tr.status === 'caughtup');
  const streak = leetStreak(results, today);
  const prog = planProgress(results);
  const extras = extraSlugs(plan, solves);
  const missed = missedItems(results);
  const due = list.filter((p) => isDue(p, todayKey));
  const more = nextUp(results, today);
  const diff = difficultyCounts(list);
  const topics = topicCounts(list);

  const shown = list
    .filter((p) => (filter === 'All' ? true : filter === 'Revise' ? p.revise : p.difficulty === filter))
    .sort((a, b) => (solves[b.slug]?.at(-1) ?? '').localeCompare(solves[a.slug]?.at(-1) ?? ''));

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">LeetCode</h1>
          <p className="text-sm text-mute">
            {settings.leetcode_username ? (
              <>
                @{settings.leetcode_username} ·{' '}
                {status.syncing ? 'checking…' : status.lastSync ? `checked ${fmtAgo(status.lastSync)}` : 'not checked yet'}
              </>
            ) : (
              'Daily problems by pattern, Sundays are review'
            )}
          </p>
        </div>
      </div>

      {!settings.leetcode_username && <SetupCard />}

      {tr && (
        <StreakCard
          label="LeetCode streak"
          streak={streak}
          best={longestLeetStreak(results)}
          today={today}
          todayDone={tr.status === 'ontime'}
          stateOf={(d) => {
            const s = results[d - 1]?.status;
            return s === 'ontime' ? 'done' : s === 'caughtup' ? 'late' : s === 'missed' ? 'missed' : d === today ? 'today' : 'none';
          }}
          unit={tp?.is_revision ? 're-solves' : 'problems'}
        />
      )}

      {/* Tonight's problems */}
      {tp && tr && (
        <section className={`${card} ${done ? 'ring-2 ring-accent/60' : ''}`}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-mute">
              Day {today} · {formatDay(today)}
            </span>
            <StatusPill r={tr} />
          </div>
          <p className="text-lg font-semibold leading-snug">{tp.is_revision ? tp.pattern || 'Review' : tp.pattern}</p>
          {tp.is_revision ? (
            <p className="mb-2 text-sm text-mute">
              Re-solved today: {tr.done}/{tr.total}
            </p>
          ) : (
            <p className="mb-3 text-sm">
              <DiffChip d={tp.level} />
            </p>
          )}
          <DayProblems p={tp} r={tr} />
          {tp.is_revision && (
            <ul className="mt-2 space-y-1">
              {[...new Set(weekDays(weekOf(today)).flatMap((d) => (plan[d - 1]?.slugs ?? []).map((s, i) => `${s}|${plan[d - 1].titles[i]}`)))].map(
                (x) => {
                  const [slug, title] = x.split('|');
                  const again = solves[slug]?.includes(todayKey);
                  return (
                    <li key={slug}>
                      <a href={problemUrl(slug)} target="_blank" rel="noreferrer" className={`text-sm ${again ? 'text-accent' : 'text-ink'}`}>
                        {again ? '✓ ' : '↻ '}
                        {title}
                      </a>
                    </li>
                  );
                },
              )}
            </ul>
          )}
          {status.error && <p className="mt-2 text-sm text-bad">{status.error}</p>}
          {settings.leetcode_username && (
            <button
              type="button"
              disabled={status.syncing}
              onClick={() => void sync(true)}
              className="mt-3 h-11 w-full rounded-xl bg-card2 text-sm font-semibold disabled:opacity-60"
            >
              {status.syncing ? 'Checking LeetCode…' : 'Check LeetCode now'}
            </button>
          )}
          {done && (more.missed || more.ahead) && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-2 text-sm font-semibold">Want more?</p>
              {more.missed && <NextLink item={more.missed} tag={`Missed · day ${more.missed.day}`} />}
              {more.ahead && <NextLink item={more.ahead} tag={`Next up · day ${more.ahead.day}`} />}
            </div>
          )}
          {done &&
            tr.items
              .filter((it) => problems[it.slug] && !problems[it.slug].revise)
              .slice(0, 2)
              .map((it) => (
                <button
                  key={it.slug}
                  type="button"
                  onClick={() => review(it.slug, 'start')}
                  className="mt-2 h-10 w-full rounded-xl bg-card2 text-xs font-semibold text-mute"
                >
                  Found "{it.title}" hard? Revise it later
                </button>
              ))}
        </section>
      )}

      {/* Progress */}
      <section className={card}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">Plan progress</span>
          <span className="text-right text-xs tabular-nums text-mute">
            {prog.solved}/{prog.total} problems · {prog.reviewsDone}/{prog.reviews} reviews
          </span>
        </div>
        <ProgressBar value={prog.solved / Math.max(1, prog.total)} className="mt-2 h-3" />
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
            <div key={d} className="rounded-xl bg-card2 py-2">
              <div className={`text-lg font-bold ${DIFF_CLS[d]}`}>{diff[d]}</div>
              <div className="text-[11px] text-mute">
                {d}
                {profile && ` · ${profile[d.toLowerCase() as 'easy' | 'medium' | 'hard']} all-time`}
              </div>
            </div>
          ))}
        </div>
        {extras.length > 0 && <p className="mt-2 text-xs text-mute">+{extras.length} extra problems beyond the plan</p>}
      </section>

      {/* Missed */}
      {missed.length > 0 && (
        <section>
          <h2 className={h2}>Missed · catch up ({missed.length})</h2>
          <div className={card}>
            {missed.slice(0, 10).map((m) => (
              <NextLink key={`${m.day}-${m.slug}`} item={m} tag={`Day ${m.day} · ${formatDay(m.day)}`} />
            ))}
            {missed.length > 10 && <p className="text-xs text-mute">+{missed.length - 10} more</p>}
          </div>
        </section>
      )}

      {/* Revision queue */}
      {due.length > 0 && (
        <section>
          <h2 className={h2}>Due for revision ({due.length})</h2>
          <ul className="space-y-2">
            {due.map((p) => (
              <li key={p.slug} className={card}>
                <div className="flex items-center justify-between gap-2">
                  <a href={problemUrl(p.slug)} target="_blank" rel="noreferrer" className="font-medium text-accent">
                    {p.title}
                  </a>
                  <DiffChip d={p.difficulty} />
                </div>
                {p.notes && <p className="mt-1 text-xs text-mute">{p.notes}</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => review(p.slug, 'ok')}
                    className="flex h-11 items-center justify-center gap-1 rounded-xl bg-accent text-sm font-semibold text-on-accent"
                  >
                    <IconCheck className="h-4 w-4" /> Revised
                  </button>
                  <button type="button" onClick={() => review(p.slug, 'again')} className="h-11 rounded-xl bg-card2 text-sm font-semibold">
                    Again (struggled)
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Week view */}
      <section className={card}>
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous week"
            disabled={week === 1}
            onClick={() => setWeek(week - 1)}
            className="grid h-10 w-10 place-items-center rounded-full bg-card2 disabled:opacity-30"
          >
            <IconChevron className="h-5 w-5 rotate-180" />
          </button>
          <span className="text-sm font-semibold">Week {week}</span>
          <button
            type="button"
            aria-label="Next week"
            disabled={week === TOTAL_WEEKS}
            onClick={() => setWeek(week + 1)}
            className="grid h-10 w-10 place-items-center rounded-full bg-card2 disabled:opacity-30"
          >
            <IconChevron />
          </button>
        </div>
        <ul className="divide-y divide-line">
          {weekDays(week).map((d) => {
            const p = plan[d - 1];
            const r = results[d - 1];
            if (!p || !r) return null;
            return (
              <li key={d} className="py-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-14 shrink-0 text-xs text-mute">{formatDay(d, { weekday: 'short', day: 'numeric' })}</span>
                  <span className={`flex-1 text-sm ${d === today ? 'font-semibold' : 'font-medium'}`}>{p.pattern}</span>
                  <StatusPill r={r} />
                </div>
                {r.items.length > 0 && (
                  <div className="ml-16 mt-0.5 space-y-0.5">
                    {r.items.map((it) => (
                      <a
                        key={it.slug}
                        href={problemUrl(it.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className={`block text-xs ${it.status === 'ontime' || it.status === 'caughtup' ? 'text-accent' : 'text-mute'}`}
                      >
                        {it.status === 'ontime' || it.status === 'caughtup' ? '✓ ' : '· '}
                        {it.title}
                      </a>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Stats */}
      <section className={card}>
        <h2 className="mb-4 text-sm font-semibold">Solved per week</h2>
        <BarChart values={solvesByWeek(solves)} current={weekOf(today)} goal={10} />
        {topics.length > 0 && (
          <>
            <h2 className="mb-2 mt-5 text-sm font-semibold">Top topics</h2>
            <ul className="space-y-2">
              {topics.map(([t, n]) => (
                <li key={t} className="flex items-center gap-2 text-xs">
                  <span className="w-28 shrink-0 truncate">{t}</span>
                  <ProgressBar value={n / topics[0][1]} />
                  <span className="w-6 text-right tabular-nums text-mute">{n}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* All problems */}
      {list.length > 0 && (
        <section>
          <h2 className={h2}>All solved problems ({list.length})</h2>
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {(['All', 'Easy', 'Medium', 'Hard', 'Revise'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-9 shrink-0 rounded-full px-3 text-xs font-semibold ${filter === f ? 'bg-accent text-on-accent' : 'bg-card text-mute'}`}
              >
                {f}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
            {shown.map((p) => (
              <ProblemRow key={p.slug} p={p} dates={solves[p.slug] ?? []} />
            ))}
            {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-mute">Nothing here yet.</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
