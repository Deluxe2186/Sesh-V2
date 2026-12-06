-- Sesh-V2 Migration 0018: photos and videos on edit suggestions.
--
-- A suggestion like "they repainted the ledge" or "there's a new rail" is far
-- easier to review with a picture, and approved photos keep the spot page
-- current. Files are uploaded to the requester's own folder in spot-media
-- (the existing storage policy already allows that); the request keeps a list
-- of them, and approving the request attaches them to the spot.
--
-- Run AFTER 0014_spot_edit_requests.sql.

alter table spot_edit_requests
  add column if not exists media jsonb not null default '[]'::jsonb;

-- media is a list of {kind, path, size_bytes, duration_s?}
alter table spot_edit_requests
  drop constraint if exists edit_request_media_is_array;
alter table spot_edit_requests
  add constraint edit_request_media_is_array
  check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 7);

-- A suggestion can now be photos alone, with no field changed.
alter table spot_edit_requests
  drop constraint if exists changes_not_empty;
alter table spot_edit_requests
  add constraint changes_or_media_not_empty
  check (changes <> '{}'::jsonb or jsonb_array_length(media) > 0);

-- Every file must sit in the requester's own folder. Without this, someone
-- could point a request at another user's upload and get it attached.
create or replace function edit_request_media_paths_ok(p_media jsonb, p_owner uuid)
returns boolean
language sql
immutable
as $$
  select coalesce(bool_and(
    (m->>'kind') in ('image', 'video')
    and (m->>'path') like p_owner::text || '/edits/%'
    and (m->>'path') not like '%..%'
  ), true)
  from jsonb_array_elements(p_media) m;
$$;

alter table spot_edit_requests
  drop constraint if exists edit_request_media_owned;
alter table spot_edit_requests
  add constraint edit_request_media_owned
  check (edit_request_media_paths_ok(media, requester_id));

-- Same as 0014, plus: attach the request's files to the spot.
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

  if c <> '{}'::jsonb then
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
  else
    update spots set updated_at = now() where id = req.spot_id;
  end if;

  insert into spot_media (spot_id, kind, path, size_bytes, duration_s)
  select
    req.spot_id,
    m->>'kind',
    m->>'path',
    (m->>'size_bytes')::bigint,
    nullif(m->>'duration_s', '')::integer
  from jsonb_array_elements(req.media) m;

  update spot_edit_requests
     set status = 'approved',
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = req.id;
end;
$$;

revoke all on function apply_spot_edit_request(uuid) from public;
grant execute on function apply_spot_edit_request(uuid) to authenticated;
