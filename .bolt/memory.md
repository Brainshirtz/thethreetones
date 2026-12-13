# Project memory

## Product intent & audience

- **Thethreetones** is een band-app (Vite + React) voor het beheren van een liedbibliotheek, charts/setlists en live optreden.
- Gebruiker voegt selectief OnSong-features toe; uitdrukkelijk beperkt tot de genoemde subset (OnSong kan veel meer dan nodig).
- Geïmplementeerde OnSong-features:
  - Bibliotheek: import van txt/.docx/PDF ("as-is" weergave + conversie naar tekstchart met automatische akkoorddetectie en toonsoortherkenning), custom tags voor filteren, BPM/duur-metadata per nummer, groeperen in boeken/setlists/collecties.
  - Charts: akkoordendiagrammen per akkoord (meegetransponeerd); transponeren en capo bestonden al en werken nu ook op geïmporteerde charts.
  - Podium: autoscroll (teleprompter, snelheid op basis van duur, finetuning via slider of slepen), metronoom met tap-tempo, stemapparaat via microfoon, gesynchroniseerde nummerwissel tussen bandleden ("Gevolgd"-modus), fullscreen.
- Bekende beperkingen: tuner vereist microfoontoegang (HTTPS-only in de meeste browsers); oude .doc (pre-2007) import is beperkt — .docx/txt werken het best.

## Brand personality & voice

- Praktisch, muzikantgericht; uitleg in het Nederlands aan de gebruiker.

## Visual design & UX direction

- Bibliotheek gebruikt SongCards met tags/BPM/duur; import via ImportDialog op de bandpagina; tag-filter in de filtersrij.
- Podiumscherm is afzonderlijke "performance"-omgeving met fullscreen-ondersteuning.
- Autoscroll interacties: schuifbalk + omhoog/omlaag slepen op de chart om timing aan te passen; metronoom met "Tap"-knop.

## Decisions, constraints & rationale

- Stack: Vite + React; packagebeheer via bun in deze omgeving; extra packages voor .docx/PDF-parsing geïnstalleerd.
- Backend: Supabase + Drizzle ORM. Migraties 0001–0008; migratie 0008 voegt tags, bpm, duration en een podium-sessietabel voor realtime-synchronisatie toe.
- Belangrijke gebeurtenis: de gekoppelde Supabase-database was leeg (geen tabellen/migraties) ondanks bestaande drizzle-migraties; migraties 0001–0006 zijn opnieuw toegepast, daarna 0008. Database kan zomaar opnieuw leeg raken — check dit bij databaseproblemen.
- Realtime-synchronisatie: degene die als eerste van nummer wisselt stuurt alle bandleden mee (opt-in via "Gevolgd").
- Tests toegevoegd voor akkoorddetectie en bestandsconversie; build en typecheck slagen.

## Open questions & assumptions

- Aanname dat .docx/PDF-conversiekwaliteit voldoende is; oude .doc-formaten bewust niet volledig ondersteund.
- Nog te verduidelijken: welke OnSong-features (van de genoemde lijst) eventueel verder verfijnd moeten worden (bijv. iCloud/Dropbox/Google Drive-sync en back-up zijn genoemd maar nog niet geïmplementeerd).
- Ongevraagd hoe de gebruiker de synchronisatie- en tuner-functionaliteit in praktijk test (apparaat/browser).