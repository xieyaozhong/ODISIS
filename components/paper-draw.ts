// Shared drawing helpers for everything painted on a canvas: the printed
// black of the figures, soft light, and repeatable chance.

export const INK = "#050708";
export const PAPER = "#eee8db";
const SILHOUETTE = "#080b0d";

export type Ctx = CanvasRenderingContext2D;

export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grain: CanvasPattern | null = null;

/** Near-black with the mottled print of the paintings' own figures. */
export function inkGrain(ctx: Ctx): CanvasPattern | string {
  if (grain || typeof document === "undefined") return grain ?? SILHOUETTE;
  const size = 160;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const pen = tile.getContext("2d");
  if (!pen) return SILHOUETTE;
  pen.fillStyle = "#080a0a";
  pen.fillRect(0, 0, size, size);
  const random = seeded(61);
  for (let fleck = 0; fleck < 2600; fleck += 1) {
    const tone = random();
    pen.fillStyle = tone < 0.5 ? "rgba(46, 50, 46, 0.34)" : tone < 0.86 ? "rgba(0, 0, 0, 0.5)" : "rgba(122, 86, 50, 0.3)";
    const x = random() * size;
    const y = random() * size;
    const rx = 0.35 + random() * 1.1;
    const ry = 0.3 + random() * 0.6;
    const turn = random() * Math.PI;
    for (const dx of [0, -size]) {
      for (const dy of [0, -size]) {
        pen.beginPath();
        pen.ellipse(x + dx, y + dy, rx, ry, turn, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  grain = ctx.createPattern(tile, "repeat");
  return grain ?? SILHOUETTE;
}

export function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number) {
  if (alpha <= 0 || radius <= 0) return;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}
