-- GitHub-verified days. Run once in the Supabase SQL editor (after 001_init.sql).
-- Safe to re-run.

alter table day_log add column if not exists proof_url text    not null default '';
alter table day_log add column if not exists verified  boolean not null default false;
alter table day_log add column if not exists commits   int     not null default 0;

create table if not exists settings (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  github_repo text not null default '',
  updated_at  timestamptz not null default now()
);

grant select, insert, update on settings to authenticated;
alter table settings enable row level security;

drop policy if exists "settings select own" on settings;
drop policy if exists "settings insert own" on settings;
drop policy if exists "settings update own" on settings;
create policy "settings select own" on settings for select to authenticated using (user_id = auth.uid());
create policy "settings insert own" on settings for insert to authenticated with check (user_id = auth.uid());
create policy "settings update own" on settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
