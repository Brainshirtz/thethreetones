import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { FileUp, Wand2 } from "lucide-react";
import { extractText, convertToChordChart } from "@/lib/import-files";
import { guessSongKey } from "@/lib/chord-detect";

type Props = { bandId: string; userId: string };

export function ImportDialog({ bandId, userId }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [converted, setConverted] = useState(false);

  async function pick(file: File) {
    setBusy(true);
    try {
      const result = await extractText(file);
      setTitle((t) => t || result.title);
      setText(result.text);
      setFileName(file.name);
      const chart = convertToChordChart(result.text);
      setConverted(chart.converted);
      if (chart.converted) setText(chart.text);
    } catch (e) {
      toast.error(e instanceof Error ? `Kon bestand niet lezen: ${e.message}` : "Kon bestand niet lezen.");
    } finally { setBusy(false); }
  }

  function reconvert() {
    const chart = convertToChordChart(text.replace(/\[[^\]]*\]/g, (m) => m.slice(1, -1)));
    setConverted(chart.converted);
    if (chart.converted) setText(chart.text);
    else toast.info("Geen akkoordenregels gevonden om om te zetten.");
  }

  async function save() {
    if (!title.trim() || busy) return;
    setBusy(true);
    const key = guessSongKey(text);
    const { error } = await supabase.from("songs").insert({
      band_id: bandId, suggested_by: userId, title: title.trim(), artist: artist.trim(),
      lyrics: text.trim() || null, chords: null, song_key: key,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Nummer geïmporteerd");
    setOpen(false); setTitle(""); setArtist(""); setText(""); setFileName(null); setConverted(false);
    qc.invalidateQueries({ queryKey: ["songs", bandId] });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm"><FileUp className="mr-2 h-4 w-4" />Bestand importeren</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bestand importeren</DialogTitle>
          <DialogDescription>
            Importeer een tekstbestand, Word-document (.docx) of PDF. Tekstbestanden met akkoorden worden
            automatisch omgezet naar een bespeelbare chart.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="import-file">Bestand</Label>
            <Input id="import-file" type="file" accept=".txt,.md,.doc,.docx,.pdf,text/plain,application/pdf" className="mt-1"
              disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); }} />
            {fileName && <p className="mt-1 text-xs text-muted-foreground">Geladen: {fileName}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="import-title">Titel</Label><Input id="import-title" className="mt-1" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div><Label htmlFor="import-artist">Artiest</Label><Input id="import-artist" className="mt-1" maxLength={200} value={artist} onChange={(e) => setArtist(e.target.value)} /></div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="import-text">Inhoud</Label>
              <Button size="sm" variant="ghost" onClick={reconvert}><Wand2 className="mr-1 h-4 w-4" />{converted ? "Opnieuw omzetten" : "Omzetten naar chart"}</Button>
            </div>
            <Textarea id="import-text" rows={12} className="mt-1 font-mono text-xs" value={text} onChange={(e) => { setText(e.target.value); setConverted(/\[[^\]]+\]/.test(e.target.value)); }} />
            <p className="mt-1 text-xs text-muted-foreground">
              {converted ? "Akkoorden zijn gemarkeerd en transponeerbaar." : "Platte tekst: kies “Omzetten naar chart” om akkoorden te detecteren."}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuleren</Button>
            <Button disabled={busy || !title.trim() || !text.trim()} onClick={save}>Toevoegen aan bibliotheek</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
