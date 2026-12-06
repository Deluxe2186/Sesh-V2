-- Admin-controlled crop for spot photos: a focal point (percent) and a zoom.
alter table spot_media
  add column if not exists focus_x numeric not null default 50 check (focus_x between 0 and 100),
  add column if not exists focus_y numeric not null default 50 check (focus_y between 0 and 100),
  add column if not exists zoom numeric not null default 1 check (zoom between 1 and 4);

drop policy if exists "Admins can update spot media" on spot_media;
create policy "Admins can update spot media"
  on spot_media for update
  using (is_sesh_admin())
  with check (is_sesh_admin());
