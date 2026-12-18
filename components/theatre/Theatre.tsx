"use client";

import { useEffect, useRef } from "react";

import { type Beat, type Cutscene, STAGE_HEIGHT, STAGE_WIDTH } from "./theatre-core.ts";
import { renderCutscene } from "./theatre-draw.ts";

type Props = {
  cutscene: Cutscene;
  /** Changing this replays the cutscene from the start. */
  playKey: string;
  /** False: draw the final tableau only (reduced motion). */
  animate: boolean;
  onDone?: () => void;
  /** Called as the timeline passes each beat (for sound cues). */
  onCue?: (beat: Beat) => void;
};

/** Plays a paper-theatre cutscene, then keeps the final tableau gently alive. */
export function Theatre({ cutscene, playKey, animate, onDone, onCue }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  const cueRef = useRef(onCue);

  useEffect(() => {
    doneRef.current = onDone;
    cueRef.current = onCue;
  }, [onCue, onDone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let view = { scale: 1, x: 0, y: 0 };
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      // cover: fill the frame, cropping the stage edges if needed
      const scale = Math.max(canvas.width / STAGE_WIDTH, canvas.height / STAGE_HEIGHT);
      view = {
        scale,
        x: (canvas.width - STAGE_WIDTH * scale) / 2,
        y: (canvas.height - STAGE_HEIGHT * scale) / 2,
      };
    };
    resize();

    const paint = (t: number, clock: number) => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = "#05080a";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      renderCutscene(context, cutscene, t, clock);
    };

    if (!animate) {
      paint(cutscene.duration, cutscene.duration);
      const observer = new ResizeObserver(() => {
        resize();
        paint(cutscene.duration, cutscene.duration);
      });
      observer.observe(canvas);
      doneRef.current?.();
      return () => observer.disconnect();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    let visible = true;
    const intersection = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
    });
    intersection.observe(canvas);

    let frame = 0;
    let start = performance.now();
    let cued = -1;
    let lastPaint = 0;
    let finished = false;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) hiddenAt = performance.now();
      else if (hiddenAt) {
        start += performance.now() - hiddenAt;
        hiddenAt = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden) return;
      const elapsed = (now - start) / 1000;
      const t = Math.min(elapsed, cutscene.duration);
      for (const beat of cutscene.beats) {
        if (beat.t > cued && beat.t <= t) cueRef.current?.(beat);
      }
      cued = t;
      if (t >= cutscene.duration && !finished) {
        finished = true;
        doneRef.current?.();
      }
      // After the timeline ends, idle at ~15 fps, and not at all when off-screen.
      if (finished && (!visible || now - lastPaint < 66)) return;
      lastPaint = now;
      paint(t, elapsed);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [animate, cutscene, playKey]);

  return <canvas ref={canvasRef} className="theatre-canvas" role="img" aria-label={cutscene.label} />;
}
