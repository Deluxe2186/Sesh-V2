-- Sesh-V2 Supabase Migration 0005: Add onboardingCompleted to profiles
-- Run this AFTER 0004_validation_constraints.sql in the Supabase SQL Editor

-- Add onboardingCompleted column to profiles table
alter table profiles
  add column if not exists onboarding_completed boolean default false;

-- Add index for faster lookups of users who need onboarding
create index if not exists idx_profiles_onboarding_completed on profiles (onboarding_completed) where onboarding_completed = false;

-- Grant access to the new column
grant select (onboarding_completed) on profiles to anon;
grant select (onboarding_completed), update (onboarding_completed) on profiles to authenticated;

-- =============================================================================
-- VERIFICATION QUERIES
-- =============================================================================

-- Test: Check column exists
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'profiles' AND column_name = 'onboarding_completed';

-- Test: New users should have onboarding_completed = false by default
-- INSERT INTO auth.users (email) VALUES ('test@example.com');
-- Then check profiles table for onboarding_completed = false

-- Test: Update onboarding_completed to true
-- UPDATE profiles SET onboarding_completed = true WHERE id = 'some-user-id';