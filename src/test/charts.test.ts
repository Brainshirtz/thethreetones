import { describe, expect, it } from 'vitest';
import { chartSteps, moveItem, transposeChart, transposeChord } from '@/lib/charts';
describe('Charts', () => {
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