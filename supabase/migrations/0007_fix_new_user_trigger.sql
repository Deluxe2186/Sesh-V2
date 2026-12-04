-- Sesh-V2 Supabase Migration 0007: make new-user profile creation robust
-- Fixes "Database error saving new user" at sign-up.
-- Safe to run more than once. Paste the whole file into the Supabase SQL Editor.

-- 1. Columns and sequence that later migrations expect, in case one was skipped
alter table public.profiles add column if not exists onboarding_completed boolean default false;
alter table public.profiles add column if not exists member_number integer;

do $$
begin
  if not exists (select 1 from pg_class where relname = 'profile_member_seq' and relkind = 'S') then
    create sequence profile_member_seq;
    perform setval('profile_member_seq', coalesce((select max(member_number) from public.profiles), 0) + 1, false);
  end if;
end $$;

-- 2. Rewrite the sign-up trigger so it cannot fail on ordinary input.
--    The old version broke when the username was taken, was the wrong length
--    or held characters the check constraint rejects, and it read the
--    share-location flag under a key the app never sends.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text;
  base_handle text;
  final_handle text;
  suffix int := 0;
  share bool;
begin
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Skater'
  );

  -- Keep only the characters the handle check constraint allows
  base_handle := lower(coalesce(
    nullif(trim(new.raw_user_meta_data->>'handle'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'skater'
  ));
  base_handle := regexp_replace(base_handle, '[^a-z0-9_]', '', 'g');
  if length(base_handle) < 3 then
    base_handle := base_handle || 'skater';
  end if;
  base_handle := left(base_handle, 30);

  -- Add a number if that username is already in use
  final_handle := base_handle;
  while exists (select 1 from public.profiles where handle = final_handle) loop
    suffix := suffix + 1;
    final_handle := left(base_handle, 30 - length(suffix::text)) || suffix::text;
  end loop;

  -- The app sends shareLocation; older SQL looked for share_location
  share := coalesce(
    (new.raw_user_meta_data->>'shareLocation')::bool,
    (new.raw_user_meta_data->>'share_location')::bool,
    false
  );

  insert into public.profiles (id, name, handle, share_location)
  values (new.id, display_name, final_handle, share);

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Check the result. All three columns should be filled in.
select
  (select count(*) from pg_trigger
     where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created') as signup_trigger_installed,
  (select count(*) from public.profiles) as existing_profiles,
  (select string_agg(column_name, ', ' order by column_name) from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles') as profile_columns;
