import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SuggestDialog } from '@/components/SuggestDialog';
import { ChartViewer } from '@/components/ChartViewer';
import type { SongRow } from '@/components/SongCard';
const state = vi.hoisted(() => ({ writes: [] as { table: string; fields: Record<string, unknown> }[], data: null as Record<string, unknown> | null }));
vi.mock('@tanstack/react-query', () => ({
 useQueryClient: () => ({ invalidateQueries: vi.fn() }),
 useQuery: () => ({ data: state.data, isPending: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
 auth: { getUser: async () => ({ data: { user: { id: 'author' } } }) },
 from: (table: string) => {
  function write(fields: Record<string, unknown>) {
   state.writes.push({ table, fields });
   const result = { error: null };
   const chain = { eq: () => chain, then: (resolve: (value: typeof result) => void) => Promise.resolve(result).then(resolve) };
   return chain;
  }
  return { insert: write, update: write };
 },
} }));
const song: SongRow = { id: 'song', title: 'Iris', artist: 'Test', duration_seconds: 277, bpm: 88,
 song_key: 'C', genre: null, arrangement: [], notes: null, artwork_url: null, preview_url: null, external_url: null,
 lyrics: 'Tekst', chords: 'C G\nTekst', status: 'voorstel', created_at: '', suggested_by: 'author', profiles: null, votes: [], comments: [] };
afterEach(() => { cleanup(); state.writes = []; state.data = null; });
it('changing song tempo preserves its entered duration and updates only personal BPM', async () => {
 render(<SuggestDialog bandId="band" userId="author" song={song} />);
 fireEvent.click(screen.getByRole('button', { name: /^Bewerken$/ }));
 fireEvent.change(screen.getByRole('spinbutton', { name: 'Tempo (BPM)' }), { target: { value: '96' } });
 fireEvent.click(screen.getByRole('button', { name: 'Wijzigingen opslaan' }));
 await waitFor(() => expect(state.writes).toHaveLength(2));
 expect(state.writes[0]?.fields['duration_seconds']).toBe(277);
 expect(state.writes[0]?.fields['bpm']).toBe(96);
 expect(state.writes[1]).toEqual({ table: 'chart_preferences', fields: { bpm: 96 } });
});
it('saving new chart preferences adopts song tempo and duration instead of resetting them', async () => {
 render(<ChartViewer song={song} large />);
 fireEvent.click(screen.getByRole('button', { name: 'Halve toon hoger' }));
 fireEvent.click(screen.getByRole('button', { name: 'Mijn instellingen opslaan' }));
 await waitFor(() => expect(state.writes).toHaveLength(1));
 expect(state.writes[0]?.fields).toMatchObject({ transpose: 1, bpm: 88, duration_seconds: 277 });
});
it('changing existing chart preferences never overwrites saved personal playback settings', async () => {
 state.data = { transpose: 0, capo: 0, bpm: 96, duration_seconds: 285 };
 render(<ChartViewer song={song} large />);
 fireEvent.click(screen.getByRole('button', { name: 'Halve toon hoger' }));
 fireEvent.click(screen.getByRole('button', { name: 'Mijn instellingen opslaan' }));
 await waitFor(() => expect(state.writes).toHaveLength(1));
 expect(state.writes[0]?.fields).toEqual({ transpose: 1, capo: 0 });
});
