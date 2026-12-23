// 羊腹之下 — the blind giant leans over the ridge of his own cave and feels
// along the backs of his flock. He, his arm and the sheep come out of the
// painting; the legs, the men underneath and the ground are drawn.

import { type Ctx, glow, seeded } from "../paper-draw.ts";
import { drawPerson } from "../theatre/silhouettes.ts";
import type { CyclopsTrial } from "./trial-core.ts";
import {
  ALARM,
  announce,
  ease,
  engrave,
  fade,
  frieze,
  GOLD,
  groundBelow,
  marker,
  mix,
  NIGHT,
  PAGE_INK,
  RIM,
  RIM_COLD,
  roomBelow,
  scenery,
  type Stage,
  tinted,
  tornEdge,
  trace,
} from "./stage-kit.ts";

const HEAD_X = 634; // in the painting's pixels
const SHOULDER = { x: 735, y: 240 };
const RIDGE = 262; // how far down the painting the ridge cuts him off

/** On an upright phone the picture ends here and the two pads begin. */
export function pictureFoot(game: CyclopsTrial) {
  return game.laneY(2) + game.laneGap * 1.62;
}

function setting(game: CyclopsTrial) {
  const ridge = game.laneY(0) - game.laneGap * 0.74;
  const s = Math.min(1.2, Math.max(0.6, ((ridge + 6) / RIDGE) * 1.02));
  const x0 = HEAD_X - (s > 0.9 ? 262 : 292) / s;
  const top = ridge + 6 - RIDGE * s;
  return { ridge, s, x0, top, shoulder: { x: (SHOULDER.x - x0) * s, y: top + SHOULDER.y * s } };
}

function paintCave(pen: Ctx, game: CyclopsTrial, stage: Stage) {
  const { view, images } = stage;
  const { ridge, s, x0, top } = setting(game);
  const w = view.right - view.left;
  pen.fillStyle = PAGE_INK;
  pen.fillRect(view.left, view.top, w, view.bottom - view.top);
  if (images.cave) {
    pen.drawImage(images.cave, -x0 * s, top, 1672 * s, 345 * s);
    if (top > view.top + 1) fade(pen, "y", top + 90, top, view);
    if (-x0 * s > view.left) fade(pen, "x", -x0 * s + 90, -x0 * s, view);
    if ((1672 - x0) * s < view.right) fade(pen, "x", (1672 - x0) * s - 90, (1672 - x0) * s, view);
  }
  // moonlight at the mouth of the cave, embers behind
  glow(pen, 700, ridge, 330, "rgba(128, 176, 192, 0.5)", 0.75);

  const low = game.laneY(2) + game.laneGap * 0.78 + 14;
  const edge = tornEdge(view.left - 10, view.right + 10, ridge, 12, 9, 12);
  pen.save();
  pen.shadowColor = "rgba(0, 0, 0, 0.85)";
  pen.shadowBlur = 30 * view.scale;
  pen.shadowOffsetY = -7 * view.scale;
  groundBelow(pen, edge, view.bottom, "#1b1612", null);
  pen.restore();
  pen.save();
  trace(pen, edge);
  pen.lineTo(view.right + 30, view.bottom);
  pen.lineTo(view.left - 30, view.bottom);
  pen.closePath();
  pen.clip();
  if (images.floor) {
    // pale sand, so that the black flock stands out against it
    const deep = low + 40 - ridge;
    const wide = Math.max(w + 20, (deep * 1280) / 276);
    pen.drawImage(images.floor, 360 - wide / 2, ridge - 6, wide, deep + 6);
  }
  const dusk = pen.createLinearGradient(0, ridge, 0, low);
  dusk.addColorStop(0, "rgba(14, 11, 9, 0.62)");
  dusk.addColorStop(0.35, "rgba(14, 11, 9, 0.2)");
  dusk.addColorStop(1, "rgba(14, 11, 9, 0.4)");
  pen.fillStyle = dusk;
  pen.fillRect(view.left, ridge - 30, w, view.bottom - ridge + 30);
  pen.restore();
  trace(pen, edge);
  engrave(pen, RIM, 1.2);
  const random = seeded(31);

  // the fire they left behind on one side, the night outside on the other
  glow(pen, Math.max(view.left, -30), game.laneY(1) + 10, 330, "rgba(214, 104, 44, 0.42)", 0.85);
  glow(pen, 742, game.laneY(1) - 20, 300, "rgba(146, 190, 204, 0.34)", 0.9);

  // rocks nearest to us
  groundBelow(pen, tornEdge(view.left - 10, view.right + 10, low, 30, 13, 5), view.bottom, "#0a0c0d", "rgba(214, 164, 100, 0.7)");
  const roomy = roomBelow(view, game.height);
  const foot = roomy ? pictureFoot(game) : view.bottom;
  if (!roomy && view.bottom - low > 90) {
    groundBelow(pen, tornEdge(view.left - 10, view.right + 10, low + 74, 44, 17, 23), view.bottom, "#07090a", "rgba(214, 164, 100, 0.4)");
    fade(pen, "y", low + 60, Math.min(view.bottom, low + 230), view);
  } else if (!roomy) fade(pen, "y", low - 6, view.bottom + 20, view);

  // the stone beside the way out
  const post: Array<[number, number]> = [];
  for (let y = ridge - 130; y <= Math.min(view.bottom, low + 60); y += 9) {
    post.push([704 + Math.sin(y * 0.05) * 7 + (random() - 0.5) * 6 - ease((y - low) / 90) * 60, y]);
  }
  pen.beginPath();
  pen.moveTo(view.right + 20, post[0][1] - 40);
  for (const [x, y] of post) pen.lineTo(x, y);
  pen.lineTo(view.right + 20, view.bottom);
  pen.closePath();
  pen.fillStyle = "#07090a";
  pen.fill();
  trace(pen, post.filter(([, y]) => y < low + 8));
  engrave(pen, RIM_COLD, 1.3);
  if (roomy) frieze(pen, view, foot);
}

function leg(ctx: Ctx, x: number, y: number, phase: number, rim: string | null) {
  const swing = Math.sin(phase);
  const lift = Math.max(0, Math.cos(phase));
  const knee = { x: x + swing * 4.4, y: y + 9.5 - lift * 1.4 };
  const hoof = { x: x + swing * 7.4 - lift * 3.4, y: y + 20.5 - lift * 3.6 };
  ctx.beginPath();
  ctx.moveTo(x - 3.1, y);
  ctx.lineTo(knee.x - 1.9, knee.y);
  ctx.lineTo(hoof.x - 1.5, hoof.y);
  ctx.lineTo(hoof.x + 2.6, hoof.y);
  ctx.lineTo(hoof.x + 1.4, hoof.y - 3);
  ctx.lineTo(knee.x + 1.8, knee.y);
  ctx.lineTo(x + 3.1, y);
  ctx.closePath();
  ctx.fillStyle = NIGHT;
  ctx.fill();
  if (!rim) return;
  ctx.beginPath();
  ctx.moveTo(x + 3.1, y + 1);
  ctx.lineTo(knee.x + 1.8, knee.y);
  ctx.lineTo(hoof.x + 1.4, hoof.y - 3);
  ctx.lineTo(hoof.x + 2.6, hoof.y);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** A ram of the flock; (x, y) is the middle of its back, as in the rules. */
function ram(ctx: Ctx, stage: Stage, x: number, y: number, walk: number, kind: number, ours: boolean) {
  const name = kind % 2 === 0 ? "sheep-2" : "sheep-1";
  const width = (ours ? 104 : 94) * (kind % 2 === 0 ? 0.94 : 1);
  const image = tinted(stage, name, ours ? "rgba(196, 146, 88, 0.12)" : "rgba(10, 12, 13, 0.3)");
  const height = image ? (width * image.height) / image.width : 44;
  const bob = Math.abs(Math.sin(walk)) * 1.7;
  const belly = y + height * 0.32;
  ctx.save();
  ctx.fillStyle = "rgba(2, 3, 4, 0.5)";
  ctx.beginPath();
  ctx.ellipse(x - 2, belly + 20, width * 0.44, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const rim = ours ? "rgba(240, 198, 134, 0.95)" : "rgba(200, 152, 92, 0.5)";
  ctx.translate(x, 0);
  [-0.3, -0.19, 0.12, 0.23].forEach((at, index) => leg(ctx, at * width, belly - 3 - bob * 0.5, walk + [0, Math.PI, Math.PI * 0.6, Math.PI * 1.6][index], rim));
  if (ours) clinging(ctx, width, belly - bob, walk);
  if (image) {
    ctx.rotate(Math.sin(walk) * 0.014);
    ctx.drawImage(image, -width / 2, y - height * 0.55 - bob, width, height);
  } else {
    ctx.fillStyle = NIGHT;
    ctx.beginPath();
    ctx.ellipse(0, y - bob, width * 0.42, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (ours) {
    horn(ctx, width * 0.272, y - height * 0.235 - bob, width * 0.088);
  }
  ctx.restore();
}

/** A ram's horn: back from the brow, down behind the ear and forward again. The only gold in the flock. */
function horn(ctx: Ctx, x: number, y: number, r: number) {
  const outer: Array<[number, number]> = [];
  const inner: Array<[number, number]> = [];
  const ridges = new Path2D();
  for (let step = 0; step <= 40; step += 1) {
    const k = step / 40;
    const angle = -1.15 - k * 6.6;
    const middle = r * (1 - 0.66 * k);
    const half = r * 0.33 * (1 - k) ** 0.8 + 0.25;
    const at = (radius: number): [number, number] => [x + Math.cos(angle) * radius + k * r * 0.18, y + Math.sin(angle) * radius];
    outer.push(at(middle + half));
    inner.push(at(middle - half));
    if (step % 4 === 2 && k < 0.85) {
      ridges.moveTo(...at(middle + half * 0.9));
      ridges.lineTo(...at(middle - half * 0.7));
    }
  }
  trace(ctx, [...outer, ...inner.reverse()]);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = NIGHT;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  const gold = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  gold.addColorStop(0, "#ffe0a8");
  gold.addColorStop(0.55, "#d9a964");
  gold.addColorStop(1, "#8f6435");
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 36, 16, 0.75)";
  ctx.lineWidth = 0.7;
  ctx.stroke(ridges);
}

/** One of the six, on his back under the fleece with his fists in the wool. */
function clinging(ctx: Ctx, width: number, belly: number, walk: number) {
  ctx.save();
  ctx.translate(-width * 0.3, belly + 7.5 + Math.sin(walk) * 0.5);
  ctx.rotate(Math.PI / 2);
  drawPerson(ctx, { x: 0, ground: 0, height: 68, dir: -1, style: "sailor", pose: "cling", time: walk * 0.1, fill: NIGHT, rim: "#f3cf95" });
  ctx.restore();
}

/** His arm, from the shoulder to a palm on (x, y). The forearm gives, the hand does not. */
function giantArm(ctx: Ctx, stage: Stage, from: { x: number; y: number }, x: number, y: number, size: number, alpha: number) {
  const image = tinted(stage, "giant-arm", "rgba(8, 10, 11, 0.12)");
  const dx = x - from.x;
  const dy = y - from.y;
  const reach = Math.hypot(dx, dy);
  const flip = dx < 0 ? -1 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (image) {
    const wrist = 400;
    const palm = 548;
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(1, flip);
    ctx.rotate(-0.13);
    const hand = -(palm - wrist) * size;
    const forearm = Math.max(70, reach + hand);
    ctx.drawImage(image, 0, 0, wrist + 1, image.height, hand - forearm, -214 * size, forearm + size, image.height * size);
    ctx.drawImage(image, wrist, 0, image.width - wrist, image.height, hand, -214 * size, (image.width - wrist) * size, image.height * size);
  } else {
    ctx.fillStyle = NIGHT;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Two places for the thumbs: one row back, one row nearer. */
function pads(ctx: Ctx, game: CyclopsTrial, stage: Stage) {
  const { view } = stage;
  const top = pictureFoot(game);
  const unit = view.css;
  const y = top + Math.min((view.bottom - top) * 0.46, 150 * unit);
  const r = Math.min(56 * unit, (view.bottom - top) * 0.27);
  for (const [x, up, word] of [
    [200, true, "上一列"],
    [520, false, "下一列"],
  ] as const) {
    const open = up ? game.lane > 0 : game.lane < 2;
    ctx.save();
    ctx.globalAlpha = open ? 1 : 0.32;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(227, 186, 121, 0.07)";
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.6 * unit;
    ctx.stroke();
    ctx.lineWidth = 0.8 * unit;
    ctx.beginPath();
    ctx.arc(x, y, r - 6 * unit, 0, Math.PI * 2);
    ctx.stroke();
    const tip = up ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.36, y - tip * r * 0.16);
    ctx.lineTo(x, y + tip * r * 0.24);
    ctx.lineTo(x + r * 0.36, y - tip * r * 0.16);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.2 * unit;
    ctx.stroke();
    ctx.fillStyle = "rgba(237, 229, 212, 0.72)";
    ctx.font = `${16 * unit}px "Odysseus Text", "Noto Serif TC", "Songti TC", serif`;
    ctx.textAlign = "center";
    ctx.fillText(word, x, y + r + 26 * unit);
    ctx.restore();
  }
}

export function drawCyclops(ctx: Ctx, game: CyclopsTrial, stage: Stage) {
  const t = game.time;
  const { shoulder } = setting(game);
  scenery(ctx, stage, "cyclops", (pen) => paintCave(pen, game, stage));

  const between = game.pause > 0 && game.run > 0 && game.outcome !== null;
  const shown = between ? ease(game.pause / 0.3) : ease(game.runTime / 0.35 + (game.run === 0 ? 1 : 0));
  const ramY = game.laneY(0) + game.laneVisual * game.laneGap;

  // where the hand is about to come down
  const coming = game.pats.filter((pat) => {
    const warmth = (game.runTime - (pat.at - pat.warn)) / pat.warn;
    return !pat.landed && warmth >= 0 && warmth <= 1;
  });
  for (const pat of coming) {
    const warmth = (game.runTime - (pat.at - pat.warn)) / pat.warn;
    for (const lane of pat.lanes) {
      const y = game.laneY(lane) + 27;
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${0.25 + warmth * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(game.x, y, 58, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(224, 116, 90, ${0.45 + warmth * 0.5})`;
      ctx.lineWidth = 1.4 + warmth;
      ctx.beginPath();
      ctx.ellipse(game.x, y, mix(104, 58, ease(warmth)), mix(24, 13, ease(warmth)), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // the flock, back to front, ours among them
  ctx.save();
  ctx.globalAlpha = shown;
  for (let lane = 0; lane < 3; lane += 1) {
    const y = game.laneY(lane);
    for (let index = -4; index < 6; index += 1) {
      const x = game.x + index * 120 + lane * 38 - 40;
      if (x < stage.view.left - 60 || x > 760 || (index === 0 && lane === game.lane)) continue;
      const leaving = 1 - ease((x - 640) / 70);
      ctx.globalAlpha = shown * leaving;
      ram(ctx, stage, x, y, t * 5.6 + index * 1.7 + lane, index + lane * 3 + 40, false);
    }
    if (Math.round(game.laneVisual) === lane) {
      ctx.globalAlpha = shown;
      glow(ctx, game.x, ramY + 12, 92, "rgba(240, 186, 110, 0.6)", 0.62 * shown);
      ram(ctx, stage, game.x, ramY, t * 5.6, 0, true);
    }
  }
  ctx.restore();

  // the hand: feeling the air, closing on a back, lifting again
  const idle = { x: mix(shoulder.x, game.x, 0.55) + Math.sin(t * 1.1) * 26, y: game.laneY(0) - game.laneGap * 0.62 + Math.sin(t * 1.7) * 7 };
  const target = (lane: number) => ({ x: game.x + 6, y: game.laneY(lane) - 12 });
  const landed = [...game.pats].reverse().find((pat) => pat.landed);
  const since = landed ? game.runTime - landed.at : 9;
  const holding = game.handTimer > 0 || (between && game.outcome === "caught");
  const lanes = coming.length > 0 ? coming[0].lanes : holding ? game.handLanes : (landed?.lanes ?? [1]);
  const warmth = coming.length > 0 ? (game.runTime - (coming[0].at - coming[0].warn)) / coming[0].warn : 0;
  lanes.forEach((lane, index) => {
    const goal = target(lane);
    let x = idle.x;
    let y = idle.y;
    let alpha = index === 0 ? 1 : 0;
    if (coming.length > 0) {
      const near = ease(warmth * 1.5);
      const drop = ease((warmth - 0.82) / 0.18);
      x = mix(idle.x, goal.x, near);
      y = mix(idle.y, goal.y - 40 * (1 - drop), near);
      alpha = index === 0 ? 1 : near;
    } else if (holding) {
      ({ x, y } = goal);
      alpha = 1;
    } else {
      const back = ease((since - 0.38) / 0.45);
      x = mix(goal.x, idle.x, back);
      y = mix(goal.y, idle.y, back);
      alpha = index === 0 ? 1 : 1 - back;
    }
    if (alpha <= 0) return;
    const from = index === 0 ? shoulder : { x: shoulder.x - 34, y: shoulder.y + 8 };
    // the farther he reaches, the closer the hand is to us
    const size = mix(0.28, 0.37, ease((Math.hypot(x - from.x, y - from.y) - 90) / 260));
    giantArm(ctx, stage, from, x, y, size, alpha);
  });
  if (between && game.outcome === "caught") glow(ctx, game.x, ramY + 6, 120, "rgba(224, 84, 60, 0.75)", 0.7 * ease(game.pause));

  if (!between) {
    marker(ctx, game.x, ramY - 44 + Math.sin(t * 4) * 1.6, 6, coming.some((pat) => pat.lanes.includes(game.lane)) ? ALARM : GOLD);
  }

  // how far to the open air
  const roomy = roomBelow(stage.view, game.height);
  const y = roomy ? 22 : stage.view.bottom - 24;
  ctx.strokeStyle = "rgba(237, 229, 212, 0.3)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(game.startX, y);
  ctx.lineTo(game.exitX, y);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(game.startX, y);
  ctx.lineTo(game.x, y);
  ctx.stroke();
  marker(ctx, game.x, y, 5.5);

  if (roomy) pads(ctx, game, stage);
  announce(ctx, stage, game.laneY(0) - game.laneGap * 0.15, between ? game.message : "", ease((1.1 - game.pause) / 0.2) * ease(game.pause / 0.25));
}
