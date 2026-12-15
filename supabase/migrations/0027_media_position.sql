-- Admins choose the order of a spot's photos and videos. The first file is
-- the cover on the spot page; the first photo is the list thumbnail and the
-- share image. Files with no position (new uploads) go after the rest, oldest
-- first. Admins can already update spot_media (0019).
alter table spot_media
  add column if not exists position integer;

-- Keep upload order for files already there. Files sent in one submission
-- share a created_at; their paths carry the order they were picked in.
update spot_media m
set position = ranked.rn
from (
  select id, row_number() over (partition by spot_id order by created_at, path, id) - 1 as rn
  from spot_media
) ranked
where m.id = ranked.id
  and m.position is null;

create index if not exists spot_media_spot_position_idx
  on spot_media (spot_id, position);
