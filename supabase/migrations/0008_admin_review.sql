-- Sesh-V2 Migration 0008: an owner review queue for spot submissions.
--
-- Submissions are spots with status = 'pending_review'. Until now nobody could
-- see or change another user's pending spot, so submissions had nowhere to go.
-- This adds an admin flag and the policies an admin needs to review them.
--
-- AFTER RUNNING THIS, make yourself an admin:
--   update profiles set is_admin = true where handle = 'your-handle';

alter table profiles
  add column if not exists is_admin boolean not null default false;

-- Checked inside policies on `profiles` itself, so it must bypass RLS to avoid
-- recursing. Definer-owned and locked to the caller's own row.
create or replace function is_sesh_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select p.is_admin from profiles p where p.id = auth.uid()),
    false
  );
$$;

revoke all on function is_sesh_admin() from public;
grant execute on function is_sesh_admin() to authenticated;

-- ---------------------------------------------------------------- spots

drop policy if exists "Admins can read all spots" on spots;
create policy "Admins can read all spots"
  on spots for select
  using (is_sesh_admin());

drop policy if exists "Admins can update any spot" on spots;
create policy "Admins can update any spot"
  on spots for update
  using (is_sesh_admin())
  with check (is_sesh_admin());

drop policy if exists "Admins can delete any spot" on spots;
create policy "Admins can delete any spot"
  on spots for delete
  using (is_sesh_admin());

-- ----------------------------------------------------------- spot_media

drop policy if exists "Admins can read all spot media" on spot_media;
create policy "Admins can read all spot media"
  on spot_media for select
  using (is_sesh_admin());

drop policy if exists "Admins can insert spot media" on spot_media;
create policy "Admins can insert spot media"
  on spot_media for insert
  with check (is_sesh_admin());

drop policy if exists "Admins can delete any spot media" on spot_media;
create policy "Admins can delete any spot media"
  on spot_media for delete
  using (is_sesh_admin());

-- -------------------------------------------------------- storage files
-- Admin uploads land under the admin's own uid folder, which the existing
-- insert policy already allows. This is only so an admin can remove a file
-- belonging to someone else's submission.

drop policy if exists "Admins can delete any spot media file" on storage.objects;
create policy "Admins can delete any spot media file"
  on storage.objects for delete
  using (bucket_id = 'spot-media' and is_sesh_admin());

-- Reviewing a queue means ordering by age, and filtering by status.
create index if not exists idx_spots_status_created_at
  on spots (status, created_at desc);
