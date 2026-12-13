CREATE OR REPLACE FUNCTION public.songs_guard_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'voorstel';
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT EXISTS (SELECT 1 FROM public.bands b WHERE b.id = OLD.band_id AND b.created_by = auth.uid()) THEN
      RAISE EXCEPTION 'Alleen de bandleider kan de status van een nummer wijzigen';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.songs_guard_status() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS songs_guard_status ON public.songs;
CREATE TRIGGER songs_guard_status BEFORE INSERT OR UPDATE ON public.songs
FOR EACH ROW EXECUTE FUNCTION public.songs_guard_status();