-- Sesh-V2 Migration 0013: let reviewers approve, keep everyone else out.
--
-- prevent_client_approval() was written before there was an admin role, so it
-- refused verified=true and any status change from every client. That is right
-- for ordinary users and wrong for the review queue: approving in /backroom
-- failed with "Client cannot set verified=true".
--
-- It also let an INSERT through unchecked. On insert OLD is NULL, so
-- `new.verified and not old.verified` evaluates to NULL and the branch never
-- fired, meaning a crafted insert could create an already-approved spot.

create or replace function prevent_client_approval()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Reviewers run the queue. is_sesh_admin() reads the caller's own profile.
  if is_sesh_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.verified then
      raise exception 'Only a reviewer can mark a spot verified';
    end if;
    if new.status is distinct from 'pending_review'::spot_status then
      raise exception 'New spots must start as pending_review';
    end if;
    return new;
  end if;

  if new.verified and not old.verified then
    raise exception 'Only a reviewer can mark a spot verified';
  end if;
  if new.status is distinct from old.status then
    raise exception 'Only a reviewer can change a spot''s status';
  end if;

  return new;
end $$;
