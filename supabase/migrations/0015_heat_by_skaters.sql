-- Sesh-V2 Migration 0015: heat should mean skaters, not sessions.
--
-- spot_stats counted rows in `sessions`, so one person starting and ending
-- ten sessions in an afternoon made a spot look exactly as busy as ten
-- different skaters turning up. The heatmap is meant to answer "do people
-- actually skate here", so it now counts distinct skater-days: one skater at
-- one spot on one day counts once, however many times they start a session.
--
-- Sessions hidden by ghost mode are left out. Someone who has asked not to
-- appear in live counts should not be shaping the heatmap either.

create or replace function spot_stats(p_spot_id text)
returns jsonb language sql stable as $$
  with visits as (
    select distinct
      user_id,
      (started_at at time zone 'Africa/Lagos')::date as visit_day,
      extract(hour from started_at at time zone 'Africa/Lagos')::int as visit_hour,
      extract(dow  from started_at at time zone 'Africa/Lagos')::int as visit_dow,
      started_at
    from sessions
    where spot_id = p_spot_id
      and coalesce(hidden, false) = false
  ),
  -- One row per skater per day per time band, so repeat sessions in a single
  -- session-sitting collapse into one.
  banded as (
    select distinct
      user_id,
      visit_day,
      visit_dow,
      case
        when visit_hour between 6 and 11  then 'morning'
        when visit_hour between 12 and 16 then 'afternoon'
        when visit_hour between 17 and 21 then 'evening'
        else 'night'
      end as band
    from visits
    where started_at >= now() - interval '90 days'
  )
  select jsonb_build_object(
    'weeklyVisits', coalesce(weekly.visits, 0),
    'lastActive', last.activity,
    'busyByTime', coalesce(bt.times, '{"morning":0,"afternoon":0,"evening":0,"night":0}'::jsonb),
    'busyByDay', coalesce(bd.days, '[0,0,0,0,0,0,0]'::jsonb)
  )
  from (
    select count(*)::int as visits
    from (
      select distinct user_id, visit_day
      from visits
      where started_at >= now() - interval '7 days'
    ) w
  ) weekly
  cross join lateral (
    select max(ended_at) as activity
    from sessions
    where spot_id = p_spot_id
      and coalesce(hidden, false) = false
  ) last
  cross join lateral (
    select jsonb_build_object(
      'morning',   count(*) filter (where band = 'morning')::int,
      'afternoon', count(*) filter (where band = 'afternoon')::int,
      'evening',   count(*) filter (where band = 'evening')::int,
      'night',     count(*) filter (where band = 'night')::int
    ) as times
    from banded
  ) bt
  cross join lateral (
    -- Every day of the week, in order. The old version aggregated only the
    -- days that had visits, so a spot skated on Tuesday and Friday returned a
    -- two-element array and the chart read those as Sunday and Monday.
    select jsonb_agg(day_visits order by dow) as days
    from (
      select
        dow,
        (
          select count(distinct (b.user_id, b.visit_day))::int
          from banded b
          where b.visit_dow = dow
        ) as day_visits
      from generate_series(0, 6) as dow
    ) d
  ) bd;
$$;

grant execute on function spot_stats(text) to authenticated, anon;
