"use client";

import { useEffect, useRef } from "react";

import { CREW_CATALOG } from "../fleet-engine";
import { drawTondo, portraitFaces, type TondoId, type TondoState } from "./tondo-draw.ts";
import styles from "./CrewTondo.module.css";

export const CAPTAIN_ACCENT = "#E8BF7A";

type Props = {
  id: TondoId;
  /** Width in CSS pixels; the stylesheet may shrink it with --tondo. */
  size: number;
  state?: TondoState;
  className?: string;
  /** Turn the figure this way (two people facing each other). */
  facing?: "left" | "right";
};

/** A crew member's portrait: decoration beside their name, so hidden from screen readers. */
export function CrewTondo({ id, size, state = "met", className, facing }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pixels = Math.round(size * Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
    canvas.width = pixels;
    canvas.height = pixels;
    drawTondo(context, id, state, pixels, id === "captain" ? CAPTAIN_ACCENT : CREW_CATALOG[id].accent);
  }, [id, size, state]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={className ? `${styles.tondo} ${className}` : styles.tondo}
      data-mirrored={(facing && facing !== portraitFaces(id)) || undefined}
      style={{ ["--tondo" as string]: size + "px" }}
    />
  );
}
