// 十二斧 — Odysseus under the olive tree, with the court of his own palace as
// the range. The man is the painted one; his bow arm is a puppet that follows
// the aim, and the twelve axes stand where the painting has its row.

import { type Ctx } from "../paper-draw.ts";
import { drawPerson } from "../theatre/silhouettes.ts";
import type { BowTrial } from "./trial-core.ts";
import {
  ALARM,
  announce,
  ease,
  fade,
  frieze,
  GOLD,
  light,
  marker,
  NIGHT,
  PAGE_INK,
  RIM,
  roomBelow,
  scenery,
  type Stage,
} from "./stage-kit.ts";

/** The painting's own size; every number below in `px`, `py` was read off it. */
const COURT_W = 1664;
const COURT_H = 936;
const HAND = 468;
const SLEEVE = { x: 478, y: 428 };
const BOW_TIPS = [
  { x: 595, y: 310 },
  { x: 433, y: 621 },
];

function court(ringY: number) {
  const s = Math.max(0.4415, ringY / HAND);
  const x0 = 597 - 250 / s;
  return { s, X: (px: number) => (px - x0) * s, Y: (py: number) => ringY + (py - HAND) * s };
}

let blade: Path2D | null = null;
let bladeLine: Path2D | null = null;

function axeHead() {
  if (!blade) {
    blade = new Path2D(
      "M-10.6-26.5C-16.6-14-16.6 10-9.8 21.5-9 14.5-6.5 11.2-2.9 10.6L2.9 10.6C6.5 11.2 9 14.5 9.8 20.5 16 9.5 16-12 10.6-23.5 8.8-15.5 4.8-12.6 0-12.4-4.8-12.6-8.6-16.5-10.6-26.5ZM5.3 0A5.3 6.7 0 1 0-5.3 0 5.3 6.7 0 1 0 5.3 0Z",
    );
    bladeLine = new Path2D("M-9.4-21.6C-13.6-11.5-13.6 7-9 16.6");
  }
  return blade;
}

function axe(ctx: Ctx, x: number, y: number, foot: number, size: number, flash: number) {
  const head = axeHead();
  // stand: a turned foot under a slim shaft, as in the painting
  ctx.save();
  ctx.translate(x, foot);
  ctx.scale(size, size);
  ctx.fillStyle = "rgba(3, 5, 6, 0.42)";
  ctx.beginPath();
  ctx.ellipse(7, 0.6, 17, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = NIGHT;
  ctx.strokeStyle = "rgba(214, 164, 100, 0.62)";
  ctx.lineWidth = 0.8;
  const top = (y - foot) / size + 9;
  ctx.fillRect(-2.7, top, 5.4, -top - 20);
  ctx.beginPath();
  ctx.moveTo(-2.7, top);
  ctx.lineTo(-2.7, -22);
  ctx.moveTo(2.7, top);
  ctx.lineTo(2.7, -22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4.4, -23.5);
  ctx.lineTo(4.4, -23.5);
  ctx.lineTo(3.4, -19.6);
  ctx.lineTo(5, -16);
  ctx.lineTo(4.4, -14);
  ctx.lineTo(6, -3);
  ctx.lineTo(8, -2.6);
  ctx.lineTo(8, 0.4);
  ctx.lineTo(-8, 0.4);
  ctx.lineTo(-8, -2.6);
  ctx.lineTo(-6, -3);
  ctx.lineTo(-4.4, -14);
  ctx.lineTo(-5, -16);
  ctx.lineTo(-3.4, -19.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-5, -16);
  ctx.lineTo(5, -16);
  ctx.moveTo(-6, -3);
  ctx.lineTo(6, -3);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  if (flash > 0) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
    glow.addColorStop(0, `rgba(255, 208, 130, ${0.75 * flash})`);
    glow.addColorStop(1, "rgba(255, 180, 90, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-34, -34, 68, 68);
  }
  ctx.fillStyle = NIGHT;
  ctx.fill(head, "evenodd");
  ctx.strokeStyle = flash > 0 ? `rgba(255, 226, 170, ${0.8 + flash * 0.2})` : RIM;
  ctx.lineWidth = 0.95 + flash * 0.7;
  ctx.stroke(head);
  if (bladeLine) {
    ctx.strokeStyle = "rgba(214, 164, 100, 0.5)";
    ctx.lineWidth = 0.7;
    ctx.stroke(bladeLine);
  }
  ctx.restore();
}

/** The bow as the archer sees it: the string comes toward you as you pull. */
function bowInHand(ctx: Ctx, game: BowTrial, stage: Stage, top: number, bottom: number) {
  const { css } = stage.view;
  const unit = Math.min(1.79, css * 1.7, (bottom - top) / 330);
  const half = 168 * unit;
  const height = bottom - top;
  const cx = 360;
  const cy = top + height * 0.42;
  const tired = game.drawTime > 2.4;
  const power = game.tension();
  const hum = stage.shot ? Math.exp(-(game.time - stage.shot.at) * 4.5) * Math.sin(game.time * 88) : 0;
  const shake = tired ? Math.sin(game.time * 47) * 2.4 * unit : 0;
  const pull = power * Math.min(118 * unit, height * 0.34);
  const bend = power * 12 * unit;
  const tipY = cy + bend * 0.7;
  const nock = { x: cx + shake, y: tipY + pull + hum * 9 * unit };
  const loaded = !game.arrow && game.pause <= 0 && game.arrowsLeft > 0;

  // the limbs, dark with a worn bronze edge
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const limb = new Path2D();
  for (const side of [-1, 1]) {
    const tip = { x: cx + side * (half - bend * 0.6), y: tipY };
    limb.moveTo(tip.x + side * 5 * unit, tip.y - 9 * unit);
    limb.bezierCurveTo(tip.x - side * 4 * unit, tip.y - 2 * unit, tip.x - side * half * 0.18, cy - 50 * unit - bend * 0.2, cx + side * half * 0.42, cy - 60 * unit - bend * 0.4);
    limb.bezierCurveTo(cx + side * half * 0.2, cy - 66 * unit - bend * 0.4, cx + side * 16 * unit, cy - 48 * unit, cx, cy - 46 * unit);
  }
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 9.4 * unit;
  ctx.stroke(limb);
  ctx.strokeStyle = NIGHT;
  ctx.lineWidth = 7.4 * unit;
  ctx.stroke(limb);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.4 * unit;
  ctx.beginPath();
  for (const dx of [-13, -8, 8, 13]) {
    ctx.moveTo(cx + dx * unit, cy - 51 * unit);
    ctx.lineTo(cx + dx * unit, cy - 42 * unit);
  }
  ctx.stroke();

  // the string
  ctx.strokeStyle = tired ? ALARM : "#efe4cd";
  ctx.lineWidth = 1.5 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - half + bend * 0.6, tipY);
  if (loaded) ctx.lineTo(nock.x, nock.y);
  else ctx.quadraticCurveTo(nock.x, nock.y, cx + half - bend * 0.6, tipY);
  ctx.lineTo(cx + half - bend * 0.6, tipY);
  ctx.stroke();

  if (loaded) {
    const tip = Math.max(top + 16 * unit, nock.y - 168 * unit);
    ctx.strokeStyle = "#e9dcc2";
    ctx.lineWidth = 2.2 * unit;
    ctx.beginPath();
    ctx.moveTo(nock.x, nock.y);
    ctx.lineTo(cx + shake * 0.4, tip);
    ctx.stroke();
    ctx.fillStyle = power >= 0.85 && !tired ? "#ffe3ac" : GOLD;
    ctx.beginPath();
    ctx.moveTo(cx + shake * 0.4, tip - 13 * unit);
    ctx.lineTo(cx + 5 * unit, tip + 4 * unit);
    ctx.lineTo(cx, tip);
    ctx.lineTo(cx - 5 * unit, tip + 4 * unit);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(227, 186, 121, 0.85)";
    ctx.lineWidth = 1.2 * unit;
    for (let index = 0; index < 5; index += 1) {
      const y = nock.y - (9 + index * 5) * unit;
      ctx.beginPath();
      ctx.moveTo(nock.x - 6 * unit, y + 5 * unit);
      ctx.lineTo(nock.x, y);
      ctx.lineTo(nock.x + 6 * unit, y + 5 * unit);
      ctx.stroke();
    }
  }

  ctx.fillStyle = tired ? ALARM : "rgba(237, 229, 212, 0.72)";
  ctx.font = `${17 * css}px "Odysseus Text", "Noto Serif TC", "Songti TC", serif`;
  ctx.textAlign = "center";
  const word = !loaded ? "" : tired ? "手臂開始發抖" : power >= 0.85 ? "放開放箭" : power > 0 ? "" : "按住拉弓";
  if (word) ctx.fillText(word, cx, Math.min(bottom - 26 * css, cy + Math.max(pull, 20 * unit) + 50 * unit));
  ctx.restore();
}

export function drawBow(ctx: Ctx, game: BowTrial, stage: Stage) {
  const { ringY, height, width } = game;
  const { view, images } = stage;
  const t = game.time;
  const { s, X, Y } = court(ringY);
  const roomy = roomBelow(view, height);
  const pictureEnd = roomy ? height : view.bottom;

  scenery(ctx, stage, "bow", (pen) => {
    pen.fillStyle = PAGE_INK;
    pen.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
    if (images.courtyard) pen.drawImage(images.courtyard, X(0), Y(0), COURT_W * s, COURT_H * s);
    // she waits in the doorway; the suitors loiter along the wall
    drawPerson(pen, { x: X(1458), ground: Y(686), height: 172 * s, dir: -1, style: "woman", pose: "stand", time: 0, fill: "#0b1013", rim: "rgba(240, 190, 120, 0.8)" });
    const poses = ["cup", "stand", "point", "stand", "cheer", "cup", "stand"] as const;
    poses.forEach((pose, index) => {
      drawPerson(pen, {
        x: X(760 + index * 74 + (index % 3) * 16),
        ground: Y(704 + (index % 2) * 7),
        height: (122 + (index % 3) * 7) * s,
        dir: index % 3 === 1 ? 1 : -1,
        style: index % 4 === 3 ? "elder" : "sailor",
        pose,
        time: index,
        fill: "rgba(8, 15, 19, 0.94)",
        rim: "rgba(150, 178, 180, 0.4)",
        prop: pose === "stand" ? "none" : undefined,
        target: { x: X(300), y: ringY },
      });
    });
    fade(pen, "y", Y(800), roomy ? height + 6 : Math.min(view.bottom, Y(COURT_H)), view);
    if (view.left < X(0)) fade(pen, "x", 60, Math.max(view.left, X(0) - 2), view);
    if (view.right > X(COURT_W)) fade(pen, "x", width - 50, Math.min(view.right, X(COURT_W)), view);
    if (roomy) frieze(pen, view, height);
  });

  // the row of axes, farthest first
  for (let index = game.ringXs.length - 1; index >= 0; index -= 1) {
    const far = index / (game.ringXs.length - 1);
    const flash = Math.max(0, 1 - (t - game.ringFlash[index]) / 0.8);
    axe(ctx, game.ringXs[index], ringY + game.ringOffset(index), Y(772 - 32 * far), 1.05 - 0.13 * far, flash);
  }
  ctx.save();
  ctx.setLineDash([2, 7]);
  ctx.strokeStyle = "rgba(240, 206, 150, 0.32)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(296, ringY);
  ctx.lineTo(width - 26, ringY);
  ctx.stroke();
  ctx.restore();

  if (game.arrow) {
    const { x, y0, x0, power: force, stopX, t: aloft } = game.arrow;
    stage.shot = { at: t - aloft, x0, y0, power: force, end: stopX ?? x };
  }

  // the bow arm turns at the sleeve and follows the aim
  const sway = game.sway();
  const turn = Math.max(-0.24, Math.min(0.24, sway * 0.0072));
  const around = (px: number, py: number) => {
    const dx = px - SLEEVE.x;
    const dy = py - SLEEVE.y;
    return {
      x: X(SLEEVE.x + dx * Math.cos(turn) - dy * Math.sin(turn)),
      y: Y(SLEEVE.y + dx * Math.sin(turn) + dy * Math.cos(turn)),
    };
  };
  const tired = game.drawTime > 2.4;
  const power = game.tension();
  const ready = !game.arrow && game.pause <= 0;
  const shake = tired ? Math.sin(t * 47) * 0.8 : stage.shot ? Math.exp(-(t - stage.shot.at) * 5) * Math.sin(t * 90) * 3 : 0;
  const tips = BOW_TIPS.map((tip) => around(tip.x, tip.y));
  const nock = around(513 - 128 * power, 466 + 8 * power);
  ctx.save();
  ctx.beginPath(); // the string runs behind his cloak
  for (const [px, py] of [[455, 250], [456, 330], [481, 402], [470, 450], [470, 660], [900, 660], [900, 250]]) ctx.lineTo(X(px), Y(py));
  ctx.clip();
  ctx.strokeStyle = "rgba(226, 196, 146, 0.8)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(tips[0].x, tips[0].y);
  ctx.lineTo(nock.x + (ready ? 0 : shake), nock.y + (ready ? shake : 0));
  ctx.lineTo(tips[1].x, tips[1].y);
  ctx.stroke();
  if (ready) {
    const tip = around(640 - 36 * power, HAND);
    light(ctx, nock.x, nock.y + shake, tip.x, tip.y + shake, 0.62 + 0.38 * power);
  }
  ctx.restore();
  if (images["bow-arm"]) {
    ctx.save();
    ctx.translate(X(SLEEVE.x), Y(SLEEVE.y));
    ctx.rotate(turn);
    ctx.drawImage(images["bow-arm"], (415 - SLEEVE.x) * s, (292 - SLEEVE.y) * s, 199 * s, 348 * s);
    ctx.restore();
  }

  // where the arrow would go
  const aim = game.aimY();
  if (ready) {
    ctx.strokeStyle = tired ? ALARM : "rgba(227, 186, 121, 0.75)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(257, aim);
    ctx.lineTo(281, aim);
    ctx.stroke();
    marker(ctx, 266, aim, 5.2, tired ? ALARM : GOLD);
  }

  // the shot, and the light it leaves behind
  const shot = stage.shot;
  if (shot) {
    const flying = game.arrow !== null;
    const left = flying ? 1 : ease(game.pause / 1.1);
    const end = flying ? (game.arrow?.x ?? shot.end) : shot.end;
    if (end > 258 && left > 0) {
      light(ctx, Math.max(250, flying ? end - 210 : 250), shot.y0, end, shot.y0 + game.drop(end, shot.x0, shot.power), left);
    }
    if (!flying && game.pause <= 0) stage.shot = null;
  }

  if (roomy) bowInHand(ctx, game, stage, height + 12 * view.css, view.bottom);
  else {
    // how far the string is drawn, on the same rule as every other gauge
    const x0 = 44;
    const x1 = 236;
    const y = pictureEnd - 26;
    ctx.strokeStyle = "rgba(237, 229, 212, 0.32)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    for (let step = 0; step <= 10; step += 1) {
      const x = x0 + ((x1 - x0) * step) / 10;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + (step % 5 === 0 ? 6 : 3.5));
    }
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * 0.85, y);
    ctx.lineTo(x1, y);
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + (x1 - x0) * power, y);
    ctx.stroke();
    marker(ctx, x0 + (x1 - x0) * power, y, 6.5, tired ? ALARM : GOLD);
  }

  announce(ctx, stage, Math.max(52, ringY - 108), game.pause > 0 ? game.message : "", Math.min(1, game.pause * 3));
}
