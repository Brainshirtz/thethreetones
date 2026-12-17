export function tempoFromTaps(times: number[]): number | null {
 const recent = times.filter(t => (times.at(-1) ?? 0) - t < 2500);
 if (recent.length < 2) return null;
 const first = recent[0], last = recent.at(-1);
 if (first === undefined || last === undefined || last <= first) return null;
 return Math.max(20, Math.min(300, Math.round(60000 * (recent.length - 1) / (last - first))));
}
export function scrollPixelsPerSecond(distance: number, duration: number) {
 return Math.max(0, distance) / Math.max(10, duration);
}
export function clampDuration(seconds: number) {
 return Math.max(10, Math.min(3600, seconds));
}
export function formatDuration(seconds: number) {
 return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
export function parseDuration(value: string): number | null {
 const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
 if (!match?.[1] || !match[2]) return null;
 return clampDuration(Number(match[1]) * 60 + Number(match[2]));
}
export function pitchReading(hz: number) {
 const midi = Math.round(69 + 12 * Math.log2(hz / 440));
 const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
 return { note: `${notes[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`, cents: Math.round(1200 * Math.log2(hz / (440 * 2 ** ((midi - 69) / 12)))), hz: Math.round(hz * 10) / 10 };
}
