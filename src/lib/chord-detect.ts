const CHORD_RE = /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add|M|M7)?(\(?(2|4|5|6|7|9|11|13)\)?)*(\/[A-G](#|b)?)?$/;

/** True als de token een akkoord lijkt (C, Am7, F#m, G/B, Cadd9, Dsus4 …). */
export function validChordToken(token: string): boolean {
  return CHORD_RE.test(token);
}

/** True als de hele regel alleen akkoorden (en eventuele maatstrepen) bevat. */
export function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter((t) => !/^[|:./%\-]+$/.test(t));
  return tokens.length > 0 && tokens.every(validChordToken);
}

/** Raadt de toonsoort op basis van de meest voorkomende basiskleuring. */
export function guessSongKey(text: string): string | null {
  const counts = new Map<string, number>();
  for (const line of text.split("\n")) {
    if (!isChordLine(line)) continue;
    for (const token of line.trim().split(/\s+/)) {
      const main = token.split("/")[0] ?? "";
      const m = main.match(/^([A-G](#|b)?)/);
      if (!m || !m[1]) continue;
      const root = m[1];
      const minor = /^(m|min|dim)/.test(main.slice(root.length));
      const name = root + (minor ? "m" : "");
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  if (!counts.size) return null;
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] < 2) return null;
  return best[0];
}
