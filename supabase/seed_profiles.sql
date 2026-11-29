-- Sesh-V2 Profile Seed
-- Run this BEFORE seed.sql to create the profiles for the sample users
-- These UUIDs must match what you have in auth.users

-- =============================================================================
-- HELPER: Insert profiles for the sample users
-- =============================================================================
-- Note: In production, these profiles are created automatically by the
-- handle_new_user trigger when users sign up via Supabase Auth.
-- For seeding, we insert them manually to match the seed.sql references.

insert into profiles (id, name, handle, stance, level, preferred_obstacles, share_location)
values
-- yanmife
(
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  'Yanmife',
  'yanmife',
  'Regular',
  'Advanced',
  array['Stairs', 'Rail', 'Ledge', 'Flatground'],
  true
),
-- tunde
(
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  'Tunde',
  'tunde',
  'Goofy',
  'Intermediate',
  array['Stairs', 'Gap', 'Ledge', 'Manual pad'],
  true
),
-- chidi
(
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
  'Chidi',
  'chidi',
  'Regular',
  'Intermediate',
  array['Bank', 'Gap', 'Ledge'],
  false
)
on conflict (id) do update set
  name = excluded.name,
  handle = excluded.handle,
  stance = excluded.stance,
  level = excluded.level,
  preferred_obstacles = excluded.preferred_obstacles,
  share_location = excluded.share_location,
  updated_at = now();