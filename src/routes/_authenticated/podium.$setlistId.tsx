import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize, Minimize, X, Play, Pause, Gauge, Guitar, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { supabase } from '@/integrations/supabase/client';
import { setlistOptions } from '@/lib/setlists';
import { ChartViewer } from '@/components/ChartViewer';
import { useAutoscroll, useDragSpeed } from '@/hooks/use-autoscroll';
import { useMetronome, useTuner } from '@/hooks/use-metronome-tuner';
import { toast } from 'sonner';
export const Route = createFileRoute('/_authenticated/podium/$setlistId')({
 head: () => ({ meta: [ { title: 'Podium — Threetones' }, { name: 'description', content: 'Speel je setlist met grote songteksten, autoscroll, metronoom en gesynchroniseerde weergave.' }, { property: 'og:title', content: 'Podium — Threetones' }, { property: 'og:description', content: 'Songteksten en akkoorden voor je optreden.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' } ] }),
 loader: ({ context }) => context.queryClient.ensureQueryData(setlistOptions),
 component: PodiumPage,
 errorComponent: ({ error }) => <main className="p-8"><p>{error instanceof Error ? error.message : 'Kon podium niet laden.'}</p><Button asChild><Link to="/setlists">Setlists</Link></Button></main>,
});
function PodiumPage() {
 const { setlistId } = Route.useParams();
 const { data } = useSuspenseQuery(setlistOptions);
 const qc = useQueryClient();
 const set = data.sets.find(s => s.id === setlistId);
 const songs = data.items.filter(i => i.setlist_id === setlistId).flatMap(i => { const song = data.songs.find(s => s.id === i.song_id); return song ? [song] : []; });

 // Gesynchroniseerde weergave: welke song nu "op het podium" staat, gedeeld via de band.
 const [syncIndex, setSyncIndex] = useState<number | null>(null);
 const sessionId = useRef<string | null>(null);
 const index = syncIndex ?? 0;
 const setIndex = (i: number) => { setSyncIndex(i); void publishIndex(i); };
 const [following, setFollowing] = useState(true);

 useEffect(() => {
  let channel: ReturnType<typeof supabase.channel> | null = null;
  let cancelled = false;
  (async () => {
   const { data: auth } = await supabase.auth.getUser();
   const meId = auth.user?.id;
   // Bestaande sessie ophalen of aanmaken voor deze setlist
   const { data: existing } = await supabase.from('setlist_sessions').select('*').eq('setlist_id', setlistId).maybeSingle();
   if (cancelled) return;
   let row = existing;
   if (!row) {
    const { data: created } = await supabase.from('setlist_sessions').insert({ setlist_id: setlistId, band_id: data.me.band_id!, song_id: songs[0]?.id ?? null, updated_by: meId ?? null }).select().single();
    row = created;
   }
   if (!row) return;
   sessionId.current = row.id;
   const songIds = songs.map(s => s.id);
   setSyncIndex(Math.max(0, songIds.indexOf(row.song_id ?? '')));
   channel = supabase.channel(`podium-${setlistId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'setlist_sessions', filter: `setlist_id=eq.${setlistId}` }, payload => {
     const row = (payload.new ?? payload.old) as { song_id: string | null; updated_by: string | null };
     if (row.updated_by === meId) return;
     const i = songs.map(s => s.id).indexOf(row.song_id ?? '');
     if (i >= 0) { setSyncIndex(i); toast.info('De band is naar een ander nummer gegaan.'); }
    })
    .subscribe();
  })();
  return () => { cancelled = true; void supabase.removeChannel(channel as never); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [setlistId]);

 async function publishIndex(i: number) {
  const songId = songs[i]?.id ?? null;
  const { data: auth } = await supabase.auth.getUser();
  if (!sessionId.current || !songId) return;
  await supabase.from('setlist_sessions').update({ song_id: songId, updated_by: auth.user?.id ?? null }).eq('id', sessionId.current);
 }

 const [fullscreen, setFullscreen] = useState(false);
 const root = useRef<HTMLDivElement>(null);
 const chart = useRef<HTMLDivElement>(null);
 const song = songs[index];
 const duration = song?.duration_seconds ?? null;

 // Autoscroll: snelheid afgeleid van duur van het nummer (pagina in duur seconden doorlopen)
 const [autoscrollOn, setAutoscrollOn] = useState(false);
 const baseSpeed = duration ? 100 / Math.max(10, duration) : 3;
 const { speed, setSpeed } = useAutoscroll(chart, autoscrollOn, baseSpeed);
 const drag = useDragSpeed((d) => setSpeed((s) => Math.max(0.5, Math.min(20, s + d))));
 const metronome = useMetronome(song?.bpm ?? 120);
 const [bpm, setBpm] = useState<number | null>(song?.bpm ?? null);
 useEffect(() => { setBpm(song?.bpm ?? null); }, [song?.id]); // eslint-disable-line react-hooks/exhaustive-deps
 const tuner = useTuner();

 useEffect(() => {
  const update = () => setFullscreen(!!document.fullscreenElement);
  document.addEventListener('fullscreenchange', update);
  return () => { document.removeEventListener('fullscreenchange', update); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
 }, []);
 useEffect(() => { chart.current?.scrollTo({ top: 0 }); setAutoscrollOn(false); }, [index]);
 async function toggleFullscreen() {
  if (document.fullscreenElement) { await document.exitFullscreen(); return; }
  if (!root.current?.requestFullscreen) { toast.info('Je browser ondersteunt geen schermvulling. De podiumweergave vult wel de app.'); return; }
  try { await root.current.requestFullscreen(); } catch { toast.info('Schermvulling niet beschikbaar; de podiumweergave blijft geopend.'); }
 }
 return <div ref={root} className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
  <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
   <div className="min-w-0"><p className="truncate text-sm text-muted-foreground">{set?.name ?? 'Setlist niet beschikbaar'}</p><p className="text-sm text-primary">{songs.length ? `${index + 1} / ${songs.length}` : 'Geen nummers'}</p></div>
   <div className="flex flex-wrap items-center gap-1">
    <Button variant={following ? 'secondary' : 'ghost'} size="sm" title="Gesynchroniseerd volgen" aria-label="Gesynchroniseerde weergave volgen" onClick={() => setFollowing(!following)}><Smartphone className="mr-1 h-4 w-4" />{following ? 'Gevolgd' : 'Vrij'}</Button>
    <Button variant="ghost" size="icon" title={fullscreen ? 'Schermvulling verlaten' : 'Schermvullend'} aria-label={fullscreen ? 'Schermvulling verlaten' : 'Schermvullend'} onClick={toggleFullscreen}>{fullscreen ? <Minimize /> : <Maximize />}</Button>
    <Button asChild variant="ghost" size="icon" title="Podium sluiten"><Link to="/setlists" aria-label="Podium sluiten"><X /></Link></Button>
   </div>
  </header>
  <div ref={chart} className="min-h-0 flex-1 overflow-y-auto touch-none" {...(autoscrollOn ? drag : {})}>
   <main className="mx-auto max-w-5xl px-4 py-6 md:px-8">
    {song ? <><h1 className="break-words font-display text-5xl">{song.title}</h1><p className="mb-6 mt-2 text-lg text-muted-foreground">{song.artist}{bpm ? ` · ${bpm} BPM` : ''}</p><ChartViewer key={song.id} song={song} large /></> : <p className="text-muted-foreground">Geen nummer beschikbaar in deze setlist.</p>}
   </main>
  </div>
  {/* Autoscroll-knop: duur-gebaseerde snelheid; sleep op de chart om te finetunen */}
  <div className="flex shrink-0 items-center gap-4 border-t border-border px-4 py-2">
   <Button variant="outline" size="sm" onClick={() => setAutoscrollOn(!autoscrollOn)}>{autoscrollOn ? <Pause className="mr-1 h-4 w-4" /> : <Play className="mr-1 h-4 w-4" />}{autoscrollOn ? 'Pause' : 'Autoscroll'}</Button>
   <Gauge className="h-4 w-4 shrink-0 text-muted-foreground" />
   <Slider aria-label="Scrollsnelheid" className="min-w-24 flex-1" value={[speed]} min={0.5} max={20} step={0.5} onValueChange={(v: number[]) => { const s = v[0]; if (typeof s === "number") setSpeed(s); }} />
   <span className="w-10 text-right text-xs text-muted-foreground">{speed.toFixed(1)}</span>
   <div className="flex items-center gap-2">
    <Button variant={metronome.running ? 'secondary' : 'outline'} size="sm" onClick={metronome.toggle}>{metronome.running ? <Pause className="mr-1 h-4 w-4" /> : <Guitar className="mr-1 h-4 w-4" />}Metronoom</Button>
    <Input aria-label="Tempo BPM" type="number" min={20} max={300} className="w-20" value={bpm ?? ''} placeholder="BPM" onChange={(e) => setBpm(Number(e.target.value) || null)} />
    <Button variant="outline" size="sm" onClick={() => { const t = metronome.tap(); if (t) setBpm(t); }}>Tap</Button>
   </div>
   <Button variant={tuner.listening ? 'secondary' : 'outline'} size="sm" onClick={() => (tuner.listening ? tuner.stop() : void tuner.start())}>{tuner.listening ? 'Stemmen stoppen' : 'Stemmen'}</Button>
  </div>
  {tuner.listening && <div className="shrink-0 border-t border-border px-4 py-2 text-center text-sm">
   {tuner.pitch ? <><span className="font-display text-3xl text-primary">{tuner.pitch.note}</span> <span className={Math.abs(tuner.pitch.cents) <= 5 ? 'text-success' : 'text-warning'}>{tuner.pitch.cents > 0 ? '+' : ''}{tuner.pitch.cents} cent</span></> : <span className="text-muted-foreground">Speel een toon om te stemmen…</span>}
  </div>}
  <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-3">
   <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft className="mr-1 h-4 w-4" />Vorige</Button>
   <span className="min-w-0 truncate text-sm text-muted-foreground">{songs[index + 1]?.title}</span>
   <Button disabled={index >= songs.length - 1} onClick={() => setIndex(index + 1)}>Volgende<ChevronRight className="ml-1 h-4 w-4" /></Button>
  </footer>
 </div>;
}
