import { validChordToken } from "./chord-detect";

export type ImportResult = {
  title: string;
  text: string;
};

export async function extractText(file: File): Promise<ImportResult> {
  const name = file.name.replace(/\.[^.]+$/, "");
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (ext === "docx" || ext === "doc") {
    const buf = await file.arrayBuffer();
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    return { title: name, text: result.value };
  }
  if (ext === "pdf") {
    const buf = await file.arrayBuffer();
    const pdfjs = await import("pdfjs-dist");
    const doc = await pdfjs.getDocument({ data: buf }).promise;
    const pages: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      pages.push(content.items.map((i) => ("str" in i ? i.str : "")).join(" "));
    }
    return { title: name, text: pages.join("\n").trim() };
  }
  return { title: name, text: await file.text() };
}

/** Zet een platte tekst om naar een chart met [Akkoord]-markeringen op akkoordenregels. */
export function convertToChordChart(text: string): { converted: boolean; text: string } {
  const lines = text.split("\n");
  let hits = 0;
  const out = lines.map((line) => {
    if (!line.trim()) return line;
    const tokens = line.trim().split(/\s+/).filter((t) => !/^[|:./%\-]+$/.test(t));
    if (!tokens.length || !tokens.every(validChordToken)) return line;
    hits++;
    return line.replace(/[^\s|:]+/g, (token) => (validChordToken(token) ? `[${token}]` : token));
  });
  return { converted: hits > 0, text: out.join("\n") };
}

/** Read ChordPro metadata without treating directives as singable lyrics. */
export function parseChordPro(source: string) {
  let title = '', artist = '', key: string | null = null;
  const text = source.replace(/\r\n?/g, '\n').split('\n').flatMap(line => {
    const directive = line.trim().match(/^\{([^:}]+)(?::\s*(.*?))?\}$/);
    if (!directive) return [line];
    const name = directive[1]?.trim().toLowerCase(), value = directive[2]?.trim() ?? '';
    if (name === 'title' || name === 't') title = value;
    if (name === 'artist' || name === 'subtitle' || name === 'st') artist = value;
    if (name === 'key') key = value || null;
    if (name === 'comment' || name === 'c' || name === 'start_of_chorus' || name === 'soc') return [value || 'Refrein'];
    return [];
  }).join('\n').trim();
  const chart = convertToChordChart(text);
  return { title, artist, key, text: chart.text, converted: chart.converted || /\[[^\]]+\]/.test(chart.text) };
}
