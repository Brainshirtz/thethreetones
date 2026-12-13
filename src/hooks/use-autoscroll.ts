import { useEffect, useRef, useState } from "react";

/**
 * Autoscroll: scrollt het chartvenster als een teleprompter.
 * Snelheid wordt aangepast door te slepen (omhoog = sneller, omlaag = langzamer)
 * of met de slider. Stopt automatisch onderaan.
 */
export function useAutoscroll(container: React.RefObject<HTMLElement | null>, enabled: boolean, baseSpeed: number) {
  const [speed, setSpeed] = useState(baseSpeed);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => { setSpeed(baseSpeed); }, [baseSpeed]);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const el = container.current;
      if (!el) return;
      const dt = (now - last) / 1000;
      last = now;
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if (!atEnd) el.scrollTop += speedRef.current * dt * 30;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [enabled, container]);
  return { speed, setSpeed };
}

/** Sleepbediening: verticaal slepen past de snelheid aan (OnSong-stijl). */
export function useDragSpeed(onAdjust: (delta: number) => void) {
  const start = useRef<{ y: number; speed: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => { start.current = { y: e.clientY, speed: 0 }; },
    onPointerMove: (e: React.PointerEvent) => {
      if (!start.current || !(e.buttons & 1)) return;
      const dy = start.current.y - e.clientY;
      const steps = Math.trunc(dy / 40);
      if (steps !== start.current.speed) { onAdjust(steps - start.current.speed); start.current.speed = steps; }
    },
    onPointerUp: () => { start.current = null; },
  };
}
