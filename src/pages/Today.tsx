import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DayEditor } from '../components/DayEditor';
import { IconCheck, IconChevron } from '../components/Icons';
import { StreakCard } from '../components/StreakCard';
import { emptyWeek, useTracker } from '../hooks/useTracker';
import {
  TOTAL_DAYS,
  TOTAL_WEEKS,
  dayToDate,
  fmtAgo,
  formatDay,
  monthOf,
  rawDayNumber,
  todayDayNumber,
  weekDays,
  weekOf,
} from '../lib/dates';
import { currentStreak, isDone, longestStreak, missedYesterday, pendingDays } from '../lib/stats';
import type { Tab } from '../lib/types';
import { useLeetcode } from '../hooks/useLeetcode';
import { dayResults, isDue, localDateKey } from '../lib/leetcode';
import { DayProblems, DiffChip, StatusPill } from './LeetCode';

const LONG: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };

function LeetCodeCard({ today, goTo }: { today: number; goTo: (t: Tab) => void }) {
  const { plan, solves, problems, loading, error } = useLeetcode();
  const todayKey = localDateKey(new Date());
  const tp = plan[today - 1];
  const results = useMemo(() => dayResults(plan, solves, todayKey), [plan, solves, todayKey]);
  const tr = results[today - 1];
  if (loading || error || !tp || !tr) return null;
  const due = Object.values(problems).filter((p) => isDue(p, todayKey)).length;

  return (
    <section className="rounded-2xl bg-card p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-mute">LeetCode today</p>
        <StatusPill r={tr} />
      </div>
      <p className="font-semibold leading-snug">{tp.pattern}</p>
      <p className="mb-2 mt-0.5 text-sm">
        {tp.is_revision ? (
          <span className="text-mute">
            Re-solved today: {tr.done}/{tr.total}
          </span>
        ) : (
          <DiffChip d={tp.level} />
        )}
      </p>
      <DayProblems p={tp} r={tr} />
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => goTo('leetcode')}
          className="h-11 flex-1 rounded-xl bg-card2 text-sm font-semibold"
        >
          {due > 0 ? `${due} due for revision →` : 'LeetCode tab →'}
        </button>
      </div>
    </section>
  );
}

function Banner({ tone, children }: { tone: 'bad' | 'info'; children: ReactNode }) {
  const cls = tone === 'bad' ? 'border-bad/40 bg-bad/10 text-bad' : 'border-accent/40 bg-accent/10 text-accent';
  return <div className={`rounded-2xl border px-4 py-3 text-sm leading-snug ${cls}`}>{children}</div>;
}

export function Today({ goTo }: { goTo: (t: Tab) => void }) {
  const { days, weeks, months, dayLogs, weekLogs, updateWeek, settings, github, syncGithub } = useTracker();
  const today = todayDayNumber();
  const raw = rawDayNumber();
  const [sel, setSel] = useState(today);

  // Jump to the new day when the date rolls over while the app is open.
  useEffect(() => setSel(today), [today]);

  const plan = days[sel - 1];
  const week = weekOf(sel);
  const wk = weeks[week - 1];
  const month = months[monthOf(sel) - 1];
  const wlog = weekLogs[week] ?? emptyWeek(week);
  const streak = currentStreak(dayLogs, today);
  const pending = pendingDays(dayLogs, today);
  const missed = raw >= 2 && raw <= TOTAL_DAYS && missedYesterday(dayLogs, today) && !isDone(dayLogs, today);
  const isToday = sel === today;
  const todayLog = dayLogs[today];

  if (!plan || !wk) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-mute">
            {isToday ? 'Today' : 'Viewing'} · {formatDay(sel, LONG)}
          </p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight">
            Day {sel} <span className="text-lg font-medium text-mute">/ {TOTAL_DAYS}</span>
          </h1>
          <p className="text-sm text-mute">
            Week {week} · Month {monthOf(sel)}: {month?.focus}
          </p>
        </div>
      </div>

      <StreakCard
        label="FDE streak"
        streak={streak}
        best={longestStreak(dayLogs)}
        today={today}
        todayDone={isDone(dayLogs, today)}
        stateOf={(d) => (isDone(dayLogs, d) ? 'done' : d < today ? 'missed' : 'today')}
        unit="task"
      />

      {raw < 1 && <Banner tone="info">The roadmap starts on {formatDay(1, LONG)}. Get your setup ready!</Banner>}
      {raw > TOTAL_DAYS && <Banner tone="info">All 24 weeks are behind you. Keep applying and keep shipping.</Banner>}
      {missed && (
        <Banner tone="bad">
          <b>You missed yesterday.</b> Rule 1: never skip two days in a row. A 20-minute day still counts, so do something
          today.
        </Banner>
      )}
      {pending.length > 0 && (
        <button
          type="button"
          onClick={() => goTo('catchup')}
          className="flex w-full items-center justify-between rounded-2xl bg-card px-4 py-3 text-left text-sm"
        >
          <span>
            <b className="text-warn">{pending.length}</b> past {pending.length === 1 ? 'day' : 'days'} still open: catch
            up
          </span>
          <IconChevron className="h-5 w-5 text-mute" />
        </button>
      )}

      {/* Week strip */}
      <div className="rounded-2xl bg-card p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Previous week"
            disabled={week === 1}
            onClick={() => setSel(Math.max(1, sel - 7))}
            className="grid h-10 w-10 place-items-center rounded-full bg-card2 disabled:opacity-30"
          >
            <IconChevron className="h-5 w-5 rotate-180" />
          </button>
          <span className="truncate text-center text-sm font-medium">
            Week {week}: {wk.focus}
          </span>
          <button
            type="button"
            aria-label="Next week"
            disabled={week === TOTAL_WEEKS}
            onClick={() => setSel(Math.min(TOTAL_DAYS, sel + 7))}
            className="grid h-10 w-10 place-items-center rounded-full bg-card2 disabled:opacity-30"
          >
            <IconChevron />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays(week).map((d) => {
            const done = isDone(dayLogs, d);
            const tone = done ? 'bg-accent text-on-accent' : d < today ? 'bg-bad/15 text-bad' : 'bg-card2 text-mute';
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSel(d)}
                aria-label={`Day ${d}`}
                className={`flex flex-col items-center rounded-xl py-1.5 text-[11px] ${tone} ${
                  d === sel ? 'ring-2 ring-ink' : d === today ? 'ring-1 ring-accent' : ''
                }`}
              >
                <span>{formatDay(d, { weekday: 'narrow' })}</span>
                <span className="text-base font-semibold">{dayToDate(d).getDate()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Task + logging */}
      <section className="space-y-4 rounded-2xl bg-card p-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-mute">
              {isToday ? "Today's task" : `Task for day ${sel}`}
            </span>
            {plan.is_review && (
              <span className="rounded-full bg-warn/15 px-2 py-0.5 text-[11px] font-semibold text-warn">Review</span>
            )}
          </div>
          <p className="text-lg font-semibold leading-snug">{plan.task}</p>
        </div>
        <DayEditor day={sel} />
        {!isToday && (
          <button type="button" onClick={() => setSel(today)} className="h-11 w-full text-sm font-medium text-accent">
            Back to today
          </button>
        )}
      </section>

      {/* GitHub proof for today */}
      <section className="rounded-2xl bg-card p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-mute">GitHub proof</p>
          {settings.github_repo && (
            <span className="truncate text-xs text-mute">
              {github.syncing ? 'Checking…' : github.lastSync ? `checked ${fmtAgo(github.lastSync)}` : ''}
            </span>
          )}
        </div>
        {!settings.github_repo ? (
          <>
            <p className="text-sm leading-snug">
              Connect your learning repo. Each day you push, that day is marked done automatically with the commit as
              proof.
            </p>
            <button
              type="button"
              onClick={() => goTo('stats')}
              className="mt-3 h-11 w-full rounded-xl bg-accent font-semibold text-on-accent"
            >
              Connect repo
            </button>
          </>
        ) : (
          <>
            {todayLog?.verified ? (
              <a
                href={todayLog.proof_url || undefined}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 font-semibold text-accent"
              >
                <IconCheck /> Pushed today · {todayLog.commits} {todayLog.commits === 1 ? 'commit' : 'commits'}
              </a>
            ) : (
              <p className="text-sm leading-snug">
                No push yet today. Commit your work and push to <b className="break-all">{settings.github_repo}</b>.
              </p>
            )}
            {github.error && <p className="mt-2 text-sm text-bad">{github.error}</p>}
            <button
              type="button"
              disabled={github.syncing}
              onClick={() => void syncGithub(true)}
              className="mt-3 h-11 w-full rounded-xl bg-card2 text-sm font-semibold disabled:opacity-60"
            >
              {github.syncing ? 'Checking GitHub…' : 'Check GitHub now'}
            </button>
          </>
        )}
      </section>

      {/* LeetCode today */}
      <LeetCodeCard today={today} goTo={goTo} />

      {/* Weekly goal */}
      <section className={`rounded-2xl bg-card p-4 ${plan.is_review ? 'ring-2 ring-warn/50' : ''}`}>
        <p className="text-xs font-medium uppercase tracking-wide text-mute">This week's goal</p>
        <p className="mt-1 font-medium leading-snug">{wk.goal}</p>
        <p className="mt-2 text-sm text-mute">
          <span className="font-medium text-ink">Proof:</span> {wk.proof}
        </p>
        <button
          type="button"
          aria-pressed={wlog.done}
          onClick={() => updateWeek(week, { done: !wlog.done })}
          className={`mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] ${
            wlog.done ? 'bg-accent text-on-accent' : 'bg-card2'
          }`}
        >
          {wlog.done ? (
            <>
              <IconCheck /> Week ticked
            </>
          ) : (
            'Tick the week (proof done)'
          )}
        </button>
        {plan.is_review && (
          <p className="mt-2 text-xs text-mute">Sunday: redo weak spots, push to GitHub, then tick the week.</p>
        )}
      </section>

      {/* Routine */}
      <section className="rounded-2xl bg-card p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-mute">Daily routine · ~2 h</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Learn', '45m'],
            ['Practice', '60m'],
            ['Log', '15m'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-card2 py-2">
              <div className="text-base font-bold text-accent">{v}</div>
              <div className="text-xs text-mute">{k}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
