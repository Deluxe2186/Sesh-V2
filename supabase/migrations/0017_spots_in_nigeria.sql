-- Sesh-V2 Migration 0017: keep spots inside Nigeria.
--
-- The maps now refuse to pan outside the country, but that is only the UI.
-- A crafted request can still post any coordinates, and a spot in the wrong
-- hemisphere would quietly break the heatmap and the nearby sorting. This is
-- the guard that actually holds.
--
-- The box carries a small margin so border towns are not excluded. It is the
-- whole country, not Lagos, so Abuja or Port Harcourt need no migration.

do $$
declare
  stray integer;
begin
  select count(*) into stray
  from spots
  where lat not between 3.9 and 14.1
     or lng not between 2.5 and 14.8;

  if stray > 0 then
    raise exception
      'Refusing to add the constraint: % spot(s) sit outside Nigeria. Fix or remove them first (select id, name, lat, lng from spots where lat not between 3.9 and 14.1 or lng not between 2.5 and 14.8).',
      stray;
  end if;
end $$;

alter table spots
  drop constraint if exists spots_within_nigeria;

alter table spots
  add constraint spots_within_nigeria check (
    lat between 3.9 and 14.1
    and lng between 2.5 and 14.8
  );
