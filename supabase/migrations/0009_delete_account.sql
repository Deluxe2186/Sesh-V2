-- Sesh-V2 Migration 0009: let a user delete their own account.
--
-- The Privacy Policy promises deletion on request, and promises that spots
-- already on the map stay but lose the submitter's name. This does both in
-- one call so nobody has to email and wait.
--
-- profiles.id references auth.users on delete cascade, and sessions and
-- security_reports cascade from profiles, so removing the auth user clears
-- them. spots.created_by has no cascade and would block the delete, so it is
-- detached first, which is also what the policy says should happen.

create or replace function delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;

  -- Spots stay on the map for the skaters who rely on them, anonymised.
  update spots set created_by = null where created_by = uid;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function delete_my_account() from public;
grant execute on function delete_my_account() to authenticated;
