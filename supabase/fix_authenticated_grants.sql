-- Fix missing GRANTs for authenticated role
-- Run this in Supabase SQL Editor
-- This fixes the issue where logged-in users can't see spots/heatmap

-- Grant SELECT on all tables to authenticated role
grant select on spots to authenticated;
grant select on profiles to authenticated;
grant select on spot_media to authenticated;
grant select on security_reports to authenticated;
grant select on sessions to authenticated;
grant select on spot_live_counts to authenticated;
grant select on user_spot_submissions to authenticated;
grant select on spot_submissions to authenticated;

-- Grant INSERT/UPDATE on sessions for authenticated users (needed to start/end sessions)
grant insert, update on sessions to authenticated;

-- Grant INSERT/UPDATE on profiles for authenticated users (needed to update profile)
grant insert, update on profiles to authenticated;

-- Grant EXECUTE on functions to authenticated role
grant execute on function spot_stats(text) to authenticated;
grant execute on function cleanup_expired_sessions() to authenticated;
grant execute on function get_live_session_for_user(text, uuid) to authenticated;
grant execute on function prevent_client_approval() to authenticated;
grant execute on function set_updated_at() to authenticated;
grant execute on function handle_new_user() to authenticated;

-- Grant INSERT/UPDATE on spot_media and security_reports for authenticated users
grant insert, update on spot_media to authenticated;
grant insert, update on security_reports to authenticated;

-- Also ensure anon has all grants (redundant but safe)
grant select on spots to anon;
grant select on profiles to anon;
grant select on spot_media to anon;
grant select on security_reports to anon;
grant select on sessions to anon;
grant select on spot_live_counts to anon;
grant select on user_spot_submissions to anon;
grant select on spot_submissions to anon;
grant execute on function spot_stats(text) to anon;
grant execute on function cleanup_expired_sessions() to anon;
grant execute on function get_live_session_for_user(text, uuid) to anon;

-- Verify grants (run these as separate queries in Supabase SQL Editor)
-- SELECT * FROM information_schema.table_privileges WHERE table_name IN ('spots', 'spot_live_counts', 'sessions', 'profiles', 'spot_media', 'security_reports', 'user_spot_submissions', 'spot_submissions') AND grantee = 'authenticated';