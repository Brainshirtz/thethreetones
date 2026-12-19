import { describe, expect, it } from 'vitest';
import { chartSteps, chartSegments, performanceChart, moveItem, transposeChart, transposeChord } from '@/lib/charts';
describe('Charts', () => {
 it('uses only the combined chart on stage instead of repeating separate lyrics', () => {
  expect(performanceChart('C G\nHello world', 'Hello world')).toBe('C G\nHello world');
 });
 it('falls back to lyrics if the chord chart is absent or blank', () => {
  expect(performanceChart(null, 'Hello world')).toBe('Hello world');
  expect(performanceChart('  ', 'Hello world')).toBe('Hello world');
 });
 it('separates chord lines from lyrics without changing alignment', () => {
  expect(chartSegments('  C   G/B\nA beautiful day')).toEqual([
   { text: '  C   G/B', chord: true }, { text: '\n', chord: false }, { text: 'A beautiful day', chord: false },
  ]);
 });
 it('marks only valid inline chords, preserving lyrics and section labels', () => {
  const parts = chartSegments('[Verse]\n[C]Hello [Am]world');
  expect(parts.filter(p => p.chord).map(p => p.text)).toEqual(['[C]', '[Am]']);
  expect(parts.map(p => p.text).join('')).toBe('[Verse]\n[C]Hello [Am]world');
 });
 it('raises a chord by one semitone', () => { expect(transposeChord('Am', 1)).toBe('A#m'); });
 it('transposes slash chords and extensions', () => { expect(transposeChart('G Am C#m7 F/A', 2)).toBe('A Bm D#m7 G/B'); });
 it('preserves ordinary lyrics while transposing marked chords', () => { expect(transposeChart('A beautiful day\n[C]Hello [Am]world', 2)).toBe('A beautiful day\n[D]Hello [Bm]world'); });
 it('preserves guitar tablature', () => { expect(transposeChart('e|--0--2--3--|\nB|--1--3--0--|', 2)).toBe('e|--0--2--3--|\nB|--1--3--0--|'); });
 it('subtracts capo from the concert transposition', () => { expect(chartSteps(2, 2)).toBe(0); expect(transposeChart('C G Am', chartSteps(0, 2))).toBe('A# F Gm'); });
 it('wraps pitches below C', () => { expect(transposeChord('C', -1)).toBe('B'); });
});
describe('Setlist order', () => {
 it('moves a song down without losing other songs', () => { expect(moveItem(['a','b','c'], 0, 2)).toEqual(['b','c','a']); });
 it('ignores a move outside the setlist', () => { expect(moveItem(['a','b'], 0, -1)).toEqual(['a','b']); });
});