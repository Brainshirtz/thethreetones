/*
# OnSong-inspired features: custom tags, playback metadata, synced stage sessions

1. Plain-English summary
- Custom metadata: every song gets a free-form `tags` list (band-invented labels like
  'jaren 80' or 'request') plus `bpm` (tempo) and `duration_seconds` (song length),
  used by the metronome and the autoscroll teleprompter on the stage screen.
- New table `setlist_sessions`: stores which song of a setlist is currently on stage,
  so all logged-in band members see the same song in the podium view (realtime).

2. Modified tables
- `songs`: + tags text[] NOT NULL DEFAULT '{}', bpm integer NULL, duration_seconds integer NULL.

3. New tables
- `setlist_sessions`: one row per setlist (setlist_id UNIQUE) with song_id, updated_by,
  updated_at (auto-bumped by trigger so realtime subscriptions fire on every change).

4. Security
- RLS on `setlist_sessions`, band-scoped ALL policy for `authenticated`.
- Grants: full CRUD to authenticated, ALL to service_role.
- songs columns inherit the existing band-scoped songs policies.

5. Notes
- Idempotent via IF NOT EXISTS / DO-block; no destructive changes.
*/
ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS bpm integer CHECK (bpm IS NULL OR (bpm >= 20 AND bpm <= 300)),
  ADD COLUMN IF NOT EXISTS duration_seconds integer CHECK (duration_seconds IS NULL OR (duration_seconds >= 0 AND duration_seconds <= 3600));

CREATE TABLE IF NOT EXISTS public.setlist_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setlist_id uuid NOT NULL UNIQUE,
  band_id uuid NOT NULL,
  song_id uuid,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (setlist_id, band_id) REFERENCES public.setlists(id, band_id) ON DELETE CASCADE,
  FOREIGN KEY (song_id) REFERENCES public.songs(id) ON DELETE CASCADE,
  FOREIGN KEY (updated_by) REFERENCES public.profiles(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS setlist_sessions_band_idx ON public.setlist_sessions(band_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.setlist_sessions TO authenticated;
GRANT ALL ON public.setlist_sessions TO service_role;

ALTER TABLE public.setlist_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "band setlist sessions" ON public.setlist_sessions;
CREATE POLICY "band setlist sessions" ON public.setlist_sessions
  FOR ALL TO authenticated
  USING (band_id = (select public.my_band_id()))
  WITH CHECK (band_id = (select public.my_band_id()));

CREATE OR REPLACE FUNCTION public.touch_setlist_session() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS touch_setlist_session ON public.setlist_sessions;
CREATE TRIGGER touch_setlist_session BEFORE UPDATE ON public.setlist_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_setlist_session();