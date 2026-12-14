import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { IconInfo } from './components/Icons';
import { RulesSheet } from './components/RulesSheet';
import { StreakCelebration, type StreakWatch } from './components/StreakCelebration';
import { TabBar } from './components/TabBar';
import { TrackerProvider, useTracker } from './hooks/useTracker';
import { TOTAL_DAYS, rawDayNumber, todayDayNumber } from './lib/dates';
import { dayResults, leetStreak, localDateKey } from './lib/leetcode';
import { currentStreak, isDone, pendingDays } from './lib/stats';
import { supabase, supabaseConfigured } from './lib/supabase';
import type { Tab } from './lib/types';
import { LeetcodeProvider, useLeetcode } from './hooks/useLeetcode';
import { CatchUp } from './pages/CatchUp';
import { LeetCode } from './pages/LeetCode';
import { Login } from './pages/Login';
import { Plan } from './pages/Plan';
import { Stats } from './pages/Stats';
import { Today } from './pages/Today';
import { Weeks } from './pages/Weeks';

const TABS: Tab[] = ['today', 'catchup', 'plan', 'leetcode', 'weeks', 'stats'];
const readHash = (): Tab => {
  const h = window.location.hash.slice(1) as Tab;
  return TABS.includes(h) ? h : 'today';
};

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">{children}</div>;
}

function SaveBadge() {
  const { saveState, retrySaves } = useTracker();
  if (saveState === 'saving') return <span className="text-xs text-mute">Saving…</span>;
  if (saveState === 'saved') return <span className="text-xs text-accent">Saved</span>;
  if (saveState === 'error')
    return (
      <button type="button" onClick={retrySaves} className="h-8 rounded-full bg-bad/15 px-3 text-xs font-semibold text-bad">
        Not saved · retry
      </button>
    );
  return null;
}

/** Watches both streaks and celebrates the first time each one goes up today. */
function Celebrations() {
  const { loading, dayLogs } = useTracker();
  const lc = useLeetcode();
  const today = todayDayNumber();
  const todayKey = localDateKey(new Date());
  const results = useMemo(() => dayResults(lc.plan, lc.solves, todayKey), [lc.plan, lc.solves, todayKey]);
  const raw = rawDayNumber();
  if (loading || raw < 1 || raw > TOTAL_DAYS) return null;

  const watch: StreakWatch[] = [
    { key: 'fde', label: 'day FDE streak', streak: currentStreak(dayLogs, today), todayDone: isDone(dayLogs, today) },
  ];
  if (!lc.loading && !lc.error && results.length)
    watch.push({
      key: 'leetcode',
      label: 'day LeetCode streak',
      streak: leetStreak(results, today),
      todayDone: results[today - 1]?.status === 'ontime',
    });
  return <StreakCelebration watch={watch} />;
}

function Shell({ email }: { email: string }) {
  const { loading, error, reload, dayLogs } = useTracker();
  const [tab, setTab] = useState<Tab>(readHash);
  const [rules, setRules] = useState(false);
  const [, setTick] = useState(0);

  // Hash-based tabs so the phone's back button works.
  useEffect(() => {
    const onHash = () => {
      setTab(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Re-render every minute and on resume so "today" rolls over at midnight.
  useEffect(() => {
    const bump = () => document.visibilityState === 'visible' && setTick((t) => t + 1);
    const id = setInterval(bump, 60_000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', bump);
    };
  }, []);

  const go = (t: Tab) => {
    if (t === tab) window.scrollTo({ top: 0, behavior: 'smooth' });
    else window.location.hash = t;
  };

  let page: React.ReactNode;
  if (loading) page = <p className="py-20 text-center text-sm text-mute">Loading your plan…</p>;
  else if (error)
    page = (
      <div className="mt-10 rounded-2xl bg-card p-5 text-center">
        <p className="font-semibold text-bad">Couldn't load data</p>
        <p className="mt-1 text-sm text-mute">{error}</p>
        <button type="button" onClick={() => void reload()} className="mt-4 h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent">
          Try again
        </button>
      </div>
    );
  else
    page = {
      today: <Today goTo={go} />,
      catchup: <CatchUp />,
      plan: <Plan />,
      leetcode: <LeetCode />,
      weeks: <Weeks />,
      stats: <Stats email={email} onSignOut={() => void supabase.auth.signOut()} />,
    }[tab];

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <header className="pt-safe sticky top-0 z-10 flex items-center justify-between bg-bg/90 px-4 pb-2 backdrop-blur">
        <span className="text-sm font-semibold tracking-tight">FDE Roadmap</span>
        <div className="flex items-center gap-1">
          <SaveBadge />
          <button
            type="button"
            aria-label="Goal, routine and rules"
            onClick={() => setRules(true)}
            className="grid h-10 w-10 place-items-center rounded-full text-mute"
          >
            <IconInfo className="h-5 w-5" />
          </button>
        </div>
      </header>
      <main className="px-4 pb-28 pt-2">{page}</main>
      <TabBar tab={tab} onChange={go} badge={loading ? 0 : pendingDays(dayLogs, todayDayNumber()).length} />
      {rules && <RulesSheet onClose={() => setRules(false)} />}
      {!error && <Celebrations />}
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!supabaseConfigured) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabaseConfigured)
    return (
      <Centered>
        <h1 className="text-xl font-bold">Almost there</h1>
        <p className="mt-2 text-sm text-mute">
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (copy <code>.env.example</code> to{' '}
          <code>.env</code> locally, or add them in Vercel), then rebuild. See README.
        </p>
      </Centered>
    );

  if (session === undefined)
    return (
      <Centered>
        <p className="text-sm text-mute">Loading…</p>
      </Centered>
    );

  if (!session) return <Login />;

  return (
    <TrackerProvider key={session.user.id} userId={session.user.id}>
      <LeetcodeProvider userId={session.user.id}>
        <Shell email={session.user.email ?? ''} />
      </LeetcodeProvider>
    </TrackerProvider>
  );
}
