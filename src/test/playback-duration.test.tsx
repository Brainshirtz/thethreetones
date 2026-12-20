import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { PerformanceTools } from '@/components/PerformanceTools';

const state = vi.hoisted(() => ({ data: null as null | { bpm: number; duration_seconds: number } }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: state.data, isPending: false, error: null }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/use-autoscroll', () => ({ useAutoscroll: vi.fn() }));
vi.mock('@/hooks/use-metronome-tuner', () => ({
 useMetronome: () => ({ running: false, beat: 0, tap: () => null, toggle: vi.fn() }),
 useTuner: () => ({ listening: false, busy: false, pitch: null, stop: vi.fn(), start: vi.fn() }),
}));
afterEach(() => { cleanup(); state.data = null; });
it('starts podium playback with the duration entered beforehand for the song', () => {
 render(<PerformanceTools songId="song" defaultDuration={210} chart={createRef<HTMLDivElement>()} />);
 expect(screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' })).toHaveValue('3:30');
 fireEvent.click(screen.getByRole('button', { name: 'Speelduur verlengen' }));
 expect(screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' })).toHaveValue('3:40');
});
it('retains a previously saved personal duration and BPM in podium', () => {
 state.data = { bpm: 96, duration_seconds: 240 };
 render(<PerformanceTools songId="song" defaultDuration={210} chart={createRef<HTMLDivElement>()} />);
 expect(screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' })).toHaveValue('4:00');
 fireEvent.click(screen.getByRole('button', { name: 'Speelhulpen' }));
 expect(screen.getByRole('spinbutton', { name: 'Tempo in BPM' })).toHaveValue(96);
});
it('uses the tempo entered beforehand without changing the song duration', () => {
 render(<PerformanceTools songId="song" defaultDuration={277} defaultBpm={88} chart={createRef<HTMLDivElement>()} />);
 expect(screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' })).toHaveValue('4:37');
 fireEvent.click(screen.getByRole('button', { name: 'Speelhulpen' }));
 expect(screen.getByRole('spinbutton', { name: 'Tempo in BPM' })).toHaveValue(88);
 fireEvent.change(screen.getByRole('spinbutton', { name: 'Tempo in BPM' }), { target: { value: '96' } });
 expect(screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' })).toHaveValue('4:37');
});
it('keeps personal tempo ahead of the band default', () => {
 state.data = { bpm: 96, duration_seconds: 240 };
 render(<PerformanceTools songId="song" defaultDuration={277} defaultBpm={88} chart={createRef<HTMLDivElement>()} />);
 expect(screen.getByLabelText('Tempo 96 BPM')).toBeVisible();
});
it('keeps playback mounted with settings intact when controls are hidden and restored', () => {
 const chart = createRef<HTMLDivElement>();
 const { rerender } = render(<PerformanceTools songId="song" defaultDuration={277} defaultBpm={88} chart={chart} />);
 fireEvent.click(screen.getByRole('button', { name: 'Speelduur verlengen' }));
 rerender(<PerformanceTools songId="song" defaultDuration={277} defaultBpm={88} chart={chart} hidden />);
 expect(screen.queryByRole('button', { name: 'Autoscroll starten' })).not.toBeInTheDocument();
 rerender(<PerformanceTools songId="song" defaultDuration={277} defaultBpm={88} chart={chart} />);
 expect(screen.getByRole('textbox', { name: 'Speelduur (minuten:seconden)' })).toHaveValue('4:47');
});
