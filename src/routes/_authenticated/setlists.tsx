import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Plus, ArrowUp, ArrowDown, Trash2, GripVertical, MonitorPlay, ArrowLeft, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { setlistOptions } from '@/lib/setlists';
import { moveItem } from '@/lib/charts';
import { toast } from 'sonner';
import { requireApprovedAccount } from '@/lib/account-approval';
export const Route = createFileRoute('/_authenticated/setlists')({
 head: () => ({ meta: [
  { title: 'Setlists — Threetones' }, { name: 'description', content: 'Stel met je band de volgorde voor repetities en optredens samen.' },
  { property: 'og:title', content: 'Setlists — Threetones' }, { property: 'og:description', content: 'De nummers voor je volgende repetitie of optreden.' },
  { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }
 ] }),
 beforeLoad: ({ context }) => requireApprovedAccount(context.user.id),
 loader: ({ context }) => context.queryClient.ensureQueryData(setlistOptions),
 notFoundComponent: () => <p className="p-8">Deze setlist bestaat niet.</p>,
 component: SetlistsPage,
 errorComponent: ({ error }) => <main className="p-8"><p className="text-destructive">{error instanceof Error ? error.message : 'Kon setlists niet laden.'}</p><Button asChild variant="outline" className="mt-4"><Link to="/band">Mijn band</Link></Button></main>,
});
function SetlistsPage() {
 const { data } = useSuspenseQuery(setlistOptions);
 const qc = useQueryClient();
 const [selected, setSelected] = useState('');
 const [name, setName] = useState('');
 const [busy, setBusy] = useState(false);
 const current = data.sets.find(s => s.id === selected) ?? data.sets[0];
 async function create(e: React.FormEvent) {
  e.preventDefault(); if (!name.trim() || busy || !data.me.band_id) return; setBusy(true);
  const { data: created, error } = await supabase.from('setlists').insert({ band_id: data.me.band_id, name: name.trim() }).select().single();
  if (error) toast.error(error.message); else { setName(''); setSelected(created.id); await qc.invalidateQueries({ queryKey: setlistOptions.queryKey }); }
  setBusy(false);
 }
 return <main className="mx-auto max-w-5xl px-4 py-8 md:px-6">
  <Button asChild variant="ghost" className="mb-5"><Link to="/band"><ArrowLeft className="mr-2 h-4 w-4" />Mijn band</Link></Button>
  <p className="text-sm text-primary">{data.me.bands?.name}</p><h1 className="font-display text-5xl">Setlists</h1>
  <div className="mt-8 grid gap-8 md:grid-cols-[240px_1fr]">
   <aside className="space-y-5">
    <form onSubmit={create} className="flex gap-2"><Input aria-label="Nieuwe setlist" placeholder="Naam nieuwe setlist" maxLength={120} value={name} onChange={e => setName(e.target.value)} /><Button size="icon" title="Setlist aanmaken" aria-label="Setlist aanmaken" disabled={busy || !name.trim()}><Plus /></Button></form>
    <nav aria-label="Setlists" className="flex flex-col gap-1">{data.sets.map(s => <Button className="h-auto justify-start whitespace-normal py-3 text-left" key={s.id} variant={s.id === current?.id ? 'secondary' : 'ghost'} onClick={() => setSelected(s.id)}>{s.name} <span className="ml-auto pl-3 text-muted-foreground">{data.items.filter(i => i.setlist_id === s.id).length}</span></Button>)}</nav>
   </aside>
   {current ? <SetlistEditor key={current.id} setlist={current} library={data} /> : <p className="py-8 text-muted-foreground">Nog geen setlists.</p>}
  </div>
 </main>;
}
type Library = Awaited<ReturnType<NonNullable<typeof setlistOptions.queryFn>>>;
function SetlistEditor({ setlist, library }: { setlist: Library['sets'][number]; library: Library }) {
 const qc = useQueryClient();
 const [name, setName] = useState(setlist.name);
 const [songId, setSongId] = useState('');
 const [busy, setBusy] = useState(false);
 const [dragged, setDragged] = useState<string | null>(null);
 const items = library.items.filter(i => i.setlist_id === setlist.id);
 const available = library.songs.filter(s => !items.some(i => i.song_id === s.id));
 async function run(action: PromiseLike<{ error: { message: string } | null }>) {
  setBusy(true);
  try { const { error } = await action; if (error) toast.error(error.message); else await qc.invalidateQueries({ queryKey: setlistOptions.queryKey }); }
  catch { toast.error('Wijziging niet opgeslagen. Probeer opnieuw.'); }
  finally { setBusy(false); }
 }
 function reorder(from: number, to: number) { if (busy) return; void run(supabase.rpc('reorder_setlist', { _setlist_id: setlist.id, _item_ids: moveItem(items, from, to).map(i => i.id) })); }
 return <section className="min-w-0 space-y-5">
  <div className="flex flex-wrap gap-2"><Input aria-label="Setlistnaam" className="min-w-0 flex-1" maxLength={120} value={name} onChange={e => setName(e.target.value)} />
   <Button variant="outline" size="icon" aria-label="Setlistnaam opslaan" title="Naam opslaan" disabled={busy || !name.trim() || name === setlist.name} onClick={() => run(supabase.from('setlists').update({ name: name.trim() }).eq('id', setlist.id))}><Save /></Button>
   <Button variant="ghost" size="icon" aria-label="Setlist verwijderen" title="Setlist verwijderen" disabled={busy} onClick={() => { if (confirm(`Setlist “${setlist.name}” verwijderen? De nummers blijven behouden.`)) void run(supabase.from('setlists').delete().eq('id', setlist.id)); }}><Trash2 /></Button>
   <Button asChild disabled={!items.length}><Link to="/podium/$setlistId" params={{ setlistId: setlist.id }}><MonitorPlay className="mr-2 h-4 w-4" />Podium</Link></Button>
  </div>
  <div className="flex gap-2"><Select value={songId} onValueChange={setSongId}><SelectTrigger aria-label="Nummer toevoegen" className="min-w-0 flex-1"><SelectValue placeholder="Kies een nummer" /></SelectTrigger><SelectContent>{available.map(s => <SelectItem key={s.id} value={s.id}>{s.title} · {s.artist}</SelectItem>)}</SelectContent></Select>
   <Button size="icon" title="Nummer toevoegen" aria-label="Gekozen nummer toevoegen" disabled={busy || !available.some(s => s.id === songId)} onClick={() => { void run(supabase.from('setlist_items').insert({ band_id: setlist.band_id, setlist_id: setlist.id, song_id: songId, position: Math.max(-1, ...items.map(i => i.position)) + 1 })); setSongId(''); }}><Plus /></Button>
  </div>
  <ol className="divide-y divide-border border-y border-border">{items.map((item, index) => {
   const song = library.songs.find(s => s.id === item.song_id);
   return <li key={item.id} draggable={!busy} onDragStart={() => setDragged(item.id)} onDragEnd={() => setDragged(null)} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragged) reorder(items.findIndex(i => i.id === dragged), index); setDragged(null); }} className="flex items-center gap-2 py-4">
    <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" /><span className="w-5 shrink-0 text-muted-foreground">{index + 1}</span>
    <div className="min-w-0 flex-1"><h2 className="break-words font-semibold">{song?.title ?? 'Nummer niet beschikbaar'}</h2><p className="break-words text-sm text-muted-foreground">{song?.artist} {song?.song_key && `· ${song.song_key}`}</p></div>
    <div className="flex shrink-0"><Button size="icon" variant="ghost" title="Omhoog" aria-label={`${song?.title} omhoog`} disabled={busy || index === 0} onClick={() => reorder(index, index - 1)}><ArrowUp className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title="Omlaag" aria-label={`${song?.title} omlaag`} disabled={busy || index === items.length - 1} onClick={() => reorder(index, index + 1)}><ArrowDown className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title="Uit setlist verwijderen" aria-label={`${song?.title} uit setlist verwijderen`} disabled={busy} onClick={() => run(supabase.from('setlist_items').delete().eq('id', item.id))}><Trash2 className="h-4 w-4" /></Button></div>
   </li>;
  })}</ol>
  {!items.length && <p className="text-muted-foreground">Deze setlist bevat nog geen nummers.</p>}
 </section>;
}
