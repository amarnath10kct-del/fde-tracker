// Vercel serverless function: proxies LeetCode's public GraphQL API (the browser can't call it directly: CORS).
//   GET /api/leetcode?username=<user>    -> { profile, recent }
//   GET /api/leetcode?slugs=a,b,c        -> { problems } (max 50; used to validate the plan)

const GQL = 'https://leetcode.com/graphql';
const SLUG_RE = /^[a-z0-9-]{1,120}$/;
const USER_RE = /^[A-Za-z0-9_.-]{1,40}$/;

export type LeetProblemInfo = { slug: string; title: string; difficulty: string; topics: string[]; id: string };
export type LeetRecent = LeetProblemInfo & { timestamp: number };
export type LeetResponse = {
  profile: { easy: number; medium: number; hard: number };
  recent: LeetRecent[];
};

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(GQL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Referer: 'https://leetcode.com',
      'User-Agent': 'Mozilla/5.0 (progress-tracker)',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new HttpError(502, `LeetCode responded ${res.status}. Try again later.`);
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!json.data) throw new HttpError(502, json.errors?.[0]?.message ?? 'LeetCode returned no data.');
  return json.data;
}

type QuestionNode = {
  title: string;
  titleSlug: string;
  difficulty: string;
  questionFrontendId: string;
  topicTags: { name: string }[];
} | null;

async function questions(slugs: string[]): Promise<Map<string, LeetProblemInfo>> {
  const out = new Map<string, LeetProblemInfo>();
  if (!slugs.length) return out;
  const fields = 'title titleSlug difficulty questionFrontendId topicTags { name }';
  // Slugs are validated against SLUG_RE, so inlining them is safe.
  const query = `query { ${slugs.map((s, i) => `q${i}: question(titleSlug: ${JSON.stringify(s)}) { ${fields} }`).join(' ')} }`;
  const data = await gql<Record<string, QuestionNode>>(query);
  slugs.forEach((slug, i) => {
    const q = data[`q${i}`];
    if (q)
      out.set(slug, {
        slug: q.titleSlug,
        title: q.title,
        difficulty: q.difficulty,
        topics: q.topicTags.map((t) => t.name),
        id: q.questionFrontendId,
      });
  });
  return out;
}

export async function userData(username: string): Promise<LeetResponse> {
  const data = await gql<{
    matchedUser: { submitStatsGlobal: { acSubmissionNum: { difficulty: string; count: number }[] } } | null;
    recentAcSubmissionList: { title: string; titleSlug: string; timestamp: string }[] | null;
  }>(
    `query userData($username: String!, $limit: Int!) {
      matchedUser(username: $username) { submitStatsGlobal { acSubmissionNum { difficulty count } } }
      recentAcSubmissionList(username: $username, limit: $limit) { title titleSlug timestamp }
    }`,
    { username, limit: 20 },
  );
  if (!data.matchedUser) throw new HttpError(404, `LeetCode user "${username}" not found.`);

  const counts = Object.fromEntries(data.matchedUser.submitStatsGlobal.acSubmissionNum.map((a) => [a.difficulty, a.count]));
  const recentRaw = data.recentAcSubmissionList ?? [];
  const info = await questions([...new Set(recentRaw.map((r) => r.titleSlug))].filter((s) => SLUG_RE.test(s)));

  return {
    profile: { easy: counts.Easy ?? 0, medium: counts.Medium ?? 0, hard: counts.Hard ?? 0 },
    recent: recentRaw.map((r) => {
      const q = info.get(r.titleSlug);
      return {
        slug: r.titleSlug,
        title: q?.title ?? r.title,
        difficulty: q?.difficulty ?? '',
        topics: q?.topics ?? [],
        id: q?.id ?? '',
        timestamp: Number(r.timestamp) * 1000,
      };
    }),
  };
}

const json = (status: number, body: unknown, cache = false) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': cache ? 'public, s-maxage=300, max-age=60' : 'no-store',
    },
  });

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const username = url.searchParams.get('username')?.trim();
  const slugsParam = url.searchParams.get('slugs');
  try {
    if (username) {
      if (!USER_RE.test(username)) return json(400, { error: 'Invalid LeetCode username.' });
      return json(200, await userData(username), true);
    }
    if (slugsParam) {
      const slugs = [...new Set(slugsParam.split(',').map((s) => s.trim()))].filter(Boolean);
      if (slugs.length > 50 || !slugs.every((s) => SLUG_RE.test(s))) return json(400, { error: 'Invalid slugs (max 50).' });
      const found = await questions(slugs);
      return json(200, { problems: Object.fromEntries(found), missing: slugs.filter((s) => !found.has(s)) }, true);
    }
    return json(400, { error: 'Pass ?username= or ?slugs=' });
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    return json(502, { error: "Couldn't reach LeetCode. Try again later." });
  }
}
