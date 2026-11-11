import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Music2, ThumbsUp, MessageSquare, Search } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Setlist — Kies samen de nummers van je band" },
      { name: "description", content: "Stel nummers voor met toonsoort, stijl en uitvoering. Stem en overleg met je bandleden." },
      { property: "og:title", content: "Setlist — Kies samen de nummers van je band" },
      { property: "og:description", content: "Stel nummers voor, stem en overleg met je bandleden." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const items = [
    { icon: Search, t: "Zoek nummers online", d: "Vind elk nummer met hoesje en fragment." },
    { icon: Music2, t: "Toonsoort & stijl", d: "Ballad, rock, blues — akoestisch of met drums." },
    { icon: ThumbsUp, t: "Stemmen", d: "Iedereen geeft duim omhoog of omlaag." },
    { icon: MessageSquare, t: "Overleggen", d: "Reageer per nummer met je bandleden." },
  ];
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <p className="font-display text-xl tracking-widest text-primary">Setlist</p>
      <h1 className="mt-4 font-display text-6xl leading-none text-foreground md:text-8xl">
        Welk nummer<br />spelen we?
      </h1>
      <p className="mt-6 max-w-xl text-lg text-muted-foreground">
        Eén plek voor je band om nummers voor te stellen, erover te stemmen en te overleggen.
      </p>
      <div className="mt-8 flex gap-3">
        <Button asChild size="lg"><Link to="/band">Naar mijn band</Link></Button>
        <Button asChild size="lg" variant="outline"><Link to="/auth">Inloggen / account maken</Link></Button>
      </div>
      <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, t, d }) => (
          <div key={t} className="rounded-lg border border-border bg-card p-5">
            <Icon className="h-6 w-6 text-primary" />
            <h3 className="mt-3 font-semibold text-card-foreground">{t}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
