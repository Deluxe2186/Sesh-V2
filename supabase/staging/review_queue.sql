-- Sesh-V2 staging: things waiting for review.
--
-- FOR THE TEST SUPABASE PROJECT ONLY. Gives the Backroom something to
-- approve or reject. Safe to run again: it tops the queue back up.

-- The approval guard refuses status changes outside a reviewer session, and
-- re-running this resets rejected test spots, so it is paused meanwhile.
alter table spots disable trigger prevent_client_approval;

-- Two new spot submissions, waiting for approval.
insert into spots (id, name, area, lat, lng, obstacles, surface, best_time, notes, how_to_find, shelter, security_level, security_note, tips, verified, approximate_location, status, created_by, created_at, updated_at)
values
(
  'test-lekki-plaza-ledges',
  'Lekki Plaza Ledges (test)',
  'Lekki Phase 1',
  6.447, 3.472,
  array['Ledge', 'Manual pad', 'Flatground'],
  'Smooth',
  'Sunday mornings before 11am',
  'TEST SUBMISSION. Marble ledges in front of a plaza. Approve or reject it to try the queue.',
  'Admiralty Way, opposite the bank',
  'Open',
  'Medium',
  'Guards move you on during shop hours.',
  array['Bring wax, the marble is grippy.'],
  false, false, 'pending_review',
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  now() - interval '3 hours', now() - interval '3 hours'
),
(
  'test-yaba-rail',
  'Yaba Handrail (test)',
  'Yaba',
  6.509, 3.378,
  array['Rail', 'Stairs'],
  'Rough',
  'Late evenings',
  'TEST SUBMISSION. Eight-stair with a kinked rail. Approve or reject it to try the queue.',
  'Behind the market car park',
  'Open',
  'High',
  'Busy area. Security is strict in the day.',
  array[]::text[],
  false, true, 'pending_review',
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
  now() - interval '1 day', now() - interval '1 day'
)
on conflict (id) do update set
  status = 'pending_review',
  verified = false,
  updated_at = now();

-- Two suggested corrections to live spots, waiting for review.
insert into spot_edit_requests (spot_id, requester_id, changes, note, created_at)
select r.spot_id, r.requester_id::uuid, r.changes::jsonb, r.note, now() - r.age
from (values
  ('national-stadium', '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
   '{"best_time": "Weekday mornings before 9am", "security_level": "Medium"}',
   'TEST REQUEST. Security has picked up in the evenings.', interval '2 hours'),
  ('waf-skatepark', 'f3dd57ad-6801-4291-a20b-ffcc66d445d2',
   '{"name": "WAF Skatepark", "surface": "Rough"}',
   'TEST REQUEST. Name should be capitals, and the bowl is cracking.', interval '1 day')
) as r(spot_id, requester_id, changes, note, age)
where not exists (
  select 1 from spot_edit_requests e
  where e.spot_id = r.spot_id and e.requester_id = r.requester_id::uuid and e.status = 'open'
);

alter table spots enable trigger prevent_client_approval;
