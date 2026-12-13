import { useEffect, useRef, useState } from "react";

/** Metronoom met tap-tempo: speelt een klik per beat via de Web Audio API. */
export function useMetronome(bpm: number) {
  const [running, setRunning] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const tapTimes = useRef<number[]>([]);

  useEffect(() => {
    if (!running) return;
    try { ctxRef.current ??= new AudioContext(); } catch { return; }
    const ctx = ctxRef.current;
    if (!ctx) return;
    const interval = 60000 / Math.max(20, Math.min(300, bpm || 120));
    const click = (accent: boolean) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = accent ? 1600 : 1100;
      gain.gain.setValueAtTime(accent ? 0.5 : 0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    };
    click(true);
    timerRef.current = window.setInterval(() => click(false), interval);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null; };
  }, [running, bpm]);

  useEffect(() => () => { void ctxRef.current?.close(); }, []);

  function toggle() { setRunning((r) => !r); }
  function tap() {
    const now = performance.now();
    tapTimes.current = [...tapTimes.current.filter((t) => now - t < 2500), now];
    const times = tapTimes.current;
    if (times.length >= 2) {
      const gaps = times.slice(1).map((t, i) => t - (times[i] as number));
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      return Math.max(20, Math.min(300, Math.round(60000 / avg)));
    }
    return null;
  }
  return { running, toggle, tap };
}

/** Stemapparaat: leest de microfoon en toont de dichtstbijzijnde noot en afwijking. */
export function useTuner() {
  const [listening, setListening] = useState(false);
  const [pitch, setPitch] = useState<{ note: string; cents: number; hz: number } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const loop = () => {
        analyser.getFloatTimeDomainData(buf);
        const hz = detectPitch(buf, ctx.sampleRate);
        if (hz && hz > 60 && hz < 1400) {
          const midi = Math.round(69 + 12 * Math.log2(hz / 440));
          const cents = Math.round(1200 * Math.log2(hz / (440 * Math.pow(2, (midi - 69) / 12))));
          setPitch({ note: `${NOTES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`, cents, hz: Math.round(hz * 10) / 10 });
        } else setPitch(null);
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      setListening(true);
    } catch { setListening(false); }
  }
  function stop() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setListening(false); setPitch(null);
  }
  return { listening, pitch, start, stop };
}

function detectPitch(buf: Float32Array<ArrayBuffer>, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += (buf[i] ?? 0) * (buf[i] ?? 0);
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.01) return null;
  // autocorrelation
  let bestOff = -1, bestCorr = 0;
  const half = Math.floor(buf.length / 2);
  for (let off = 30; off < half; off++) {
    let corr = 0;
    for (let i = 0; i < half; i++) corr += (buf[i] ?? 0) * (buf[i + off] ?? 0);
    if (corr > bestCorr) { bestCorr = corr; bestOff = off; }
  }
  if (bestOff < 0) return null;
  return sampleRate / bestOff;
}
