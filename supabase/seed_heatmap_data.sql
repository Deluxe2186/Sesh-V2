-- Sesh-V2 Heatmap Seed Data
-- Run this AFTER seed.sql in the Supabase SQL Editor
-- Creates session data for realistic weekly visit counts per spot:
--   Church Street:      65 visits (Peak - red, 2 rings)
--   Island Gap Run:     58 visits (Peak - red, 2 rings)
--   Mainland Ramp Lot:  42 visits (Busy - orange, 2 rings)
--   Maryland Bridge:    35 visits (Busy - orange, 2 rings)
--   Ogba Spot:          18 visits (Moderate - purple, 1 ring)
--   Waf Skatepark:      12 visits (Moderate - purple, 1 ring)
--   National Stadium:    8 visits (Quiet - cyan, 1 ring)
--   Ebute Metta Station: 5 visits (Quiet - cyan, 1 ring)

-- =============================================================================
-- HELPER: Get user UUIDs (assumes auth users already exist with these handles)
-- =============================================================================

-- yanmife: 78e41789-b06c-42b6-aa0d-9a70a5018b4a
-- tunde:   4bdc78ce-1810-4fa2-9e3e-5180edb20c99
-- chidi:   f3dd57ad-6801-4291-a20b-ffcc66d445d2

-- =============================================================================
-- SESSION DATA FOR HEATMAP TIERS
-- =============================================================================
-- Generates sessions spread over the last 7 days to create weekly visit counts

-- Church Street (Alapere) - PEAK: 65 visits
-- Distributed across 7 days, more on weekends
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'church-street-alapere',
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  (now() - interval '7 days' + (generate_series * interval '1 hour') + (random() * interval '30 minutes')),
  (now() - interval '7 days' + (generate_series * interval '1 hour') + interval '2 hours' + (random() * interval '30 minutes')),
  false
from generate_series(0, 64)
on conflict do nothing;

-- Island Gap Run - PEAK: 58 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'island-gap-run',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '7 days' + (generate_series * interval '1 hour 30 minutes') + (random() * interval '45 minutes')),
  (now() - interval '7 days' + (generate_series * interval '1 hour 30 minutes') + interval '90 minutes' + (random() * interval '30 minutes')),
  false
from generate_series(0, 57)
on conflict do nothing;

-- Mainland Ramp Lot - BUSY: 42 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'mainland-ramp-lot',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '7 days' + (generate_series * interval '2 hours') + (random() * interval '1 hour')),
  (now() - interval '7 days' + (generate_series * interval '2 hours') + interval '3 hours' + (random() * interval '45 minutes')),
  false
from generate_series(0, 41)
on conflict do nothing;

-- Maryland Bridge - BUSY: 35 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'maryland-bridge',
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
  (now() - interval '7 days' + (generate_series * interval '2 hours 30 minutes') + (random() * interval '1 hour')),
  (now() - interval '7 days' + (generate_series * interval '2 hours 30 minutes') + interval '2 hours 30 minutes' + (random() * interval '45 minutes')),
  false
from generate_series(0, 34)
on conflict do nothing;

-- Ogba Spot - MODERATE: 18 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'ogba-spot',
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
  (now() - interval '7 days' + (generate_series * interval '5 hours') + (random() * interval '2 hours')),
  (now() - interval '7 days' + (generate_series * interval '5 hours') + interval '2 hours' + (random() * interval '1 hour')),
  false
from generate_series(0, 17)
on conflict do nothing;

-- Waf Skatepark - MODERATE: 12 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'waf-skatepark',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '7 days' + (generate_series * interval '7 hours') + (random() * interval '3 hours')),
  (now() - interval '7 days' + (generate_series * interval '7 hours') + interval '3 hours' + (random() * interval '2 hours')),
  false
from generate_series(0, 11)
on conflict do nothing;

-- National Stadium - QUIET: 8 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'national-stadium',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '7 days' + (generate_series * interval '10 hours') + (random() * interval '4 hours')),
  (now() - interval '7 days' + (generate_series * interval '10 hours') + interval '4 hours' + (random() * interval '3 hours')),
  false
from generate_series(0, 7)
on conflict do nothing;

-- Ebute Metta Station - QUIET: 5 visits
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'ebute-metta-station',
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  (now() - interval '7 days' + (generate_series * interval '16 hours') + (random() * interval '6 hours')),
  (now() - interval '7 days' + (generate_series * interval '16 hours') + interval '5 hours' + (random() * interval '4 hours')),
  false
from generate_series(0, 4)
on conflict do nothing;

-- =============================================================================
-- ADDITIONAL SESSIONS FOR 90-DAY busyByTime/busyByDay STATS
-- (spot_stats RPC uses 90 days for time-of-day and day-of-week breakdowns)
-- =============================================================================

-- Add more historical sessions spread over 90 days for each spot
-- This creates richer busyByTime and busyByDay data

-- Church Street - additional 90-day data (~200 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'church-street-alapere',
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  (now() - interval '90 days' + (generate_series * interval '10 hours') + (random() * interval '4 hours')),
  (now() - interval '90 days' + (generate_series * interval '10 hours') + interval '3 hours' + (random() * interval '2 hours')),
  false
from generate_series(0, 199)
on conflict do nothing;

-- Island Gap Run - additional 90-day data (~180 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'island-gap-run',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '90 days' + (generate_series * interval '11 hours') + (random() * interval '5 hours')),
  (now() - interval '90 days' + (generate_series * interval '11 hours') + interval '2 hours' + (random() * interval '1 hour')),
  false
from generate_series(0, 179)
on conflict do nothing;

-- Mainland Ramp Lot - additional 90-day data (~130 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'mainland-ramp-lot',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '90 days' + (generate_series * interval '15 hours') + (random() * interval '6 hours')),
  (now() - interval '90 days' + (generate_series * interval '15 hours') + interval '3 hours' + (random() * interval '2 hours')),
  false
from generate_series(0, 129)
on conflict do nothing;

-- Maryland Bridge - additional 90-day data (~110 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'maryland-bridge',
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
  (now() - interval '90 days' + (generate_series * interval '18 hours') + (random() * interval '7 hours')),
  (now() - interval '90 days' + (generate_series * interval '18 hours') + interval '2 hours 30 minutes' + (random() * interval '1 hour')),
  false
from generate_series(0, 109)
on conflict do nothing;

-- Ogba Spot - additional 90-day data (~60 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'ogba-spot',
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
  (now() - interval '90 days' + (generate_series * interval '30 hours') + (random() * interval '12 hours')),
  (now() - interval '90 days' + (generate_series * interval '30 hours') + interval '2 hours' + (random() * interval '1 hour')),
  false
from generate_series(0, 59)
on conflict do nothing;

-- Waf Skatepark - additional 90-day data (~40 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'waf-skatepark',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '90 days' + (generate_series * interval '45 hours') + (random() * interval '18 hours')),
  (now() - interval '90 days' + (generate_series * interval '45 hours') + interval '3 hours' + (random() * interval '2 hours')),
  false
from generate_series(0, 39)
on conflict do nothing;

-- National Stadium - additional 90-day data (~25 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'national-stadium',
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  (now() - interval '90 days' + (generate_series * interval '72 hours') + (random() * interval '24 hours')),
  (now() - interval '90 days' + (generate_series * interval '72 hours') + interval '4 hours' + (random() * interval '3 hours')),
  false
from generate_series(0, 24)
on conflict do nothing;

-- Ebute Metta Station - additional 90-day data (~15 more sessions)
insert into sessions (spot_id, user_id, started_at, ended_at, hidden)
select
  'ebute-metta-station',
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  (now() - interval '90 days' + (generate_series * interval '120 hours') + (random() * interval '48 hours')),
  (now() - interval '90 days' + (generate_series * interval '120 hours') + interval '5 hours' + (random() * interval '4 hours')),
  false
from generate_series(0, 14)
on conflict do nothing;

-- =============================================================================
-- VERIFICATION QUERY
-- =============================================================================
-- Run this to verify the weekly visit counts:
--
-- select
--   s.name,
--   count(sess.id) as weekly_visits
-- from spots s
-- left join sessions sess
--   on sess.spot_id = s.id
--   and sess.started_at >= now() - interval '7 days'
--   and sess.ended_at is not null
--   and not sess.hidden
-- where s.status = 'approved'
-- group by s.id, s.name
-- order by weekly_visits desc;
--
-- Expected results:
-- Church Street:      65 (Peak)
-- Island Gap Run:     58 (Peak)
-- Mainland Ramp Lot:  42 (Busy)
-- Maryland Bridge:    35 (Busy)
-- Ogba Spot:          18 (Moderate)
-- Waf Skatepark:      12 (Moderate)
-- National Stadium:    8 (Quiet)
-- Ebute Metta Station: 5 (Quiet)