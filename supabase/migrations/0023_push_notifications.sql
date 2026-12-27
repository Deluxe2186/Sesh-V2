-- Sesh-V2 Migration 0023: follow spots and get a push when a session starts.
--
-- Run this BEFORE deploying the app update that adds "Follow". It only adds
-- new tables, functions and a trigger that can never block a session from
-- saving, so the current live app keeps working before and after it. Paste
-- the whole file into the Supabase SQL Editor. Safe to re-run.
--
-- Then, once the app update is live, store two secrets in Vault so the
-- database can tell Netlify when a session starts (see the end of the file).
-- Until those exist the trigger quietly does nothing.
--
--   * spot_follows: spots a skater follows. Own rows only.
--   * push_subscriptions: one row per phone/browser that allowed
--     notifications. Own rows only; saved through save_push_subscription().
--   * notification_prefs.push_live_sessions: the settings switch.
--   * push_notification_log: at most one push per spot per follower per
--     3 hours. Server only.
--   * When a session row is inserted, the database calls the Netlify
--     function live-session-push with the session id and nothing else. The
--     function asks claim_live_session_push() who to notify. Pushes never
--     carry the skater's name and never go to the person who started it.


-- ============================================================= spot_follows
create table if not exists public.spot_follows (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  spot_id text not null references public.spots(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);

create index if not exists idx_spot_follows_spot on public.spot_follows (spot_id);

alter table public.spot_follows enable row level security;

drop policy if exists "Users read own follows" on public.spot_follows;
create policy "Users read own follows"
  on public.spot_follows for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users follow approved spots" on public.spot_follows;
create policy "Users follow approved spots"
  on public.spot_follows for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.spots s where s.id = spot_id and s.status = 'approved')
  );

drop policy if exists "Users unfollow" on public.spot_follows;
create policy "Users unfollow"
  on public.spot_follows for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.spot_follows from anon, authenticated;
grant select, delete on public.spot_follows to authenticated;
grant insert (spot_id) on public.spot_follows to authenticated;
grant all on public.spot_follows to service_role;

create or replace function public.guard_spot_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from spot_follows where user_id = new.user_id) >= 100 then
    raise exception 'follow_limit' using hint = 'You can follow up to 100 spots.';
  end if;
  return new;
end $$;

revoke execute on function public.guard_spot_follow() from public, anon, authenticated;

drop trigger if exists spot_follows_guard on public.spot_follows;
create trigger spot_follows_guard
  before insert on public.spot_follows
  for each row execute function public.guard_spot_follow();


-- ======================================================= push_subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_success_at timestamptz,
  constraint push_subscriptions_endpoint_https check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  constraint push_subscriptions_p256dh_length check (char_length(p256dh) between 20 and 200),
  constraint push_subscriptions_auth_length check (char_length(auth) between 8 and 100),
  constraint push_subscriptions_user_agent_length check (user_agent is null or char_length(user_agent) <= 300)
);

create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Users read own push subscriptions" on public.push_subscriptions;
create policy "Users read own push subscriptions"
  on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users remove own push subscriptions" on public.push_subscriptions;
create policy "Users remove own push subscriptions"
  on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.push_subscriptions from anon, authenticated;
-- The keys stay server-side: the app only needs to know a device exists.
grant select (id, user_id, endpoint, created_at) on public.push_subscriptions to authenticated;
grant delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- Saves this browser's subscription for the signed-in user. A browser has one
-- endpoint; if someone else was signed in on it before, it moves to you, so
-- their notifications stop arriving on a phone that is now yours.
create or replace function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  delete from push_subscriptions where endpoint = p_endpoint and user_id <> me;

  insert into push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (me, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent;

  -- Keep the 10 newest devices per person.
  delete from push_subscriptions
   where user_id = me
     and id not in (
       select id from push_subscriptions where user_id = me
        order by created_at desc limit 10
     );
end $$;

revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;


-- ======================================================= notification_prefs
alter table public.notification_prefs
  add column if not exists push_live_sessions boolean not null default true;

grant insert (push_live_sessions) on public.notification_prefs to authenticated;
grant update (push_live_sessions) on public.notification_prefs to authenticated;
grant select (push_live_sessions) on public.notification_prefs to authenticated;


-- ==================================================== push_notification_log
create table if not exists public.push_notification_log (
  user_id uuid not null references public.profiles(id) on delete cascade,
  spot_id text not null references public.spots(id) on delete cascade,
  last_sent_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);

alter table public.push_notification_log enable row level security;
-- No policies: only the push function (service role) touches it.
revoke all on public.push_notification_log from anon, authenticated;
grant all on public.push_notification_log to service_role;


-- ================================================ claim_live_session_push()
-- Who to notify about this session, as claimed rows: the 3-hour limit is
-- recorded here, before anything is sent, so two calls can't double-send.
-- Skips the skater who started it, anyone either of them blocked, anyone
-- already skating at that spot, and anyone with the switch off or no device.
create or replace function public.claim_live_session_push(p_session_id uuid)
returns table (
  user_id uuid,
  spot_id text,
  spot_name text,
  live_count integer,
  subscription_id uuid,
  endpoint text,
  p256dh text,
  auth text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  s record;
  n integer;
begin
  select ss.id, ss.spot_id, ss.user_id, sp.name
    into s
    from sessions ss
    join spots sp on sp.id = ss.spot_id and sp.status = 'approved'
   where ss.id = p_session_id
     and ss.ended_at is null
     and not coalesce(ss.hidden, false)
     and ss.started_at >= now() - interval '15 minutes';
  if not found then
    return;
  end if;

  select count(distinct x.user_id)::int into n
    from sessions x
   where x.spot_id = s.spot_id
     and x.ended_at is null
     and not coalesce(x.hidden, false)
     and x.started_at >= now() - interval '4 hours';

  return query
  with eligible as (
    select f.user_id
      from spot_follows f
      left join notification_prefs np on np.user_id = f.user_id
     where f.spot_id = s.spot_id
       and f.user_id <> s.user_id
       and coalesce(np.push_live_sessions, true)
       and exists (select 1 from push_subscriptions ps where ps.user_id = f.user_id)
       and not exists (
         select 1 from user_blocks b
          where (b.blocker_id = f.user_id and b.blocked_id = s.user_id)
             or (b.blocker_id = s.user_id and b.blocked_id = f.user_id)
       )
       and not exists (
         select 1 from sessions mine
          where mine.user_id = f.user_id
            and mine.spot_id = s.spot_id
            and mine.ended_at is null
            and mine.started_at >= now() - interval '4 hours'
       )
  ),
  claimed as (
    insert into push_notification_log as l (user_id, spot_id, last_sent_at)
    select e.user_id, s.spot_id, now() from eligible e
    on conflict (user_id, spot_id) do update
      set last_sent_at = excluded.last_sent_at
      where l.last_sent_at < now() - interval '3 hours'
    returning l.user_id
  )
  select c.user_id, s.spot_id, s.name, n, ps.id, ps.endpoint, ps.p256dh, ps.auth
    from claimed c
    join push_subscriptions ps on ps.user_id = c.user_id;
end $$;

revoke all on function public.claim_live_session_push(uuid) from public, anon, authenticated;
grant execute on function public.claim_live_session_push(uuid) to service_role;


-- ========================================== tell Netlify a session started
create extension if not exists pg_net with schema extensions;

create or replace function public.notify_live_session_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hook_url text;
  hook_secret text;
begin
  if coalesce(new.hidden, false) or new.ended_at is not null then
    return null;
  end if;

  -- Never let a notification problem stop a session from saving.
  begin
    select decrypted_secret into hook_url
      from vault.decrypted_secrets where name = 'push_webhook_url' limit 1;
    select decrypted_secret into hook_secret
      from vault.decrypted_secrets where name = 'push_webhook_secret' limit 1;
    if hook_url is null or hook_secret is null then
      return null;
    end if;

    perform net.http_post(
      url := hook_url,
      body := jsonb_build_object('session_id', new.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-sesh-webhook-secret', hook_secret
      ),
      timeout_milliseconds := 5000
    );
  exception when others then
    null;
  end;
  return null;
end $$;

revoke execute on function public.notify_live_session_push() from public, anon, authenticated;

drop trigger if exists sessions_live_push on public.sessions;
create trigger sessions_live_push
  after insert on public.sessions
  for each row execute function public.notify_live_session_push();


-- ================================================================ setup
-- After the app update is live on Netlify, run these two lines once, with
-- your site address and the same random secret you put in Netlify as
-- PUSH_WEBHOOK_SECRET:
--
--   select vault.create_secret('https://YOUR-SITE.netlify.app/.netlify/functions/live-session-push', 'push_webhook_url');
--   select vault.create_secret('PASTE-THE-SAME-SECRET-AS-NETLIFY', 'push_webhook_secret');
--
-- To change one later: select vault.update_secret(
--   (select id from vault.secrets where name = 'push_webhook_secret'), 'NEW-VALUE');
