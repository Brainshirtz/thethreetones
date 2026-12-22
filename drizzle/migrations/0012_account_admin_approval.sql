CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL, UNIQUE(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
INSERT INTO public.user_roles(user_id,role) SELECT p.id,'admin' FROM public.profiles p JOIN public.bands b ON b.created_by=p.id WHERE p.id='c8ba1838-2f91-4b3c-9308-ec8a6009edde' GROUP BY p.id;
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
CREATE POLICY "read own role" ON public.user_roles FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE TABLE public.account_approvals (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX account_approvals_status_created_idx ON public.account_approvals(status,created_at,user_id); CREATE INDEX account_approvals_reviewer_idx ON public.account_approvals(reviewed_by);
GRANT SELECT ON public.account_approvals TO authenticated; GRANT ALL ON public.account_approvals TO service_role;
ALTER TABLE public.account_approvals ENABLE ROW LEVEL SECURITY;
INSERT INTO public.account_approvals(user_id,status) SELECT id,'approved' FROM public.profiles;
CREATE POLICY "read own approval or admin" ON public.account_approvals FOR SELECT TO authenticated USING(user_id=(select auth.uid()) OR public.has_role((select auth.uid()),'admin'));
CREATE FUNCTION public.is_account_approved() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.account_approvals WHERE user_id=auth.uid() AND status='approved') $$;
REVOKE ALL ON FUNCTION public.is_account_approved() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.is_account_approved() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
INSERT INTO public.profiles(id,display_name) VALUES(NEW.id,COALESCE(NEW.raw_user_meta_data->>'display_name',NEW.raw_user_meta_data->>'full_name',split_part(NEW.email,'@',1)));
INSERT INTO public.account_approvals(user_id) VALUES(NEW.id); RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.my_band_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT p.band_id FROM public.profiles p JOIN public.account_approvals a ON a.user_id=p.id WHERE p.id=auth.uid() AND a.status='approved' $$;
CREATE OR REPLACE FUNCTION public.create_band(_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _id uuid; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
IF NOT public.is_account_approved() THEN RAISE EXCEPTION 'Je account is nog niet goedgekeurd'; END IF;
IF public.my_band_id() IS NOT NULL THEN RAISE EXCEPTION 'Je zit al in een band'; END IF;
INSERT INTO public.bands(name,created_by) VALUES(_name,auth.uid()) RETURNING id INTO _id; UPDATE public.profiles SET band_id=_id WHERE id=auth.uid(); RETURN _id; END $$;
CREATE OR REPLACE FUNCTION public.join_band(_code text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _id uuid; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
IF NOT public.is_account_approved() THEN RAISE EXCEPTION 'Je account is nog niet goedgekeurd'; END IF;
IF public.my_band_id() IS NOT NULL THEN RAISE EXCEPTION 'Je zit al in een band'; END IF;
SELECT id INTO _id FROM public.bands WHERE invite_code=lower(trim(_code)); IF _id IS NULL THEN RAISE EXCEPTION 'Ongeldige uitnodigingscode'; END IF;
UPDATE public.profiles SET band_id=_id WHERE id=auth.uid(); RETURN _id; END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['bands','songs','votes','comments','chart_preferences','setlists','setlist_items'] LOOP EXECUTE format('CREATE POLICY "approved accounts only" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_approved()) WITH CHECK (public.is_account_approved())',t); END LOOP; END $$;
CREATE FUNCTION public.list_account_requests() RETURNS TABLE(user_id uuid,display_name text,email text,status text,created_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.is_account_approved() OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Alleen de beheerder kan aanmeldingen bekijken'; END IF;
RETURN QUERY SELECT a.user_id,p.display_name,u.email::text,a.status,a.created_at FROM public.account_approvals a JOIN public.profiles p ON p.id=a.user_id JOIN auth.users u ON u.id=a.user_id WHERE a.status='pending' ORDER BY a.created_at,a.user_id LIMIT 100; END $$;
CREATE FUNCTION public.review_account(_user_id uuid,_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.is_account_approved() OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Alleen de beheerder kan accounts beoordelen'; END IF;
IF _status NOT IN ('approved','rejected') OR _status IS NULL THEN RAISE EXCEPTION 'Ongeldige beoordeling'; END IF;
UPDATE public.account_approvals SET status=_status,reviewed_by=auth.uid(),reviewed_at=now() WHERE user_id=_user_id AND status='pending'; IF NOT FOUND THEN RAISE EXCEPTION 'Deze aanvraag is al beoordeeld of bestaat niet'; END IF; END $$;
REVOKE ALL ON FUNCTION public.list_account_requests(),public.review_account(uuid,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.list_account_requests(),public.review_account(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;