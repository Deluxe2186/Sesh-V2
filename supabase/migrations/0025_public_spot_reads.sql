-- Sesh-V2 Migration 0025: let signed-out visitors (and cached pages) read spots.
--
-- !! RUN THIS BEFORE (or right as) the "faster navigation" app update deploys.
-- !! The new app builds Explore, Heatmap and spot pages once with the public
-- !! key and serves them from cache. Without this they are built empty.
-- !! (The app falls back to loading spots in the browser for signed-in users,
-- !! but signed-out visitors would still see none, as they do today.)
--
-- The problem: the "admins can read everything" policies from 0008 apply to
-- every role, so Postgres calls is_sesh_admin() for signed-out requests too.
-- Only `authenticated` may run it, so every signed-out read of spots,
-- spot_media and friends failed with "permission denied for function
-- is_sesh_admin", and the live Explore page showed "No spots" to anyone not
-- signed in.
--
-- is_sesh_admin() only ever reports on the caller's own row and returns false
-- when nobody is signed in, so letting anon call it reveals nothing.

grant execute on function public.is_sesh_admin() to anon;


-- ================================================================== check
-- Signed out, this should now list approved spots instead of failing:
--   set local role anon; select id, name from spots limit 5; reset role;
