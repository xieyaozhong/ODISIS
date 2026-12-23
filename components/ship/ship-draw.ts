// Draws the black ship in the paintings' manner: a night sea, the black sail,
// a hull with the painted eye, crew silhouettes on deck (each rim-lit in their
// own colour) and a cutaway hold where the cargo sits on two shelves.

import { glow, seeded, type Ctx } from "../paper-draw.ts";
import { drawPerson } from "../theatre/silhouettes.ts";
import {
  BERTH_X,
  DECK_Y,
  type DeckLayout,
  HOLD,
  type HoldCrate,
  type HoldSlot,
  MAST_X,
  SHIP_HEIGHT,
  SHIP_WIDTH,
  WATER_Y,
} from "./ship-layout.ts";

const INK = "#05080a";
const BRONZE = "rgba(222, 168, 98, 0.85)";
const GOLD = "#e8bf7a";

export type ShipScene = {
  deck: DeckLayout;
  crates: HoldCrate[];
  emptySlots: HoldSlot[];
  sigils: Record<string, string>;
  selected: string | null;
  fresh: Set<string>;
  time: number;
};

function rgba(hex: string, alpha: number) {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

/** A bank of cloud with one engraved edge, the way the paintings cut them. */
function cloud(ctx: Ctx, x: number, y: number, width: number, height: number, seed: number, fill: string, edge: string) {
  const random = seeded(seed);
  const bumps = 7;
  const path = new Path2D();
  path.moveTo(x, y);
  for (let index = 0; index < bumps; index += 1) {
    const from = x + (index / bumps) * width;
    const to = x + ((index + 1) / bumps) * width;
    const rise = height * (0.45 + random() * 0.55) * Math.sin(((index + 0.5) / bumps) * Math.PI);
    path.bezierCurveTo(from - 4, y - rise * 1.3, to + 4, y - rise * 1.3, to, y - rise * 0.12);
  }
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.1;
  ctx.stroke(path);
  path.lineTo(x + width, y + height * 0.5);
  path.quadraticCurveTo(x + width / 2, y + height * 0.2, x, y);
  ctx.fillStyle = fill;
  ctx.fill(path);
}

function sky(ctx: Ctx, time: number) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  gradient.addColorStop(0, "#0a171c");
  gradient.addColorStop(0.55, "#133038");
  gradient.addColorStop(1, "#2a4d54");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHIP_WIDTH, WATER_Y);
  const random = seeded(7);
  for (let index = 0; index < 40; index += 1) {
    const x = random() * SHIP_WIDTH;
    const y = random() * 130;
    const size = 0.8 + random() * 1.1;
    ctx.fillStyle = `rgba(238, 232, 219, ${0.3 + 0.25 * Math.sin(time * 1.5 + index * 2.3)})`;
    ctx.fillRect(x, y, size, size);
  }
  // the moon, its seas, and the light around it
  glow(ctx, 96, 74, 150, "rgba(206, 226, 230, 0.5)", 0.42);
  const moon = ctx.createRadialGradient(88, 66, 4, 96, 74, 30);
  moon.addColorStop(0, "#f0eddd");
  moon.addColorStop(1, "#b9c2ba");
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(96, 74, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(96, 116, 116, 0.17)";
  for (const [dx, dy, r] of [[-9, -6, 8], [5, 3, 10], [11, -10, 4.5], [-6, 12, 5], [14, 12, 3.5]]) {
    ctx.beginPath();
    ctx.ellipse(96 + dx, 74 + dy, r, r * 0.8, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const drift = Math.sin(time * 0.07) * 8;
  cloud(ctx, 24 + drift, 104, 176, 26, 5, "rgba(16, 38, 45, 0.94)", "rgba(196, 216, 216, 0.32)");
  cloud(ctx, 430 - drift, 78, 230, 34, 9, "rgba(14, 34, 41, 0.9)", "rgba(196, 216, 216, 0.18)");
  // far hills, one paper layer behind another
  for (const [base, height, seed, fill] of [
    [WATER_Y - 6, 44, 3, "#1b3a42"],
    [WATER_Y, 26, 8, "#112830"],
  ] as const) {
    const ridge = seeded(seed);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= SHIP_WIDTH; x += 32) ctx.lineTo(x, base - height * (0.35 + ridge() * 0.65));
    ctx.lineTo(SHIP_WIDTH, WATER_Y);
    ctx.closePath();
    ctx.fill();
  }
}

/** One row of dark, cut-paper swell with light along its crests. */
function swell(ctx: Ctx, y: number, height: number, length: number, shift: number, fill: string, edge: string) {
  const path = new Path2D();
  path.moveTo(-length, y);
  for (let x = -length + (shift % length); x < SHIP_WIDTH + length; x += length) {
    path.bezierCurveTo(x + length * 0.3, y, x + length * 0.42, y - height, x + length * 0.62, y - height);
    path.bezierCurveTo(x + length * 0.8, y - height, x + length * 0.78, y, x + length, y);
  }
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.3;
  ctx.stroke(path);
  path.lineTo(SHIP_WIDTH + length, SHIP_HEIGHT);
  path.lineTo(-length, SHIP_HEIGHT);
  path.closePath();
  ctx.fillStyle = fill;
  ctx.fill(path);
}

function sea(ctx: Ctx, time: number, front: boolean) {
  const depth = SHIP_HEIGHT - WATER_Y;
  if (!front) {
    const gradient = ctx.createLinearGradient(0, WATER_Y, 0, SHIP_HEIGHT);
    gradient.addColorStop(0, "#1c4048");
    gradient.addColorStop(1, "#071215");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, WATER_Y, SHIP_WIDTH, depth);
    // the moon's path, broken by the waves
    ctx.fillStyle = "rgba(214, 230, 230, 0.2)";
    const random = seeded(4);
    for (let index = 0; index < 22; index += 1) {
      const k = index / 22;
      const width = 14 + random() * 34 * (0.5 + k);
      ctx.fillRect(96 - width / 2 + (random() - 0.5) * 34 + Math.sin(time * 1.4 + index) * 3, WATER_Y + 5 + k * depth * 0.72, width, 1.3);
    }
    swell(ctx, WATER_Y + 26, 6, 64, time * 5, "rgba(18, 46, 53, 0.72)", "rgba(196, 220, 222, 0.22)");
    swell(ctx, WATER_Y + 54, 8, 84, 30 + time * 7, "rgba(13, 35, 41, 0.78)", "rgba(196, 220, 222, 0.24)");
    return;
  }
  // the front rows pass over the hull's foot
  swell(ctx, WATER_Y + 72, 9, 92, 12 + time * 10, "rgba(12, 33, 39, 0.94)", "rgba(206, 226, 228, 0.42)");
  swell(ctx, WATER_Y + 100, 11, 112, 58 + time * 12, "rgba(9, 25, 30, 0.95)", "rgba(206, 226, 228, 0.32)");
  swell(ctx, WATER_Y + 130, 12, 138, 20 + time * 14, "rgba(6, 17, 21, 0.96)", "rgba(206, 226, 228, 0.24)");
}

function hullPath() {
  const path = new Path2D();
  path.moveTo(64, DECK_Y);
  // stern post curling up and back
  path.bezierCurveTo(44, DECK_Y - 18, 30, DECK_Y - 52, 52, DECK_Y - 74);
  path.bezierCurveTo(60, DECK_Y - 80, 70, DECK_Y - 70, 62, DECK_Y - 62);
  path.bezierCurveTo(52, DECK_Y - 48, 62, DECK_Y - 24, 84, DECK_Y - 8);
  path.lineTo(540, DECK_Y - 8);
  // raised bow and the prow post
  path.bezierCurveTo(580, DECK_Y - 10, 604, DECK_Y - 40, 612, DECK_Y - 86);
  path.bezierCurveTo(616, DECK_Y - 96, 628, DECK_Y - 92, 624, DECK_Y - 80);
  path.bezierCurveTo(618, DECK_Y - 40, 610, DECK_Y + 30, 566, DECK_Y + 86);
  path.quadraticCurveTo(470, DECK_Y + 136, 320, DECK_Y + 138);
  path.quadraticCurveTo(160, DECK_Y + 136, 96, DECK_Y + 82);
  path.quadraticCurveTo(70, DECK_Y + 50, 64, DECK_Y);
  path.closePath();
  return path;
}

function steeringOar(ctx: Ctx, time: number) {
  // the great steering oar over the stern quarter
  const sway = Math.sin(time * 0.6) * 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(222, 168, 98, 0.55)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(108, DECK_Y - 22);
  ctx.lineTo(62 + sway, WATER_Y + 40);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  const blade = new Path2D();
  blade.moveTo(70 + sway, WATER_Y + 18);
  blade.quadraticCurveTo(48 + sway, WATER_Y + 40, 54 + sway, WATER_Y + 64);
  blade.quadraticCurveTo(72 + sway, WATER_Y + 52, 74 + sway, WATER_Y + 24);
  blade.closePath();
  ctx.fillStyle = INK;
  ctx.fill(blade);
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.2;
  ctx.stroke(blade);
}

function mastAndSail(ctx: Ctx, time: number) {
  const top = 18;
  const billow = Math.sin(time * 0.7) * 4;
  // rigging
  ctx.strokeStyle = "rgba(222, 168, 98, 0.3)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MAST_X, top);
  ctx.lineTo(70, DECK_Y - 60);
  ctx.moveTo(MAST_X, top);
  ctx.lineTo(612, DECK_Y - 80);
  ctx.stroke();
  // mast and yard
  ctx.fillStyle = INK;
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.rect(MAST_X - 3, top, 6, DECK_Y - top);
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.rect(MAST_X - 118, top + 14, 236, 5);
  ctx.stroke();
  ctx.fill();
  // the black sail, filling with wind
  const sail = new Path2D();
  sail.moveTo(MAST_X - 114, top + 19);
  sail.lineTo(MAST_X + 114, top + 19);
  sail.quadraticCurveTo(MAST_X + 134 + billow, top + 82, MAST_X + 106, top + 140);
  sail.quadraticCurveTo(MAST_X, top + 154 + billow, MAST_X - 106, top + 140);
  sail.quadraticCurveTo(MAST_X - 128 + billow, top + 82, MAST_X - 114, top + 19);
  sail.closePath();
  const cloth = ctx.createLinearGradient(MAST_X - 120, 0, MAST_X + 128, 0);
  cloth.addColorStop(0, "#0a0d0f");
  cloth.addColorStop(0.42, "#1d2425");
  cloth.addColorStop(1, "#090c0e");
  ctx.fillStyle = cloth;
  ctx.fill(sail);
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.4;
  ctx.stroke(sail);
  ctx.save();
  ctx.clip(sail);
  // reefing lines across, stitched
  ctx.strokeStyle = "rgba(222, 168, 98, 0.24)";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  for (const y of [top + 52, top + 96]) {
    ctx.beginPath();
    ctx.moveTo(MAST_X - 134, y);
    ctx.quadraticCurveTo(MAST_X, y + 11 + billow, MAST_X + 140, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(222, 168, 98, 0.3)";
  ctx.lineWidth = 1;
  for (let index = 1; index < 6; index += 1) {
    const x = MAST_X - 114 + index * 38;
    ctx.beginPath();
    ctx.moveTo(x, top + 19);
    ctx.quadraticCurveTo(x + (x - MAST_X) * 0.12 + billow * 0.5, top + 90, x, top + 152);
    ctx.stroke();
  }
  ctx.restore();
}

function hull(ctx: Ctx) {
  const path = hullPath();
  ctx.fillStyle = INK;
  ctx.fill(path);
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.6;
  ctx.stroke(path);
  // planking
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = "rgba(222, 168, 98, 0.16)";
  ctx.lineWidth = 1;
  for (let index = 1; index < 6; index += 1) {
    const y = DECK_Y + index * 22;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.quadraticCurveTo(320, y + 18, 620, y - 6);
    ctx.stroke();
  }
  ctx.restore();
  // the painted eye on the bow
  const ex = 584;
  const ey = DECK_Y + 26;
  ctx.fillStyle = "#1a0f0a";
  ctx.strokeStyle = "rgba(222, 168, 98, 0.9)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ex - 16, ey);
  ctx.quadraticCurveTo(ex, ey - 11, ex + 14, ey - 1);
  ctx.quadraticCurveTo(ex, ey + 9, ex - 16, ey);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#c05a3c";
  ctx.beginPath();
  ctx.arc(ex - 1, ey - 1, 4, 0, Math.PI * 2);
  ctx.fill();
  // deck rail
  ctx.strokeStyle = "rgba(222, 168, 98, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, DECK_Y);
  ctx.lineTo(540, DECK_Y);
  ctx.quadraticCurveTo(566, DECK_Y - 2, 574, DECK_Y - 8);
  ctx.stroke();
}

function holdWindow(ctx: Ctx, time: number) {
  const { x, y, width, height } = HOLD;
  const window = new Path2D();
  window.roundRect(x - 8, y - 6, width + 16, height + 12, 10);
  const warm = ctx.createLinearGradient(0, y, 0, y + height);
  warm.addColorStop(0, "#2a1b11");
  warm.addColorStop(1, "#120b07");
  ctx.fillStyle = warm;
  ctx.fill(window);
  // a hanging lantern lights the hold
  const flicker = 0.85 + 0.15 * Math.sin(time * 7);
  glow(ctx, x + width / 2, y + 8, width * 0.55, "rgba(255, 170, 90, 0.6)", 0.35 * flicker);
  ctx.save();
  ctx.clip(window);
  ctx.strokeStyle = "rgba(222, 168, 98, 0.18)";
  ctx.lineWidth = 2;
  for (let index = 0; index <= 8; index += 1) {
    const rx = x - 8 + index * ((width + 16) / 8);
    ctx.beginPath();
    ctx.moveTo(rx, y - 6);
    ctx.quadraticCurveTo(rx + 4, y + height / 2, rx, y + height + 6);
    ctx.stroke();
  }
  // shelf between the two rows
  ctx.strokeStyle = "rgba(222, 168, 98, 0.45)";
  ctx.beginPath();
  ctx.moveTo(x - 8, y + height / 2);
  ctx.lineTo(x + width + 8, y + height / 2);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.6;
  ctx.stroke(window);
}

function crateShape(ctx: Ctx, crate: HoldCrate) {
  const cx = crate.x + crate.width / 2;
  const bottom = crate.y + crate.height - 4;
  const w = crate.width * 0.62;
  const h = crate.height * 0.78;
  const path = new Path2D();
  switch (crate.shape) {
    case "jar":
      path.moveTo(cx - w * 0.18, bottom - h);
      path.lineTo(cx + w * 0.18, bottom - h);
      path.quadraticCurveTo(cx + w * 0.55, bottom - h * 0.6, cx + w * 0.3, bottom - h * 0.05);
      path.lineTo(cx + w * 0.12, bottom);
      path.lineTo(cx - w * 0.12, bottom);
      path.lineTo(cx - w * 0.3, bottom - h * 0.05);
      path.quadraticCurveTo(cx - w * 0.55, bottom - h * 0.6, cx - w * 0.18, bottom - h);
      break;
    case "sack":
      path.moveTo(cx - w * 0.12, bottom - h);
      path.quadraticCurveTo(cx, bottom - h * 0.9, cx + w * 0.12, bottom - h);
      path.quadraticCurveTo(cx + w * 0.55, bottom - h * 0.4, cx + w * 0.42, bottom);
      path.lineTo(cx - w * 0.42, bottom);
      path.quadraticCurveTo(cx - w * 0.55, bottom - h * 0.4, cx - w * 0.12, bottom - h);
      break;
    case "chest":
      path.moveTo(cx - w * 0.5, bottom);
      path.lineTo(cx - w * 0.5, bottom - h * 0.6);
      path.quadraticCurveTo(cx, bottom - h * 1.05, cx + w * 0.5, bottom - h * 0.6);
      path.lineTo(cx + w * 0.5, bottom);
      break;
    case "roll":
      path.roundRect(cx - w * 0.5, bottom - h * 0.55, w, h * 0.55, h * 0.27);
      break;
    case "relic":
      path.moveTo(cx, bottom - h);
      path.lineTo(cx + w * 0.42, bottom - h * 0.45);
      path.lineTo(cx + w * 0.3, bottom);
      path.lineTo(cx - w * 0.3, bottom);
      path.lineTo(cx - w * 0.42, bottom - h * 0.45);
      break;
    default:
      path.rect(cx - w * 0.5, bottom - h * 0.8, w, h * 0.8);
  }
  path.closePath();
  return path;
}

function crates(ctx: Ctx, scene: ShipScene) {
  for (const slot of scene.emptySlots) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(238, 232, 219, 0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(slot.x + 8, slot.y + 6, slot.width - 16, slot.height - 10);
    ctx.restore();
  }
  for (const crate of scene.crates) {
    const cx = crate.x + crate.width / 2;
    const cy = crate.y + crate.height / 2;
    const selected = scene.selected === crate.itemId;
    const fresh = scene.fresh.has(crate.itemId);
    if (selected || fresh) {
      const pulse = fresh && !selected ? 0.5 + 0.5 * Math.sin(scene.time * 4) : 1;
      glow(ctx, cx, cy, crate.width * 0.7, "rgba(255, 200, 120, 0.9)", 0.45 * pulse);
    }
    const path = crateShape(ctx, crate);
    ctx.fillStyle = "#0b0806";
    ctx.fill(path);
    ctx.strokeStyle = selected ? "#ffe0a8" : BRONZE;
    ctx.lineWidth = selected ? 2.4 : 1.4;
    ctx.stroke(path);
    ctx.fillStyle = selected ? "#ffe8c0" : GOLD;
    ctx.font = `${Math.round(crate.height * 0.46)}px "Odysseus Text", "Noto Serif TC", "Songti TC", serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(scene.sigils[crate.itemId] ?? "物", cx, crate.y + crate.height * 0.6);
    if (crate.amount > 1) {
      ctx.font = `700 ${Math.round(crate.height * 0.26)}px system-ui, sans-serif`;
      ctx.fillStyle = "#f4e3c4";
      ctx.textAlign = "right";
      ctx.fillText("×" + crate.amount, crate.x + crate.width - 6, crate.y + crate.height * 0.3);
    }
  }
}

/** One shield hangs on the rail for every berth: lit in its owner's colour, or dark and waiting. */
function shields(ctx: Ctx, scene: ShipScene) {
  const owners = new Map<number, string>();
  for (const figure of scene.deck.figures) for (const berth of figure.berths) owners.set(berth, figure.accent);
  BERTH_X.forEach((x, berth) => {
    const accent = owners.get(berth);
    const y = DECK_Y + 3;
    const face = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 13);
    face.addColorStop(0, accent ? "#5b3a22" : "#141a1c");
    face.addColorStop(1, accent ? "#1c100a" : "#0a0e10");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(x, y, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent ? rgba(accent, 0.95) : "rgba(222, 168, 98, 0.32)";
    ctx.lineWidth = accent ? 2 : 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, accent ? 3.4 : 2.6, 0, Math.PI * 2);
    if (accent) {
      ctx.fillStyle = rgba(accent, 0.95);
      ctx.fill();
    } else ctx.stroke();
  });
}

function figures(ctx: Ctx, scene: ShipScene) {
  for (const figure of scene.deck.figures) {
    const selected = scene.selected === figure.id;
    const fresh = scene.fresh.has(figure.id);
    if (selected || fresh) {
      const pulse = fresh && !selected ? 0.55 + 0.45 * Math.sin(scene.time * 4) : 1;
      glow(ctx, figure.x, figure.ground - figure.height * 0.5, figure.height * 0.75, rgba(figure.accent, 0.95), 0.5 * pulse);
      ctx.fillStyle = rgba(figure.accent, 0.5 * pulse);
      ctx.beginPath();
      ctx.ellipse(figure.x, figure.ground + 1, figure.height * 0.28, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPerson(ctx, {
      x: figure.x,
      ground: figure.ground,
      height: figure.height,
      dir: figure.dir,
      style: figure.style,
      pose: figure.pose,
      time: scene.time + figure.x * 0.01,
      fill: INK,
      rim: rgba(figure.accent, selected ? 1 : 0.85),
      target: { x: figure.x + figure.dir * 200, y: figure.ground - 160 },
      wind: 0.3,
    });
    if (fresh) {
      ctx.font = '15px "Odysseus Text", "Noto Serif TC", "Songti TC", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const tagY = figure.ground - figure.height * 1.32;
      ctx.fillStyle = "rgba(5, 8, 10, 0.8)";
      ctx.beginPath();
      ctx.arc(figure.x, tagY, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(figure.accent, 1);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#fff1d6";
      ctx.fillText("新", figure.x, tagY + 0.5);
    }
  }
}

/** Paints the whole ship. The canvas transform must map the 640 × 420 stage. */
export function drawShip(ctx: Ctx, scene: ShipScene) {
  sky(ctx, scene.time);
  sea(ctx, scene.time, false);
  mastAndSail(ctx, scene.time);
  hull(ctx);
  steeringOar(ctx, scene.time);
  holdWindow(ctx, scene.time);
  crates(ctx, scene);
  figures(ctx, scene);
  shields(ctx, scene);
  sea(ctx, scene.time, true);
}
