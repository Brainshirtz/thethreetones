import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ThumbsUp, ThumbsDown, Hand, MessageSquare, FileText, ExternalLink, Trash2, Music2, Tag } from "lucide-react";
import { toast } from "sonner";
import { STATUSES, score } from "@/lib/song-options";
import { cn } from "@/lib/utils";
import { SongSheet } from "@/components/SongSheet";
import { SuggestDialog } from "@/components/SuggestDialog";
import { TagEditor } from "@/components/TagEditor";
import { AudioPreview } from "@/components/AudioPreview";

export type SongRow = {
  id: string; title: string; artist: string; song_key: string | null; genre: string | null;
  arrangement: string[]; notes: string | null; artwork_url: string | null; preview_url: string | null;
  external_url: string | null; lyrics: string | null; chords: string | null; status: string; created_at: string; suggested_by: string | null;
  tags: string[]; bpm: number | null; duration_seconds: number | null;
  profiles: { display_name: string } | null;
  votes: { user_id: string; value: number }[];
  comments: { id: string; body: string; created_at: string; user_id: string; profiles: { display_name: string } | null }[];
};

export function SongCard({ song, userId, bandId, isLeader = false }: { song: SongRow; userId: string; bandId: string; isLeader?: boolean }) {
  const qc = useQueryClient();
  const [showComments, setShowComments] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [text, setText] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["songs", bandId] });
  const mine = song.votes.find((v) => v.user_id === userId)?.value;
  const up = song.votes.filter((v) => v.value === 1).length;
  const doubt = song.votes.filter((v) => v.value === 0).length;
  const down = song.votes.filter((v) => v.value === -1).length;

  async function vote(value: 1 | 0 | -1) {
    const { error } = mine === value
      ? await supabase.from("votes").delete().eq("song_id", song.id).eq("user_id", userId)
      : await supabase.from("votes").upsert({ song_id: song.id, user_id: userId, value });
    if (error) toast.error(error.message); else refresh();
  }
  async function comment(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const { error } = await supabase.from("comments").insert({ song_id: song.id, user_id: userId, body: text.trim() });
    if (error) toast.error(error.message); else { setText(""); refresh(); }
  }
  async function setStatus(status: string) {
    const { error } = await supabase.from("songs").update({ status }).eq("id", song.id);
    if (error) toast.error(error.message); else refresh();
  }
  async function saveTags(raw: string) {
    const tags = raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12);
    const { error } = await supabase.from("songs").update({ tags }).eq("id", song.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Labels opgeslagen"); refresh();
  }
  async function remove() {
    if (!confirm("Dit voorstel verwijderen?")) return;
    const { error } = await supabase.from("songs").delete().eq("id", song.id);
    if (error) toast.error(error.message); else refresh();
  }
  const comments = [...song.comments].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <article className="rounded-lg border border-border bg-card p-4">
      <div className="flex gap-4">
        {song.artwork_url
          ? <img src={song.artwork_url.replace("100x100", "200x200")} alt="" className="h-20 w-20 shrink-0 rounded-md object-cover" />
          : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-secondary"><Music2 className="h-8 w-8 text-muted-foreground" /></div>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-xl font-semibold text-card-foreground">{song.title}</h3>
              <p className="text-sm text-muted-foreground">{song.artist || "Onbekende artiest"} · voorgesteld door {song.profiles?.display_name ?? "Voormalig bandlid"}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button size="sm" variant={mine === 1 ? "default" : "outline"} onClick={() => vote(1)} aria-label="Duim omhoog"><ThumbsUp className="mr-1 h-4 w-4" />{up}</Button>
              <Button size="sm" variant={mine === 0 ? "secondary" : "outline"} className={cn(mine === 0 && "ring-2 ring-primary")} onClick={() => vote(0)} aria-label="Twijfel" title="Twijfel"><Hand className="mr-1 h-4 w-4 -rotate-90" />{doubt}</Button>
              <Button size="sm" variant={mine === -1 ? "destructive" : "outline"} onClick={() => vote(-1)} aria-label="Duim omlaag"><ThumbsDown className="mr-1 h-4 w-4" />{down}</Button>
              <span className={cn("ml-1 w-8 text-center font-display text-2xl", score(song.votes) > 0 ? "text-success" : score(song.votes) < 0 ? "text-destructive" : "text-muted-foreground")}>
                {score(song.votes) > 0 ? "+" : ""}{score(song.votes)}
              </span>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {song.song_key && <Badge>{song.song_key.endsWith("m") ? `${song.song_key.slice(0, -1)} mineur` : `${song.song_key} majeur`}</Badge>}
            {song.genre && <Badge variant="secondary">{song.genre}</Badge>}
            {song.bpm != null && <Badge variant="secondary" title="Tempo">♩ {song.bpm}</Badge>}
            {song.duration_seconds != null && <Badge variant="secondary" title="Duur">{Math.floor(song.duration_seconds / 60)}:{String(song.duration_seconds % 60).padStart(2, "0")}</Badge>}
            {song.arrangement.map((a) => <Badge key={a} variant="outline">{a}</Badge>)}
            {song.tags.map((t) => <Badge key={t} variant="outline" className="border-primary/40 text-primary"><Tag className="mr-1 h-3 w-3" />{t}</Badge>)}
          </div>
          {song.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-card-foreground">{song.notes}</p>}
          {song.preview_url && <AudioPreview src={song.preview_url} title={song.title} />}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Select value={song.status} onValueChange={setStatus} disabled={!isLeader}>
              <SelectTrigger className="h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button size="sm" variant="ghost" onClick={() => setShowComments(!showComments)}><MessageSquare className="mr-1 h-4 w-4" />{song.comments.length} reacties</Button>
            <Button size="sm" variant="ghost" onClick={() => setShowSheet(!showSheet)}><FileText className="mr-1 h-4 w-4" />Tekst & akkoorden</Button>
            {song.external_url && <Button size="sm" variant="ghost" asChild><a href={song.external_url} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" />Beluisteren</a></Button>}
            {song.suggested_by === userId && <TagEditor tags={song.tags} onSave={saveTags} />}
            {song.suggested_by === userId && <SuggestDialog bandId={bandId} userId={userId} song={song} />}
            {song.suggested_by === userId && <Button size="sm" variant="ghost" onClick={remove} aria-label="Verwijderen"><Trash2 className="h-4 w-4" /></Button>}
          </div>
        </div>
      </div>
      {showSheet && <SongSheet id={song.id} title={song.title} artist={song.artist} songKey={song.song_key} lyrics={song.lyrics} chords={song.chords} onSaved={refresh} />}
      {showComments && (
        <div className="mt-4 border-t border-border pt-3">
          <ul className="space-y-2">
            {comments.map((c) => (
              <li key={c.id} className="text-sm">
                <span className="font-semibold text-primary">{c.profiles?.display_name ?? "?"}</span>{" "}
                <span className="text-card-foreground">{c.body}</span>
                {c.user_id === userId && (
                  <button className="ml-2 text-xs text-muted-foreground hover:text-destructive" onClick={async () => { await supabase.from("comments").delete().eq("id", c.id); refresh(); }}>verwijder</button>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={comment} className="mt-3 flex gap-2">
            <Input placeholder="Schrijf een reactie…" value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" variant="secondary">Plaats</Button>
          </form>
        </div>
      )}
    </article>
  );
}
