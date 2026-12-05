-- Sesh-V2 Migration 0016: make deleting a user possible from the dashboard.
--
-- spots.created_by references profiles(id) with no ON DELETE action, so
-- Postgres refuses to remove a profile that ever submitted a spot. profiles
-- cascades from auth.users, so that refusal travels up and Supabase cannot
-- delete the account either.
--
-- Setting it to null on delete matches what the Privacy Policy already
-- promises: approved spots stay on the map for the skaters relying on them,
-- with the submitter's name removed.

alter table spots
  drop constraint if exists spots_created_by_fkey;

alter table spots
  add constraint spots_created_by_fkey
  foreign key (created_by) references profiles(id) on delete set null;
