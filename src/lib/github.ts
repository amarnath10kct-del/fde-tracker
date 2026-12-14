import { START_DATE, TOTAL_DAYS, rawDayNumber } from './dates.js';

export type Commit = { sha: string; date: string; url: string; message: string };
export type DayCommits = { count: number; latestUrl: string; latestMessage: string; latestDate: string };

export class GithubError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

export const isUrl = (s: string): boolean => /^https?:\/\/\S+$/i.test(s.trim());

const REPO_RE =/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

/** Accepts "owner/name" or a github.com URL; returns "owner/name" or null. */
export function parseRepo(input: string): string | null {
  let s = input.trim();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+\/[^/?#\s]+)/i);
  if (m) s = m[1];
  s = s.replace(/\.git$/i, '').replace(/\/+$/, '');
  return REPO_RE.test(s) ? s : null;
}

async function gh(path: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new GithubError("Couldn't reach GitHub. Check your connection.");
  }
  if (res.ok) return res;
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
    const when = reset ? new Date(reset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'a while';
    throw new GithubError(`GitHub rate limit reached. Try again after ${when}.`, res.status);
  }
  if (res.status === 404) throw new GithubError('Repo not found. Check the name and make sure it is public.', 404);
  if (res.status === 409) throw new GithubError('The repo is empty. Push your first commit.', 409);
  throw new GithubError(`GitHub error ${res.status}.`, res.status);
}

/** Throws GithubError if the repo doesn't exist or isn't public. */
export async function checkRepo(repo: string): Promise<void> {
  await gh(`/repos/${repo}`);
}

type ApiCommit = {
  sha: string;
  html_url: string;
  commit: { message: string; committer: { date: string } | null; author: { date: string } | null };
};

/** All commits on the default branch since `since` (max 1000). */
export async function fetchCommits(repo: string, since: Date = START_DATE): Promise<Commit[]> {
  const out: Commit[] = [];
  for (let page = 1; page <= 10; page++) {
    let res: Response;
    try {
      res = await gh(`/repos/${repo}/commits?since=${encodeURIComponent(since.toISOString())}&per_page=100&page=${page}`);
    } catch (e) {
      if (e instanceof GithubError && e.status === 409) return out; // empty repo: no commits yet
      throw e;
    }
    const data = (await res.json()) as ApiCommit[];
    for (const c of data) {
      out.push({
        sha: c.sha,
        url: c.html_url,
        message: (c.commit.message ?? '').split('\n')[0],
        date: c.commit.committer?.date ?? c.commit.author?.date ?? '',
      });
    }
    if (data.length < 100) break;
  }
  return out;
}

/** Group commits by roadmap day using the device's local timezone. Ignores days outside 1..168. */
export function groupCommitsByDay(commits: Commit[]): Map<number, DayCommits> {
  const byDay = new Map<number, DayCommits>();
  for (const c of commits) {
    const when = new Date(c.date);
    if (Number.isNaN(when.getTime())) continue;
    const day = rawDayNumber(when);
    if (day < 1 || day > TOTAL_DAYS) continue;
    const cur = byDay.get(day);
    if (!cur) {
      byDay.set(day, { count: 1, latestUrl: c.url, latestMessage: c.message, latestDate: c.date });
    } else {
      cur.count++;
      if (when.getTime() > new Date(cur.latestDate).getTime()) {
        cur.latestUrl = c.url;
        cur.latestMessage = c.message;
        cur.latestDate = c.date;
      }
    }
  }
  return byDay;
}
