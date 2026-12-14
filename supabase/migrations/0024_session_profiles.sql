-- Sesh-V2 Migration 0024: see the profile of someone you're skating with.
--
-- Tapping a name in a spot's "Who's here" list opens that skater's profile.
-- The basic profile row (name, handle, stance, level, obstacles) was already
-- readable, but their counters come from the sessions table, which since 0021
-- only shows each person their own rows. This function hands back the profile
-- plus those counters, and only when it is fair to:
--
--   * the viewer is signed in,
--   * neither of them has blocked the other, and
--   * the skater is in a live session right now AND chose to show their name
--     (anonymous joins stay anonymous), or it is the viewer's own profile.
--
-- Anything else returns no rows. Safe to run before or after the app update:
-- the app falls back to the plain profile row while this is missing.

create or replace function public.session_profile(target uuid)
returns table (
  id uuid,
  name text,
  handle text,
  stance text,
  level text,
  preferred_obstacles text[],
  member_number integer,
  joined_at timestamptz,
  session_hours integer,
  spots_visited integer,
  spots_added integer,
  sessions_joined integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.name,
    p.handle,
    p.stance,
    p.level,
    coalesce(p.preferred_obstacles, '{}'),
    p.member_number,
    p.created_at,
    coalesce((
      select round(extract(epoch from sum(s.ended_at - s.started_at)) / 3600)::int
      from sessions s
      where s.user_id = p.id
        and s.ended_at is not null
        and s.ended_at > s.started_at
    ), 0),
    (select count(distinct s.spot_id)::int from sessions s where s.user_id = p.id),
    (select count(*)::int from spots sp where sp.created_by = p.id and sp.status = 'approved'),
    (select count(*)::int from sessions s where s.user_id = p.id)
  from profiles p
  where p.id = target
    and auth.uid() is not null
    and not exists (
      select 1 from user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
    and (
      p.id = auth.uid()
      or exists (
        select 1
        from sessions s
        join spots sp on sp.id = s.spot_id and sp.status = 'approved'
        where s.user_id = p.id
          and s.member_name is not null
          and s.ended_at is null
          and not coalesce(s.hidden, false)
          and s.started_at >= now() - interval '4 hours'
      )
    );
$$;

revoke all on function public.session_profile(uuid) from public;
grant execute on function public.session_profile(uuid) to authenticated;


-- ================================================================== check
-- As a signed-in user, for someone skating with their name showing:
--   select * from session_profile('<their user id>');
