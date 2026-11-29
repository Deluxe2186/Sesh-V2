-- Fix missing GRANTs for anon role
-- Run this in Supabase SQL Editor

grant select on sessions to anon;
grant select on spot_live_counts to anon;
grant select on spots to anon;
grant select on profiles to anon;
grant select on spot_media to anon;
grant select on security_reports to anon;
grant execute on function spot_stats(text) to anon;