import { describe, expect, it } from 'vitest';
import { PitchDetector } from 'pitchy';
import { tempoFromTaps, scrollPixelsPerSecond, pitchReading, parseDuration, formatDuration } from '@/lib/performance';
import { parseChordPro } from '@/lib/import-files';
describe('Live speelgemak', () => {
 it('calculates 120 BPM from three half-second taps', () => { expect(tempoFromTaps([0, 500, 1000])).toBe(120); });
 it('requires two taps and resets after a long pause', () => { expect(tempoFromTaps([0])).toBeNull(); expect(tempoFromTaps([0, 500, 4000])).toBeNull(); });
 it('scrolls a 900px chart in its 180-second song duration', () => { expect(scrollPixelsPerSecond(900, 180)).toBe(5); });
 it('adjusts speed solely through song duration', () => { expect(scrollPixelsPerSecond(900, 90)).toBe(10); expect(scrollPixelsPerSecond(900, 360)).toBe(2.5); });
 it('does not scroll charts that fit', () => { expect(scrollPixelsPerSecond(-100, 180)).toBe(0); });
 it('converts a minutes-and-seconds time field to song duration', () => { expect(parseDuration('3:30')).toBe(210); expect(formatDuration(210)).toBe('3:30'); });
 it('rejects incomplete or invalid time values', () => { expect(parseDuration('3:')).toBeNull(); expect(parseDuration('3:70')).toBeNull(); });
 it('preserves the existing duration limits', () => { expect(parseDuration('0:00')).toBe(10); expect(parseDuration('99:59')).toBe(3600); });
 it('identifies A4 at 440Hz with zero deviation', () => { expect(pitchReading(440)).toEqual({ note: 'A4', cents: 0, hz: 440 }); });
 it('detects low bass E1 using Pitchy', () => { const samples = Float32Array.from({length: 4096}, (_, i) => 0.3 * Math.sin(2 * Math.PI * 41.2 * i / 48000)); const [hz, clarity] = PitchDetector.forFloat32Array(4096).findPitch(samples, 48000); expect(hz).toBeCloseTo(41.2, 0); expect(clarity).toBeGreaterThan(0.9); });
});
describe('ChordPro import', () => {
 it('extracts title artist and key without displaying directives', () => { expect(parseChordPro('{title: Eigen lied}\n{artist: Threetones}\n{key: D}\n{start_of_chorus}\n[D]Samen [G]zingen\n{end_of_chorus}')).toEqual({ title: 'Eigen lied', artist: 'Threetones', key: 'D', text: 'Refrein\n[D]Samen [G]zingen', converted: true }); });
 it('preserves plain text and converts chord-only lines', () => { expect(parseChordPro('C G\nSamen zingen').text).toBe('[C] [G]\nSamen zingen'); });
});
