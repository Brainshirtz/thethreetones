import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { ARRANGEMENTS, GENRES, KEYS, searchSongs, type SearchHit } from "@/lib/song-options";
import { cn } from "@/lib/utils";
import type { SongRow } from "@/components/SongCard";
import { DurationControl } from "@/components/DurationControl";

export function SuggestDialog({ bandId, userId, song }: { bandId: string; userId: string; song?: SongRow }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const init = () => ({ title: song?.title ?? "", artist: song?.artist ?? "", duration_seconds: song?.duration_seconds ?? 180, bpm: song?.bpm ?? 120, song_key: song?.song_key ?? "", genre: song?.genre ?? "", arrangement: song?.arrangement ?? ([] as string[]), notes: song?.notes ?? "", artwork_url: song?.artwork_url ?? "", preview_url: song?.preview_url ?? "", external_url: song?.external_url ?? "" });
  const [f, setF] = useState(init);

  async function doSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    try { setHits(await searchSongs(q)); } catch { toast.error("Zoeken mislukt"); }
    setSearching(false);
  }
  function pick(h: SearchHit) {
    setF({ ...f, title: h.title, artist: h.artist, artwork_url: h.artwork ?? "", preview_url: h.preview ?? "", external_url: h.url ?? "" });
    setHits([]);
  }
  function toggle(a: string) {
    setF({ ...f, arrangement: f.arrangement.includes(a) ? f.arrangement.filter((x) => x !== a) : [...f.arrangement, a] });
  }
  async function save() {
    const fields = {
      title: f.title.trim(), artist: f.artist.trim(),
      duration_seconds: f.duration_seconds, bpm: f.bpm,
      song_key: f.song_key || null, genre: f.genre || null, arrangement: f.arrangement, notes: f.notes || null,
      artwork_url: f.artwork_url || null, preview_url: f.preview_url || null, external_url: f.external_url || null,
    };
    const { error } = song
      ? await supabase.from("songs").update(fields).eq("id", song.id)
      : await supabase.from("songs").insert({ ...fields, band_id: bandId, suggested_by: userId });
    if (error) { toast.error(error.message); return; }
    // Refresh only changed playback defaults; preserve every other personal field.
    if (song && (f.duration_seconds !== song.duration_seconds || f.bpm !== song.bpm)) {
      const playback = {
        ...(f.duration_seconds !== song.duration_seconds ? { duration_seconds: f.duration_seconds } : {}),
        ...(f.bpm !== song.bpm ? { bpm: f.bpm } : {}),
      };
      const { error: preferenceError } = await supabase.from('chart_preferences')
        .update(playback).eq('song_id', song.id).eq('user_id', userId);
      if (preferenceError) toast.error('Nummer opgeslagen, maar jouw podiuminstellingen kon niet worden bijgewerkt.');
      await qc.invalidateQueries({ queryKey: ['chart-preferences', song.id] });
    }
    toast.success(song ? "Nummer bijgewerkt!" : "Nummer voorgesteld!");
    qc.invalidateQueries({ queryKey: ["songs", bandId] });
    qc.invalidateQueries({ queryKey: ['setlist-library'] });
    setOpen(false); setQ(""); setHits([]);
    if (!song) setF(init());
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o && song) setF(init()); }}>
      <DialogTrigger asChild>{song
        ? <Button size="sm" variant="ghost"><Pencil className="mr-1 h-4 w-4" />Bewerken</Button>
        : <Button><Plus className="mr-2 h-4 w-4" />Nummer voorstellen</Button>}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle className="font-display text-3xl">{song ? "Nummer bewerken" : "Nummer voorstellen"}</DialogTitle></DialogHeader>
        <form onSubmit={doSearch} className="flex gap-2">
          <Input placeholder="Zoek online op titel of artiest…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button type="submit" variant="secondary" size="icon" aria-label="Zoeken">{searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}</Button>
        </form>
        {hits.length > 0 && (
          <ul className="max-h-60 space-y-1 overflow-y-auto rounded-md border border-border p-1">
            {hits.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => pick(h)} className="flex w-full items-center gap-3 rounded p-2 text-left hover:bg-secondary">
                  {h.artwork && <img src={h.artwork} alt="" className="h-10 w-10 rounded" />}
                  <span className="min-w-0"><span className="block truncate font-medium">{h.title}</span><span className="block truncate text-xs text-muted-foreground">{h.artist}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1"><Label>Titel *</Label><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="col-span-2 sm:col-span-1"><Label>Artiest</Label><Input value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} /></div>
          <div>
            <Label>Toonsoort</Label>
            <Select value={f.song_key} onValueChange={(v) => setF({ ...f, song_key: v })}>
              <SelectTrigger><SelectValue placeholder="Kies…" /></SelectTrigger>
              <SelectContent>{KEYS.map((k) => <SelectItem key={k} value={k}>{k.endsWith("m") ? `${k.slice(0, -1)} mineur` : `${k} majeur`}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Type</Label>
            <Select value={f.genre} onValueChange={(v) => setF({ ...f, genre: v })}>
              <SelectTrigger><SelectValue placeholder="Kies…" /></SelectTrigger>
              <SelectContent>{GENRES.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Speelduur</Label>
          <DurationControl duration={f.duration_seconds} disabled={false} onChange={seconds => setF({ ...f, duration_seconds: seconds })} />
          <p className="text-xs text-muted-foreground">Standaardduur voor de band. In Podium kun je deze voor jezelf aanpassen.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="song-bpm">Tempo (BPM)</Label>
          <Input id="song-bpm" type="number" min={20} max={300} value={f.bpm} onChange={e => setF({ ...f, bpm: Math.max(20, Math.min(300, Number(e.target.value) || 20)) })} />
          <p className="text-xs text-muted-foreground">Standaardtempo voor de band. In Podium kun je dit voor jezelf aanpassen.</p>
        </div>
        <div>
          <Label>Uitvoering</Label>
          <div className="mt-2 flex flex-wrap gap-2">
            {ARRANGEMENTS.map((a) => (
              <button type="button" key={a} onClick={() => toggle(a)}
                className={cn("rounded-full border px-3 py-1 text-sm", f.arrangement.includes(a) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <div><Label>Toelichting</Label><Textarea placeholder="Waarom dit nummer? Ideeën voor de uitvoering…" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
        <div><Label>Link (YouTube, Spotify…)</Label><Input value={f.external_url} onChange={(e) => setF({ ...f, external_url: e.target.value })} /></div>
        <Button onClick={save} disabled={!f.title.trim()}>{song ? "Wijzigingen opslaan" : "Voorstel plaatsen"}</Button>
      </DialogContent>
    </Dialog>
  );
}
