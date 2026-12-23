// Shared paper-cut drawing helpers: torn paper bands, glows and silhouettes.
// Used by the trials and by the paper-theatre cutscenes.

export const INK = "#050708";
export const SILHOUETTE = "#080b0d";
export const MID = "#141b20";
export const FAR = "#1d262d";
export const BRONZE = "#e1b675";
export const BRONZE_DIM = "rgba(225, 182, 117, 0.45)";
export const PAPER = "#eee8db";
export const DANGER = "#d0604a";
export const SEA = "#0c1f29";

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

/** A torn-paper band: wavy top edge filled down to `bottom`. */
export function paperBand(
  ctx: Ctx,
  width: number,
  y: number,
  bottom: number,
  amplitude: number,
  seed: number,
  fill: string,
  offset = 0,
) {
  const random = seeded(seed);
  const points: Array<[number, number]> = [];
  const step = 36;
  for (let x = -step; x <= width + step * 2; x += step) {
    points.push([x - (offset % step), y + (random() - 0.5) * amplitude * 2]);
  }
  ctx.beginPath();
  ctx.moveTo(points[0][0], bottom);
  ctx.lineTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    const [x, py] = points[index];
    const [px, ppy] = points[index - 1];
    ctx.quadraticCurveTo(px + step / 2, (ppy + py) / 2 + (random() - 0.5) * amplitude, x, py);
  }
  ctx.lineTo(points[points.length - 1][0], bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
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

export function backdrop(ctx: Ctx, width: number, height: number, top: string, bottom: string) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

export function vignette(ctx: Ctx, width: number, height: number, strength = 0.6) {
  const gradient = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.35,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75,
  );
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

export type FigureStyle = {
  /** Crested helmet (Odysseus). */
  crest?: boolean;
  dress?: boolean;
  hair?: boolean;
  crown?: boolean;
  staff?: boolean;
  beard?: boolean;
  bow?: boolean;
  rim?: string;
  pose?: "stand" | "walk" | "kneel" | "raise" | "hunch" | "bound" | "draw" | "fallen";
};

/** A standing figure, facing right (dir 1) or left (-1), feet at (x, ground). */
export function figure(
  ctx: Ctx,
  x: number,
  ground: number,
  scale: number,
  dir: 1 | -1,
  fill: string,
  walk = 0,
  style: FigureStyle = {},
) {
  const pose = style.pose ?? (walk ? "walk" : "stand");
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(scale * dir, scale);
  ctx.fillStyle = fill;
  const kneel = pose === "kneel";
  const hunch = pose === "hunch";
  const lean = hunch ? 0.22 : 0;
  const stride = pose === "walk" ? Math.sin(walk) * 7 : 0;

  // legs
  if (kneel) {
    ctx.beginPath();
    ctx.moveTo(-8, -30);
    ctx.lineTo(-14, -2);
    ctx.lineTo(10, 0);
    ctx.lineTo(12, -6);
    ctx.lineTo(-4, -8);
    ctx.lineTo(6, -30);
    ctx.closePath();
    ctx.fill();
  } else if (!style.dress) {
    ctx.beginPath();
    ctx.moveTo(-6, -36);
    ctx.lineTo(-8 - stride, 0);
    ctx.lineTo(-3 - stride, 0);
    ctx.lineTo(0, -30);
    ctx.lineTo(3 + stride, 0);
    ctx.lineTo(8 + stride, 0);
    ctx.lineTo(6, -36);
    ctx.closePath();
    ctx.fill();
  }

  const lift = kneel ? 22 : 0;
  ctx.save();
  ctx.translate(0, lift);
  ctx.rotate(lean);
  // body
  ctx.beginPath();
  if (style.dress) {
    ctx.moveTo(-15, 0 - lift);
    ctx.quadraticCurveTo(-11, -36, -8, -64);
    ctx.quadraticCurveTo(0, -70, 8, -64);
    ctx.quadraticCurveTo(11, -36, 15, 0 - lift);
  } else {
    ctx.moveTo(-10, -34);
    ctx.lineTo(-8, -64);
    ctx.quadraticCurveTo(0, -70, 8, -64);
    ctx.lineTo(11, -34);
  }
  ctx.closePath();
  ctx.fill();
  // arms
  ctx.lineCap = "round";
  ctx.strokeStyle = fill;
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (pose === "raise") {
    ctx.moveTo(6, -62);
    ctx.lineTo(16, -86);
  } else if (pose === "draw") {
    ctx.moveTo(6, -60);
    ctx.lineTo(26, -60);
    ctx.moveTo(-4, -60);
    ctx.lineTo(4, -58);
  } else if (pose === "bound") {
    ctx.moveTo(-6, -60);
    ctx.lineTo(-10, -40);
    ctx.moveTo(6, -60);
    ctx.lineTo(10, -40);
  } else {
    ctx.moveTo(6, -60);
    ctx.lineTo(10 + (pose === "walk" ? -stride * 0.6 : 0), -38);
  }
  ctx.stroke();
  // head
  ctx.beginPath();
  ctx.arc(1, -75, 7.5, 0, Math.PI * 2);
  ctx.fill();
  if (style.hair) {
    ctx.beginPath();
    ctx.moveTo(-6, -80);
    ctx.quadraticCurveTo(-14, -60, -9, -48);
    ctx.lineTo(-3, -66);
    ctx.closePath();
    ctx.fill();
  }
  if (style.beard) {
    ctx.beginPath();
    ctx.moveTo(3, -72);
    ctx.quadraticCurveTo(10, -62, 2, -60);
    ctx.closePath();
    ctx.fill();
  }
  if (style.crest) {
    ctx.beginPath();
    ctx.moveTo(-8, -80);
    ctx.quadraticCurveTo(2, -96, 12, -82);
    ctx.quadraticCurveTo(2, -88, -8, -80);
    ctx.fill();
  }
  if (style.crown) {
    ctx.beginPath();
    ctx.moveTo(-7, -81);
    ctx.lineTo(-6, -90);
    ctx.lineTo(-2, -84);
    ctx.lineTo(1, -92);
    ctx.lineTo(4, -84);
    ctx.lineTo(8, -90);
    ctx.lineTo(8, -81);
    ctx.closePath();
    ctx.fill();
  }
  if (style.staff || hunch) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(14, -64);
    ctx.lineTo(18, 0 - lift);
    ctx.stroke();
  }
  if (style.bow || pose === "draw") {
    ctx.strokeStyle = style.rim ?? BRONZE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(26, -92);
    ctx.quadraticCurveTo(40, -60, 26, -28);
    ctx.stroke();
    if (pose === "draw") {
      ctx.strokeStyle = "rgba(238,232,219,0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(26, -92);
      ctx.lineTo(8, -60);
      ctx.lineTo(26, -28);
      ctx.stroke();
    }
  }
  if (style.rim) {
    ctx.strokeStyle = style.rim;
    ctx.globalAlpha *= 0.7;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1, -75, 8.6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}
