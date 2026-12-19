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

function sky(ctx: Ctx, time: number) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  gradient.addColorStop(0, "#0a161b");
  gradient.addColorStop(1, "#14262c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHIP_WIDTH, WATER_Y);
  glow(ctx, 92, 62, 90, "rgba(220, 232, 236, 0.5)", 0.35);
  ctx.fillStyle = "#d9e2e2";
  ctx.beginPath();
  ctx.arc(92, 62, 20, 0, Math.PI * 2);
  ctx.fill();
  const random = seeded(7);
  for (let index = 0; index < 34; index += 1) {
    const x = random() * SHIP_WIDTH;
    const y = random() * 150;
    const twinkle = 0.35 + 0.3 * Math.sin(time * 1.5 + index * 2.3);
    ctx.fillStyle = `rgba(238, 232, 219, ${twinkle})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // a low bank of cloud over the horizon
  ctx.fillStyle = "rgba(6, 12, 15, 0.6)";
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y - 18);
  for (let x = 0; x <= SHIP_WIDTH; x += 40) ctx.quadraticCurveTo(x + 20, WATER_Y - 34 - Math.sin(x) * 6, x + 40, WATER_Y - 18);
  ctx.lineTo(SHIP_WIDTH, WATER_Y);
  ctx.lineTo(0, WATER_Y);
  ctx.closePath();
  ctx.fill();
}

function sea(ctx: Ctx, time: number, front: boolean) {
  if (!front) {
    const gradient = ctx.createLinearGradient(0, WATER_Y, 0, SHIP_HEIGHT);
    gradient.addColorStop(0, "#123038");
    gradient.addColorStop(1, "#060f12");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, WATER_Y, SHIP_WIDTH, SHIP_HEIGHT - WATER_Y);
    // the moon's path on the water
    glow(ctx, 92, WATER_Y + 40, 120, "rgba(200, 220, 226, 0.4)", 0.25);
  }
  // engraved wave lines; the front rows pass over the hull's foot
  const rows = front ? [0.62, 0.78, 0.92] : [0.05, 0.2, 0.36, 0.5];
  rows.forEach((k, row) => {
    const y = WATER_Y + k * (SHIP_HEIGHT - WATER_Y);
    ctx.strokeStyle = `rgba(200, 224, 228, ${front ? 0.22 : 0.12 + k * 0.1})`;
    ctx.lineWidth = 1.2 + k * 1.6;
    ctx.beginPath();
    for (let x = 0; x <= SHIP_WIDTH; x += 14) {
      const wave = Math.sin(x * 0.035 + time * (0.9 + k) + row * 1.9) * (2 + k * 5);
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  });
  if (front) {
    ctx.fillStyle = "rgba(6, 15, 18, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, SHIP_HEIGHT);
    for (let x = 0; x <= SHIP_WIDTH; x += 14) {
      ctx.lineTo(x, WATER_Y + 0.58 * (SHIP_HEIGHT - WATER_Y) + Math.sin(x * 0.035 + time * 1.5) * 4);
    }
    ctx.lineTo(SHIP_WIDTH, SHIP_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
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
  ctx.fillStyle = "#0b0f11";
  ctx.fill(sail);
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.4;
  ctx.stroke(sail);
  ctx.save();
  ctx.clip(sail);
  ctx.strokeStyle = "rgba(222, 168, 98, 0.18)";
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
    ctx.font = `600 ${Math.round(crate.height * 0.42)}px "Noto Serif TC", "Songti TC", serif`;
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

function figures(ctx: Ctx, scene: ShipScene) {
  // free berths: a faint outline of the place someone could take
  for (const index of scene.deck.empty) {
    drawPerson(ctx, {
      x: BERTH_X[index],
      ground: DECK_Y,
      height: 66,
      dir: 1,
      style: "sailor",
      pose: "stand",
      time: 0,
      fill: "rgba(238, 232, 219, 0.04)",
      rim: "rgba(238, 232, 219, 0.16)",
    });
  }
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
      ctx.font = '700 15px "Noto Serif TC", "Songti TC", serif';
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
  sea(ctx, scene.time, true);
}
