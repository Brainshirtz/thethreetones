<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Band data is scoped by `public.my_band_id()` in RLS; joining/creating a band only goes through the `join_band`/`create_band` RPCs so users can't set `band_id` themselves.
- Song search uses the public iTunes Search API directly from the browser (no key needed).
- Render song fragments through AudioPreview so volume is set before playback and devices that lock media volume receive an honest hardware-control fallback.
- Setlist items use composite song/setlist band foreign keys and band-scoped RLS; this prevents cross-band song references even when requests bypass the UI.
- ChartViewer shares Tonal-based chart transposition between song sheets and the podium; personal chart preferences never alter the band's original song metadata.
- Reorder setlists through the invoker-rights reorder_setlist RPC so all positions change atomically under the same band policies.

- Keep the Phase 1 podium local to the viewer and independent of session-sync tables; later performance features must not block setlist navigation.
- Store band-default song duration on songs and personal playback overrides in chart_preferences; update only edited fields so chart and playback settings preserve each other. Changing the band default refreshes the author's existing duration override without altering other members' choices.
- Mount performance tools by song ID and release audio/microphone resources on unmount; navigating the setlist must stop local playback tools.
- Use Pitchy for microphone pitch detection and parse ChordPro directives before storing imported charts; reliable music logic stays separate from UI controls.
- Derive autoscroll rate solely from per-song duration; keep duration parsing in the music helpers and editing in DurationControl so the time field and steppers use the same stored seconds.
- Account access requires account_approvals approval; admin authority lives only in user_roles and review_account checks it in the database. Keep approval guards on every band-content route and restrictive approval RLS on band tables so direct requests cannot bypass the waiting screen.
