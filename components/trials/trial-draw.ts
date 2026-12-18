// Canvas painting for the trials, in the game's black paper-cut style:
// layered silhouettes, bronze rim light, warm ember and cold sea tones.
// Every function draws in virtual coordinates (720 wide, game.height tall).

import {
  BOW_RINGS,
  type BowTrial,
  type CyclopsTrial,
  type Enemy,
  type GateBattle,
  RING_RADIUS,
  type StraitTrial,
  type TrialGame,
} from "./trial-core.ts";

const INK = "#050708";
const SILHOUETTE = "#080b0d";
const MID = "#141b20";
const FAR = "#1d262d";
const BRONZE = "#e1b675";
const BRONZE_DIM = "rgba(225, 182, 117, 0.45)";
const PAPER = "#eee8db";
const DANGER = "#d0604a";
const SEA = "#0c1f29";

type Ctx = CanvasRenderingContext2D;

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A torn-paper band: wavy top edge filled down to `bottom`. */
function paperBand(ctx: Ctx, width: number, y: number, bottom: number, amplitude: number, seed: number, fill: string, offset = 0) {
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

function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function backdrop(ctx: Ctx, width: number, height: number, top: string, bottom: string) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function vignette(ctx: Ctx, width: number, height: number) {
  const gradient = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.75);
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, "rgba(0,0,0,0.6)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function banner(ctx: Ctx, width: number, y: number, text: string) {
  if (!text) return;
  ctx.save();
  ctx.font = '600 26px "Noto Serif TC", "Songti TC", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const metrics = ctx.measureText(text);
  const padding = 22;
  ctx.fillStyle = "rgba(5, 7, 8, 0.72)";
  ctx.fillRect(width / 2 - metrics.width / 2 - padding, y - 24, metrics.width + padding * 2, 48);
  ctx.strokeStyle = BRONZE_DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(width / 2 - metrics.width / 2 - padding + 0.5, y - 23.5, metrics.width + padding * 2 - 1, 47);
  ctx.fillStyle = PAPER;
  ctx.fillText(text, width / 2, y + 1);
  ctx.restore();
}

/** A standing figure, facing right (dir 1) or left (-1). */
function figure(ctx: Ctx, x: number, ground: number, scale: number, dir: 1 | -1, fill: string, walk = 0) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(scale * dir, scale);
  ctx.fillStyle = fill;
  const stride = Math.sin(walk) * 7;
  // legs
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
  // tunic and torso
  ctx.beginPath();
  ctx.moveTo(-10, -34);
  ctx.lineTo(-8, -64);
  ctx.quadraticCurveTo(0, -70, 8, -64);
  ctx.lineTo(11, -34);
  ctx.closePath();
  ctx.fill();
  // head
  ctx.beginPath();
  ctx.arc(1, -75, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------

function drawBow(ctx: Ctx, game: BowTrial) {
  const { width, height, groundY, ringY, archerX } = game;
  const t = game.time;
  backdrop(ctx, width, height, "#120f0d", "#1c1611");
  // torches and columns of the hall
  for (const [x, phase] of [
    [200, 0.3],
    [520, 1.7],
  ] as const) {
    const flicker = 0.75 + 0.25 * Math.sin(t * 9 + phase) * Math.sin(t * 5.3 + phase * 2);
    glow(ctx, x, groundY - 170, 260, "rgba(214, 120, 60, 0.55)", flicker);
  }
  ctx.fillStyle = FAR;
  for (let x = 40; x < width; x += 170) {
    ctx.fillRect(x, groundY - 260, 26, 260);
    ctx.fillRect(x - 8, groundY - 268, 42, 12);
  }
  // suitors watching from the back
  for (let index = 0; index < 9; index += 1) {
    const x = 250 + index * 50 + Math.sin(index * 3.1) * 10;
    figure(ctx, x, groundY - 92, 0.62, index % 2 ? -1 : 1, MID);
  }
  // floor
  ctx.fillStyle = SILHOUETTE;
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.strokeStyle = "rgba(225, 182, 117, 0.18)";
  ctx.beginPath();
  ctx.moveTo(0, groundY + 0.5);
  ctx.lineTo(width, groundY + 0.5);
  ctx.stroke();

  // guide line through the axe holes
  ctx.save();
  ctx.setLineDash([3, 7]);
  ctx.strokeStyle = "rgba(225, 182, 117, 0.22)";
  ctx.beginPath();
  ctx.moveTo(archerX + 30, ringY);
  ctx.lineTo(width - 20, ringY);
  ctx.stroke();
  ctx.restore();

  // axes
  game.ringXs.forEach((x, index) => {
    const y = ringY + game.ringOffset(index);
    const flash = Math.max(0, 1 - (t - game.ringFlash[index]) / 0.8);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 2.5, y + 10, 5, groundY - y - 10);
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 20);
    ctx.quadraticCurveTo(x - 22, y, x - 3, y + 20);
    ctx.lineTo(x + 6, y + 14);
    ctx.lineTo(x + 6, y - 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash > 0 ? `rgba(255, 214, 140, ${0.5 + flash * 0.5})` : "rgba(225, 182, 117, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, RING_RADIUS + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#2a2018";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = flash > 0 ? `rgba(255, 220, 150, ${0.7 + flash * 0.3})` : BRONZE;
    ctx.stroke();
    if (flash > 0) glow(ctx, x, y, 28, "rgba(255, 200, 120, 0.9)", flash * 0.7);
  });

  // archer
  const power = game.power;
  const aimY = game.aimY();
  figure(ctx, archerX - 8, groundY, 1.25, 1, INK);
  const bowX = archerX + 22;
  const bend = 10 + power * 16;
  ctx.strokeStyle = "#2b211a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bowX, aimY - 44);
  ctx.quadraticCurveTo(bowX + bend, aimY, bowX, aimY + 44);
  ctx.stroke();
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const pull = bowX - power * 30;
  ctx.strokeStyle = "rgba(238, 232, 219, 0.75)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bowX, aimY - 44);
  ctx.lineTo(pull, aimY);
  ctx.lineTo(bowX, aimY + 44);
  ctx.stroke();
  if (!game.arrow && game.pause <= 0) {
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pull, aimY);
    ctx.lineTo(bowX + 34, aimY);
    ctx.stroke();
    // sight: where the arrow will start its flight
    ctx.strokeStyle = game.drawTime > 2.4 ? DANGER : BRONZE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(250, aimY);
    ctx.lineTo(272, aimY);
    ctx.moveTo(261, aimY - 6);
    ctx.lineTo(261, aimY + 6);
    ctx.stroke();
  }

  // arrow in flight
  if (game.arrow) {
    const arrow = game.arrow;
    const y = arrow.y0 + game.drop(arrow.x, arrow.x0, arrow.power);
    ctx.strokeStyle = "rgba(255, 220, 160, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.max(arrow.x0, arrow.x - 120), arrow.y0 + game.drop(Math.max(arrow.x0, arrow.x - 120), arrow.x0, arrow.power));
    ctx.lineTo(arrow.x, y);
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(arrow.x - 34, y);
    ctx.lineTo(arrow.x, y);
    ctx.stroke();
  }

  // draw meter
  const meterX = 28;
  const meterTop = groundY - 150;
  const meterHeight = 120;
  ctx.fillStyle = "rgba(5,7,8,0.7)";
  ctx.fillRect(meterX - 6, meterTop - 6, 16, meterHeight + 12);
  ctx.fillStyle = "rgba(225, 182, 117, 0.22)";
  ctx.fillRect(meterX - 2, meterTop, 8, meterHeight * 0.15);
  ctx.fillStyle = game.drawTime > 2.4 ? DANGER : power >= 0.85 ? "#f0c27f" : "#8a6a44";
  ctx.fillRect(meterX - 2, meterTop + meterHeight * (1 - power), 8, meterHeight * power);

  banner(ctx, width, Math.max(56, ringY - 130), game.pause > 0 ? game.message : "");
  vignette(ctx, width, height);
}

// ---------------------------------------------------------------------------

function sheep(ctx: Ctx, x: number, y: number, scale: number, highlight: boolean, bob: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 1.5);
  ctx.scale(scale, scale);
  ctx.fillStyle = highlight ? "#2a2520" : "#1a1714";
  ctx.beginPath();
  for (let index = 0; index < 7; index += 1) {
    ctx.moveTo(-24 + index * 8 + 9, -8);
    ctx.arc(-24 + index * 8, -8 + (index % 2) * 3, 9, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -4, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // head and horn
  ctx.beginPath();
  ctx.ellipse(28, -10, 8, 6, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = highlight ? BRONZE : "#2e2721";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(25, -15, 5, Math.PI * 0.9, Math.PI * 2.2);
  ctx.stroke();
  // legs
  ctx.fillStyle = INK;
  const step = Math.sin(bob * 2) * 3;
  for (const legX of [-16, -6, 8, 18]) ctx.fillRect(legX + (legX % 2 ? step : -step), 6, 3, 12);
  if (highlight) {
    ctx.strokeStyle = BRONZE_DIM;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -4, 27, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    // a man clinging beneath
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(2, 9, 17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-16, 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCyclops(ctx: Ctx, game: CyclopsTrial) {
  const { width, height } = game;
  const t = game.time;
  backdrop(ctx, width, height, "#0e0d0c", "#16120f");
  glow(ctx, 60, height * 0.55, 320, "rgba(205, 110, 55, 0.5)", 0.7 + 0.2 * Math.sin(t * 7));
  // the cave mouth and night outside
  glow(ctx, width + 20, height * 0.5, 280, "rgba(120, 150, 170, 0.45)", 0.9);
  paperBand(ctx, width, game.laneY(0) - game.laneGap * 1.25, 0, 26, 11, MID);
  ctx.save();
  ctx.translate(0, height);
  ctx.scale(1, -1);
  paperBand(ctx, width, height - (game.laneY(2) + game.laneGap * 0.9), 0, 22, 17, MID);
  ctx.restore();
  ctx.fillStyle = SILHOUETTE;
  ctx.fillRect(0, game.laneY(2) + game.laneGap * 0.9 + 16, width, height);

  // the giant at the mouth
  const giantX = width - 70;
  const shoulderY = game.laneY(0) - game.laneGap * 0.6;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(width + 40, height);
  ctx.lineTo(giantX - 40, height);
  ctx.quadraticCurveTo(giantX - 70, shoulderY + 40, giantX - 20, shoulderY);
  ctx.quadraticCurveTo(giantX + 10, shoulderY - 70, giantX + 60, shoulderY - 60);
  ctx.lineTo(width + 40, shoulderY - 60);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(giantX + 12, shoulderY - 92, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(208, 96, 74, 0.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(giantX - 6, shoulderY - 98);
  ctx.lineTo(giantX + 16, shoulderY - 88);
  ctx.stroke();

  // flock: cover rams in every lane, ours highlighted
  for (let lane = 0; lane < 3; lane += 1) {
    const y = game.laneY(lane);
    for (let index = -2; index < 3; index += 1) {
      const x = game.x + index * 120 + lane * 38 - 40;
      if (x < 20 || x > width - 120 || (index === 0 && lane === game.lane)) continue;
      sheep(ctx, x, y, 0.9, false, t * 6 + index + lane);
    }
  }
  const ramY = game.laneY(0) + game.laneVisual * game.laneGap;
  glow(ctx, game.x, ramY + 4, 70, "rgba(225, 182, 117, 0.55)", 0.55);
  sheep(ctx, game.x, ramY, 1.08, true, t * 6);
  ctx.fillStyle = BRONZE;
  ctx.beginPath();
  ctx.moveTo(game.x - 7, ramY - 46);
  ctx.lineTo(game.x + 7, ramY - 46);
  ctx.lineTo(game.x, ramY - 37);
  ctx.closePath();
  ctx.fill();

  // the hand: shadow while it gropes, then it lands
  for (const pat of game.pats) {
    const warmup = (game.runTime - (pat.at - pat.warn)) / pat.warn;
    if (pat.landed || warmup < 0 || warmup > 1) continue;
    for (const lane of pat.lanes) {
      const y = game.laneY(lane);
      ctx.fillStyle = `rgba(208, 96, 74, ${0.12 + warmup * 0.28})`;
      ctx.beginPath();
      ctx.ellipse(game.x, y + 10, 40 + warmup * 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      hand(ctx, game.x, y - 20 - (1 - warmup) * 140, 0.8 + warmup * 0.2);
    }
  }
  if (game.handTimer > 0) {
    for (const lane of game.handLanes) hand(ctx, game.x, game.laneY(lane) - 18, 1);
  }

  // progress toward the light
  ctx.strokeStyle = "rgba(225, 182, 117, 0.25)";
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.moveTo(game.startX, 34);
  ctx.lineTo(game.exitX, 34);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = BRONZE;
  ctx.beginPath();
  ctx.arc(game.x, 34, 4, 0, Math.PI * 2);
  ctx.fill();

  banner(ctx, width, game.laneY(0) - game.laneGap - 40, game.pause > 0 ? game.message : "");
  vignette(ctx, width, height);
}

function hand(ctx: Ctx, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, -18, 30, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let index = 0; index < 4; index += 1) {
    ctx.beginPath();
    ctx.ellipse(-21 + index * 14, 10, 6, 17, (index - 1.5) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(-12, -80, 26, 60);
  ctx.strokeStyle = "rgba(208, 96, 74, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -18, 30, 26, 0, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------

function drawStrait(ctx: Ctx, game: StraitTrial) {
  const { width, height } = game;
  const t = game.time;
  backdrop(ctx, width, height, "#07131a", SEA);
  // wave strips scrolling past
  ctx.strokeStyle = "rgba(180, 210, 220, 0.07)";
  ctx.lineWidth = 2;
  for (let index = 0; index < 18; index += 1) {
    const y = ((index * 70 + game.traveled * 1.0) % (height + 70)) - 35;
    ctx.beginPath();
    for (let x = game.leftWall; x <= game.rightWall; x += 20) {
      const wave = Math.sin(x * 0.04 + index * 1.3 + t * 1.2) * 4;
      if (x === game.leftWall) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // whirlpools
  for (const whirl of game.whirls) {
    const y = game.screenY(whirl.d);
    if (y < -260 || y > height + 260) continue;
    for (let ring = 6; ring >= 1; ring -= 1) {
      ctx.strokeStyle = `rgba(140, 190, 205, ${0.05 + (6 - ring) * 0.05})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const radius = ring * 34;
      ctx.ellipse(whirl.x, y, radius, radius * 0.78, game.spin * (1 + ring * 0.12), 0.2, Math.PI * 1.7);
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(whirl.x, y, 30, 24, game.spin, 0, Math.PI * 2);
    ctx.fill();
  }

  // reefs
  for (const rock of game.rocks) {
    const y = game.screenY(rock.d);
    if (y < -40 || y > height + 40) continue;
    ctx.fillStyle = "rgba(200, 225, 230, 0.12)";
    ctx.beginPath();
    ctx.ellipse(rock.x, y + 4, rock.r + 8, rock.r * 0.7 + 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rock.hit ? "#1b1210" : INK;
    ctx.beginPath();
    const random = seeded(Math.round(rock.d));
    for (let index = 0; index < 7; index += 1) {
      const angle = (index / 7) * Math.PI * 2;
      const r = rock.r * (0.75 + random() * 0.4);
      const px = rock.x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r * 0.75;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // cliffs
  const cliff = (side: -1 | 1) => {
    ctx.fillStyle = MID;
    ctx.beginPath();
    const edge = side < 0 ? game.leftWall : game.rightWall;
    const outer = side < 0 ? 0 : width;
    ctx.moveTo(outer, -10);
    for (let y = -40; y <= height + 40; y += 30) {
      const world = game.traveled + (game.shipY - y);
      const jag = Math.sin(world * 0.031) * 12 + Math.sin(world * 0.09) * 6;
      ctx.lineTo(edge - side * (10 + jag), y);
    }
    ctx.lineTo(outer, height + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(225, 182, 117, 0.15)";
    ctx.stroke();
  };
  cliff(-1);
  cliff(1);

  // the six-headed monster's reach
  for (const head of game.heads) {
    const y = game.screenY(head.d);
    if (y < -60 || y > height + 60) continue;
    if (head.lunge < 0 || head.lunge > 0.9) {
      ctx.save();
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(208, 96, 74, 0.45)";
      ctx.beginPath();
      ctx.moveTo(game.rightWall, y);
      ctx.lineTo(game.rightWall - head.reach, y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "rgba(255, 140, 100, 0.85)";
      ctx.beginPath();
      ctx.arc(game.rightWall - 8, y - 5, 2.6, 0, Math.PI * 2);
      ctx.arc(game.rightWall - 8, y + 5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const tipX = game.headX(head);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(width + 10, y - 30);
      ctx.quadraticCurveTo((tipX + width) / 2, y - 60, tipX + 14, y);
      ctx.stroke();
      ctx.lineCap = "butt";
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(tipX + 20, y - 12);
      ctx.lineTo(tipX - 14, y - 4);
      ctx.lineTo(tipX + 4, y + 2);
      ctx.lineTo(tipX - 10, y + 10);
      ctx.lineTo(tipX + 20, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = DANGER;
      ctx.beginPath();
      ctx.arc(tipX + 12, y - 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // the ship, seen from the masthead
  const tilt = Math.max(-0.25, Math.min(0.25, game.velocity / 900));
  ctx.save();
  ctx.translate(game.shipX, game.shipY);
  ctx.rotate(tilt);
  const struck = t - game.hitFlash < 0.35;
  ctx.strokeStyle = "rgba(238, 232, 219, 0.5)";
  ctx.lineWidth = 1.5;
  const perSide = [Math.ceil(game.rowers / 2), Math.floor(game.rowers / 2)];
  for (let side = 0; side < 2; side += 1) {
    for (let index = 0; index < 3; index += 1) {
      const active = index < perSide[side];
      const sweep = Math.sin(t * 6 + index) * 5;
      ctx.globalAlpha = active ? 1 : 0.2;
      ctx.beginPath();
      const sign = side === 0 ? -1 : 1;
      ctx.moveTo(sign * 12, -12 + index * 14);
      ctx.lineTo(sign * 34, -16 + index * 14 + sweep);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = struck ? "#4a1f18" : "#1a140f";
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.quadraticCurveTo(16, -18, 14, 22);
  ctx.quadraticCurveTo(0, 34, -14, 22);
  ctx.quadraticCurveTo(-16, -18, 0, -40);
  ctx.fill();
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = BRONZE;
  ctx.beginPath();
  ctx.arc(0, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  banner(ctx, width, 70, game.message && (t - game.hitFlash < 1.2 || game.done || game.sunk) ? game.message : "");
  vignette(ctx, width, height);
}

// ---------------------------------------------------------------------------

function soldier(ctx: Ctx, enemy: Enemy, ground: number, time: number, frozen: boolean) {
  const flash = time - enemy.hitFlash < 0.15;
  const fill = flash ? "#5a3a2c" : frozen ? "#18242c" : INK;
  figure(ctx, enemy.x, ground, 1, -1, fill, enemy.engaged > 0 || frozen ? 0 : time * 9 + enemy.id);
  ctx.save();
  ctx.translate(enemy.x, ground);
  if (enemy.kind === "shield") {
    ctx.fillStyle = fill;
    ctx.fillRect(-24, -66, 12, 50);
    ctx.strokeStyle = enemy.hp > 1 ? BRONZE : "rgba(225,182,117,0.3)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-24, -66, 12, 50);
  } else if (enemy.kind === "javelin") {
    ctx.strokeStyle = "#2b211a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(10, -78);
    ctx.lineTo(-22, -52);
    ctx.stroke();
    ctx.fillStyle = BRONZE;
    ctx.beginPath();
    ctx.moveTo(-22, -52);
    ctx.lineTo(-30, -44);
    ctx.lineTo(-18, -48);
    ctx.fill();
  } else {
    ctx.strokeStyle = "#a7a39a";
    ctx.lineWidth = 2;
    const swing = enemy.engaged > 0 ? Math.sin(time * 12) * 0.8 : 0;
    ctx.beginPath();
    ctx.moveTo(-8, -56);
    ctx.lineTo(-8 - Math.cos(0.6 + swing) * 24, -56 - Math.sin(0.6 + swing) * 24);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGate(ctx: Ctx, game: GateBattle, pointer: { x: number; y: number } | null) {
  const { width, height, groundY } = game;
  const t = game.time;
  const frozen = t < game.aegisTime;
  ctx.save();
  if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake * 6, 0);
  backdrop(ctx, width, height, "#191312", "#24190f");
  glow(ctx, width - 40, groundY - 80, 360, "rgba(220, 130, 60, 0.55)", 0.9);
  // palace gate
  ctx.fillStyle = MID;
  ctx.fillRect(width - 150, groundY - 230, 170, 230);
  ctx.fillStyle = "#3a2516";
  ctx.fillRect(width - 120, groundY - 170, 90, 170);
  ctx.fillStyle = FAR;
  ctx.fillRect(width - 170, groundY - 250, 210, 24);
  for (const x of [width - 160, width - 30]) ctx.fillRect(x, groundY - 226, 18, 226);
  // town roofs
  paperBand(ctx, width - 170, groundY - 120, groundY, 18, 3, "rgba(20, 26, 31, 0.9)");
  // ground
  ctx.fillStyle = SILHOUETTE;
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.strokeStyle = "rgba(225, 182, 117, 0.18)";
  ctx.beginPath();
  ctx.moveTo(0, groundY + 0.5);
  ctx.lineTo(width, groundY + 0.5);
  ctx.stroke();

  // shield wall and archer
  for (const [x, scale] of [
    [game.lineX, 1.05],
    [game.lineX - 18, 0.95],
  ] as const) {
    figure(ctx, x, groundY, scale, 1, INK);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x + 12, groundY - 46 * scale, 17 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRONZE;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  figure(ctx, game.archerX, groundY - 10, 1.1, 1, INK);
  ctx.fillStyle = INK;
  ctx.fillRect(game.archerX - 20, groundY - 10, 40, 10);
  ctx.strokeStyle = BRONZE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(game.archerX + 14, groundY - 110);
  ctx.quadraticCurveTo(game.archerX + 30, groundY - 82, game.archerX + 14, groundY - 54);
  ctx.stroke();

  for (const enemy of game.enemies) if (!enemy.dead) soldier(ctx, enemy, groundY, t, frozen);

  // arrows and javelins
  for (const missile of game.missiles) {
    const progress = Math.min(1, missile.t / missile.duration);
    const x = missile.from + (missile.to - missile.from) * progress;
    const y = groundY - 92 + (30 + Math.sin(progress * Math.PI) * -38) * progress;
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  for (const javelin of game.javelins) {
    const x = javelin.x + (game.lineX + 10 - javelin.x) * javelin.t;
    const y = groundY - 80 - Math.sin(javelin.t * Math.PI) * 70;
    ctx.strokeStyle = "#c9b48c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26, y - 6 + javelin.t * 12);
    ctx.stroke();
  }

  if (frozen) {
    const fade = Math.min(1, (game.aegisTime - t) / 0.6);
    glow(ctx, game.lineX, groundY - 50, 420, "rgba(170, 200, 215, 0.55)", 0.5 * fade);
    ctx.strokeStyle = `rgba(225, 182, 117, ${0.6 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(game.lineX, groundY - 50, 90 + (3.5 - (game.aegisTime - t)) * 40, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (pointer) {
    const target = game.enemyAt(pointer.x, pointer.y);
    if (target) {
      ctx.strokeStyle = BRONZE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(target.x, groundY - 46, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // quiver
  for (let index = 0; index < 6; index += 1) {
    ctx.fillStyle = index < game.arrows ? PAPER : "rgba(238,232,219,0.15)";
    ctx.fillRect(20 + index * 9, groundY + 22, 3, 22);
  }
  ctx.restore();
  banner(ctx, width, Math.max(60, groundY - 230), game.message);
  vignette(ctx, width, height);
}

export function drawTrial(ctx: Ctx, game: TrialGame, pointer: { x: number; y: number } | null) {
  switch (game.id) {
    case "bow":
      drawBow(ctx, game);
      break;
    case "cyclops":
      drawCyclops(ctx, game);
      break;
    case "strait":
      drawStrait(ctx, game);
      break;
    case "gate":
      drawGate(ctx, game, pointer);
      break;
  }
}

export { BOW_RINGS };
