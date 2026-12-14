import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  dayKey,
  fetchLeetcode,
  localDateKey,
  nextReview,
  type LeetPlan,
  type LeetProblem,
  type LeetResponse,
  type ReviewAction,
  type Solves,
} from '../lib/leetcode';
import { supabase } from '../lib/supabase';
import { useTracker } from './useTracker';

type SyncStatus = { syncing: boolean; lastSync: number | null; error: string | null };
type Profile = LeetResponse['profile'];

type Leet = {
  plan: LeetPlan[];
  problems: Record<string, LeetProblem>;
  solves: Solves;
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  status: SyncStatus;
  sync: (force?: boolean) => Promise<void>;
  saveUsername: (name: string) => Promise<string | null>;
  setNotes: (slug: string, notes: string) => void;
  review: (slug: string, action: ReviewAction) => void;
};

const Ctx = createContext<Leet | null>(null);

export function useLeetcode(): Leet {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLeetcode must be used inside <LeetcodeProvider>');
  return ctx;
}

const SYNC_EVERY_MS = 10 * 60_000;
const syncKey = (u: string) => `lc-last-sync:${u.toLowerCase()}`;
const profileKey = (u: string) => `lc-profile:${u.toLowerCase()}`;

export function LeetcodeProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const { settings, saveSettings } = useTracker();
  const [plan, setPlan] = useState<LeetPlan[]>([]);
  const [problems, setProblems] = useState<Record<string, LeetProblem>>({});
  const [solves, setSolves] = useState<Solves>({});
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>({ syncing: false, lastSync: null, error: null });

  const problemsRef = useRef<Record<string, LeetProblem>>({});
  const solvesRef = useRef<Solves>({});
  const userRef = useRef(settings.leetcode_username);
  const syncing = useRef(false);
  const noteTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const setProblemsBoth = (next: Record<string, LeetProblem>) => {
    problemsRef.current = next;
    setProblems(next);
  };

  // Keep the username ref and cached profile in step with settings.
  useEffect(() => {
    const u = settings.leetcode_username;
    userRef.current = u;
    const cached = u ? localStorage.getItem(profileKey(u)) : null;
    setProfile(cached ? (JSON.parse(cached) as Profile) : null);
    setStatus({ syncing: false, lastSync: u ? Number(localStorage.getItem(syncKey(u))) || null : null, error: null });
  }, [settings.leetcode_username]);

  useEffect(() => {
    void (async () => {
      const [p, pr, s] = await Promise.all([
        supabase.from('leet_plan').select('*').order('day'),
        supabase.from('leet_problems').select('slug,title,difficulty,topics,notes,revise,revise_stage,next_review'),
        supabase.from('leet_solves').select('slug,solved_on'),
      ]);
      const err = p.error ?? pr.error ?? s.error;
      if (err) {
        setError(/leet_/.test(err.message) ? 'Run supabase/migrations/003_leetcode.sql and the new seed.sql in Supabase.' : err.message);
        setLoading(false);
        return;
      }
      if (!p.data?.length) {
        setError('The LeetCode plan is empty. Run the regenerated supabase/seed.sql in Supabase.');
        setLoading(false);
        return;
      }
      const pm: Record<string, LeetProblem> = {};
      for (const r of pr.data ?? []) pm[r.slug] = { ...r, topics: r.topics ?? [] } as LeetProblem;
      const sm: Solves = {};
      for (const r of s.data ?? []) (sm[r.slug] ??= []).push(r.solved_on);
      for (const k of Object.keys(sm)) sm[k].sort();
      solvesRef.current = sm;
      setSolves(sm);
      setProblemsBoth(pm);
      setPlan(p.data as LeetPlan[]);
      setLoading(false);
    })();
  }, []);

  const updateProblem = useCallback(async (slug: string, patch: Partial<LeetProblem>) => {
    const cur = problemsRef.current[slug];
    if (!cur) return;
    setProblemsBoth({ ...problemsRef.current, [slug]: { ...cur, ...patch } });
    const { error: e } = await supabase
      .from('leet_problems')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('slug', slug);
    if (e) setStatus((st) => ({ ...st, error: `Couldn't save: ${e.message}` }));
  }, []);

  const sync = useCallback<Leet['sync']>(
    async (force = false) => {
      const user = userRef.current;
      if (!user || syncing.current) return;
      const last = Number(localStorage.getItem(syncKey(user))) || 0;
      if (!force && Date.now() - last < SYNC_EVERY_MS) return;

      syncing.current = true;
      setStatus((s) => ({ ...s, syncing: true, error: null }));
      try {
        const data = await fetchLeetcode(user);
        setProfile(data.profile);
        localStorage.setItem(profileKey(user), JSON.stringify(data.profile));

        const startKey = dayKey(1);
        const todayKey = localDateKey(new Date());
        const newSolves = new Map<string, { slug: string; solved_on: string }>();
        const newProblems = new Map<string, { slug: string; title: string; difficulty: string; topics: string[] }>();
        for (const r of data.recent) {
          const key = localDateKey(new Date(r.timestamp));
          if (key < startKey) continue;
          if (!solvesRef.current[r.slug]?.includes(key)) newSolves.set(`${r.slug}|${key}`, { slug: r.slug, solved_on: key });
          const cur = problemsRef.current[r.slug];
          if (!cur || (!cur.difficulty && r.difficulty))
            newProblems.set(r.slug, { slug: r.slug, title: r.title, difficulty: r.difficulty, topics: r.topics });
        }

        if (newProblems.size) {
          const rows = [...newProblems.values()].map((p) => ({ user_id: userId, ...p }));
          const { error: e } = await supabase.from('leet_problems').upsert(rows, { onConflict: 'user_id,slug' });
          if (e) throw new Error(e.message);
          const next = { ...problemsRef.current };
          for (const p of newProblems.values()) {
            const base: LeetProblem = next[p.slug] ?? { ...p, notes: '', revise: false, revise_stage: 0, next_review: null };
            next[p.slug] = { ...base, ...p };
          }
          setProblemsBoth(next);
        }

        if (newSolves.size) {
          const rows = [...newSolves.values()].map((s) => ({ user_id: userId, ...s }));
          const { error: e } = await supabase
            .from('leet_solves')
            .upsert(rows, { onConflict: 'user_id,slug,solved_on', ignoreDuplicates: true });
          if (e) throw new Error(e.message);
          const next: Solves = { ...solvesRef.current };
          for (const s of newSolves.values()) next[s.slug] = [...(next[s.slug] ?? []), s.solved_on].sort();
          solvesRef.current = next;
          setSolves(next);

          // A re-solve on/after the review date counts as "Revised ✓".
          for (const s of newSolves.values()) {
            const p = problemsRef.current[s.slug];
            if (p?.revise && p.next_review && s.solved_on >= p.next_review)
              void updateProblem(s.slug, nextReview(p.revise_stage, 'ok', todayKey));
          }
        }

        const now = Date.now();
        localStorage.setItem(syncKey(user), String(now));
        setStatus({ syncing: false, lastSync: now, error: null });
      } catch (e) {
        setStatus((s) => ({ ...s, syncing: false, error: e instanceof Error ? e.message : 'LeetCode check failed.' }));
      } finally {
        syncing.current = false;
      }
    },
    [userId, updateProblem],
  );

  const saveUsername = useCallback<Leet['saveUsername']>(
    async (name) => {
      const u = name.trim().replace(/^https?:\/\/(www\.)?leetcode\.com\/(u\/)?/i, '').replace(/\/+$/, '');
      if (u) {
        try {
          await fetchLeetcode(u);
        } catch (e) {
          return e instanceof Error ? e.message : 'Could not check that username.';
        }
      }
      const err = await saveSettings({ leetcode_username: u });
      if (err) return err;
      userRef.current = u;
      if (u) void sync(true);
      return null;
    },
    [saveSettings, sync],
  );

  const setNotes = useCallback<Leet['setNotes']>(
    (slug, notes) => {
      const cur = problemsRef.current[slug];
      if (!cur) return;
      setProblemsBoth({ ...problemsRef.current, [slug]: { ...cur, notes } });
      const t = noteTimers.current.get(slug);
      if (t) clearTimeout(t);
      noteTimers.current.set(
        slug,
        setTimeout(() => {
          noteTimers.current.delete(slug);
          void updateProblem(slug, { notes: problemsRef.current[slug]?.notes ?? notes });
        }, 800),
      );
    },
    [updateProblem],
  );

  const review = useCallback<Leet['review']>(
    (slug, action) => {
      const p = problemsRef.current[slug];
      if (!p) return;
      void updateProblem(slug, nextReview(p.revise_stage, action, localDateKey(new Date())));
    },
    [updateProblem],
  );

  // Auto-check after loading and when the app comes back to the foreground (throttled).
  useEffect(() => {
    if (loading || error || !settings.leetcode_username) return;
    void sync();
    const onVisible = () => document.visibilityState === 'visible' && void sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loading, error, settings.leetcode_username, sync]);

  return (
    <Ctx.Provider value={{ plan, problems, solves, profile, loading, error, status, sync, saveUsername, setNotes, review }}>
      {children}
    </Ctx.Provider>
  );
}
