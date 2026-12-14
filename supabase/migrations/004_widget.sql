-- Home-screen widget. Run once in the Supabase SQL editor (after 003_leetcode.sql). Safe to re-run.
--
-- The app's Stats tab creates a random widget token. /api/widget sends that token to widget_data(),
-- which returns only the numbers the widget needs. Without the token, anon can read nothing.

alter table settings add column if not exists widget_token text;
create unique index if not exists settings_widget_token_key on settings (widget_token) where widget_token is not null;

create or replace function public.widget_data(p_token text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select user_id, github_repo, leetcode_username
    from public.settings
    where p_token is not null and length(p_token) >= 32 and widget_token = p_token
  )
  select json_build_object(
    'github_repo', s.github_repo,
    'leetcode_username', s.leetcode_username,
    'days', coalesce((select json_agg(json_build_object('day', d.day, 'done', d.done))
                      from public.day_log d where d.user_id = s.user_id), '[]'::json),
    'solves', coalesce((select json_agg(json_build_object('slug', l.slug, 'solved_on', l.solved_on))
                        from public.leet_solves l where l.user_id = s.user_id), '[]'::json),
    'plan', coalesce((select json_agg(p order by p.day) from public.leet_plan p), '[]'::json)
  )
  from s;
$$;

revoke all on function public.widget_data(text) from public;
grant execute on function public.widget_data(text) to anon, authenticated;
