import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { LogOut, Copy, Tag } from "lucide-react";
import { SuggestDialog } from "@/components/SuggestDialog";
import { ImportDialog } from "@/components/ImportDialog";
import { SongCard, type SongRow } from "@/components/SongCard";
import { GENRES, STATUSES, score } from "@/lib/song-options";

export const Route = createFileRoute("/_authenticated/band")({
  head: () => ({
    meta: [
      { title: "Mijn band — Setlist" },
      { name: "description", content: "Bekijk, stem en reageer op de voorgestelde nummers van je band." },
      { property: "og:title", content: "Mijn band — Setlist" },
      { property: "og:description", content: "De voorgestelde nummers van je band." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BandPage,
});

function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Log opnieuw in.");
      const { data, error } = await supabase.from("profiles").select("*, bands(*)").eq("id", u.user.id).single();
      if (error) throw error;
      return data;
    },
  });
}

function BandPage() {
  const me = useMe();
  if (me.isLoading) return <p className="p-10 text-muted-foreground">Laden…</p>;
  if (me.error || !me.data) return <p className="p-10 text-destructive">Kon profiel niet laden.</p>;
  if (!me.data.band_id || !me.data.bands) return <NoBand />;
  return <BandHome userId={me.data.id} band={me.data.bands} />;
}

function NoBand() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  async function create() {
    const { error } = await supabase.rpc("create_band", { _name: name });
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["me"] });
  }
  async function join() {
    const { error } = await supabase.rpc("join_band", { _code: code });
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["me"] });
  }
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-5xl text-foreground">Welkom!</h1>
      <p className="mt-2 text-muted-foreground">Je zit nog niet in een band. Start er een of doe mee met een uitnodigingscode.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="font-display text-2xl text-primary">Nieuwe band</h2>
          <Input className="mt-3" placeholder="Bandnaam" value={name} onChange={(e) => setName(e.target.value)} />
          <Button className="mt-3 w-full" disabled={!name.trim()} onClick={create}>Band aanmaken</Button>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="font-display text-2xl text-primary">Meedoen</h2>
          <Input className="mt-3" placeholder="Uitnodigingscode" value={code} onChange={(e) => setCode(e.target.value)} />
          <Button className="mt-3 w-full" variant="secondary" disabled={!code.trim()} onClick={join}>Meedoen met band</Button>
        </div>
      </div>
      <Button variant="ghost" className="mt-8" onClick={() => supabase.auth.signOut()}><LogOut className="mr-2 h-4 w-4" />Uitloggen</Button>
    </main>
  );
}

function BandHome({ userId, band }: { userId: string; band: { id: string; name: string; invite_code: string; created_by: string } }) {
  const [status, setStatus] = useState("actief");
  const [genre, setGenre] = useState("alle");
  const [tag, setTag] = useState("alle");
  const [sort, setSort] = useState("score");

  const songs = useQuery({
    queryKey: ["songs", band.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("songs")
        .select("*, profiles!songs_suggested_by_fkey(display_name), votes(user_id, value), comments(id, body, created_at, user_id, profiles!comments_user_id_fkey(display_name))")
        .eq("band_id", band.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as SongRow[];
    },
  });
  const members = useQuery({
    queryKey: ["members", band.id],
    queryFn: async () => (await supabase.from("profiles").select("id, display_name").eq("band_id", band.id)).data ?? [],
  });

  const list = useMemo(() => {
    let l = songs.data ?? [];
    if (status === "actief") l = l.filter((s) => s.status !== "afgewezen");
    else if (status !== "alle") l = l.filter((s) => s.status === status);
    if (genre !== "alle") l = l.filter((s) => s.genre === genre);
    if (tag !== "alle") l = l.filter((s) => s.tags.includes(tag));
    if (sort === "score") l = [...l].sort((a, b) => score(b.votes) - score(a.votes));
    return l;
  }, [songs.data, status, genre, tag, sort]);

  const allTags = useMemo(() => [...new Set((songs.data ?? []).flatMap((s) => s.tags))].sort(), [songs.data]);

  const invite = `${band.invite_code}`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 md:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-lg tracking-widest text-primary">Setlist</p>
          <h1 className="font-display text-5xl leading-none text-foreground md:text-6xl">{band.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {members.data?.map((m) => m.display_name).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm"><Link to="/setlists">Setlists</Link></Button>
          <ImportDialog bandId={band.id} userId={userId} />
          <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(invite); toast.success("Uitnodigingscode gekopieerd"); }}>
            <Copy className="mr-2 h-4 w-4" />Code: {invite}
          </Button>
          <SuggestDialog bandId={band.id} userId={userId} />
          <Button variant="ghost" size="icon" aria-label="Uitloggen" onClick={() => supabase.auth.signOut()}><LogOut className="h-4 w-4" /></Button>
        </div>
      </header>

      <div className="mt-8 flex flex-wrap gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="actief">Alles behalve afgewezen</SelectItem>
            <SelectItem value="alle">Alle nummers</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={genre} onValueChange={setGenre}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle stijlen</SelectItem>
            {GENRES.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={tag} onValueChange={setTag}>
          <SelectTrigger className="w-40" aria-label="Filter op label"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle labels</SelectItem>
            {allTags.map((t) => <SelectItem key={t} value={t}><Tag className="mr-1 inline h-3 w-3" />{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="score">Meeste stemmen</SelectItem>
            <SelectItem value="new">Nieuwste eerst</SelectItem>
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="self-center">{list.length} nummers</Badge>
      </div>

      <section className="mt-6 space-y-4">
        {songs.isLoading && <p className="text-muted-foreground">Laden…</p>}
        {songs.error && <p className="text-destructive">Kon nummers niet laden: {(songs.error as Error).message}</p>}
        {!songs.isLoading && !songs.error && list.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
            Nog geen nummers. Doe het eerste voorstel!
          </div>
        )}
        {list.map((s) => <SongCard key={s.id} song={s} userId={userId} bandId={band.id} isLeader={band.created_by === userId} />)}
      </section>
    </main>
  );
}
