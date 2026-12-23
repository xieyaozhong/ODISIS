// 宮門箭雨 — the same court on the night of the reckoning: the suitors pour
// out of the lit gate, three shields and an archer hold the other side.

import { type Ctx, glow, inkGrain } from "../paper-draw.ts";
import { drawPerson } from "../theatre/silhouettes.ts";
import type { Enemy, GateBattle } from "./trial-core.ts";
import {
  announce,
  ease,
  fade,
  frieze,
  GOLD,
  light,
  marker,
  mix,
  NIGHT,
  PAGE_INK,
  RIM,
  roomBelow,
  roundShield,
  scenery,
  type Stage,
} from "./stage-kit.ts";

const COURT_W = 1664;
const COURT_H = 936;
const SCALE = 720 / 1168; // from just right of the painted archer to the end of the gate
const WARM = "rgba(240, 186, 118, 0.85)";
const TALL = 88;

function soldier(ctx: Ctx, enemy: Enemy, ground: number, time: number, frozen: boolean, line: number) {
  const struck = time - enemy.hitFlash < 0.16;
  const rim = struck ? "#ffd9a0" : frozen ? "#bfe0ea" : WARM;
  const fill = struck ? "#5c2f20" : frozen ? "#12222a" : inkGrain(ctx);
  const at = frozen ? enemy.id : time + enemy.id * 0.37;
  const fighting = enemy.engaged > 0;
  const aiming = enemy.kind === "javelin" && enemy.throwTimer < 1.6;
  drawPerson(ctx, {
    x: enemy.x,
    ground,
    height: enemy.kind === "shield" ? TALL + 5 : TALL,
    dir: -1,
    style: enemy.kind === "shield" ? "warrior" : enemy.id % 4 === 0 ? "elder" : "sailor",
    pose: frozen ? "brace" : fighting ? "lunge" : aiming ? (enemy.throwTimer < 0.32 ? "lunge" : enemy.throwTimer < 0.8 ? "raise" : "stand") : "walk",
    time: at,
    fill,
    rim,
    prop: enemy.kind === "javelin" ? (frozen ? "none" : "spear") : enemy.kind === "shield" ? "spear" : frozen ? "none" : "sword",
    wind: 0.2,
  });
  if (enemy.kind === "shield") {
    ctx.save();
    if (enemy.hp <= 1) ctx.globalAlpha = 0.75;
    roundShield(ctx, enemy.x - 10, ground - 43, 20, enemy.hp > 1 ? rim : "rgba(190, 130, 90, 0.8)", "eye");
    if (enemy.hp <= 1) {
      ctx.strokeStyle = "#ffcf95"; // split by the first arrow
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(enemy.x - 22, ground - 57);
      ctx.lineTo(enemy.x - 12, ground - 45);
      ctx.lineTo(enemy.x - 15, ground - 38);
      ctx.lineTo(enemy.x - 4, ground - 27);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (fighting && !frozen) {
    const spark = Math.max(0, Math.sin(time * 12 + enemy.id));
    if (spark > 0.82) glow(ctx, line + 16, ground - 52, 16, "rgba(255, 214, 150, 1)", spark);
  }
}

/** Those who have fallen lie where they fell for a moment. */
function fallen(ctx: Ctx, enemy: Enemy, ground: number, since: number) {
  const tip = ease(since / 0.32);
  ctx.save();
  ctx.globalAlpha = 1 - ease((since - 0.6) / 0.6);
  ctx.translate(enemy.x + 8 * tip, ground);
  ctx.rotate(1.38 * tip);
  drawPerson(ctx, { x: 0, ground: 0, height: TALL, dir: -1, style: enemy.kind === "shield" ? "warrior" : "sailor", pose: tip > 0.5 ? "ears" : "walk", time: enemy.id, fill: "#0a0c0d", rim: WARM, prop: "none" });
  ctx.restore();
}

function ours(ctx: Ctx, game: GateBattle, stage: Stage, target: { x: number; y: number }) {
  const { groundY, lineX, archerX, line } = game;
  const t = game.time;
  // fewer shields stand as the line gives way
  const standing = line > 6 ? 3 : line > 3 ? 2 : line > 0 ? 1 : 0;
  const loosed = game.missiles.some((missile) => missile.t < 0.12);
  // the archer on his step
  ctx.fillStyle = NIGHT;
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 1;
  for (const [x, y, w, h] of [
    [archerX - 34, groundY - 8, 66, 9],
    [archerX - 27, groundY - 17, 52, 9],
  ]) {
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
  drawPerson(ctx, {
    x: archerX - 4,
    ground: groundY - 17,
    height: TALL + 10,
    dir: 1,
    style: "elder",
    pose: "draw",
    time: loosed ? t * 3 : t,
    fill: inkGrain(ctx),
    rim: RIM,
    target,
    wind: 0.5 + Math.sin(t * 1.3) * 0.2,
  });
  for (let index = 0; index < 3; index += 1) {
    const x = lineX + 2 - index * 19;
    const jolt = game.shake * (index === 0 ? 4 : 2);
    if (index < standing) {
      drawPerson(ctx, { x: x - jolt, ground: groundY + index * 1.5, height: TALL + 2 - index * 3, dir: 1, style: "warrior", pose: "lunge", time: t + index, fill: inkGrain(ctx), rim: RIM, wind: 0.3 });
      roundShield(ctx, x + 13 - jolt, groundY - 44 + index * 2, 19 - index * 1.4, game.shake > 0.5 && index === 0 ? "#ffd9a0" : GOLD, index === 1 ? "eye" : "rays");
    } else {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.translate(x - 6, groundY - 3);
      ctx.scale(1, 0.32);
      roundShield(ctx, 0, 0, 17, "rgba(190, 140, 90, 0.7)", "plain");
      ctx.restore();
    }
  }
}

/** Shields left in the line and arrows left in the quiver, as things: a strip on the picture, or a store below it. */
function stores(ctx: Ctx, game: GateBattle, top: number, unit: number, room: number) {
  const below = room > 0;
  const short = room < 4.4 * Math.min(72, 62 * unit);
  const perRow = below && !short ? 5 : 10;
  const cell = !below ? 21 : short ? 60 : Math.min(72, 62 * unit);
  const r = cell * 0.4;
  const x0 = below ? 360 - (cell * (perRow - 1)) / 2 : 34;
  for (let index = 0; index < 10; index += 1) {
    const x = x0 + (index % perRow) * cell;
    const y = top + r + Math.floor(index / perRow) * cell;
    ctx.save();
    if (index >= game.line) ctx.globalAlpha = 0.24;
    roundShield(ctx, x, y, r, index < game.line ? GOLD : "rgba(224, 116, 90, 0.9)", index % 2 ? "eye" : "rays");
    ctx.restore();
  }
  const y = below ? top + cell * (10 / perRow + (short ? 0.35 : 0.75)) : top - 1;
  const long = !below ? 24 : short ? cell * 0.9 : cell * 1.45;
  const gap = below ? cell * 0.66 : 11;
  const ax = below ? 360 - gap * 2.5 : x0 + cell * 10 + 12;
  for (let index = 0; index < 6; index += 1) {
    const x = ax + index * gap;
    const full = index < game.arrows;
    const filling = index === game.arrows ? game.refill / 1.25 : 0;
    ctx.strokeStyle = full ? "#efe2c6" : `rgba(239, 226, 198, ${0.16 + filling * 0.4})`;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = below ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y + long);
    ctx.lineTo(x, y);
    ctx.moveTo(x - long * 0.09, y + long);
    ctx.lineTo(x, y + long * 0.84);
    ctx.lineTo(x + long * 0.09, y + long);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - long * 0.12);
    ctx.lineTo(x + long * 0.075, y + long * 0.06);
    ctx.lineTo(x - long * 0.075, y + long * 0.06);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawGate(ctx: Ctx, game: GateBattle, stage: Stage, pointer: { x: number; y: number } | null) {
  const { groundY, height, width } = game;
  const { view, images } = stage;
  const t = game.time;
  const frozen = t < game.aegisTime;
  const roomy = roomBelow(view, height);
  const X = (px: number) => (px - 496) * SCALE;
  const Y = (py: number) => groundY + (py - 752) * SCALE;

  ctx.save();
  if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake * 6, 0);
  scenery(ctx, stage, "gate", (pen) => {
    pen.fillStyle = PAGE_INK;
    pen.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
    if (images.courtyard) pen.drawImage(images.courtyard, X(0), Y(0), COURT_W * SCALE, COURT_H * SCALE);
    // the hall behind the doors is on fire tonight
    glow(pen, X(1440), Y(600), 190, "rgba(255, 150, 66, 0.6)", 0.7);
    glow(pen, X(1440), Y(720), 340, "rgba(240, 120, 48, 0.36)", 0.8);
    const floor = pen.createLinearGradient(0, groundY - 6, 0, Y(COURT_H));
    floor.addColorStop(0, "rgba(9, 13, 16, 0)");
    floor.addColorStop(1, PAGE_INK);
    pen.fillStyle = floor;
    pen.fillRect(view.left, groundY - 6, view.right - view.left, view.bottom - groundY + 6);
    fade(pen, "x", 70, Math.max(view.left, -34), view);
    if (view.right > width + 4) fade(pen, "x", width - 60, width, view);
    if (roomy) frieze(pen, view, height);
  });
  // the braziers breathe
  for (const px of [1270, 1636]) {
    const flicker = 0.7 + 0.3 * Math.sin(t * 9 + px) * Math.sin(t * 5.3 + px * 2);
    glow(ctx, X(px), Y(622), 92, "rgba(255, 160, 80, 0.6)", 0.6 * flicker);
  }

  const living = game.living();
  const hover = pointer ? game.enemyAt(pointer.x, pointer.y) : null;
  const aimAt = hover ?? game.priorityTarget();
  const target = aimAt ? { x: aimAt.x, y: groundY - 52 } : { x: 520, y: groundY - 92 };

  for (const enemy of game.enemies) {
    if (!enemy.dead) continue;
    if (!stage.fallen.has(enemy.id)) stage.fallen.set(enemy.id, t);
    const since = t - (stage.fallen.get(enemy.id) ?? t);
    if (since < 1.2) fallen(ctx, enemy, groundY, since);
  }
  ours(ctx, game, stage, target);
  for (const enemy of [...living].sort((a, b) => b.x - a.x)) soldier(ctx, enemy, groundY, t, frozen, game.lineX);

  for (const missile of game.missiles) {
    const progress = Math.min(1, missile.t / missile.duration);
    const path = (k: number) => ({
      x: mix(missile.from + 20, missile.to - 4, k),
      y: groundY - 98 + (42 - Math.sin(k * Math.PI) * 30) * k,
    });
    const now = path(progress);
    const before = path(Math.max(0, progress - 0.42));
    light(ctx, before.x, before.y, now.x, now.y, 1);
  }
  for (const javelin of game.javelins) {
    const path = (k: number) => ({ x: mix(javelin.x, game.lineX + 12, k), y: groundY - 80 - Math.sin(k * Math.PI) * 74 + k * 26 });
    const now = path(javelin.t);
    const next = path(Math.min(1, javelin.t + 0.04));
    const angle = Math.atan2(next.y - now.y, next.x - now.x);
    ctx.save();
    ctx.translate(now.x, now.y);
    ctx.rotate(angle);
    ctx.strokeStyle = WARM;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.strokeStyle = NIGHT;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#ffcf95";
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(14, -3.6);
    ctx.lineTo(14, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (frozen) {
    const left = game.aegisTime - t;
    const power = Math.min(1, left / 0.6);
    const grown = 1 - Math.exp(-(3.5 - left) * 2.2);
    ctx.save();
    ctx.globalAlpha = power;
    glow(ctx, game.lineX + 60, groundY - 60, 560, "rgba(150, 204, 222, 0.5)", 0.8);
    ctx.fillStyle = "rgba(170, 214, 228, 0.1)";
    ctx.beginPath();
    ctx.arc(game.lineX, groundY - 52, 236 * grown, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(204, 232, 240, 0.85)";
    for (const [radius, thick] of [[1, 2.2], [0.93, 0.8], [0.62, 1.4], [0.57, 0.7]] as const) {
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.arc(game.lineX, groundY - 52, 236 * grown * radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let index = 0; index < 32; index += 1) {
      const angle = (index / 32) * Math.PI * 2 + t * 0.18;
      ctx.moveTo(game.lineX + Math.cos(angle) * 236 * grown * 0.66, groundY - 52 + Math.sin(angle) * 236 * grown * 0.66);
      ctx.lineTo(game.lineX + Math.cos(angle + 0.1) * 236 * grown * 0.89, groundY - 52 + Math.sin(angle + 0.1) * 236 * grown * 0.89);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (hover) marker(ctx, hover.x, groundY - TALL - 20 + Math.sin(t * 6) * 1.6, 6);
  ctx.restore();

  if (roomy) {
    const room = view.bottom - height - 104 * view.css; // the shield button takes the rest
    stores(ctx, game, height + Math.max(22 * view.css, (room - 200 * view.css) * 0.4), view.css, room);
  } else stores(ctx, game, Math.min(height, view.bottom) - 34, 1, 0);

  announce(ctx, stage, Math.max(view.top + 58, groundY - 214), game.message);
}
