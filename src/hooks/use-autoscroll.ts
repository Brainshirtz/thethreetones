import { useEffect, useRef } from 'react';
import { scrollPixelsPerSecond } from '@/lib/performance';
export function useAutoscroll(container: React.RefObject<HTMLElement | null>, enabled: boolean, duration: number, multiplier: number, onEnd: () => void) {
 const end = useRef(onEnd); end.current = onEnd;
 useEffect(() => {
  if (!enabled) return;
  let raf = 0, last = performance.now(), position = container.current?.scrollTop ?? 0;
  const step = (now: number) => {
   const el = container.current;
   if (!el) return;
   const distance = el.scrollHeight - el.clientHeight;
   if (distance <= 0 || el.scrollTop >= distance - 1) { end.current(); return; }
   // Keep fractional pixels instead of losing them to scrollTop rounding.
   position += scrollPixelsPerSecond(distance, duration, multiplier) * Math.min((now - last) / 1000, 0.1);
   last = now; el.scrollTop = position;
   raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
 }, [container, enabled, duration, multiplier]);
}
export function useDragSpeed(onAdjust: (delta: number) => void) {
 const start = useRef<{ y: number; steps: number } | null>(null);
 return {
  onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = { y: e.clientY, steps: 0 }; },
  onPointerMove: (e: React.PointerEvent) => {
   if (!start.current) return;
   const steps = Math.trunc((start.current.y - e.clientY) / 30);
   if (steps !== start.current.steps) { onAdjust(steps - start.current.steps); start.current.steps = steps; }
  },
  onPointerUp: () => { start.current = null; },
  onPointerCancel: () => { start.current = null; },
 };
}
