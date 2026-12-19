import { Chord, Note } from '@tonaljs/tonal';
const sharps = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const flats = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
export function transposeChord(value: string, steps: number): string {
  if (!steps) return value;
  const [root, suffix] = Chord.tokenize(value);
  const chroma = Note.chroma(root);
  if (chroma === undefined || !root) return value;
  const notes = root.includes('b') ? flats : sharps;
  const name = notes[((chroma + steps) % 12 + 12) % 12];
  return name ? name + suffix : value;
}
function validChord(value: string) {
  const [main, bass] = value.split('/');
  return !!main && !Chord.get(main).empty && (!bass || !Note.get(bass).empty);
}
export function transposeChart(text: string, steps: number): string {
  return text.split('\n').map(line => {
    // ChordPro explicitly marks chords; ordinary lyric words are left untouched.
    if (/\[[^\]]+\]/.test(line)) return line.replace(/\[([^\]]+)\]/g, (all, token: string) => validChord(token) ? `[${transposeSlash(token, steps)}]` : all);
    const tokens = line.trim().split(/\s+/).filter(t => !/^[|:./%\-]+$/.test(t));
    if (!tokens.length || !tokens.every(validChord)) return line;
    return line.replace(/[^\s|:]+/g, token => validChord(token) ? transposeSlash(token, steps) : token);
  }).join('\n');
}
function transposeSlash(token: string, steps: number) {
  return token.split('/').map(part => transposeChord(part, steps)).join('/');
}
export function chartSteps(transpose: number, capo: number) { return transpose - capo; }
export function performanceChart(chords: string | null, lyrics: string | null) {
  return chords?.trim() ? chords : lyrics ?? '';
}
export function chartSegments(text: string): { text: string; chord: boolean }[] {
  return text.split('\n').flatMap((line, index, lines) => {
    const tokens = line.trim().split(/\s+/).filter(t => !/^[|:./%\-]+$/.test(t));
    const chordLine = tokens.length > 0 && tokens.every(validChord);
    const segments: { text: string; chord: boolean }[] = [];
    let start = 0;
    for (const match of line.matchAll(/\[([^\]]+)\]/g)) {
      if (!match[1] || !validChord(match[1])) continue;
      if (match.index > start) segments.push({ text: line.slice(start, match.index), chord: false });
      segments.push({ text: match[0], chord: true });
      start = match.index + match[0].length;
    }
    if (start < line.length) segments.push({ text: line.slice(start), chord: chordLine });
    if (index < lines.length - 1) segments.push({ text: '\n', chord: false });
    return segments;
  });
}
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items]; const removed = next.splice(from, 1); const item = removed[0];
  if (item === undefined) return items;
  next.splice(to, 0, item); return next;
}
