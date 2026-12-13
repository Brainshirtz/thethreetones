# Project memory

## Product intent & audience

- **Thethreetones** is een band-app (Vite + React) voor het beheren van een liedbibliotheek, charts/setlists en live optreden.
- Gebruiker voegt selectief OnSong-features toe; uitdrukkelijk beperkt tot de genoemde subset.
- Geïmplementeerde OnSong-features:
  - Bibliotheek: import van txt/.docx/PDF ("as-is" weergave + conversie naar tekstchart met automatische akkoorddetectie en toonsoortherkenning), custom tags voor filteren, BPM/duur-metadata per nummer, groeperen in boeken/setlists/collecties.
  - Charts: akkoordendiagrammen per akkoord (meegetransponeerd); transponeren en capo werken ook op geïmporteerde charts.
  - Podium: autoscroll (teleprompter, snelheid op basis van duur, finetuning via slider of slepen), metronoom met tap-tempo, stemapparaat via microfoon, gesynchroniseerde nummerwissel tussen bandleden ("Gevolgd"-modus), fullscreen.
- Bekende beperkingen: tuner vereist microfoontoegang (HTTPS-only); oude .doc (pre-2007) import beperkt — .docx/txt werken het best.
- Gebruiker verwacht dat de preview daadwerkelijk getest is voordat werk als "gereed" wordt gemeld.

## Brand personality & voice

- Praktisch, muzikantgericht; uitleg in het Nederlands aan de gebruiker.

## Visual design & UX direction

- Bibliotheek gebruikt SongCards met tags/BPM/duur; import via ImportDialog op de bandpagina; tag-filter in de filtersrij.
- Podiumscherm is afzonderlijke "performance"-omgeving met fullscreen-ondersteuning.
- Autoscroll: schuifbalk + omhoog/omlaag slepen op de chart om timing aan te passen; metronoom met "Tap"-knop.

## Decisions, constraints & rationale

- Stack: Vite + React (TanStack Start-plugin in de stack), bun als package manager; extra packages voor .docx/PDF-parsing.
- Backend: Supabase + Drizzle ORM. Migraties 0001–0008 (0008: tags, bpm, duration, podium-sessietabel voor realtime-sync).
- **Preview-build:** `vite preview` verwacht `dist/server/server.js`; dat bestand wordt alleen weggeschreven bij een build met prerendering (preview-shim), en de tooling verwijdert de shim na de build. De Vite-config is aangepast zodat het shim-bestand na elke build teruggeplaatst wordt. Let op: builds in de shell schrijven naar `.output` (nitro/cloudflare) als de sandbox-omgevingsvariabelen ontbreken — build dan met de prerender-vlag zoals de preview-omgeving doet.
- **Database-incidenten:** de gekoppelde Supabase-database is twee keer volledig leeg geraakt (tabellen/migraties/data weg); migraties zijn opnieuw toegepast. Eerder opgeslagen data (nummers, accounts) is onherstelbaar verloren. Bij databaseprobleen: check eerst of de database opnieuw leeg is.
- Realtime-sync: eerste die van nummer wisselt stuurt alle bandleden mee (opt-in via "Gevolgd").
- Tests voor akkoorddetectie en bestandsconversie (21 tests); build en typecheck slagen.

## Open questions & assumptions

- Aanname dat .docx/PDF-conversiekwaliteit voldoende is; oude .doc bewust niet volledig ondersteund.
- Nog te verduidelijken: verdere verfijning van OnSong-features (iCloud/Dropbox/Google Drive-sync en back-up genoemd, nog niet geïmplementeerd).
- Onbevestigd of de signup-/bandflow in de preview soepel doorloopt na het databaseherstel (account opnieuw aanmaken, band starten).
- Autoscroll-waarden en importsnelheid mogelijk nog verfijnen op basis van praktijkgebruik.