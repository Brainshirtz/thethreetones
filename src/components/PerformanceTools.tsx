import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, Pause, Save, Mic, Hand, Music2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { supabase } from '@/integrations/supabase/client';
import { useAutoscroll, useDragSpeed } from '@/hooks/use-autoscroll';
import { useMetronome, useTuner } from '@/hooks/use-metronome-tuner';
import { toast } from 'sonner';

export function PerformanceTools({ songId, chart }: { songId: string; chart: React.RefObject<HTMLDivElement | null> }) {
 const saved = useQuery({ queryKey: ['chart-preferences', songId], queryFn: async () => {
  const { data, error } = await supabase.from('chart_preferences').select('*').eq('song_id', songId).maybeSingle();
  if (error) throw error; return data;
 }});
 const [draft, setDraft] = useState<{ bpm: number; duration_seconds: number } | null>(null);
 const settings = draft ?? saved.data ?? { bpm: 120, duration_seconds: 180 };
 const { bpm, duration_seconds: duration } = settings;
 const [scrolling, setScrolling] = useState(false);
 const [speed, setSpeed] = useState(1);
 const [expanded, setExpanded] = useState(false);
 const [busy, setBusy] = useState(false);
 const metronome = useMetronome(bpm), tuner = useTuner();
 useAutoscroll(chart, scrolling, duration, speed, () => setScrolling(false));
 const adjust = (delta: number) => setSpeed(s => Math.max(0.25, Math.min(3, s + delta * 0.1)));
 const drag = useDragSpeed(adjust);
 function playScroll() {
  if (scrolling) { setScrolling(false); return; }
  const el = chart.current;
  if (!el || el.scrollHeight <= el.clientHeight + 1) { toast.info('De volledige tekst past al op het scherm.'); return; }
  if (el.scrollTop >= el.scrollHeight - el.clientHeight - 1) el.scrollTop = 0;
  setScrolling(true);
 }
 async function save() {
  if (saved.isPending || saved.error || busy) return;
  setBusy(true);
  try {
   const { data } = await supabase.auth.getUser();
   if (!data.user) throw new Error('Log opnieuw in.');
   const fields = { bpm, duration_seconds: duration };
   const result = saved.data
    ? await supabase.from('chart_preferences').update(fields).eq('song_id', songId).eq('user_id', data.user.id)
    : await supabase.from('chart_preferences').insert({ ...fields, song_id: songId, user_id: data.user.id });
   if (result.error) throw result.error;
   await saved.refetch(); setDraft(null); toast.success('Jouw tempo en speelduur opgeslagen');
  } catch (e) { toast.error(e instanceof Error ? e.message : 'Opslaan mislukt.'); }
  finally { setBusy(false); }
 }
 return <section aria-label="Speelhulpen" className="shrink-0 border-b border-border bg-background px-4 py-2">
  <div className="flex flex-wrap items-center gap-2">
   <Button size="icon" variant={scrolling ? 'secondary' : 'outline'} aria-label={scrolling ? 'Autoscroll pauzeren' : 'Autoscroll starten'} title={scrolling ? 'Autoscroll pauzeren' : 'Autoscroll starten'} onClick={playScroll}>{scrolling ? <Pause /> : <Play />}</Button>
   <span className="text-sm">Autoscroll · {speed.toFixed(1)}×</span>
   <Button size="icon" variant={metronome.running ? 'secondary' : 'outline'} aria-label={metronome.running ? 'Metronoom stoppen' : 'Metronoom starten'} title="Metronoom" onClick={() => { if (!metronome.running) tuner.stop(); void metronome.toggle(); }}><Music2 /></Button>
   <span className={`w-16 text-sm tabular-nums ${metronome.running && metronome.beat % 2 === 1 ? 'text-primary' : 'text-muted-foreground'}`} aria-label={`Tempo ${bpm} BPM`}>{bpm} BPM</span>
   <Button size="sm" variant="outline" onClick={() => { const value = metronome.tap(); if (value) setDraft({ bpm: value, duration_seconds: duration }); }}>Tap</Button>
   <Button size="sm" variant="ghost" className="ml-auto" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Speelhulpen</Button>
  </div>
  {expanded && <div className="mt-3 grid max-h-[30dvh] gap-4 overflow-y-auto pb-2 md:grid-cols-3">
   <div className="space-y-3">
    <Label className="flex items-center justify-between gap-2">Speelduur (seconden)<Input type="number" min={10} max={3600} className="w-24" aria-label="Speelduur in seconden" value={duration} disabled={saved.isPending} onChange={e => setDraft({ bpm, duration_seconds: Math.max(10, Math.min(3600, Number(e.target.value) || 10)) })} /></Label>
    <Label>Snelheid · {speed.toFixed(1)}×</Label><Slider aria-label="Autoscroll snelheid" min={0.25} max={3} step={0.05} value={[speed]} onValueChange={v => setSpeed(v[0] ?? 1)} />
    <div {...drag} role="slider" aria-label="Veegbediening snelheid" aria-valuemin={0.25} aria-valuemax={3} aria-valuenow={speed} tabIndex={0} onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); adjust(e.key === 'ArrowUp' ? 1 : -1); } }} className="flex h-10 touch-none select-none items-center justify-center border border-border text-muted-foreground"><Hand className="h-5 w-5" /></div>
   </div>
   <div className="space-y-3">
    <Label className="flex items-center justify-between gap-2">Tempo (BPM)<Input type="number" min={20} max={300} className="w-24" aria-label="Tempo in BPM" value={bpm} disabled={saved.isPending} onChange={e => setDraft({ bpm: Math.max(20, Math.min(300, Number(e.target.value) || 20)), duration_seconds: duration })} /></Label>
    <div className="flex h-6 gap-2" aria-label={`Tel ${metronome.running ? metronome.beat : 0}`}>{[1, 2, 3, 4].map(n => <span key={n} className={`h-4 w-4 rounded-full ${metronome.running && metronome.beat === n ? 'bg-primary' : 'bg-muted'}`} />)}</div>
    <Button size="sm" disabled={busy || saved.isPending || !!saved.error} onClick={save}><Save className="mr-2 h-4 w-4" />Mijn speelinstellingen opslaan</Button>
    {saved.error && <p className="text-sm text-destructive">Kon jouw speelinstellingen niet laden.</p>}
    {metronome.error && <p role="alert" className="text-sm text-destructive">{metronome.error}</p>}
   </div>
   <div className="space-y-2">
    <Button size="sm" variant={tuner.listening ? 'secondary' : 'outline'} disabled={tuner.busy} onClick={() => { if (tuner.listening) tuner.stop(); else { if (metronome.running) void metronome.toggle(); void tuner.start(); } }}><Mic className="mr-2 h-4 w-4" />{tuner.busy ? 'Microfoon openen…' : tuner.listening ? 'Tuner stoppen' : 'Tuner starten'}</Button>
    <div role="status" className="flex min-h-14 flex-wrap items-baseline gap-3"><strong className="text-2xl text-primary">{tuner.pitch?.note ?? '—'}</strong><span className="text-sm text-muted-foreground">{tuner.pitch ? `${tuner.pitch.cents > 0 ? '+' : ''}${tuner.pitch.cents} cent · ${tuner.pitch.hz} Hz` : tuner.listening ? 'Speel één snaar' : 'A4 = 440 Hz'}</span></div>
    {tuner.error && <p role="alert" className="text-sm text-destructive">{tuner.error}</p>}
   </div>
  </div>}
 </section>;
}
