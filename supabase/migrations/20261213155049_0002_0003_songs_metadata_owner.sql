ALTER TABLE public.songs ALTER COLUMN suggested_by DROP NOT NULL;
ALTER TABLE public.songs DROP CONSTRAINT IF EXISTS songs_suggested_by_fkey;
ALTER TABLE public.songs ADD CONSTRAINT songs_suggested_by_fkey FOREIGN KEY (suggested_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE OR REPLACE FUNCTION public.songs_guard_metadata()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND OLD.suggested_by IS DISTINCT FROM auth.uid() THEN
    IF NEW.title IS DISTINCT FROM OLD.title OR NEW.artist IS DISTINCT FROM OLD.artist
      OR NEW.song_key IS DISTINCT FROM OLD.song_key OR NEW.genre IS DISTINCT FROM OLD.genre
      OR NEW.arrangement IS DISTINCT FROM OLD.arrangement OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.artwork_url IS DISTINCT FROM OLD.artwork_url OR NEW.preview_url IS DISTINCT FROM OLD.preview_url
      OR NEW.external_url IS DISTINCT FROM OLD.external_url OR NEW.suggested_by IS DISTINCT FROM OLD.suggested_by
      OR NEW.band_id IS DISTINCT FROM OLD.band_id THEN
      RAISE EXCEPTION 'Alleen de indiener kan de gegevens van dit nummer wijzigen';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS songs_guard_metadata ON public.songs;
CREATE TRIGGER songs_guard_metadata BEFORE UPDATE ON public.songs
FOR EACH ROW EXECUTE FUNCTION public.songs_guard_metadata();