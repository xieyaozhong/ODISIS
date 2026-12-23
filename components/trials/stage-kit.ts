// What the four trials share: the stage they are played on. Backgrounds and
// puppets are cut from the game's own paintings (scripts/build-trial-art.py);
// everything that moves is posed here, frame by frame.

import { type Ctx, seeded } from "../paper-draw.ts";
import { TRIAL_WIDTH, type TrialId } from "./trial-core.ts";

/** The canvas in game units: the 720-wide game sits inside, the scenery fills all of it. */
export type View = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Canvas pixels per unit. */
  scale: number;
  /** Units per CSS pixel, for things that keep their size on every screen. */
  css: number;
};

export type ImageName =
  | "courtyard"
  | "cave"
  | "sheep-1"
  | "sheep-2"
  | "giant-arm"
  | "bow-arm"
  | "sea-head"
  | "floor"
  | "reef"
  | "sea"
  | "whirlpool"
  | "rock";

export const TRIAL_IMAGES: Record<TrialId, ImageName[]> = {
  bow: ["courtyard", "bow-arm"],
  gate: ["courtyard"],
  cyclops: ["cave", "floor", "giant-arm", "sheep-1", "sheep-2"],
  strait: ["sea", "whirlpool", "reef", "rock", "sea-head"],
};

export type Stage = {
  view: View;
  /** Only pictures that have finished loading. */
  images: Partial<Record<ImageName, CanvasImageSource & { width: number; height: number }>>;
  /** Parts that never change, painted once per size. */
  layers: Map<string, HTMLCanvasElement>;
  /** Set on a device that cannot keep up: the sea then leaves out its second swell. */
  calm: boolean;
  /** What the drawing itself has to remember between frames. */
  shot: { at: number; x0: number; y0: number; power: number; end: number } | null;
  fallen: Map<number, number>;
};

export function createStage(): Stage {
  return {
    view: { left: 0, top: 0, right: 720, bottom: 405, scale: 1, css: 1 },
    images: {},
    layers: new Map(),
    calm: false,
    shot: null,
    fallen: new Map(),
  };
}

export const RIM = "rgba(222, 176, 112, 0.9)";
export const RIM_DIM = "rgba(222, 176, 112, 0.42)";
export const RIM_COLD = "rgba(168, 206, 216, 0.8)";
export const GOLD = "#e3ba79";
export const ALARM = "#e0745a";
export const NIGHT = "#06090a";
const INK_CLEAR = "rgba(9, 13, 16, 0)";
export const PAGE_INK = "#090d10";

/** Fits a game of this height on a canvas; `ratio` is canvas pixels per CSS pixel. */
export function viewFor(id: TrialId, height: number, width: number, tall: number, ratio: number): View {
  const scale = Math.min(width / TRIAL_WIDTH, tall / height);
  const spareX = width / scale - TRIAL_WIDTH;
  const spareY = tall / scale - height;
  const css = ratio / scale;
  // on a tall screen the picture goes to the top and the rest is kept for the
  // thumbs; at sea it shows more of the water ahead
  const above = id === "strait" ? spareY : spareY > 110 * css ? 0 : spareY / 2;
  return {
    left: -spareX / 2,
    top: -above,
    right: TRIAL_WIDTH + spareX / 2,
    bottom: height + spareY - above,
    scale,
    css,
  };
}

/** Whether there is room under the picture for something to hold or press. */
export function roomBelow(view: View, height: number) {
  return view.bottom - height > 110 * view.css;
}

/** Paints a still layer once and returns it from then on. */
export function layer(stage: Stage, key: string, width: number, height: number, paint: (ctx: Ctx) => void) {
  const known = stage.layers.get(key);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (context) paint(context);
  stage.layers.set(key, canvas);
  return canvas;
}

/** The still scenery behind a trial, as large as the canvas. */
export function scenery(ctx: Ctx, stage: Stage, key: string, paint: (ctx: Ctx) => void) {
  const { left, top, right, bottom, scale } = stage.view;
  const still = layer(stage, key, (right - left) * scale, (bottom - top) * scale, (pen) => {
    pen.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    paint(pen);
  });
  ctx.drawImage(still, left, top, right - left, bottom - top);
}

/** The picture dissolves into the page: `at` is where it is gone, `from` where it is whole. */
export function fade(ctx: Ctx, side: "x" | "y", from: number, at: number, view: View) {
  const gradient = side === "x" ? ctx.createLinearGradient(from, 0, at, 0) : ctx.createLinearGradient(0, from, 0, at);
  gradient.addColorStop(0, INK_CLEAR);
  gradient.addColorStop(1, PAGE_INK);
  ctx.fillStyle = gradient;
  const low = Math.min(from, at);
  const high = Math.max(from, at);
  if (side === "x") {
    const x0 = at < from ? view.left : low;
    const x1 = at < from ? high : view.right;
    ctx.fillRect(x0, view.top, x1 - x0, view.bottom - view.top);
  } else {
    const y0 = at < from ? view.top : low;
    const y1 = at < from ? high : view.bottom;
    ctx.fillRect(view.left, y0, view.right - view.left, y1 - y0);
  }
}

/** A puppet in another light, tinted once. */
export function tinted(stage: Stage, name: ImageName, tint: string) {
  const image = stage.images[name];
  if (!image) return null;
  return layer(stage, `${name} ${tint}`, image.width, image.height, (pen) => {
    pen.drawImage(image, 0, 0);
    pen.globalCompositeOperation = "source-atop";
    pen.fillStyle = tint;
    pen.fillRect(0, 0, image.width, image.height);
  });
}

const WAVE =
  "M0 12v-1.200c5.500 0 6.200-9.800 13.200-9.800 5.300 0 7.200 4.700 4.500 7-1.900 1.600-4.900.5-4.600-1.700.2-1.400 1.900-1.900 2.700-.8.300.5.200 1-.2 1.300 1.500-.1 1.800-2.100.1-3-2.200-1.100-4.700.6-4.700 3.300 0 2.300 1.700 3.700 4.200 3.700H22V12Z";

/** The band of running waves under every picture in the game. Returns where it ends. */
export function frieze(ctx: Ctx, view: View, y: number) {
  const unit = view.css;
  ctx.fillStyle = PAGE_INK;
  ctx.fillRect(view.left, y, view.right - view.left, view.bottom - y);
  const wave = new Path2D(WAVE);
  ctx.save();
  ctx.fillStyle = GOLD;
  for (let x = view.left; x < view.right; x += 26 * unit) {
    ctx.setTransform(
      (26 / 22) * unit * view.scale,
      0,
      0,
      (14 / 12) * unit * view.scale,
      (x - view.left) * view.scale,
      (y - 14 * unit - view.top) * view.scale,
    );
    ctx.fill(wave);
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.fillRect(view.left, y - 0.6 * unit, view.right - view.left, 1.2 * unit);
  return y;
}

/** Words that pause the game: large, with the dark gathering behind them. */
export function announce(ctx: Ctx, stage: Stage, y: number, text: string, alpha = 1) {
  if (!text || alpha <= 0) return;
  const size = Math.max(26, 25 * stage.view.css);
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = `${size}px "Odysseus Display", "Odysseus Text", "Noto Serif TC", "Songti TC", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = ctx.measureText(text).width / 2 + size * 2.4;
  const dark = ctx.createLinearGradient(360 - half, 0, 360 + half, 0);
  dark.addColorStop(0, INK_CLEAR);
  dark.addColorStop(0.3, "rgba(6, 9, 11, 0.8)");
  dark.addColorStop(0.7, "rgba(6, 9, 11, 0.8)");
  dark.addColorStop(1, INK_CLEAR);
  ctx.fillStyle = dark;
  ctx.fillRect(360 - half, y - size * 1.05, half * 2, size * 2.1);
  const line = ctx.createLinearGradient(360 - half, 0, 360 + half, 0);
  line.addColorStop(0, "rgba(227, 186, 121, 0)");
  line.addColorStop(0.5, "rgba(227, 186, 121, 0.75)");
  line.addColorStop(1, "rgba(227, 186, 121, 0)");
  ctx.fillStyle = line;
  ctx.fillRect(360 - half, y - size * 1.05, half * 2, 1.1 * stage.view.css);
  ctx.fillRect(360 - half, y + size * 1.05, half * 2, 1.1 * stage.view.css);
  ctx.fillStyle = "#f3ead8";
  ctx.fillText(text, 360, y + size * 0.04);
  ctx.restore();
}

/** The bronze diamond that marks a value on every gauge in the game. */
export function marker(ctx: Ctx, x: number, y: number, size: number, color = GOLD) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size, y);
  ctx.closePath();
  ctx.lineWidth = size * 0.5;
  ctx.strokeStyle = "rgba(6, 9, 11, 0.85)";
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
}

/** An arrow in flight: a thread of light, as in the painting of the twelve axes. */
export function light(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, alpha = 1, head = true) {
  ctx.save();
  ctx.lineCap = "round";
  for (const [width, color, strength] of [
    [9, "255, 196, 110", 0.1],
    [4.4, "255, 206, 130", 0.24],
    [1.5, "255, 232, 188", 0.95],
  ] as const) {
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, `rgba(${color}, 0)`);
    gradient.addColorStop(0.35, `rgba(${color}, ${strength * alpha * 0.5})`);
    gradient.addColorStop(1, `rgba(${color}, ${strength * alpha})`);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  if (head) {
    const angle = Math.atan2(y1 - y0, x1 - x0);
    ctx.translate(x1, y1);
    ctx.rotate(angle);
    ctx.fillStyle = `rgba(255, 238, 204, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-2.4, 0);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A round shield, face on: rings of bronze and a sign in the middle. */
export function roundShield(ctx: Ctx, x: number, y: number, r: number, rim: string, sign: "rays" | "eye" | "plain" = "plain") {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = NIGHT;
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(0.9, r * 0.075);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.6, r * 0.04);
  ctx.globalAlpha *= 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
  ctx.stroke();
  if (sign === "rays") {
    ctx.beginPath();
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      ctx.moveTo(Math.cos(angle) * r * 0.2, Math.sin(angle) * r * 0.2);
      ctx.lineTo(Math.cos(angle) * r * 0.58, Math.sin(angle) * r * 0.58);
    }
    ctx.stroke();
  } else if (sign === "eye") {
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, 0);
    ctx.quadraticCurveTo(0, -r * 0.5, r * 0.52, 0);
    ctx.quadraticCurveTo(0, r * 0.5, -r * 0.52, 0);
    ctx.stroke();
  }
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A broken edge of rock or paper from left to right, as points. */
export function tornEdge(x0: number, x1: number, y: number, rough: number, step: number, seed: number) {
  const random = seeded(seed);
  const points: Array<[number, number]> = [];
  let ledge = 0;
  let next = x0;
  for (let x = x0; x <= x1 + step; x += step * (0.5 + random())) {
    if (x >= next) {
      ledge = (random() - 0.5) * rough;
      next = x + step * (2 + random() * 5);
    }
    points.push([x, y + ledge + (random() - 0.5) * rough * 0.34 + Math.sin(x * 0.011 + seed) * rough * 0.7]);
  }
  return points;
}

export function trace(ctx: Ctx, points: Array<[number, number]>) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
}

/** Strokes the current path like the paintings' engraved bronze: whole, but worn in places. */
export function engrave(ctx: Ctx, color: string, width: number, slide = 0) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.globalAlpha *= 0.5;
  ctx.stroke();
  ctx.setLineDash([64, 5, 21, 9, 96, 4, 33, 12]);
  ctx.lineDashOffset = slide;
  ctx.stroke();
  ctx.restore();
}

/** Fills everything below an edge and gives the edge its line of bronze. */
export function groundBelow(ctx: Ctx, points: Array<[number, number]>, bottom: number, fill: string | CanvasGradient | CanvasPattern, rim: string | null, width = 1.1) {
  trace(ctx, points);
  ctx.lineTo(points[points.length - 1][0], bottom);
  ctx.lineTo(points[0][0], bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (!rim) return;
  trace(ctx, points);
  engrave(ctx, rim, width);
}

export const ease = (value: number) => {
  const k = Math.min(1, Math.max(0, value));
  return k * k * (3 - 2 * k);
};

export const mix = (from: number, to: number, k: number) => from + (to - from) * k;
