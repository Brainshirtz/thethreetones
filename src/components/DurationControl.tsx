import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { clampDuration, formatDuration, parseDuration } from '@/lib/performance';

export function DurationControl({ duration, disabled, onChange }: { duration: number; disabled: boolean; onChange: (seconds: number) => void }) {
 const [text, setText] = useState<string | null>(null);
 function adjust(delta: number) {
  setText(null);
  onChange(clampDuration(duration + delta));
 }
 return <div className="flex items-center gap-1.5">
  <span className="text-sm">Speelduur</span>
  <Button size="icon" variant="outline" disabled={disabled || duration <= 10} aria-label="Speelduur verkorten" title="10 seconden korter" onClick={() => adjust(-10)}><Minus /></Button>
  <Input className="w-20 text-center tabular-nums" aria-label="Speelduur (minuten:seconden)" title="Minuten:seconden" inputMode="text" maxLength={5} disabled={disabled} value={text ?? formatDuration(duration)} onChange={e => {
   setText(e.target.value);
   const seconds = parseDuration(e.target.value);
   if (seconds !== null) onChange(seconds);
  }} onBlur={() => setText(null)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  <Button size="icon" variant="outline" disabled={disabled || duration >= 3600} aria-label="Speelduur verlengen" title="10 seconden langer" onClick={() => adjust(10)}><Plus /></Button>
 </div>;
}