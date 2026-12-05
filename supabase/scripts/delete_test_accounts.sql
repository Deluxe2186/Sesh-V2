-- One-off cleanup: remove test accounts and restart the early-member numbers.
--
-- Run migration 0016 first, or the deletes will fail.
-- Run each step separately and read the output before moving on. Deleting an
-- account cannot be undone.

-- ---------------------------------------------------------------- STEP 1
-- Look before you leap. This lists every account, newest first, so you can
-- see exactly which ones are tests and which is yours.

select
  u.id,
  u.email,
  p.handle,
  p.is_admin,
  p.member_number,
  u.created_at
from auth.users u
left join profiles p on p.id = u.id
order by u.created_at desc;

-- ---------------------------------------------------------------- STEP 2
-- Delete the test accounts. Put their email addresses in the list below.
-- The `is_admin` guard is a seatbelt: it stops this removing your own
-- account even if you paste the wrong address in.
--
-- Spots those accounts submitted stay on the map and simply lose their
-- author, which is what the Privacy Policy promises. Their sessions,
-- reports, blocks and edit requests go with them.

delete from auth.users u
where u.email in (
  'test1@example.com',
  'test2@example.com'
)
and not exists (
  select 1 from profiles p where p.id = u.id and p.is_admin
);

-- ---------------------------------------------------------------- STEP 3
-- Renumber the remaining members from 1, in the order they signed up, and
-- point the sequence at the next free number. Clearing the column first
-- avoids tripping its unique constraint halfway through.

begin;

update profiles set member_number = null;

with ordered as (
  select id, row_number() over (order by created_at) as n
  from profiles
)
update profiles p
   set member_number = o.n
  from ordered o
 where p.id = o.id;

select setval(
  'profile_member_seq',
  coalesce((select max(member_number) from profiles), 0) + 1,
  false
);

commit;

-- ---------------------------------------------------------------- STEP 4
-- Confirm.

select count(*) as accounts, max(member_number) as highest_number from profiles;
