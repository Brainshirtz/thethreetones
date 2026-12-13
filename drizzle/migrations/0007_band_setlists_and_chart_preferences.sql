CREATE TABLE public.setlists (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id, band_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.setlists TO authenticated;
GRANT ALL ON public.setlists TO service_role;
ALTER TABLE public.setlists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "band setlists" ON public.setlists FOR ALL TO authenticated USING (band_id = (select public.my_band_id())) WITH CHECK (band_id = (select public.my_band_id()));
CREATE INDEX setlists_band_idx ON public.setlists(band_id, created_at DESC);
ALTER TABLE public.songs ADD CONSTRAINT songs_id_band_unique UNIQUE(id, band_id);
CREATE TABLE public.setlist_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), setlist_id uuid NOT NULL, band_id uuid NOT NULL, song_id uuid NOT NULL, position integer NOT NULL DEFAULT 0 CHECK(position >= 0),
 FOREIGN KEY (setlist_id, band_id) REFERENCES public.setlists(id, band_id) ON DELETE CASCADE,
 FOREIGN KEY (song_id, band_id) REFERENCES public.songs(id, band_id) ON DELETE CASCADE,
 UNIQUE(setlist_id, song_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.setlist_items TO authenticated;
GRANT ALL ON public.setlist_items TO service_role;
ALTER TABLE public.setlist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "band setlist items" ON public.setlist_items FOR ALL TO authenticated USING (band_id = (select public.my_band_id())) WITH CHECK (band_id = (select public.my_band_id()));
CREATE INDEX setlist_items_order_idx ON public.setlist_items(setlist_id, position, id);
CREATE INDEX setlist_items_band_idx ON public.setlist_items(band_id);
CREATE INDEX setlist_items_song_idx ON public.setlist_items(song_id);
CREATE TABLE public.chart_preferences (
 user_id uuid NOT NULL, song_id uuid NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
 transpose integer NOT NULL DEFAULT 0 CHECK(transpose BETWEEN -12 AND 12), capo integer NOT NULL DEFAULT 0 CHECK(capo BETWEEN 0 AND 12), PRIMARY KEY(user_id, song_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chart_preferences TO authenticated;
GRANT ALL ON public.chart_preferences TO service_role;
ALTER TABLE public.chart_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own band chart preferences" ON public.chart_preferences FOR ALL TO authenticated USING (user_id = (select auth.uid()) AND song_id IN (SELECT id FROM public.songs WHERE band_id = (select public.my_band_id()))) WITH CHECK (user_id = (select auth.uid()) AND song_id IN (SELECT id FROM public.songs WHERE band_id = (select public.my_band_id())));
CREATE INDEX chart_preferences_song_idx ON public.chart_preferences(song_id);
CREATE FUNCTION public.reorder_setlist(_setlist_id uuid, _item_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 PERFORM 1 FROM public.setlists WHERE id = _setlist_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Setlist niet toegankelijk'; END IF;
 IF cardinality(_item_ids) <> (SELECT count(*) FROM public.setlist_items WHERE setlist_id = _setlist_id) OR cardinality(_item_ids) <> (SELECT count(DISTINCT x) FROM unnest(_item_ids) x) OR EXISTS (SELECT 1 FROM unnest(_item_ids) x WHERE NOT EXISTS (SELECT 1 FROM public.setlist_items WHERE id = x AND setlist_id = _setlist_id)) THEN RAISE EXCEPTION 'De setlist is gewijzigd. Vernieuw de lijst.'; END IF;
 UPDATE public.setlist_items i SET position = x.ord::integer - 1 FROM unnest(_item_ids) WITH ORDINALITY AS x(id, ord) WHERE i.id = x.id AND i.setlist_id = _setlist_id;
END $$;
REVOKE ALL ON FUNCTION public.reorder_setlist(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_setlist(uuid, uuid[]) TO authenticated, service_role;