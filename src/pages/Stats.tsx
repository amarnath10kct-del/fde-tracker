import { useEffect, useMemo, useState } from 'react';
import { useLeetcode } from '../hooks/useLeetcode';
import { dayResults, localDateKey, longestLeetStreak } from '../lib/leetcode';
import { MILESTONES } from '../lib/streaks';
import { BarChart } from '../components/BarChart';
import { DayEditor } from '../components/DayEditor';
import { Heatmap } from '../components/Heatmap';
import { fmtHours } from '../components/HoursStepper';
import { ProgressBar, pct } from '../components/ProgressBar';
import { useTracker } from '../hooks/useTracker';
import { TOTAL_DAYS, TOTAL_WEEKS, fmtAgo, formatDay, todayDayNumber, weekOf } from '../lib/dates';
import {
  currentStreak,
  daysDone,
  hoursByWeek,
  longestStreak,
  monthPercent,
  totalHours,
  verifiedDays,
  weeksTicked,
} from '../lib/stats';
import { supabase } from '../lib/supabase';

function GithubSettings() {
  const { settings, github, saveRepo, syncGithub } = useTracker();
  const [input, setInput] = useState(settings.github_repo);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const changed = input.trim() !== settings.github_repo;

  async function save() {
    setBusy(true);
    setMsg(null);
    const err = await saveRepo(input);
    setMsg(err ? { ok: false, text: err } : { ok: true, text: input.trim() ? 'Repo connected. Checking pushes…' : 'Repo removed.' });
    setBusy(false);
  }

  return (
    <section id="github" className="rounded-2xl bg-card p-4">
      <h2 className="text-sm font-semibold">GitHub learning repo</h2>
      <p className="mt-1 text-xs leading-snug text-mute">
        Public repo you push to every day. Any commit on a day marks it done and saves the commit link as proof.
      </p>
      <div className="mt-3 flex gap-2">
        <input
          type="text"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="username/fde-journey"
          aria-label="GitHub repo"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-card2 px-3 text-[16px] outline-none placeholder:text-mute/70 focus:border-accent"
        />
        <button
          type="button"
          disabled={busy || !changed}
          onClick={() => void save()}
          className="h-12 shrink-0 rounded-xl bg-accent px-4 font-semibold text-on-accent disabled:opacity-40"
        >
          {busy ? '…' : 'Save'}
        </button>
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-accent' : 'text-bad'}`}>{msg.text}</p>}
      {settings.github_repo && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-mute">
          <span className="truncate">
            {github.syncing ? 'Checking…' : github.lastSync ? `Last checked ${fmtAgo(github.lastSync)}` : 'Not checked yet'}
            {github.error && <span className="block text-bad">{github.error}</span>}
          </span>
          <button
            type="button"
            disabled={github.syncing}
            onClick={() => void syncGithub(true)}
            className="h-10 shrink-0 rounded-xl bg-card2 px-3 font-semibold text-ink disabled:opacity-50"
          >
            Check now
          </button>
        </div>
      )}
    </section>
  );
}

/** Private link that a KWGT home-screen widget reads (api/widget.ts). */
function WidgetSettings() {
  const [token, setToken] = useState<string | null | undefined>(undefined); // undefined = loading
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void supabase
      .from('settings')
      .select('widget_token')
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          setMsg({
            ok: false,
            text: /widget_token/.test(error.message) ? 'Run supabase/migrations/004_widget.sql in Supabase first.' : error.message,
          });
          setToken(null);
        } else setToken((data?.widget_token as string | null) ?? null);
      });
  }, []);

  const link = token ? `${location.origin}/api/widget?token=${token}` : '';

  async function create() {
    if (token && !confirm('Make a new link? The old link stops working, so update it in KWGT too.')) return;
    setBusy(true);
    setMsg(null);
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    const next = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '');
    const { error } = userId
      ? await supabase.from('settings').upsert({ user_id: userId, widget_token: next }, { onConflict: 'user_id' })
      : { error: { message: 'Not signed in.' } };
    if (error) setMsg({ ok: false, text: /widget_token/.test(error.message) ? 'Run supabase/migrations/004_widget.sql in Supabase first.' : error.message });
    else {
      setToken(next);
      setMsg({ ok: true, text: 'Link ready. Copy it into KWGT.' });
    }
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMsg({ ok: true, text: 'Copied.' });
    } catch {
      setMsg({ ok: false, text: 'Copy failed. Long-press the link to copy it.' });
    }
  }

  return (
    <section id="widget" className="rounded-2xl bg-card p-4">
      <h2 className="text-sm font-semibold">Home-screen widget</h2>
      <p className="mt-1 text-xs leading-snug text-mute">
        A private link with your FDE streak, LeetCode streak and progress as JSON, for a KWGT widget. Keep it secret: anyone
        with the link can see these numbers (nothing else).
      </p>
      {link && (
        <p className="mt-3 select-all break-all rounded-xl bg-card2 p-3 font-mono text-[11px] leading-snug">{link}</p>
      )}
      <div className="mt-3 flex gap-2">
        {link && (
          <>
            <button type="button" onClick={() => void copy()} className="h-11 flex-1 rounded-xl bg-accent px-3 font-semibold text-on-accent">
              Copy link
            </button>
            <a href={link} target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-xl bg-card2 px-3 font-semibold text-ink">
              Test
            </a>
          </>
        )}
        <button
          type="button"
          disabled={busy || token === undefined}
          onClick={() => void create()}
          className={`h-11 rounded-xl px-3 font-semibold disabled:opacity-40 ${link ? 'bg-card2 text-ink' : 'flex-1 bg-accent text-on-accent'}`}
        >
          {busy ? '…' : link ? 'New link' : 'Create widget link'}
        </button>
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-accent' : 'text-bad'}`}>{msg.text}</p>}
    </section>
  );
}

/** Milestone badges, earned by the best streak ever reached. */
function Badges({ rows }: { rows: { label: string; best: number }[] }) {
  return (
    <section className="rounded-2xl bg-card p-4">
      <h2 className="text-sm font-semibold">Badges</h2>
      <p className="mt-1 text-xs text-mute">Earned by your best streak. Once earned, they stay.</p>
      {rows.map((r) => (
        <div key={r.label} className="mt-3">
          <p className="mb-1.5 text-xs font-medium">
            {r.label} · <span className="text-mute">best {r.best} {r.best === 1 ? 'day' : 'days'}</span>
          </p>
          <ul className="grid grid-cols-7 gap-1.5">
            {MILESTONES.map((m) => {
              const got = r.best >= m.days;
              return (
                <li
                  key={m.days}
                  title={`${m.name}: ${m.days}-day streak${got ? '' : ' (locked)'}`}
                  aria-label={`${m.name}, ${m.days} days, ${got ? 'earned' : 'locked'}`}
                  className={`flex flex-col items-center rounded-xl py-2 ${got ? 'bg-warn/15' : 'bg-card2'}`}
                >
                  <span className={`text-xl ${got ? '' : 'opacity-30 grayscale'}`} aria-hidden>
                    {m.icon}
                  </span>
                  <span className={`text-[10px] tabular-nums ${got ? 'font-semibold' : 'text-mute'}`}>{m.days}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-card p-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-mute">{label}</div>
      <div className="mt-0.5 text-2xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-mute">{sub}</div>}
    </div>
  );
}

export function Stats({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const { months, days, dayLogs, weekLogs } = useTracker();
  const lc = useLeetcode();
  const today = todayDayNumber();
  const todayKey = localDateKey(new Date());
  const lcBest = useMemo(
    () => longestLeetStreak(dayResults(lc.plan, lc.solves, todayKey)),
    [lc.plan, lc.solves, todayKey],
  );
  const [sel, setSel] = useState<number | null>(null);

  const done = daysDone(dayLogs);
  const hours = totalHours(dayLogs);
  const expected = Math.max(1, today - 1); // days that should be done before today

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Stats</h1>

      <div className="rounded-2xl bg-card p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium">Overall progress</span>
          <span className="text-2xl font-bold tabular-nums">{pct(done / TOTAL_DAYS)}</span>
        </div>
        <ProgressBar value={done / TOTAL_DAYS} className="mt-2 h-3" />
        <p className="mt-2 text-xs text-mute">
          {done} of {TOTAL_DAYS} days · on pace: {Math.min(done, expected)}/{expected} days up to yesterday
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile label="Days done" value={String(done)} sub={`of ${TOTAL_DAYS}`} />
        <Tile label="Hours" value={String(Math.round(hours * 10) / 10)} sub={`avg ${fmtHours(done ? Math.round((hours / done) * 4) / 4 : 0)}`} />
        <Tile label="Weeks" value={String(weeksTicked(weekLogs))} sub={`of ${TOTAL_WEEKS} ticked`} />
        <Tile label="Streak" value={String(currentStreak(dayLogs, today))} sub="days now" />
        <Tile label="Best" value={String(longestStreak(dayLogs))} sub="longest streak" />
        <Tile label="Verified" value={String(verifiedDays(dayLogs))} sub="via GitHub" />
      </div>

      <Badges
        rows={[
          { label: 'FDE', best: longestStreak(dayLogs) },
          { label: 'LeetCode', best: lcBest },
        ]}
      />

      <section className="rounded-2xl bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">Monthly goals</h2>
        <ul className="space-y-3">
          {months.map((m) => {
            const v = monthPercent(dayLogs, m.month);
            return (
              <li key={m.month}>
                <div className="mb-1 flex justify-between gap-2 text-xs">
                  <span className="truncate">
                    <b>M{m.month}</b> · {m.focus}
                  </span>
                  <span className="tabular-nums text-mute">{pct(v)}</span>
                </div>
                <ProgressBar value={v} />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl bg-card p-4">
        <h2 className="mb-4 text-sm font-semibold">Hours per week</h2>
        <BarChart values={hoursByWeek(dayLogs)} current={weekOf(today)} />
      </section>

      <section className="rounded-2xl bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">All 168 days</h2>
        <Heatmap logs={dayLogs} today={today} selected={sel} onSelect={(d) => setSel(sel === d ? null : d)} />
        {sel && (
          <div className="mt-4 border-t border-line pt-4">
            <p className="mb-2 text-xs text-mute">
              Day {sel} · {formatDay(sel)} · Week {weekOf(sel)}
            </p>
            <p className="mb-3 text-sm font-medium leading-snug">{days[sel - 1]?.task}</p>
            <DayEditor day={sel} />
          </div>
        )}
      </section>

      <GithubSettings />

      <WidgetSettings />

      <div className="flex items-center justify-between px-1 pt-2 text-xs text-mute">
        <span className="truncate">Signed in as {email}</span>
        <button type="button" onClick={onSignOut} className="h-10 shrink-0 rounded-xl px-3 font-medium text-bad">
          Sign out
        </button>
      </div>
    </div>
  );
}
