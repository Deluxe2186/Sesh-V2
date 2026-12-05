-- Sesh-V2 Migration 0010: blocking and reporting.
--
-- Sesh shows strangers where you are skating, so people need a way to stop
-- seeing someone and a way to tell us about them.

-- ------------------------------------------------------------- blocks

create table if not exists user_blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint no_self_block check (blocker_id <> blocked_id)
);

alter table user_blocks enable row level security;

drop policy if exists "Users can read own blocks" on user_blocks;
create policy "Users can read own blocks"
  on user_blocks for select
  using (auth.uid() = blocker_id);

drop policy if exists "Users can block" on user_blocks;
create policy "Users can block"
  on user_blocks for insert
  with check (auth.uid() = blocker_id);

drop policy if exists "Users can unblock" on user_blocks;
create policy "Users can unblock"
  on user_blocks for delete
  using (auth.uid() = blocker_id);

create index if not exists idx_user_blocks_blocker on user_blocks(blocker_id);

-- ------------------------------------------------------------ reports

do $$
begin
  if not exists (select 1 from pg_type where typname = 'report_status') then
    create type report_status as enum ('open', 'reviewed', 'dismissed');
  end if;
end $$;

create table if not exists abuse_reports (
  id uuid primary key default uuid_generate_v4(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  reported_user_id uuid references profiles(id) on delete set null,
  spot_id text references spots(id) on delete cascade,
  reason text not null,
  detail text,
  status report_status not null default 'open',
  created_at timestamptz not null default now(),
  -- a report has to be about something
  constraint report_has_subject check (
    reported_user_id is not null or spot_id is not null
  )
);

alter table abuse_reports enable row level security;

drop policy if exists "Users can report" on abuse_reports;
create policy "Users can report"
  on abuse_reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "Users can read own reports" on abuse_reports;
create policy "Users can read own reports"
  on abuse_reports for select
  using (auth.uid() = reporter_id);

-- is_sesh_admin() comes from migration 0008.
drop policy if exists "Admins can read all reports" on abuse_reports;
create policy "Admins can read all reports"
  on abuse_reports for select
  using (is_sesh_admin());

drop policy if exists "Admins can update reports" on abuse_reports;
create policy "Admins can update reports"
  on abuse_reports for update
  using (is_sesh_admin())
  with check (is_sesh_admin());

create index if not exists idx_abuse_reports_status_created
  on abuse_reports (status, created_at desc);
