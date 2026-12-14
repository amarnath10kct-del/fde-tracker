import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { todayDayNumber } from '../lib/dates';
import { GithubError, checkRepo, fetchCommits, groupCommitsByDay, parseRepo } from '../lib/github';
import { supabase } from '../lib/supabase';
import type { DayLog, DayLogMap, PlanDay, PlanMonth, PlanWeek, Settings, WeekLog, WeekLogMap } from '../lib/types';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type SaveResult = PromiseLike<{ error: { message: string } | null }>;
export type GithubStatus = { syncing: boolean; lastSync: number | null; error: string | null };

type Tracker = {
  months: PlanMonth[];
  weeks: PlanWeek[];
  days: PlanDay[];
  dayLogs: DayLogMap;
  weekLogs: WeekLogMap;
  settings: Settings;
  loading: boolean;
  error: string | null;
  saveState: SaveState;
  saveError: string | null;
  github: GithubStatus;
  updateDay: (day: number, patch: Partial<Omit<DayLog, 'day'>>) => void;
  updateWeek: (week: number, patch: Partial<Omit<WeekLog, 'week'>>) => void;
  saveRepo: (input: string) => Promise<string | null>;
  saveSettings: (patch: Partial<Settings>) => Promise<string | null>;
  syncGithub: (force?: boolean) => Promise<void>;
  retrySaves: () => void;
  reload: () => Promise<void>;
};

const Ctx = createContext<Tracker | null>(null);

export function useTracker(): Tracker {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTracker must be used inside <TrackerProvider>');
  return ctx;
}

export const emptyDay = (day: number): DayLog => ({
  day,
  done: false,
  hours: 0,
  note: '',
  proof_url: '',
  verified: false,
  commits: 0,
});
export const emptyWeek = (week: number): WeekLog => ({ week, done: false, proof_url: '' });

const SYNC_EVERY_MS = 10 * 60_000;
const syncKey = (repo: string) => `gh-last-sync:${repo}`;

export function TrackerProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [months, setMonths] = useState<PlanMonth[]>([]);
  const [weeks, setWeeks] = useState<PlanWeek[]>([]);
  const [days, setDays] = useState<PlanDay[]>([]);
  const [dayLogs, setDayLogs] = useState<DayLogMap>({});
  const [weekLogs, setWeekLogs] = useState<WeekLogMap>({});
  const [settings, setSettings] = useState<Settings>({ github_repo: '', leetcode_username: '' });
  const settingsRef = useRef<Settings>({ github_repo: '', leetcode_username: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [github, setGithub] = useState<GithubStatus>({ syncing: false, lastSync: null, error: null });

  // Refs hold the latest values so debounced saves always send the newest row.
  const dayRef = useRef<DayLogMap>({});
  const weekRef = useRef<WeekLogMap>({});
  const repoRef = useRef('');
  const syncing = useRef(false);
  const jobs = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => SaveResult }>());
  const failed = useRef(new Map<string, () => SaveResult>());
  const inFlight = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [m, w, d, dl, wl, st] = await Promise.all([
      supabase.from('plan_months').select('*').order('month'),
      supabase.from('plan_weeks').select('*').order('week'),
      supabase.from('plan_days').select('*').order('day'),
      supabase.from('day_log').select('day,done,hours,note,proof_url,verified,commits'),
      supabase.from('week_log').select('week,done,proof_url'),
      supabase.from('settings').select('github_repo,leetcode_username').maybeSingle(),
    ]);
    const err = m.error ?? w.error ?? d.error ?? dl.error ?? wl.error ?? st.error;
    if (err) {
      const needsMigration = /proof_url|verified|commits|settings|leetcode_username/.test(err.message);
      setError(
        needsMigration
          ? 'Database needs an update: run supabase/migrations/002_github.sql and 003_leetcode.sql in Supabase.'
          : err.message,
      );
      setLoading(false);
      return;
    }
    if (!d.data?.length) {
      setError('The plan is empty. Run supabase/seed.sql in the Supabase SQL editor.');
      setLoading(false);
      return;
    }
    const dm: DayLogMap = {};
    for (const r of dl.data ?? [])
      dm[r.day] = {
        day: r.day,
        done: r.done,
        hours: Number(r.hours) || 0,
        note: r.note ?? '',
        proof_url: r.proof_url ?? '',
        verified: r.verified ?? false,
        commits: r.commits ?? 0,
      };
    const wm: WeekLogMap = {};
    for (const r of wl.data ?? []) wm[r.week] = { week: r.week, done: r.done, proof_url: r.proof_url ?? '' };
    dayRef.current = dm;
    weekRef.current = wm;
    repoRef.current = st.data?.github_repo ?? '';
    const last = repoRef.current ? Number(localStorage.getItem(syncKey(repoRef.current))) || null : null;
    setGithub((g) => ({ ...g, lastSync: last }));
    setMonths(m.data as PlanMonth[]);
    setWeeks(w.data as PlanWeek[]);
    setDays(d.data as PlanDay[]);
    setDayLogs(dm);
    setWeekLogs(wm);
    settingsRef.current = { github_repo: repoRef.current, leetcode_username: st.data?.leetcode_username ?? '' };
    setSettings(settingsRef.current);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const execute = useCallback(async (key: string, run: () => SaveResult) => {
    inFlight.current++;
    setSaveState('saving');
    const { error: e } = await run();
    inFlight.current--;
    if (e) {
      failed.current.set(key, run);
      setSaveError(e.message);
      setSaveState('error');
      return;
    }
    failed.current.delete(key);
    if (failed.current.size === 0) setSaveError(null);
    if (inFlight.current === 0 && jobs.current.size === 0) setSaveState(failed.current.size ? 'error' : 'saved');
  }, []);

  const schedule = useCallback(
    (key: string, delay: number, run: () => SaveResult) => {
      const existing = jobs.current.get(key);
      if (existing) clearTimeout(existing.timer);
      setSaveState('saving');
      const timer = setTimeout(() => {
        jobs.current.delete(key);
        void execute(key, run);
      }, delay);
      jobs.current.set(key, { timer, run });
    },
    [execute],
  );

  // Phones kill backgrounded tabs: push pending edits immediately when the app is hidden.
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState !== 'hidden') return;
      for (const [key, job] of jobs.current) {
        clearTimeout(job.timer);
        jobs.current.delete(key);
        void execute(key, job.run);
      }
    };
    document.addEventListener('visibilitychange', flush);
    return () => document.removeEventListener('visibilitychange', flush);
  }, [execute]);

  const updateDay = useCallback<Tracker['updateDay']>(
    (day, patch) => {
      const next = { ...(dayRef.current[day] ?? emptyDay(day)), ...patch };
      dayRef.current = { ...dayRef.current, [day]: next };
      setDayLogs(dayRef.current);
      const typing = 'note' in patch || 'proof_url' in patch;
      schedule(`d${day}`, typing ? 800 : 250, () => {
        const r = dayRef.current[day];
        return supabase.from('day_log').upsert(
          {
            user_id: userId,
            day,
            done: r.done,
            hours: r.hours,
            note: r.note,
            proof_url: r.proof_url,
            verified: r.verified,
            commits: r.commits,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,day' },
        );
      });
    },
    [schedule, userId],
  );

  const updateWeek = useCallback<Tracker['updateWeek']>(
    (week, patch) => {
      const next = { ...(weekRef.current[week] ?? emptyWeek(week)), ...patch };
      weekRef.current = { ...weekRef.current, [week]: next };
      setWeekLogs(weekRef.current);
      schedule(`w${week}`, 'proof_url' in patch ? 800 : 250, () => {
        const r = weekRef.current[week];
        return supabase
          .from('week_log')
          .upsert(
            { user_id: userId, week, done: r.done, proof_url: r.proof_url, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,week' },
          );
      });
    },
    [schedule, userId],
  );

  /** Find commits in the learning repo and mark those days done + verified. */
  const syncGithub = useCallback<Tracker['syncGithub']>(
    async (force = false) => {
      const repo = repoRef.current;
      if (!repo || syncing.current) return;
      const last = Number(localStorage.getItem(syncKey(repo))) || 0;
      if (!force && Date.now() - last < SYNC_EVERY_MS) return;

      syncing.current = true;
      setGithub((g) => ({ ...g, syncing: true, error: null }));
      try {
        const byDay = groupCommitsByDay(await fetchCommits(repo));
        const today = todayDayNumber();
        for (const [day, info] of byDay) {
          if (day > today) continue;
          const cur = dayRef.current[day];
          if (!cur?.verified) {
            updateDay(day, {
              done: true,
              verified: true,
              commits: info.count,
              proof_url: cur?.proof_url || info.latestUrl,
            });
          } else if (cur.commits !== info.count) {
            updateDay(day, { commits: info.count });
          }
        }
        const now = Date.now();
        localStorage.setItem(syncKey(repo), String(now));
        setGithub({ syncing: false, lastSync: now, error: null });
      } catch (e) {
        const msg = e instanceof GithubError ? e.message : 'GitHub check failed.';
        setGithub((g) => ({ ...g, syncing: false, error: msg }));
      } finally {
        syncing.current = false;
      }
    },
    [updateDay],
  );

  const saveSettings = useCallback<Tracker['saveSettings']>(
    async (patch) => {
      const next = { ...settingsRef.current, ...patch };
      const { error: e } = await supabase
        .from('settings')
        .upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (e) return e.message;
      settingsRef.current = next;
      setSettings(next);
      return null;
    },
    [userId],
  );

  const saveRepo = useCallback<Tracker['saveRepo']>(
    async (input) => {
      const repo = input.trim() ? parseRepo(input) : '';
      if (repo === null) return 'Use the format owner/repo, or paste the GitHub link.';
      if (repo) {
        try {
          await checkRepo(repo);
        } catch (e) {
          return e instanceof GithubError ? e.message : 'Could not check the repo.';
        }
      }
      const err = await saveSettings({ github_repo: repo });
      if (err) return err;
      repoRef.current = repo;
      setGithub({ syncing: false, lastSync: null, error: null });
      if (repo) void syncGithub(true);
      return null;
    },
    [saveSettings, syncGithub],
  );

  // Auto-check GitHub after loading and whenever the app comes back to the foreground (throttled).
  useEffect(() => {
    if (loading || error) return;
    void syncGithub();
    const onVisible = () => document.visibilityState === 'visible' && void syncGithub();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loading, error, syncGithub]);

  const retrySaves = useCallback(() => {
    for (const [key, run] of failed.current) void execute(key, run);
  }, [execute]);

  return (
    <Ctx.Provider
      value={{
        months,
        weeks,
        days,
        dayLogs,
        weekLogs,
        settings,
        loading,
        error,
        saveState,
        saveError,
        github,
        updateDay,
        updateWeek,
        saveRepo,
        saveSettings,
        syncGithub,
        retrySaves,
        reload: load,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
