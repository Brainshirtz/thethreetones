ALTER TABLE public.songs ADD COLUMN bpm integer NOT NULL DEFAULT 120 CHECK (bpm BETWEEN 20 AND 300);
CREATE OR REPLACE FUNCTION public.songs_guard_metadata()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND OLD.suggested_by IS DISTINCT FROM auth.uid() THEN
    IF NEW.title IS DISTINCT FROM OLD.title OR NEW.artist IS DISTINCT FROM OLD.artist
      OR NEW.song_key IS DISTINCT FROM OLD.song_key OR NEW.genre IS DISTINCT FROM OLD.genre
      OR NEW.arrangement IS DISTINCT FROM OLD.arrangement OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.artwork_url IS DISTINCT FROM OLD.artwork_url OR NEW.preview_url IS DISTINCT FROM OLD.preview_url
      OR NEW.external_url IS DISTINCT FROM OLD.external_url OR NEW.suggested_by IS DISTINCT FROM OLD.suggested_by
      OR NEW.band_id IS DISTINCT FROM OLD.band_id OR NEW.duration_seconds IS DISTINCT FROM OLD.duration_seconds
      OR NEW.bpm IS DISTINCT FROM OLD.bpm THEN
      RAISE EXCEPTION 'Alleen de indiener kan de gegevens van dit nummer wijzigen';
    END IF;
  END IF;
  RETURN NEW;
END $function$;