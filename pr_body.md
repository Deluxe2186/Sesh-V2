## Summary

This PR completes the Supabase backend implementation for Sesh-V2, connecting all UI seams to real Supabase data while preserving existing APIs and types.

## Changes

### Profile & Settings — Real Profile Data
- **`src/lib/api.client.ts`** — Added `updateProfile()` function
- **`src/app/(app)/profile/page.tsx`** — Save profile (name, stance, level, preferred obstacles) to Supabase; real recent sessions from `getRecentSessions()`
- **`src/app/(app)/settings/page.tsx`** — Save profile name to Supabase

### Heatmap — Real `spot_stats` Data
- Heatmap and busy-by-time charts now use `spot_stats()` function output:
  - `busyByTime` {morning, afternoon, evening, night} computed from real sessions
  - `busyByDay` [7] computed from real sessions
  - `weeklyVisits` and `lastActive` from real sessions
- No more seed data fallbacks

### Security Hardening (Migration 0004)
**Database constraints (`supabase/migrations/0004_validation_constraints.sql`):**
- **Spots**: CHECK constraints — name/area ≤100 chars, notes ≤2000, how_to_find ≤1000, security_note ≤1000, best_time ≤200, lat/lng ranges, obstacles not empty, tips ≤10
- **Profiles**: handle format regex `^[a-z0-9_]{3,30}$`
- **Trigger** `prevent_client_approval()` — blocks `verified=true`, `status='approved'`, `status='rejected'` on insert/update
- **Unique indexes**:
  - `security_reports` rate limit: 1/user/spot/hour
  - `sessions` one active per user/spot
- **Spot media**: size ≤30MB, kind ∈ {image,video}, video duration ≤1hr
- **Spot submissions** table for tracking

**Client-side validation** in `submitSpot()` — validates all fields before upload

### RLS Policy Audit
Attempted to break every policy — results documented in migration:
- ✅ Anonymous users only read approved spots
- ✅ Users read own spots (any status)
- ✅ Users insert only `pending_review` spots (cannot set `verified` or `approved`)
- ✅ Users update only own pending spots
- ✅ Users insert/update/delete own sessions, reports, media
- ✅ Users cannot upload to another user's storage folder
- ✅ Self-approve spot blocked by trigger
- ✅ Security report rate limit enforced by unique index

### Cleanup
- Removed dead localStorage mock code (no `src/data/seed` imports remain)
- No unused imports
- Legacy `sesh-users`/`sesh-session` keys cleaned up on first run

### Documentation
- **README** completely rewritten with:
  - All 4 migrations in order with descriptions
  - Netlify environment variables (including `SUPABASE_SERVICE_ROLE_KEY` for scheduled functions)
  - pg_cron / Netlify Functions / GitHub Actions options for auto-expiry cleanup
  - Complete project structure

## Testing
- `npm run typecheck` ✅
- `npm run lint` ✅ (2 exhaustive-deps warnings in sessions.tsx)
- `npm run build` ✅

## Supabase Setup Required
1. Run migrations 0001–0004 in order
2. Run `seed.sql`
3. Enable Realtime for `sessions` table
4. Schedule `cleanup_expired_sessions()` every 5 min (pg_cron, Netlify Function, or GitHub Actions)

## Notes
- Guests cannot start/join sessions (auth redirect from backend-auth)
- Never stores exact user location, only `spot_id`
- DevTools dev-only (`NEXT_PUBLIC_DEV_TOOLS=true`)
- Offline cache, low-data mode, mobile responsiveness unchanged

🤖 Generated with [Claude Code](https://claude.com/claude-code)