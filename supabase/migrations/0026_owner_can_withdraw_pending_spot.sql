-- Sesh-V2 Migration 0026: let a submitter remove their own pending spot.
--
-- submitSpot() creates the spot row, then attaches its photos. If attaching
-- the photos fails it deletes the spot again, but owners had no DELETE policy
-- on spots, so that delete matched 0 rows without an error. The photos were
-- removed and an empty spot was left in the review queue. A draft sent again
-- then failed for good with "duplicate key", because it reuses its id.
--
-- Owners may delete only their own spots, and only while pending review;
-- approved and rejected spots stay with the reviewers. spot_media rows go
-- with the spot (on delete cascade).

drop policy if exists "Users can delete own pending spots" on public.spots;
create policy "Users can delete own pending spots"
  on public.spots for delete
  using (
    auth.uid() = created_by
    and status = 'pending_review'
  );
