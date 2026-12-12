-- Sesh-V2 Migration 0022: plan a session, RSVPs and email reminders.
--
-- Run this BEFORE deploying the app update that adds "Plan a session".
-- It only adds new tables and functions, so the current live app keeps
-- working before and after it. Paste the whole file into the Supabase SQL
-- Editor. Safe to re-run.
--
--   * planned_sessions: a skater says "Ogba, Sat 4pm". Max 3 upcoming plans
--     each, no plans in the past, none more than 30 days ahead.
--   * planned_session_rsvps: "I'm in" / "Not going".
--   * Privacy works like live sessions (0021): the tables show each person
--     only their own rows. Everyone else gets upcoming_plans(), which returns
--     counts, and a name only for people who chose to show it. Names are
--     read from profiles, so nobody can type in someone else's name.
--   * notification_prefs: the "Session reminders by email" switch and the
--     secret token behind every email's unsubscribe link.
--   * planned_session_reminders: one row per email sent, so the reminder job
--     can never send the same reminder to the same person twice.


-- ========================================================= planned_sessions
create table if not exists public.planned_sessions (
  id uuid primary key default gen_random_uuid(),
  spot_id text not null references public.spots(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  note text,
  show_name boolean not null default false,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  constraint planned_sessions_note_length check (note is null or char_length(note) between 1 and 140),
  constraint planned_sessions_note_single_line check (note is null or note !~ '[\r\n]'),
  -- Plans are made in Lagos time to the minute; seconds only add noise.
  constraint planned_sessions_whole_minute check (date_trunc('minute', starts_at) = starts_at)
);

create index if not exists idx_planned_sessions_starts_at
  on public.planned_sessions (starts_at) where cancelled_at is null;
create index if not exists idx_planned_sessions_spot
  on public.planned_sessions (spot_id, starts_at) where cancelled_at is null;
create index if not exists idx_planned_sessions_created_by
  on public.planned_sessions (created_by);

alter table public.planned_sessions enable row level security;

drop policy if exists "Users read own plans" on public.planned_sessions;
create policy "Users read own plans"
  on public.planned_sessions for select to authenticated
  using (created_by = auth.uid());

drop policy if exists "Users create own plans at approved spots" on public.planned_sessions;
create policy "Users create own plans at approved spots"
  on public.planned_sessions for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (select 1 from public.spots s where s.id = spot_id and s.status = 'approved')
  );

drop policy if exists "Users cancel own plans" on public.planned_sessions;
create policy "Users cancel own plans"
  on public.planned_sessions for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "Users delete own plans" on public.planned_sessions;
create policy "Users delete own plans"
  on public.planned_sessions for delete to authenticated
  using (created_by = auth.uid());

revoke all on public.planned_sessions from anon, authenticated;
grant select, delete on public.planned_sessions to authenticated;
grant insert (spot_id, starts_at, note, show_name) on public.planned_sessions to authenticated;
grant update (cancelled_at) on public.planned_sessions to authenticated;
grant all on public.planned_sessions to service_role;

-- Time window, rate limit and the creator's own "I'm in".
create or replace function public.guard_planned_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  active_count integer;
begin
  if tg_op = 'INSERT' then
    if new.starts_at <= now() then
      raise exception 'plan_in_past' using hint = 'Pick a time that has not happened yet.';
    end if;
    if new.starts_at > now() + interval '30 days' then
      raise exception 'plan_too_far' using hint = 'Plans can be up to 30 days ahead.';
    end if;

    -- One at a time per user, so two taps can't both squeeze under the limit.
    perform pg_advisory_xact_lock(hashtext('planned_sessions:' || new.created_by::text));
    select count(*) into active_count
      from planned_sessions
     where created_by = new.created_by
       and cancelled_at is null
       and starts_at > now();
    if active_count >= 3 then
      raise exception 'plan_limit' using hint = 'You can have 3 upcoming plans at once.';
    end if;
  else
    -- Only cancelling is allowed after creation, and it can't be undone.
    if new.spot_id is distinct from old.spot_id
       or new.starts_at is distinct from old.starts_at
       or new.created_by is distinct from old.created_by then
      raise exception 'plan_locked';
    end if;
    if old.cancelled_at is not null and new.cancelled_at is null then
      raise exception 'plan_cancelled';
    end if;
    if new.cancelled_at is not null and old.cancelled_at is null then
      new.cancelled_at := now();
    end if;
  end if;
  return new;
end $$;

revoke execute on function public.guard_planned_session() from public, anon, authenticated;

drop trigger if exists planned_sessions_guard on public.planned_sessions;
create trigger planned_sessions_guard
  before insert or update on public.planned_sessions
  for each row execute function public.guard_planned_session();


-- ===================================================== planned_session_rsvps
create table if not exists public.planned_session_rsvps (
  plan_id uuid not null references public.planned_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  status text not null,
  show_name boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (plan_id, user_id),
  constraint planned_session_rsvps_status check (status in ('going', 'not_going'))
);

create index if not exists idx_planned_session_rsvps_user
  on public.planned_session_rsvps (user_id);

alter table public.planned_session_rsvps enable row level security;

drop policy if exists "Users read own rsvps" on public.planned_session_rsvps;
create policy "Users read own rsvps"
  on public.planned_session_rsvps for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users add own rsvps" on public.planned_session_rsvps;
create policy "Users add own rsvps"
  on public.planned_session_rsvps for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users change own rsvps" on public.planned_session_rsvps;
create policy "Users change own rsvps"
  on public.planned_session_rsvps for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users remove own rsvps" on public.planned_session_rsvps;
create policy "Users remove own rsvps"
  on public.planned_session_rsvps for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.planned_session_rsvps from anon, authenticated;
grant select, delete on public.planned_session_rsvps to authenticated;
grant insert (plan_id, status, show_name) on public.planned_session_rsvps to authenticated;
-- plan_id is listed because the app saves RSVPs with an upsert, which names
-- every column it sends. RLS and the guard below still check the row.
grant update (plan_id, status, show_name) on public.planned_session_rsvps to authenticated;
grant all on public.planned_session_rsvps to service_role;

-- The RSVP guard runs with the caller's rights (so it can tell the app from
-- the creator trigger below), but has to look at someone else's plan. This
-- answers only yes/no questions about the caller, never who made the plan.
create or replace function public.rsvp_plan_check(p_plan_id uuid)
returns table (
  plan_exists boolean,
  starts_at timestamptz,
  cancelled boolean,
  is_creator boolean,
  blocked boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    true,
    p.starts_at,
    p.cancelled_at is not null,
    p.created_by = auth.uid(),
    exists (
      select 1 from user_blocks b
       where (b.blocker_id = auth.uid() and b.blocked_id = p.created_by)
          or (b.blocker_id = p.created_by and b.blocked_id = auth.uid())
    )
    from planned_sessions p
    join spots sp on sp.id = p.spot_id and sp.status = 'approved'
   where p.id = p_plan_id;
$$;

revoke all on function public.rsvp_plan_check(uuid) from public, anon;
grant execute on function public.rsvp_plan_check(uuid) to authenticated, service_role;
drop function if exists public.rsvp_plan_info(uuid);
drop function if exists public.blocked_between(uuid, uuid);

create or replace function public.guard_planned_session_rsvp()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  plan record;
begin
  -- The creator's own "going" row comes from the trigger further down,
  -- which runs as the table owner. Everything from the app is checked.
  if current_user not in ('anon', 'authenticated') then
    new.updated_at := now();
    return new;
  end if;

  select * into plan from rsvp_plan_check(new.plan_id);

  if plan.plan_exists is null or plan.blocked then
    raise exception 'plan_not_found';
  end if;
  if plan.cancelled then
    raise exception 'plan_cancelled' using hint = 'This plan was called off.';
  end if;
  if plan.starts_at < now() - interval '30 minutes' then
    raise exception 'plan_over' using hint = 'This session already happened.';
  end if;
  if plan.is_creator then
    raise exception 'plan_own' using hint = 'Cancel the plan instead.';
  end if;

  new.updated_at := now();
  return new;
end $$;

revoke execute on function public.guard_planned_session_rsvp() from public, anon;

drop trigger if exists planned_session_rsvps_guard on public.planned_session_rsvps;
create trigger planned_session_rsvps_guard
  before insert or update on public.planned_session_rsvps
  for each row execute function public.guard_planned_session_rsvp();

-- Whoever makes the plan is going, and is counted.
create or replace function public.planned_session_creator_rsvp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into planned_session_rsvps (plan_id, user_id, status, show_name)
  values (new.id, new.created_by, 'going', new.show_name)
  on conflict (plan_id, user_id) do nothing;
  return null;
end $$;

revoke execute on function public.planned_session_creator_rsvp() from public, anon, authenticated;

drop trigger if exists planned_sessions_creator_rsvp on public.planned_sessions;
create trigger planned_sessions_creator_rsvp
  after insert on public.planned_sessions
  for each row execute function public.planned_session_creator_rsvp();


-- ============================================================ upcoming_plans()
-- What everyone else sees: counts, plus names only of people who opted in.
-- Signed-in only. Plans stay listed until 30 minutes after they start.
create or replace function public.upcoming_plans(p_spot_id text default null)
returns table (
  id uuid,
  spot_id text,
  spot_name text,
  spot_area text,
  starts_at timestamptz,
  note text,
  creator_name text,
  is_mine boolean,
  my_status text,
  going_count integer,
  going_names text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.spot_id,
    sp.name,
    sp.area,
    p.starts_at,
    p.note,
    case when p.show_name then cp.name end,
    p.created_by = auth.uid(),
    mine.status,
    (select count(*)::int from planned_session_rsvps r
      where r.plan_id = p.id and r.status = 'going'),
    coalesce((
      select array_agg(rp.name order by r.created_at)
        from planned_session_rsvps r
        join profiles rp on rp.id = r.user_id
       where r.plan_id = p.id
         and r.status = 'going'
         and r.show_name
         and rp.name is not null
         and not exists (
           select 1 from user_blocks b
            where (b.blocker_id = auth.uid() and b.blocked_id = r.user_id)
               or (b.blocker_id = r.user_id and b.blocked_id = auth.uid())
         )
    ), '{}')
  from planned_sessions p
  join spots sp on sp.id = p.spot_id and sp.status = 'approved'
  join profiles cp on cp.id = p.created_by
  left join planned_session_rsvps mine
    on mine.plan_id = p.id and mine.user_id = auth.uid()
  where auth.uid() is not null
    and p.cancelled_at is null
    and p.starts_at >= now() - interval '30 minutes'
    and (p_spot_id is null or p.spot_id = p_spot_id)
    and not exists (
      select 1 from user_blocks b
       where (b.blocker_id = auth.uid() and b.blocked_id = p.created_by)
          or (b.blocker_id = p.created_by and b.blocked_id = auth.uid())
    )
  order by p.starts_at
  limit 50;
$$;

revoke all on function public.upcoming_plans(text) from public, anon;
grant execute on function public.upcoming_plans(text) to authenticated;


-- ======================================================== notification_prefs
create table if not exists public.notification_prefs (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  email_reminders boolean not null default true,
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  updated_at timestamptz not null default now()
);

alter table public.notification_prefs enable row level security;

drop policy if exists "Users read own prefs" on public.notification_prefs;
create policy "Users read own prefs"
  on public.notification_prefs for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users add own prefs" on public.notification_prefs;
create policy "Users add own prefs"
  on public.notification_prefs for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users change own prefs" on public.notification_prefs;
create policy "Users change own prefs"
  on public.notification_prefs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notification_prefs from anon, authenticated;
-- The token stays server-side: the app never needs to read it.
grant select (user_id, email_reminders, updated_at) on public.notification_prefs to authenticated;
grant insert (user_id, email_reminders, updated_at) on public.notification_prefs to authenticated;
-- user_id is listed for the app's upsert; RLS keeps it pinned to auth.uid().
grant update (user_id, email_reminders, updated_at) on public.notification_prefs to authenticated;
grant all on public.notification_prefs to service_role;

-- The unsubscribe link in every email. The token is the only key needed,
-- so it works from any mail app without signing in.
create or replace function public.unsubscribe_email_reminders(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update notification_prefs
     set email_reminders = false, updated_at = now()
   where unsubscribe_token = p_token;
  return found;
end $$;

revoke all on function public.unsubscribe_email_reminders(uuid) from public;
grant execute on function public.unsubscribe_email_reminders(uuid) to anon, authenticated;


-- ================================================ planned_session_reminders
create table if not exists public.planned_session_reminders (
  plan_id uuid not null references public.planned_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (plan_id, user_id, kind),
  constraint planned_session_reminders_kind check (kind in ('before', 'start'))
);

alter table public.planned_session_reminders enable row level security;
-- No policies: only the reminder job (service role) touches this table.
revoke all on public.planned_session_reminders from anon, authenticated;
grant all on public.planned_session_reminders to service_role;

-- Called by the reminder job every 15 minutes. Marks each reminder as sent
-- BEFORE it goes out (the primary key makes a second claim impossible), and
-- returns what to send. A failed send is released so the next run retries.
--   'before': from 2 hours to 20 minutes before the start
--   'start' : from 10 minutes before to 30 minutes after the start
create or replace function public.claim_plan_reminders()
returns table (
  plan_id uuid,
  user_id uuid,
  kind text,
  email text,
  unsubscribe_token uuid,
  spot_id text,
  spot_name text,
  spot_area text,
  starts_at timestamptz,
  going_count integer
)
language plpgsql
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
begin
  -- Everyone due a reminder gets a prefs row (on by default) so their email
  -- can carry an unsubscribe token.
  insert into notification_prefs (user_id)
  select distinct r.user_id
    from planned_session_rsvps r
    join planned_sessions p on p.id = r.plan_id
   where r.status = 'going'
     and p.cancelled_at is null
     and p.starts_at between now() - interval '30 minutes' and now() + interval '2 hours'
  on conflict (user_id) do nothing;

  return query
  with due as (
    select p.id as plan_id, r.user_id, k.kind
      from planned_sessions p
      join spots sp on sp.id = p.spot_id and sp.status = 'approved'
      join planned_session_rsvps r on r.plan_id = p.id and r.status = 'going'
      join notification_prefs np on np.user_id = r.user_id and np.email_reminders
      join auth.users u on u.id = r.user_id
                       and u.email is not null
                       and u.email_confirmed_at is not null
      cross join lateral (
        select 'before'::text as kind
         where now() >= p.starts_at - interval '2 hours'
           and now() <  p.starts_at - interval '20 minutes'
        union all
        select 'start'::text
         where now() >= p.starts_at - interval '10 minutes'
           and now() <  p.starts_at + interval '30 minutes'
      ) k
     where p.cancelled_at is null
  ),
  claimed as (
    insert into planned_session_reminders as psr (plan_id, user_id, kind)
    select d.plan_id, d.user_id, d.kind from due d
    on conflict do nothing
    returning psr.plan_id, psr.user_id, psr.kind
  )
  select c.plan_id, c.user_id, c.kind,
         u.email::text, np.unsubscribe_token,
         p.spot_id, sp.name, sp.area, p.starts_at,
         (select count(*)::int from planned_session_rsvps g
           where g.plan_id = c.plan_id and g.status = 'going')
    from claimed c
    join planned_sessions p on p.id = c.plan_id
    join spots sp on sp.id = p.spot_id
    join notification_prefs np on np.user_id = c.user_id
    join auth.users u on u.id = c.user_id;
end $$;

revoke all on function public.claim_plan_reminders() from public, anon, authenticated;
grant execute on function public.claim_plan_reminders() to service_role;


-- ================================================================== checks
-- As a signed-in user (from the app), these should work:
--   select * from upcoming_plans();            -- counts, no user ids
-- Signed out, this should fail with "permission denied":
--   set local role anon; select * from upcoming_plans(); reset role;
