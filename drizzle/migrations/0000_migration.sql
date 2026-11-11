CREATE TABLE public.bands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE DEFAULT substr(md5(random()::text), 1, 8),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  band_id uuid REFERENCES public.bands(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  suggested_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  artist text NOT NULL DEFAULT '',
  song_key text,
  genre text,
  arrangement text[] NOT NULL DEFAULT '{}',
  notes text,
  artwork_url text,
  preview_url text,
  external_url text,
  status text NOT NULL DEFAULT 'voorstel',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.votes (
  song_id uuid NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  value smallint NOT NULL CHECK (value IN (-1, 1)),
  PRIMARY KEY (song_id, user_id)
);
CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id uuid NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bands, public.profiles, public.songs, public.votes, public.comments TO authenticated;
GRANT ALL ON public.bands, public.profiles, public.songs, public.votes, public.comments TO service_role;

ALTER TABLE public.bands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.my_band_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT band_id FROM public.profiles WHERE id = auth.uid() $$;

CREATE POLICY "band members read band" ON public.bands FOR SELECT TO authenticated USING (id = public.my_band_id());
CREATE POLICY "creator updates band" ON public.bands FOR UPDATE TO authenticated USING (created_by = auth.uid());

CREATE POLICY "read own or bandmates" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR band_id = public.my_band_id());
CREATE POLICY "update own profile name" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND band_id IS NOT DISTINCT FROM public.my_band_id());

CREATE POLICY "band songs read" ON public.songs FOR SELECT TO authenticated USING (band_id = public.my_band_id());
CREATE POLICY "band songs insert" ON public.songs FOR INSERT TO authenticated WITH CHECK (band_id = public.my_band_id() AND suggested_by = auth.uid());
CREATE POLICY "band songs update" ON public.songs FOR UPDATE TO authenticated USING (band_id = public.my_band_id()) WITH CHECK (band_id = public.my_band_id());
CREATE POLICY "own songs delete" ON public.songs FOR DELETE TO authenticated USING (suggested_by = auth.uid());

CREATE POLICY "band votes read" ON public.votes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.songs s WHERE s.id = song_id AND s.band_id = public.my_band_id()));
CREATE POLICY "own votes insert" ON public.votes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.songs s WHERE s.id = song_id AND s.band_id = public.my_band_id()));
CREATE POLICY "own votes update" ON public.votes FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own votes delete" ON public.votes FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "band comments read" ON public.comments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.songs s WHERE s.id = song_id AND s.band_id = public.my_band_id()));
CREATE POLICY "own comments insert" ON public.comments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.songs s WHERE s.id = song_id AND s.band_id = public.my_band_id()));
CREATE POLICY "own comments delete" ON public.comments FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)));
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.create_band(_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  IF public.my_band_id() IS NOT NULL THEN RAISE EXCEPTION 'Je zit al in een band'; END IF;
  INSERT INTO public.bands (name, created_by) VALUES (_name, auth.uid()) RETURNING id INTO _id;
  UPDATE public.profiles SET band_id = _id WHERE id = auth.uid();
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.join_band(_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  IF public.my_band_id() IS NOT NULL THEN RAISE EXCEPTION 'Je zit al in een band'; END IF;
  SELECT id INTO _id FROM public.bands WHERE invite_code = lower(trim(_code));
  IF _id IS NULL THEN RAISE EXCEPTION 'Ongeldige uitnodigingscode'; END IF;
  UPDATE public.profiles SET band_id = _id WHERE id = auth.uid();
  RETURN _id;
END $$;

REVOKE EXECUTE ON FUNCTION public.create_band(text), public.join_band(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_band(text), public.join_band(text), public.my_band_id() TO authenticated;