import { useEffect, useRef } from 'react';
import { scrollPixelsPerSecond } from '@/lib/performance';
export function useAutoscroll(container: React.RefObject<HTMLElement | null>, enabled: boolean, duration: number, onEnd: () => void) {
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
   position += scrollPixelsPerSecond(distance, duration) * Math.min((now - last) / 1000, 0.1);
   last = now; el.scrollTop = position;
   raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
  }, [container, enabled, duration]);
}
