import { chordDiagramData } from "@/lib/chord-diagrams";

export function ChordDiagram({ chord }: { chord: string }) {
  const data = chordDiagramData(chord);
  if (!data) return null;
  const { frets, base } = data;
  const strings = ["E", "A", "D", "G", "B", "e"];
  return (
    <div className="flex flex-col items-center gap-1 rounded-md border border-border bg-card p-2">
      <span className="text-xs font-semibold text-primary">{data.name}</span>
      <svg width="72" height="84" viewBox="0 0 72 84" role="img" aria-label={`Grepdiagram ${data.name}`}>
        {/* nut lines: base fret marker */}
        <text x="4" y="14" fontSize="10" fill="currentColor" className="text-muted-foreground">{base}</text>
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1="14" y1={10 + i * 16} x2="66" y2={10 + i * 16} stroke="currentColor" strokeWidth="1" className="text-border" />
        ))}
        {strings.map((_, i) => (
          <line key={i} x1={14 + i * 13} y1="10" x2={14 + i * 13} y2="74" stroke="currentColor" strokeWidth="1" className="text-border" />
        ))}
        {frets.map((f, i) => {
          if (f === -1) return <text key={i} x={11 + i * 13} y="8" fontSize="9" fill="currentColor" className="text-muted-foreground">✕</text>;
          const rel = f - base + 1;
          if (rel < 0 || rel > 3) return null;
          return <circle key={i} cx={14 + i * 13} cy={18 + rel * 16 - 8} r="5" fill="currentColor" className="text-primary" />;
        })}
      </svg>
    </div>
  );
}
