// Vercel function: numbers for a phone home-screen widget (KWGT on Android).
//   GET /api/widget?token=<token from the app's Stats tab>  -> flat JSON (see src/lib/widget.ts)
// Reads the user's data through the widget_data() database function (supabase/migrations/004_widget.sql),
// then adds fresh GitHub pushes and LeetCode solves so it is right even if the app wasn't opened today.
import { userData } from './leetcode.js';

declare const process: { env: Record<string, string | undefined> }; // Node global (no @types/node here)

const TOKEN_RE =/^[a-f0-9]{32,64}$/;

const json = (status: number, body: unknown, cache = false) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache ? 'public, s-maxage=300, max-age=0' : 'no-store',
    },
  });

export async function GET(req: Request): Promise<Response> {
  // Roadmap days follow the user's local calendar. Set before the date code loads (START_DATE is fixed at import).
  process.env.TZ = process.env.WIDGET_TZ || 'Asia/Kolkata';

  const token = new URL(req.url).searchParams.get('token') ?? '';
  if (!TOKEN_RE.test(token)) return json(401, { error: 'Missing or invalid token. Copy the widget link from the app.' });

  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!base || !key) return json(500, { error: 'Supabase env vars are not set on the server.' });

  let data: import('../src/lib/widget').WidgetData | null;
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/rest/v1/rpc/widget_data`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token }),
    });
    if (res.status === 404) return json(500, { error: 'Run supabase/migrations/004_widget.sql in Supabase.' });
    if (!res.ok) return json(502, { error: `Database error ${res.status}.` });
    data = await res.json();
  } catch {
    return json(502, { error: "Couldn't reach the database." });
  }
  if (!data) return json(401, { error: 'Unknown token. Copy the widget link again from the app.' });

  const [{ buildWidget }, { fetchCommits, groupCommitsByDay }] = await Promise.all([
    import('../src/lib/widget.js'),
    import('../src/lib/github.js'),
  ]);

  // Live sources are best effort: on failure (e.g. GitHub rate limit) the saved data is used.
  const repo = data.github_repo;
  const user = data.leetcode_username;
  const [commits, leet] = await Promise.allSettled([
    repo ? fetchCommits(repo).then((c) => [...groupCommitsByDay(c).keys()]) : Promise.resolve(undefined),
    user ? userData(user).then((r) => r.recent) : Promise.resolve(undefined),
  ]);

  return json(
    200,
    buildWidget(data, {
      commitDays: commits.status === 'fulfilled' ? commits.value : undefined,
      recent: leet.status === 'fulfilled' ? leet.value : undefined,
    }),
    true,
  );
}
