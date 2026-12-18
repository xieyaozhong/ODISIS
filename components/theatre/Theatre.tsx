"use client";

import { type RefObject, useEffect, useRef } from "react";

import { gradedPainting } from "./grade.ts";
import type { Beat, Cutscene } from "./theatre-core.ts";
import { renderCutscene } from "./theatre-draw.ts";

const IDLE_SECONDS = 20;

type Props = {
  cutscene: Cutscene;
  /** The scene's own painting, already on the page. The cutscene plays on it. */
  imageRef: RefObject<HTMLImageElement | null>;
  /** Changing this replays the cutscene from the start. */
  playKey: string;
  /** False: draw the final tableau only (reduced motion). */
  animate: boolean;
  onDone?: () => void;
  /** Called as the timeline passes each beat (for sound cues). */
  onCue?: (beat: Beat) => void;
};

/** Plays a cutscene on the scene's painting, then keeps the final tableau gently alive. */
export function Theatre({ cutscene, imageRef, playKey, animate, onDone, onCue }: Props) {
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

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
    };
    resize();

    let painting: CanvasImageSource | null = null;
    const paintingNow = () => {
      if (!painting && imageRef.current) painting = gradedPainting(imageRef.current);
      return painting;
    };
    const paint = (t: number, clock: number) => {
      renderCutscene(context, cutscene, t, clock, {
        width: canvas.width,
        height: canvas.height,
        image: paintingNow(),
        move: animate,
      });
    };

    if (!animate) {
      const still = () => paint(cutscene.duration, cutscene.duration);
      still();
      const observer = new ResizeObserver(() => {
        resize();
        still();
      });
      observer.observe(canvas);
      const image = imageRef.current;
      image?.addEventListener("load", still);
      doneRef.current?.();
      return () => {
        observer.disconnect();
        image?.removeEventListener("load", still);
      };
    }

    let resting = false;
    const observer = new ResizeObserver(() => {
      resize();
      if (resting) paint(cutscene.duration, cutscene.duration + IDLE_SECONDS);
    });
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
      // After a while the tableau holds still to spare the battery.
      if (finished && elapsed > cutscene.duration + IDLE_SECONDS) {
        resting = true;
        paint(cutscene.duration, cutscene.duration + IDLE_SECONDS);
        cancelAnimationFrame(frame);
        return;
      }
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
  }, [animate, cutscene, imageRef, playKey]);

  return <canvas ref={canvasRef} className="theatre-canvas" role="img" aria-label={cutscene.label} />;
}
