export const GENRES = ["Ballad", "Country", "Uptempo", "Rock", "Blues", "Pop", "Soul", "Funk", "Jazz", "Folk", "Reggae", "Anders"];
export const ARRANGEMENTS = ["Akoestisch", "Elektrisch", "Met drums", "Zonder drums", "Unplugged", "Met blazers", "A cappella", "Met toetsen"];
export const KEYS = ["C","C#","Db","D","D#","Eb","E","F","F#","Gb","G","G#","Ab","A","A#","Bb","B"].flatMap((k) => [k, `${k}m`]);
export const STATUSES = [
  { value: "voorstel", label: "Voorstel" },
  { value: "repeteren", label: "Gaan we repeteren" },
  { value: "repertoire", label: "Op het repertoire" },
  { value: "afgewezen", label: "Afgewezen" },
];

export type SearchHit = { title: string; artist: string; artwork?: string; preview?: string; url?: string; id: number };

export async function searchSongs(term: string): Promise<SearchHit[]> {
  const res = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=8&term=${encodeURIComponent(term)}`);
  if (!res.ok) return [];
  const json = await res.json();
  return (json.results ?? []).map((r: any) => ({
    id: r.trackId, title: r.trackName, artist: r.artistName,
    artwork: r.artworkUrl100, preview: r.previewUrl, url: r.trackViewUrl,
  }));
}

export function score(votes: { value: number }[]) {
  return votes.reduce((s, v) => s + v.value, 0);
}
