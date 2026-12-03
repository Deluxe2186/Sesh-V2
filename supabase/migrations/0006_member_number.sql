-- Sesh-V2 Supabase Migration 0006: early member numbers
-- Run this AFTER 0005_onboarding_completed.sql in the Supabase SQL Editor.
-- Gives every profile a number in signup order. The app shows an
-- "Early member" badge to the first 50.

create sequence if not exists profile_member_seq;

alter table profiles
  add column if not exists member_number integer unique;

-- Number existing profiles in the order they signed up
with ordered as (
  select id, row_number() over (order by created_at, id) as n
  from profiles
  where member_number is null
)
update profiles p
set member_number = o.n
from ordered o
where p.id = o.id;

-- Continue the sequence after the highest existing number
select setval('profile_member_seq', coalesce((select max(member_number) from profiles), 0) + 1, false);

-- Number new profiles automatically
create or replace function public.assign_member_number()
returns trigger language plpgsql as $$
begin
  if new.member_number is null then
    new.member_number := nextval('profile_member_seq');
  end if;
  return new;
end $$;

drop trigger if exists profiles_assign_member_number on profiles;
create trigger profiles_assign_member_number
  before insert on profiles
  for each row execute function public.assign_member_number();

-- Members can read the number but not change it (no update grant)
grant select (member_number) on profiles to anon;
grant select (member_number) on profiles to authenticated;

-- Check:
-- select name, member_number from profiles order by member_number limit 10;
