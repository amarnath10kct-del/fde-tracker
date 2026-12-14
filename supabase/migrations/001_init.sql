-- FDE Roadmap Tracker schema. Run once in Supabase SQL editor, then run seed.sql.

-- ---------- Plan (read-only, from the spreadsheet) ----------
create table if not exists plan_months (
  month   int primary key,
  dates   text not null,
  focus   text not null,
  outcome text not null
);

create table if not exists plan_weeks (
  week  int primary key,
  month int not null references plan_months(month),
  focus text not null,
  goal  text not null,
  proof text not null
);

create table if not exists plan_days (
  day       int primary key check (day between 1 and 168),
  week      int not null references plan_weeks(week),
  task      text not null,
  is_review boolean not null default false
);

-- ---------- Progress (per user) ----------
create table if not exists day_log (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day        int  not null references plan_days(day),
  done       boolean not null default false,
  hours      numeric(4,2) not null default 0 check (hours >= 0 and hours <= 24),
  note       text not null default '',
  proof_url  text not null default '',
  verified   boolean not null default false, -- true when a GitHub commit was found for the day
  commits    int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists settings (
  user_id     uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  github_repo text not null default '',
  updated_at  timestamptz not null default now()
);

create table if not exists week_log (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week       int  not null references plan_weeks(week),
  done       boolean not null default false,
  proof_url  text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);

-- ---------- Table privileges ----------
-- Newer Supabase projects don't auto-grant API access to tables created in SQL; without this every request is 403.
grant usage on schema public to authenticated;
grant select on plan_months, plan_weeks, plan_days to authenticated;
grant select, insert, update on day_log, week_log, settings to authenticated;

-- ---------- Row level security ----------
alter table settings    enable row level security;
create policy "settings select own" on settings for select to authenticated using (user_id = auth.uid());
create policy "settings insert own" on settings for insert to authenticated with check (user_id = auth.uid());
create policy "settings update own" on settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table plan_months enable row level security;
alter table plan_weeks  enable row level security;
alter table plan_days   enable row level security;
alter table day_log     enable row level security;
alter table week_log    enable row level security;

create policy "plan_months read" on plan_months for select to authenticated using (true);
create policy "plan_weeks read"  on plan_weeks  for select to authenticated using (true);
create policy "plan_days read"   on plan_days   for select to authenticated using (true);

create policy "day_log select own" on day_log for select to authenticated using (user_id = auth.uid());
create policy "day_log insert own" on day_log for insert to authenticated with check (user_id = auth.uid());
create policy "day_log update own" on day_log for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "week_log select own" on week_log for select to authenticated using (user_id = auth.uid());
create policy "week_log insert own" on week_log for insert to authenticated with check (user_id = auth.uid());
create policy "week_log update own" on week_log for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
