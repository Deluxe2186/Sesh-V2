-- Sesh-V2 Migration 0014: let skaters suggest corrections to a spot.
--
-- Spots go stale: a rail gets capped, security tightens, a name is misspelt.
-- Anyone can propose a change; only a reviewer can apply it.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'edit_request_status') then
    create type edit_request_status as enum ('open', 'approved', 'rejected');
  end if;
end $$;

create table if not exists spot_edit_requests (
  id uuid primary key default uuid_generate_v4(),
  spot_id text not null references spots(id) on delete cascade,
  requester_id uuid not null references profiles(id) on delete cascade,
  -- Only the fields the requester actually changed, keyed by column name.
  changes jsonb not null,
  note text,
  status edit_request_status not null default 'open',
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint changes_not_empty check (changes <> '{}'::jsonb)
);

alter table spot_edit_requests enable row level security;

drop policy if exists "Users can suggest edits" on spot_edit_requests;
create policy "Users can suggest edits"
  on spot_edit_requests for insert
  with check (auth.uid() = requester_id and status = 'open');

drop policy if exists "Users can read own edit requests" on spot_edit_requests;
create policy "Users can read own edit requests"
  on spot_edit_requests for select
  using (auth.uid() = requester_id);

drop policy if exists "Admins can read all edit requests" on spot_edit_requests;
create policy "Admins can read all edit requests"
  on spot_edit_requests for select
  using (is_sesh_admin());

drop policy if exists "Admins can resolve edit requests" on spot_edit_requests;
create policy "Admins can resolve edit requests"
  on spot_edit_requests for update
  using (is_sesh_admin())
  with check (is_sesh_admin());

create index if not exists idx_spot_edit_requests_status
  on spot_edit_requests (status, created_at desc);

grant select, insert on spot_edit_requests to authenticated;
grant update on spot_edit_requests to authenticated;

-- Applying and resolving in one statement, so a half-applied edit is not
-- possible and the spots UPDATE runs with the reviewer's intent checked once.
create or replace function apply_spot_edit_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req spot_edit_requests%rowtype;
  c jsonb;
begin
  if not is_sesh_admin() then
    raise exception 'Only a reviewer can apply an edit request';
  end if;

  select * into req from spot_edit_requests where id = p_request_id for update;
  if not found then
    raise exception 'Edit request not found';
  end if;
  if req.status <> 'open' then
    raise exception 'That request has already been handled';
  end if;

  c := req.changes;

  update spots set
    name                 = coalesce(c->>'name', name),
    area                 = coalesce(c->>'area', area),
    best_time            = coalesce(c->>'best_time', best_time),
    notes                = coalesce(c->>'notes', notes),
    how_to_find          = coalesce(c->>'how_to_find', how_to_find),
    security_note        = coalesce(c->>'security_note', security_note),
    surface              = coalesce((c->>'surface')::surface_type, surface),
    shelter              = coalesce((c->>'shelter')::shelter_type, shelter),
    security_level       = coalesce((c->>'security_level')::security_level_type, security_level),
    lat                  = coalesce((c->>'lat')::double precision, lat),
    lng                  = coalesce((c->>'lng')::double precision, lng),
    approximate_location = coalesce((c->>'approximate_location')::boolean, approximate_location),
    obstacles            = coalesce(
                             (select array_agg(value::text)
                              from jsonb_array_elements_text(c->'obstacles')),
                             obstacles
                           ),
    updated_at           = now()
  where id = req.spot_id;

  update spot_edit_requests
     set status = 'approved',
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = req.id;
end;
$$;

revoke all on function apply_spot_edit_request(uuid) from public;
grant execute on function apply_spot_edit_request(uuid) to authenticated;
