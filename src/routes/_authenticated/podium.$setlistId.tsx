import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize, Minimize, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { setlistOptions } from '@/lib/setlists';
import { ChartViewer } from '@/components/ChartViewer';
import { PerformanceTools } from '@/components/PerformanceTools';
import { toast } from 'sonner';
import { requireApprovedAccount } from '@/lib/account-approval';

export const Route = createFileRoute('/_authenticated/podium/$setlistId')({
 head: () => ({ meta: [
  { title: 'Podium — Threetones' },
  { name: 'description', content: 'Speel je setlist met grote songteksten, getransponeerde akkoorden en schermvullende weergave.' },
  { property: 'og:title', content: 'Podium — Threetones' },
  { property: 'og:description', content: 'Songteksten en akkoorden voor je optreden.' },
  { property: 'og:type', content: 'website' },
  { name: 'twitter:card', content: 'summary' },
 ] }),
 beforeLoad: ({ context }) => requireApprovedAccount(context.user.id),
 loader: ({ context }) => context.queryClient.ensureQueryData(setlistOptions),
 notFoundComponent: () => <p className="p-8">Deze setlist bestaat niet.</p>,
 component: PodiumPage,
 errorComponent: ({ error }) => <main className="p-8"><p>{error instanceof Error ? error.message : 'Kon podium niet laden.'}</p><Button asChild><Link to="/setlists">Setlists</Link></Button></main>,
});

function PodiumPage() {
 const { setlistId } = Route.useParams();
 const { data } = useSuspenseQuery(setlistOptions);
 const setlist = data.sets.find(s => s.id === setlistId);
 const songs = data.items.filter(i => i.setlist_id === setlistId).flatMap(i => {
  const song = data.songs.find(s => s.id === i.song_id);
  return song ? [song] : [];
 });
 const [index, setIndex] = useState(0);
 const [fullscreen, setFullscreen] = useState(false);
 const [clean, setClean] = useState(false);
 const [scrolling, setScrolling] = useState(false);
 function restoreControls() { setClean(false); setScrolling(false); }
 function changeScrolling(value: boolean) { setScrolling(value); if (value) setClean(true); }
 const root = useRef<HTMLDivElement>(null);
 const chart = useRef<HTMLDivElement>(null);
 const song = songs[index];

 useEffect(() => {
  const update = () => {
   setFullscreen(!!document.fullscreenElement);
   if (!document.fullscreenElement) { setClean(false); setScrolling(false); }
  };
  const keydown = (event: KeyboardEvent) => { if (event.key === 'Escape') { setClean(false); setScrolling(false); } };
  document.addEventListener('keydown', keydown);
  document.addEventListener('fullscreenchange', update);
  return () => {
   document.removeEventListener('fullscreenchange', update);
   document.removeEventListener('keydown', keydown);
   if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };
 }, []);
 useEffect(() => { chart.current?.scrollTo({ top: 0 }); setScrolling(false); setClean(false); }, [index]);

 async function toggleFullscreen() {
  setClean(true);
  try {
   if (document.fullscreenElement) { await document.exitFullscreen(); return; }
   if (!root.current?.requestFullscreen) {
    toast.info('De rustige speelmodus vult de app; je browser ondersteunt geen volledige schermvulling.');
    return;
   }
   await root.current.requestFullscreen();
  } catch { toast.info('Schermvulling niet beschikbaar; de podiumweergave blijft geopend.'); }
 }

 return <div ref={root} className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
  <header hidden={clean} style={clean ? { display: 'none' } : undefined} className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
   <div className="min-w-0"><p className="truncate text-sm text-muted-foreground">{setlist?.name ?? 'Setlist niet beschikbaar'}</p><p className="text-sm text-primary">{songs.length ? `${index + 1} / ${songs.length}` : 'Geen nummers'}</p></div>
   <div className="flex shrink-0 items-center gap-1">
    <Button variant="ghost" size="icon" title={fullscreen ? 'Schermvulling verlaten' : 'Schermvullend'} aria-label={fullscreen ? 'Schermvulling verlaten' : 'Schermvullend'} onClick={toggleFullscreen}>{fullscreen ? <Minimize /> : <Maximize />}</Button>
    <Button asChild variant="ghost" size="icon" title="Podium sluiten"><Link to="/setlists" aria-label="Podium sluiten"><X /></Link></Button>
   </div>
  </header>
  {song && <>
   <div className="shrink-0 px-4 py-3 md:px-8"><h1 className="break-words font-display text-4xl md:text-5xl">{song.title}</h1><p className="mt-1 break-words text-lg text-muted-foreground">{song.artist}</p></div>
   <PerformanceTools key={song.id} songId={song.id} defaultDuration={song.duration_seconds} defaultBpm={song.bpm} hidden={clean} scrolling={scrolling} onScrollingChange={changeScrolling} chart={chart} />
  </>}
  <div ref={chart} onClick={() => { if (clean) restoreControls(); }} className="min-h-0 flex-1 overflow-y-auto">
   <main className="mx-auto max-w-5xl px-4 py-6 md:px-8">
    {song ? <ChartViewer key={song.id} song={song} large hideControls={clean} /> : <p className="text-muted-foreground">Geen nummer beschikbaar in deze setlist.</p>}
   </main>
  </div>
  <footer hidden={clean} style={clean ? { display: 'none' } : undefined} className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-3">
   <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft className="mr-1 h-4 w-4" />Vorige</Button>
   <span className="min-w-0 truncate text-sm text-muted-foreground">{songs[index + 1]?.title}</span>
   <Button disabled={index >= songs.length - 1} onClick={() => setIndex(index + 1)}>Volgende<ChevronRight className="ml-1 h-4 w-4" /></Button>
  </footer>
 </div>;
}
