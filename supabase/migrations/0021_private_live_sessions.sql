-- Sesh-V2 Migration 0021: keep live sessions private.
--
-- !! RUN THIS ONLY AFTER the app update that calls live_sessions() is live
-- !! on Netlify. The old app reads the sessions table directly and would show
-- !! empty spots once this runs. (The new app works before and after it.)
--
-- Before: anyone, even signed out, could read every live session with its
-- user_id. That turned "join anonymously" into "join with your profile
-- attached", and a person you blocked could still watch where you skate,
-- because blocking only filtered your own screen.
--
-- After:
--   * The sessions table shows each person only their own rows.
--   * Everyone else gets live sessions through live_sessions(), which
--       - hides user_id for anonymous joins and from signed-out visitors,
--       - drops sessions between people where either one blocked the other.
--   * Counts and heatmap stats, which hold no names, still see every session.
--   * Live updates come from a tiny "something changed" broadcast instead of
--     the raw rows.


-- ============================================================ live_sessions()
create or replace function public.live_sessions()
returns table (
  id uuid,
  spot_id text,
  user_id uuid,
  started_at timestamptz,
  member_name text,
  member_stance text,
  member_level text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.id,
    s.spot_id,
    -- Your own row, or someone who chose to show their name to signed-in
    -- skaters (needed so you can block or report them). Nobody else.
    case
      when auth.uid() is not null
       and (s.user_id = auth.uid() or s.member_name is not null)
      then s.user_id
    end,
    s.started_at,
    s.member_name,
    s.member_stance,
    s.member_level
  from sessions s
  join spots sp on sp.id = s.spot_id and sp.status = 'approved'
  where s.ended_at is null
    and not coalesce(s.hidden, false)
    and s.started_at >= now() - interval '4 hours'
    and not exists (
      select 1 from user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = s.user_id)
         or (b.blocker_id = s.user_id and b.blocked_id = auth.uid())
    );
$$;

revoke all on function public.live_sessions() from public;
grant execute on function public.live_sessions() to anon, authenticated;


-- ======================================================== sessions table RLS
drop policy if exists "Anyone can read live sessions for approved spots" on public.sessions;
-- "Users can read own sessions (including hidden/ended)" from 0003 stays.

revoke select on public.sessions from anon;


-- ================================================== counts and heatmap stats
-- Both only return numbers, so they may count everyone's sessions. They now
-- run with the owner's rights, because the caller can only see their own rows.

alter view public.spot_live_counts set (security_invoker = off);

alter function public.spot_stats(text) security definer;
alter function public.spot_stats(text) set search_path = public;


-- ============================================================ live updates
-- Realtime only delivers rows the receiver may read, so other people's
-- changes no longer arrive as table events. Instead each change sends an
-- empty "changed" message on the public sessions-live channel, and the app
-- reloads through live_sessions(). The message carries no data at all.
-- If Realtime broadcast is not available, sessions still save; the app also
-- refreshes every 15 seconds.

create or replace function public.notify_sessions_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'sessions-live', false);
  exception when others then
    null;
  end;
  return null;
end $$;

revoke execute on function public.notify_sessions_changed() from public, anon, authenticated;

drop trigger if exists sessions_notify_changed on public.sessions;
create trigger sessions_notify_changed
  after insert or update or delete on public.sessions
  for each statement execute function public.notify_sessions_changed();


-- ================================================================== check
-- Signed in as nobody, this should return rows with user_id all null:
--   set local role anon; select * from live_sessions(); reset role;
