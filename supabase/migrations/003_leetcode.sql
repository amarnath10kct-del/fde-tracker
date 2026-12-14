-- LeetCode plan + solves. Run once in the Supabase SQL editor (after 002_github.sql),
-- then run the regenerated supabase/seed.sql. Safe to re-run.

-- Assigned problems per roadmap day (from the 'LeetCode plan' sheet): 1-2 problems a day,
-- review days have none and ask you to re-solve `resolve_count` problems instead.
-- Plan data only (no progress), so it is safe to recreate.
drop table if exists leet_plan;
create table leet_plan (
  day           int primary key references plan_days(day),
  pattern       text not null default '',
  level         text not null default '',
  note          text not null default '',
  is_revision   boolean not null default false,
  resolve_count int not null default 0,
  slugs         text[] not null default '{}',
  titles        text[] not null default '{}'
);

-- Every problem you've solved (assigned or extra), with your notes and revision state.
create table if not exists leet_problems (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug         text not null,
  title        text not null default '',
  difficulty   text not null default '',
  topics       text[] not null default '{}',
  notes        text not null default '',
  revise       boolean not null default false,
  revise_stage int not null default 0,
  next_review  date,
  updated_at   timestamptz not null default now(),
  primary key (user_id, slug)
);

-- One row per problem per local day it was accepted.
create table if not exists leet_solves (
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug      text not null,
  solved_on date not null,
  primary key (user_id, slug, solved_on)
);

alter table settings add column if not exists leetcode_username text not null default '';

grant select on leet_plan to authenticated;
grant select, insert, update on leet_problems, leet_solves to authenticated;

alter table leet_plan     enable row level security;
alter table leet_problems enable row level security;
alter table leet_solves   enable row level security;

drop policy if exists "leet_plan read" on leet_plan;
create policy "leet_plan read" on leet_plan for select to authenticated using (true);

drop policy if exists "leet_problems select own" on leet_problems;
drop policy if exists "leet_problems insert own" on leet_problems;
drop policy if exists "leet_problems update own" on leet_problems;
create policy "leet_problems select own" on leet_problems for select to authenticated using (user_id = auth.uid());
create policy "leet_problems insert own" on leet_problems for insert to authenticated with check (user_id = auth.uid());
create policy "leet_problems update own" on leet_problems for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "leet_solves select own" on leet_solves;
drop policy if exists "leet_solves insert own" on leet_solves;
drop policy if exists "leet_solves update own" on leet_solves;
create policy "leet_solves select own" on leet_solves for select to authenticated using (user_id = auth.uid());
create policy "leet_solves insert own" on leet_solves for insert to authenticated with check (user_id = auth.uid());
create policy "leet_solves update own" on leet_solves for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
