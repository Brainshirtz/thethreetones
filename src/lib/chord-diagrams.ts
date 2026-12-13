export const CHORD_SHAPES = {
  C: [[-1, 3, 2, 0, 1, 0]], "C#": [[-1, 4, 6, 6, 6, -1]], D: [[-1, -1, 0, 2, 3, 2]], "D#": [[-1, 4, 6, 6, 6, -1]],
  E: [[0, 2, 2, 1, 0, 0]], F: [[1, 3, 3, 2, 1, 1]], "F#": [[2, 4, 4, 3, 2, 2]], G: [[3, 2, 0, 0, 0, 3]],
  "G#": [[4, 6, 6, 5, 4, 4]], A: [[-1, 0, 2, 2, 2, 0]], "A#": [[-1, 1, 3, 3, 3, 1]], B: [[-1, 2, 4, 4, 4, 2]],
} as Record<string, number[][]>;

export function chordDiagramData(chord: string): { name: string; frets: number[]; base: number } | null {
  const main = chord.split("/")[0] ?? "";
  const m = main.match(/^([A-G](#|b)?)/);
  if (!m || !m[1]) return null;
  const root = m[1].replace("b", "#");
  const shapes = CHORD_SHAPES[root];
  if (!shapes || !shapes[0]) return null;
  const frets = shapes[0];
  const lowest = Math.min(...frets.filter((f) => f >= 0), 1);
  const base = Math.max(1, Math.min(5, lowest));
  return { name: chord, frets, base };
}
