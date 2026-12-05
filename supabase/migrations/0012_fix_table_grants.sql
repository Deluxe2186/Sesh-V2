-- Sesh-V2 Migration 0012: grant the table privileges the app actually needs.
--
-- Submitting a spot failed with "permission denied for table spots". RLS was
-- never the problem: the `authenticated` role simply had no INSERT privilege
-- on spots, so Postgres refused before any policy was consulted.
--
-- Grants decide which statements a role may attempt; RLS decides which rows
-- it may touch. Both are needed, and the policies are already in place.

-- spots: submit a spot, edit it while pending, and (admins) review or remove.
grant select, insert, update, delete on spots to authenticated;

-- spot_media: attach files to a submission, and remove them again.
grant select, insert, update, delete on spot_media to authenticated;

-- Tables added since the original grants script.
grant select, insert, delete on user_blocks to authenticated;
grant select, insert, update on abuse_reports to authenticated;

-- Already granted in supabase/fix_authenticated_grants.sql, repeated here so a
-- fresh database is correct from migrations alone.
grant select, insert, update on sessions to authenticated;
grant select, insert, update on profiles to authenticated;
grant select, insert, update on security_reports to authenticated;

-- Signed-out visitors browse approved spots only; RLS enforces that.
grant select on spots to anon;
grant select on spot_media to anon;
grant select on profiles to anon;
grant select on sessions to anon;
grant select on security_reports to anon;

-- Anything added later should work without another round of this.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant select on tables to anon;
