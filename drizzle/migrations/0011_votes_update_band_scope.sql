ALTER POLICY "own votes update" ON public.votes
USING (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.songs AS s
    WHERE s.id = votes.song_id
      AND s.band_id = (SELECT public.my_band_id())
  )
)
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.songs AS s
    WHERE s.id = votes.song_id
      AND s.band_id = (SELECT public.my_band_id())
  )
);