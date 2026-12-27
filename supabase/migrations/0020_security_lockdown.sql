-- Sesh-V2 Migration 0020: security lockdown (from the December 2026 audit).
--
-- Database only. Needs no app deploy: the live app keeps working before and
-- after. Paste the whole file into the Supabase SQL Editor. Safe to re-run.
--
--   1. Nobody can make themselves an admin (or change their member number).
--   2. Nobody can see who sent a security report.
--   3. Spot owners can't add photos to a spot after it is approved.
--   4. Strangers can't list everyone's uploaded files, and SVGs are refused.
--   5. Sessions can't be backdated or moved to another spot after the fact.
--   6. New tables are no longer readable and writable by everyone by default.


-- =============================================================== 1. profiles
-- 0012 granted UPDATE on the whole profiles table, and the RLS policy only
-- checks that the row is yours. is_admin lives on that row, so any signed-in
-- user could run update profiles set is_admin = true on themselves.
-- Grant only the columns the app really edits.

revoke insert, update on public.profiles from authenticated, anon;

grant update (name, handle, stance, level, preferred_obstacles, share_location, onboarding_completed)
  on public.profiles to authenticated;

-- ensureProfile() in src/lib/sessions.tsx inserts these when the sign-up
-- trigger did not create the row.
grant insert (id, name, handle, share_location, onboarding_completed)
  on public.profiles to authenticated;

-- A second lock in case an old grants script is ever re-run: the app's roles
-- can never set is_admin or member_number, whatever the grants say. Making
-- someone an admin is done from the SQL Editor, which runs as postgres.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if coalesce(new.is_admin, false) then
        raise exception 'is_admin cannot be set from the app';
      end if;
      new.member_number := null; -- the numbering trigger fills it in
    else
      if new.is_admin is distinct from old.is_admin then
        raise exception 'is_admin cannot be changed from the app';
      end if;
      if new.member_number is distinct from old.member_number then
        raise exception 'member_number cannot be changed from the app';
      end if;
    end if;
  end if;
  return new;
end $$;

revoke execute on function public.protect_profile_privileged_columns() from public, anon, authenticated;

-- Named to sort before profiles_assign_member_number, so the number is still
-- assigned after this clears it.
drop trigger if exists profiles_00_protect_privileged on public.profiles;
create trigger profiles_00_protect_privileged
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();


-- ======================================================= 2. security_reports
-- Reports are shown on spot pages, but each row carried user_id, so anyone
-- could see exactly who reported security where and when. The app never reads
-- user_id from this table except to check your own recent report, and the
-- unique index from 0004 already enforces one report per hour.

revoke select on public.security_reports from anon, authenticated;
grant select (id, spot_id, type, created_at, created_hour)
  on public.security_reports to anon, authenticated;


-- ============================================================== 3. spot_media
-- The owner policy from 0001 allowed adding media to your own spot at any
-- time, so a photo could be added to an approved spot with no review. Owners
-- may now only attach files while the spot is pending, and only files from
-- their own folder. Admins keep their own policy from 0008.

drop policy if exists "Users can insert media for own spots" on public.spot_media;
create policy "Users can insert media for own spots"
  on public.spot_media for insert
  with check (
    split_part(path, '/', 1) = auth.uid()::text
    and path not like '%..%'
    and exists (
      select 1 from public.spots
      where spots.id = spot_media.spot_id
        and spots.created_by = auth.uid()
        and spots.status = 'pending_review'
    )
  );


-- ========================================================= 4. storage files
-- The bucket is public, so files open by their URL without any policy. The
-- "Public read access" policy only added the power to LIST the bucket, which
-- showed every user's folder, including pending and rejected submissions.
-- Keep listing to your own files (and admins, who remove other people's).

drop policy if exists "Public read access for spot media" on storage.objects;
drop policy if exists "Owners and admins can list spot media" on storage.objects;
create policy "Owners and admins can list spot media"
  on storage.objects for select
  using (
    bucket_id = 'spot-media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_sesh_admin()
    )
  );

-- image/* allowed SVG, which can carry scripts. List the real formats instead.
-- The app turns photos into JPEG before upload; the rest cover admin uploads
-- and phone videos.
update storage.buckets
   set allowed_mime_types = array[
     'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
     'image/heic', 'image/heif',
     'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp', 'video/3gpp2',
     'video/x-m4v', 'video/x-matroska'
   ]
 where id = 'spot-media';


-- ================================================================ 5. sessions
-- Users could insert sessions with any start time, or later change one's
-- spot or start time, which fakes the heatmap. The server now stamps the
-- start time and keeps it fixed.

create or replace function public.guard_session_times()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new; -- dashboard, seed scripts, cleanup jobs
  end if;

  if tg_op = 'INSERT' then
    new.started_at := now();
    new.ended_at := null;
  else
    if new.user_id is distinct from old.user_id
       or new.spot_id is distinct from old.spot_id
       or new.started_at is distinct from old.started_at then
      raise exception 'A session''s skater, spot and start time cannot be changed';
    end if;
    if old.ended_at is not null and new.ended_at is distinct from old.ended_at then
      raise exception 'An ended session cannot be reopened';
    end if;
    if new.ended_at is not null and new.ended_at < new.started_at then
      new.ended_at := now();
    end if;
  end if;
  return new;
end $$;

revoke execute on function public.guard_session_times() from public, anon, authenticated;

drop trigger if exists sessions_guard_times on public.sessions;
create trigger sessions_guard_times
  before insert or update on public.sessions
  for each row execute function public.guard_session_times();


-- ========================================================= 6. default grants
-- 0012 made every FUTURE table fully readable and writable by every signed-in
-- user. A new table that forgot "enable row level security" would have been
-- open to everyone. New tables now need their grants written out, like 0014.

alter default privileges in schema public
  revoke select, insert, update, delete on tables from authenticated;
alter default privileges in schema public
  revoke select on tables from anon;


-- ================================================================== check
-- Should list only you. If anyone else shows up, they used the old hole:
--   update profiles set is_admin = false where handle = 'their_handle';
select handle, name, created_at from public.profiles where is_admin order by created_at;
