import { afterEach, describe, expect, it, vi } from 'vitest';
import { GithubError, fetchCommits, groupCommitsByDay, parseRepo, type Commit } from './github';

const commit = (date: Date, sha = Math.random().toString(36).slice(2)): Commit => ({
  sha,
  date: date.toISOString(),
  url: `https://github.com/u/r/commit/${sha}`,
  message: `msg ${sha}`,
});

describe('parseRepo', () => {
  it('accepts owner/name and github URLs', () => {
    expect(parseRepo('amar/fde-journey')).toBe('amar/fde-journey');
    expect(parseRepo(' https://github.com/amar/fde-journey ')).toBe('amar/fde-journey');
    expect(parseRepo('github.com/amar/fde-journey.git')).toBe('amar/fde-journey');
    expect(parseRepo('https://github.com/amar/fde-journey/tree/main')).toBe('amar/fde-journey');
  });

  it('rejects bad input', () => {
    expect(parseRepo('')).toBeNull();
    expect(parseRepo('just-a-name')).toBeNull();
    expect(parseRepo('a/b/c d')).toBeNull();
  });
});

describe('groupCommitsByDay', () => {
  it('uses local dates, including late-night commits', () => {
    const g = groupCommitsByDay([
      commit(new Date(2026, 11, 14, 9, 0), 'a'),
      commit(new Date(2026, 11, 14, 23, 30), 'b'),
      commit(new Date(2026, 11, 15, 0, 15), 'c'),
    ]);
    expect(g.get(1)?.count).toBe(2);
    expect(g.get(1)?.latestUrl).toContain('/b');
    expect(g.get(2)?.count).toBe(1);
  });

  it('ignores commits outside the roadmap', () => {
    const g = groupCommitsByDay([commit(new Date(2026, 11, 13, 22)), commit(new Date(2027, 5, 1))]);
    expect(g.size).toBe(0);
  });
});

describe('fetchCommits', () => {
  afterEach(() => vi.unstubAllGlobals());

  const apiCommit = (i: number) => ({
    sha: `s${i}`,
    html_url: `https://github.com/u/r/commit/s${i}`,
    commit: { message: `m${i}\nbody`, committer: { date: '2026-12-14T10:00:00Z' }, author: null },
  });

  it('pages until a short page', async () => {
    const pages = [Array.from({ length: 100 }, (_, i) => apiCommit(i)), [apiCommit(100)]];
    const f = vi.fn(async () => new Response(JSON.stringify(pages.shift() ?? []), { status: 200 }));
    vi.stubGlobal('fetch', f);
    const out = await fetchCommits('u/r');
    expect(out).toHaveLength(101);
    expect(out[0].message).toBe('m0');
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('returns [] for an empty repo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 409 })));
    expect(await fetchCommits('u/r')).toEqual([]);
  });

  it('maps 404 and rate-limit errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
    await expect(fetchCommits('u/r')).rejects.toThrow(/not found/);

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' } }),
      ),
    );
    await expect(fetchCommits('u/r')).rejects.toBeInstanceOf(GithubError);
    await expect(fetchCommits('u/r')).rejects.toThrow(/rate limit/);
  });
});
