"use client";

import { useEffect, useMemo, useRef } from "react";

import { stillOf } from "./theatre-core.ts";
import { renderCutscene } from "./theatre-draw.ts";

const FRAME_MS = 45;
/** With nobody touching the page the painting holds still, to spare the battery. */
const REST_AFTER_MS = 45000;

type Props = {
  /** The painting's file name, and the object-position the page shows it with. */
  art: string;
  focal: string;
};

/** Sea, fire, birds and moonlight moving over a painting that is already on the page. */
export function LivingPainting({ art, focal }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = useMemo(() => stillOf(art, focal), [art, focal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const paint = (clock: number) =>
      renderCutscene(context, still, 0, clock, { width: canvas.width, height: canvas.height, image: null, move: false });
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
    };
    resize();

    let frame = 0;
    let last = 0;
    let clock = 0;
    let visible = true;
    let wokeAt = performance.now();
    const tick = (now: number) => {
      if (now - wokeAt > REST_AFTER_MS || !visible || document.hidden) {
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      clock += Math.min(0.1, (now - last) / 1000);
      last = now;
      paint(clock);
    };
    const wake = () => {
      wokeAt = performance.now();
      if (frame === 0 && visible && !document.hidden) {
        last = wokeAt;
        frame = requestAnimationFrame(tick);
      }
    };
    const observer = new ResizeObserver(() => {
      resize();
      paint(clock);
    });
    observer.observe(canvas);
    const sight = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      wake();
    });
    sight.observe(canvas);
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", wake);
    paint(clock);
    wake();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sight.disconnect();
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("keydown", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [still]);

  return <canvas ref={canvasRef} className="living-canvas" aria-hidden="true" />;
}
