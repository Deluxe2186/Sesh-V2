-- Sesh-V2 Migration 0028: end sessions when skaters have left the spot.
--
-- Most people never tap Leave, so sessions stayed open for good. The app now
-- checks, while it is open, whether you are still at the spot:
--
--   * mark_at_spot()      remembers the last time you were confirmed there.
--   * end_left_session()  ends your session at that time, not at the moment
--                         you reopened Sesh at home.
--   * cleanup_expired_sessions() now runs every 15 minutes and closes
--     whatever is still open after 4 hours, the same way.
--
-- Only the time is stored, never your position. Safe to run before or after
-- the app update: until it has run, the app ends sessions at the current time.

alter table public.sessions add column if not exists last_seen_at timestamptz;


-- ============================================================ time guard
-- Same as 0020, plus: only the functions below may set last_seen_at, and a
-- session cannot be given an end time in the future.
create or replace function public.guard_session_times()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new; -- dashboard, seed scripts, cleanup jobs, the functions below
  end if;

  if tg_op = 'INSERT' then
    new.started_at := now();
    new.ended_at := null;
    new.last_seen_at := null;
  else
    if new.user_id is distinct from old.user_id
       or new.spot_id is distinct from old.spot_id
       or new.started_at is distinct from old.started_at then
      raise exception 'A session''s skater, spot and start time cannot be changed';
    end if;
    if old.ended_at is not null and new.ended_at is distinct from old.ended_at then
      raise exception 'An ended session cannot be reopened';
    end if;
    if old.ended_at is null and new.ended_at is not null
       and (new.ended_at < new.started_at or new.ended_at > now()) then
      new.ended_at := now();
    end if;
    new.last_seen_at := old.last_seen_at;
  end if;
  return new;
end $$;

revoke execute on function public.guard_session_times() from public, anon, authenticated;


-- ========================================================= mark_at_spot()
create or replace function public.mark_at_spot(p_spot_id text)
returns void
language sql
security definer
set search_path = public
as $$
  update sessions
     set last_seen_at = now()
   where user_id = auth.uid()
     and spot_id = p_spot_id
     and ended_at is null
     and started_at >= now() - interval '4 hours';
$$;

revoke all on function public.mark_at_spot(text) from public, anon;
grant execute on function public.mark_at_spot(text) to authenticated;


-- ===================================================== end_left_session()
create or replace function public.end_left_session(p_spot_id text)
returns void
language sql
security definer
set search_path = public
as $$
  update sessions
     set ended_at = greatest(started_at, coalesce(last_seen_at, started_at))
   where user_id = auth.uid()
     and spot_id = p_spot_id
     and ended_at is null;
$$;

revoke all on function public.end_left_session(text) from public, anon;
grant execute on function public.end_left_session(text) to authenticated;


-- ============================================================ live updates
-- Each change to a session tells every open app to reload. Being confirmed at
-- a spot changes nothing anyone else can see, so it must not do that.
drop trigger if exists sessions_notify_changed on public.sessions;
create trigger sessions_notify_changed
  after insert or delete
     or update of ended_at, hidden, member_name, member_stance, member_level
  on public.sessions
  for each statement execute function public.notify_sessions_changed();


-- ========================================================== 4 hour cutoff
create or replace function public.cleanup_expired_sessions()
returns integer
language plpgsql
set search_path = public
as $$
declare
  affected integer;
begin
  if not exists (
    select 1 from sessions
     where ended_at is null and started_at < now() - interval '4 hours'
  ) then
    return 0; -- nothing to do, so do not make every open app reload
  end if;

  update sessions
     set ended_at = greatest(started_at, coalesce(last_seen_at, started_at))
   where ended_at is null
     and started_at < now() - interval '4 hours';

  get diagnostics affected = row_count;
  return affected;
end $$;

revoke all on function public.cleanup_expired_sessions() from public, anon, authenticated;

create extension if not exists pg_cron;

-- Scheduling under the same name replaces the old job, so this can run twice.
select cron.schedule(
  'cleanup-expired-sessions',
  '*/15 * * * *',
  'select public.cleanup_expired_sessions();'
);


-- ================================================================== check
-- The job should be listed, and after 15 minutes nothing old is still open:
--   select jobname, schedule, active from cron.job;
--   select count(*) from sessions
--    where ended_at is null and started_at < now() - interval '4 hours 15 minutes';
