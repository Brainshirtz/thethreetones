import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Minus, Plus, Save, RotateCcw, Guitar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { chartSteps, chartSegments, performanceChart, transposeChart, transposeChord } from '@/lib/charts';
import { validChordToken } from '@/lib/chord-detect';
import { ChordDiagram } from '@/components/ChordDiagram';
import { toast } from 'sonner';
export type ChartSong = { id: string; song_key: string | null; lyrics: string | null; chords: string | null; bpm?: number; duration_seconds?: number };
export function ChartViewer({ song, large = false, hideControls = false }: { song: ChartSong; large?: boolean; hideControls?: boolean }) {
 const saved = useQuery({ queryKey: ['chart-preferences', song.id], queryFn: async () => {
  const { data, error } = await supabase.from('chart_preferences').select('*').eq('song_id', song.id).maybeSingle();
  if (error) throw error; return data;
 }});
 const [draft, setDraft] = useState<{ transpose: number; capo: number } | null>(null);
 const [font, setFont] = useState(large ? 2 : 0);
 const [showDiagrams, setShowDiagrams] = useState(false);
 const [busy, setBusy] = useState(false);
 const settings = draft ?? saved.data ?? { transpose: 0, capo: 0 };
 const { transpose, capo } = settings;
 const steps = chartSteps(transpose, capo);
 async function save() {
  setBusy(true);
  try {
   const { data } = await supabase.auth.getUser();
   if (!data.user) throw new Error('Log opnieuw in.');
   const { error } = saved.data
    ? await supabase.from('chart_preferences').update({ transpose, capo }).eq('user_id', data.user.id).eq('song_id', song.id)
    : await supabase.from('chart_preferences').insert({ user_id: data.user.id, song_id: song.id, transpose, capo, bpm: song.bpm ?? 120, duration_seconds: song.duration_seconds ?? 180 });
   if (error) throw error;
   await saved.refetch(); setDraft(null); toast.success('Jouw instellingen opgeslagen');
  } catch (error) { toast.error(error instanceof Error ? error.message : 'Opslaan mislukt'); }
  finally { setBusy(false); }
 }
 const sizes = ['text-base', 'text-xl', 'text-2xl', 'text-3xl'];
 return <section className="space-y-4">
  <div hidden={hideControls} style={hideControls ? { display: 'none' } : undefined} className="flex flex-wrap items-center gap-3 border-b border-border pb-3">
   <div className="flex items-center gap-2"><Button size="icon" variant="outline" title="Halve toon lager" aria-label="Halve toon lager" disabled={saved.isPending || transpose <= -12} onClick={() => setDraft({ transpose: transpose - 1, capo })}><Minus /></Button>
    <span className="min-w-24 text-center text-sm">{song.song_key ? transposeChord(song.song_key, transpose) : 'Transpositie'} · {transpose > 0 ? '+' : ''}{transpose}</span>
    <Button size="icon" variant="outline" title="Halve toon hoger" aria-label="Halve toon hoger" disabled={saved.isPending || transpose >= 12} onClick={() => setDraft({ transpose: transpose + 1, capo })}><Plus /></Button></div>
   <Label className="flex items-center gap-2">Capo<Input aria-label="Capo" type="number" min={0} max={12} className="w-20" value={capo} disabled={saved.isPending} onChange={e => setDraft({ transpose, capo: Math.max(0, Math.min(12, Number(e.target.value) || 0)) })} /></Label>
   <span className="text-sm text-muted-foreground">Grepen: {song.song_key ? transposeChord(song.song_key, steps) : `${steps > 0 ? '+' : ''}${steps}`}</span>
   <Button variant="outline" size="icon" aria-label="Instellingen herstellen" title="Instellingen herstellen" onClick={() => setDraft({ transpose: 0, capo: 0 })}><RotateCcw /></Button>
   <Button size="sm" disabled={busy || saved.isPending} onClick={save}><Save className="mr-2 h-4 w-4" />Mijn instellingen opslaan</Button>
   <div className="flex gap-1"><Button variant="ghost" size="icon" title="Kleinere tekst" aria-label="Kleinere tekst" disabled={font === 0} onClick={() => setFont(font - 1)}><Minus /></Button><Button variant="ghost" size="icon" title="Grotere tekst" aria-label="Grotere tekst" disabled={font === 3} onClick={() => setFont(font + 1)}><Plus /></Button></div>
   <Button variant={showDiagrams ? 'secondary' : 'ghost'} size="sm" title="Akkoordendiagrammen" aria-label="Akkoordendiagrammen tonen" onClick={() => setShowDiagrams(!showDiagrams)}><Guitar className="mr-2 h-4 w-4" />Diagrammen</Button>
  </div>
  {showDiagrams && !hideControls && <DiagramStrip chart={song.chords ?? ''} transpose={steps} />}
  {saved.error && <p className="text-destructive">Kon jouw instellingen niet laden.</p>}
  {!song.chords && !song.lyrics && <p className="text-muted-foreground">Nog geen tekst of akkoorden voor dit nummer.</p>}
  {large ? <pre aria-label="Podiumtekst" className={`whitespace-pre-wrap break-words font-mono leading-relaxed text-stage-lyrics ${sizes[font]}`}>
   {chartSegments(transposeChart(performanceChart(song.chords, song.lyrics), steps)).map((part, index) => <span key={index} className={part.chord ? 'text-primary' : 'text-stage-lyrics'}>{part.text}</span>)}
  </pre> : <>
   {song.chords && <pre className={`whitespace-pre-wrap break-words font-mono leading-relaxed text-primary ${sizes[font]}`}>{transposeChart(song.chords, steps)}</pre>}
   {song.lyrics && <pre className={`whitespace-pre-wrap break-words font-sans leading-relaxed ${sizes[font]}`}>{transposeChart(song.lyrics, steps)}</pre>}
  </>}
 </section>;
}

function DiagramStrip({ chart, transpose }: { chart: string; transpose: number }) {
  const chords = new Set<string>();
  for (const line of chart.split('\n')) {
    if (/\[[^\]]+\]/.test(line)) {
      for (const m of line.matchAll(/\[([^\]]+)\]/g)) { const c = m[1]; if (c && validChordToken(c)) chords.add(c); }
    } else {
      const tokens = line.trim().split(/\s+/).filter(t => !/^[|:./%\-]+$/.test(t));
      if (tokens.length && tokens.every(validChordToken)) tokens.forEach(t => chords.add(t));
    }
    if (chords.size >= 8) break;
  }
  const list = [...chords].slice(0, 8).map(c => transposeChord(c, transpose));
  if (!list.length) return null;
  return <div className="flex flex-wrap gap-2">{list.map(c => <ChordDiagram key={c} chord={c} />)}</div>;
}
