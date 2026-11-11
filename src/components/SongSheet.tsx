import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FileDown, Pencil, Search } from "lucide-react";
import { toast } from "sonner";

type Props = { id: string; title: string; artist: string; songKey: string | null; lyrics: string | null; chords: string | null; onSaved: () => void };

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

export function SongSheet({ id, title, artist, songKey, lyrics, chords, onSaved }: Props) {
  const [editing, setEditing] = useState(!lyrics && !chords);
  const [l, setL] = useState(lyrics ?? "");
  const [c, setC] = useState(chords ?? "");
  const q = encodeURIComponent(`${artist} ${title}`.trim());

  async function save() {
    const { error } = await supabase.from("songs").update({ lyrics: l || null, chords: c || null }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Opgeslagen"); setEditing(false); onSaved();
  }

  function pdf() {
    const w = window.open("", "_blank");
    if (!w) { toast.error("Pop-up geblokkeerd"); return; }
    const block = (h: string, t: string | null) => t ? `<h2>${h}</h2><pre>${esc(t)}</pre>` : "";
    w.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
      @page{size:A4;margin:14mm} body{font-family:Georgia,serif;color:#111}
      h1{margin:0;font-size:24px} p{margin:4px 0 16px;color:#555} h2{font-size:15px;border-bottom:1px solid #ccc;padding-bottom:3px}
      pre{font-family:'Courier New',monospace;font-size:12px;white-space:pre-wrap;break-inside:auto}
    </style></head><body><h1>${esc(title)}</h1><p>${esc(artist)}${songKey ? " · Toonsoort " + esc(songKey) : ""}</p>
    ${block("Akkoorden / tabs", chords)}${block("Songtekst", lyrics)}
    <script>window.onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  }

  return (
    <div className="mt-4 border-t border-border pt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild><a href={`https://genius.com/search?q=${q}`} target="_blank" rel="noreferrer"><Search className="mr-1 h-4 w-4" />Tekst zoeken</a></Button>
        <Button size="sm" variant="outline" asChild><a href={`https://www.ultimate-guitar.com/search.php?search_type=title&value=${q}`} target="_blank" rel="noreferrer"><Search className="mr-1 h-4 w-4" />Akkoorden/tabs zoeken</a></Button>
        {!editing && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}><Pencil className="mr-1 h-4 w-4" />Bewerken</Button>}
        {(lyrics || chords) && <Button size="sm" onClick={pdf}><FileDown className="mr-1 h-4 w-4" />PDF downloaden</Button>}
      </div>
      {editing ? (
        <>
          <p className="text-xs text-muted-foreground">Zoek de tekst of akkoorden via de knoppen hierboven en plak ze hier, of typ je eigen versie.</p>
          <div><Label>Akkoorden / tabs</Label><Textarea rows={8} className="font-mono text-xs" value={c} onChange={(e) => setC(e.target.value)} /></div>
          <div><Label>Songtekst</Label><Textarea rows={8} value={l} onChange={(e) => setL(e.target.value)} /></div>
          <div className="flex gap-2"><Button size="sm" onClick={save}>Opslaan</Button>{(lyrics || chords) && <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Annuleren</Button>}</div>
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {chords && <div><h4 className="font-semibold text-primary">Akkoorden / tabs</h4><pre className="mt-1 whitespace-pre-wrap font-mono text-xs text-card-foreground">{chords}</pre></div>}
          {lyrics && <div><h4 className="font-semibold text-primary">Songtekst</h4><pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-card-foreground">{lyrics}</pre></div>}
        </div>
      )}
    </div>
  );
}
