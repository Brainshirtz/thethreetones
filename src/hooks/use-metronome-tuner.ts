import { useEffect, useRef, useState } from 'react';
import { PitchDetector } from 'pitchy';
import { pitchReading, tempoFromTaps } from '@/lib/performance';
export function useMetronome(bpm: number) {
 const [running, setRunning] = useState(false);
 const [beat, setBeat] = useState(0);
 const [error, setError] = useState('');
 const ctxRef = useRef<AudioContext | null>(null);
 const taps = useRef<number[]>([]);
 useEffect(() => {
  if (!running || !ctxRef.current) return;
  const ctx = ctxRef.current;
  let next = ctx.currentTime + 0.05, count = 0;
  const clicks: OscillatorNode[] = [];
  const visuals: number[] = [];
  const schedule = () => {
   while (next < ctx.currentTime + 0.12) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = count % 4 === 0 ? 1200 : 800;
    gain.gain.setValueAtTime(0.08, next);
    gain.gain.exponentialRampToValueAtTime(0.001, next + 0.04);
    osc.connect(gain).connect(ctx.destination); osc.start(next); osc.stop(next + 0.05);
    clicks.push(osc); osc.onended = () => { osc.disconnect(); gain.disconnect(); const i = clicks.indexOf(osc); if (i >= 0) clicks.splice(i, 1); };
    const number = count % 4 + 1;
    const timer = window.setTimeout(() => { setBeat(number); const i = visuals.indexOf(timer); if (i >= 0) visuals.splice(i, 1); }, Math.max(0, (next - ctx.currentTime) * 1000));
    visuals.push(timer); count++; next += 60 / bpm;
   }
  };
  schedule(); const timer = window.setInterval(schedule, 25);
  return () => { clearInterval(timer); visuals.forEach(clearTimeout); clicks.forEach(osc => { try { osc.stop(); } catch {} }); };
 }, [running, bpm]);
 useEffect(() => () => { void ctxRef.current?.close(); }, []);
 async function toggle() {
  if (running) { setRunning(false); setBeat(0); return; }
  try { ctxRef.current ??= new AudioContext(); await ctxRef.current.resume(); setError(''); setRunning(true); }
  catch { setError('Geluid is niet beschikbaar in deze browser.'); }
 }
 function tap() { const now = performance.now(); taps.current = [...taps.current.filter(t => now - t < 2500), now]; return tempoFromTaps(taps.current); }
 return { running, beat, error, toggle, tap };
}
export function useTuner() {
 const [listening, setListening] = useState(false);
 const [pitch, setPitch] = useState<ReturnType<typeof pitchReading> | null>(null);
 const [error, setError] = useState('');
 const [busy, setBusy] = useState(false);
 const resources = useRef<{ stream: MediaStream; ctx: AudioContext; raf: number } | null>(null);
 const generation = useRef(0);
 function release() {
  generation.current++;
  const r = resources.current;
  if (r) { cancelAnimationFrame(r.raf); r.stream.getTracks().forEach(t => t.stop()); void r.ctx.close(); }
  resources.current = null;
 }
 useEffect(() => () => release(), []);
 function stop() { release(); setListening(false); setPitch(null); }
 async function start() {
  if (busy || resources.current) return;
  setBusy(true); setError(''); const request = ++generation.current;
  let stream: MediaStream | null = null;
  try {
   if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
   stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
   if (request !== generation.current) { stream.getTracks().forEach(t => t.stop()); return; }
   const ctx = new AudioContext(); resources.current = { stream, ctx, raf: 0 }; await ctx.resume();
   if (request !== generation.current) return;
   const analyser = ctx.createAnalyser(); analyser.fftSize = 4096;
   ctx.createMediaStreamSource(stream).connect(analyser);
   const input = new Float32Array(analyser.fftSize), detector = PitchDetector.forFloat32Array(analyser.fftSize);
   const loop = () => {
    if (request !== generation.current) return;
    analyser.getFloatTimeDomainData(input);
    const [hz, clarity] = detector.findPitch(input, ctx.sampleRate);
    setPitch(clarity > 0.9 && hz >= 30 && hz <= 1400 ? pitchReading(hz) : null);
    if (resources.current) resources.current.raf = requestAnimationFrame(loop);
   };
   setListening(true); loop();
  } catch {
   stream?.getTracks().forEach(t => t.stop()); release();
   setError('Microfoon niet beschikbaar. Sta microfoontoegang toe en probeer opnieuw.'); setListening(false);
  } finally { setBusy(false); }
 }
 return { listening, pitch, error, busy, start, stop };
}
