import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export const setlistOptions = queryOptions({
 queryKey: ['setlist-library'],
 queryFn: async () => {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error('Log opnieuw in.');
  const { data: me, error } = await supabase.from('profiles').select('id, band_id, bands(name)').eq('id', auth.user.id).single();
  if (error) throw error;
  if (!me.band_id) throw new Error('Sluit eerst aan bij een band via Mijn band.');
  const [sets, items, songs] = await Promise.all([
   supabase.from('setlists').select('*').eq('band_id', me.band_id).order('created_at', { ascending: false }),
   supabase.from('setlist_items').select('*').eq('band_id', me.band_id).order('position').order('id'),
   supabase.from('songs').select('id,title,artist,song_key,lyrics,chords,status,tags,bpm,duration_seconds').eq('band_id', me.band_id).order('title'),
  ]);
  if (sets.error) throw sets.error; if (items.error) throw items.error; if (songs.error) throw songs.error;
  return { me, sets: sets.data, items: items.data, songs: songs.data };
 }
});
