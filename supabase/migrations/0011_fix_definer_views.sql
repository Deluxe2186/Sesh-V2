-- Sesh-V2 Migration 0011: fix the two SECURITY DEFINER views Supabase flagged.
--
-- A Postgres view runs with its creator's permissions unless security_invoker
-- is on, so a view can hand out rows the querying user's RLS policies would
-- otherwise hide.

-- ------------------------------------------------- user_spot_submissions
-- Despite the name this view filters by nothing: no created_by, no status.
-- With select granted to `authenticated` and definer semantics, any signed-in
-- user could read EVERY spot, including other people's pending and rejected
-- submissions with their exact coordinates and media paths. Nothing in the app
-- queries it, and its public_url column was broken anyway (it reads a
-- current_setting that is never set). Drop it rather than patch it.

drop view if exists user_spot_submissions;

-- ------------------------------------------------------ spot_live_counts
-- This one is used, by both the server and the client, and it is sound: its
-- WHERE clause already matches the sessions RLS policy exactly (not ended,
-- not hidden, within four hours, approved spot). Switching to invoker
-- semantics returns the same counts for anon and authenticated, while making
-- the view obey the caller's policies rather than the creator's.

alter view spot_live_counts set (security_invoker = on);

-- --------------------------------------------------- trigger functions
-- supabase/fix_authenticated_grants.sql handed `execute` on three trigger
-- functions to authenticated. handle_new_user() is SECURITY DEFINER, so it
-- should never be callable directly; the other two are triggers too. Calling
-- a trigger function outside a trigger errors, so this is tidying rather than
-- an open door, but the grants have no reason to exist.

revoke execute on function public.handle_new_user() from authenticated, anon;
revoke execute on function public.set_updated_at() from authenticated, anon;

do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'prevent_client_approval'
  ) then
    execute 'revoke execute on function public.prevent_client_approval() from authenticated, anon';
  end if;
end $$;

-- Anonymous visitors have no reason to end other people's sessions. RLS means
-- the update already affects no rows for them, but the grant is still wrong.
revoke execute on function public.cleanup_expired_sessions() from anon;
