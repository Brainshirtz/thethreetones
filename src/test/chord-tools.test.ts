import { describe, expect, it } from 'vitest';
import { validChordToken, isChordLine, guessSongKey } from '@/lib/chord-detect';
import { convertToChordChart } from '@/lib/import-files';
import { chordDiagramData } from '@/lib/chord-diagrams';

describe('chord detection', () => {
  it('herkent gewone akkoorden', () => {
    for (const c of ['C', 'Am', 'F#m7', 'Gsus4', 'Cadd9', 'G/B', 'Dmaj7']) expect(validChordToken(c)).toBe(true);
  });
  it('verwerpt gewone woorden en getallen', () => {
    for (const w of ['Hello', 'zin', '123', 'Xylofoon']) expect(validChordToken(w)).toBe(false);
  });
  it('herkent een akkoordenregel maar geen zingende regel', () => {
    expect(isChordLine('C   G   Am   F')).toBe(true);
    expect(isChordLine('La la la, dit is geen akkoord')).toBe(false);
  });
  it('raadt de toonsoort op basis van de eerste/laatste akkoorden', () => {
    expect(guessSongKey('C\nAm\nF\nG\nC\nG')).toBe('C');
  });
});

describe('convertToChordChart', () => {
  it('markeert akkoordenregels met haken', () => {
    const { converted, text } = convertToChordChart('C    G    Am\nzing de liedjes samen\nF   C');
    expect(converted).toBe(true);
    expect(text.split('\n')[0]).toBe('[C]    [G]    [Am]');
    expect(text.split('\n')[1]).toBe('zing de liedjes samen');
  });
  it('geeft converted=false terug voor gewone tekst', () => {
    expect(convertToChordChart('gewone tekst zonder akkoorden').converted).toBe(false);
  });
});

describe('chordDiagramData', () => {
  it('geeft een grep voor bekende akkoorden', () => {
    const d = chordDiagramData('G');
    expect(d?.frets).toEqual([3, 2, 0, 0, 0, 3]);
  });
  it('geeft null voor onbekende notatie', () => {
    expect(chordDiagramData('Xyz')).toBeNull();
  });
});
