// 刀鋒潮流 — the strait from the masthead: the painted whirlpool laid flat on
// one side, the painted heads reaching out of the rock on the other, and a
// sea of paper waves sliding by underneath.

import { type Ctx, glow } from "../paper-draw.ts";
import type { StraitTrial } from "./trial-core.ts";
import { announce, ease, engrave, GOLD, layer, NIGHT, PAGE_INK, RIM, scenery, type Stage, tinted, trace } from "./stage-kit.ts";

const SEA_W = 720;
const SEA_H = 494;

function water(ctx: Ctx, game: StraitTrial, stage: Stage) {
  const { view, images } = stage;
  const sea = images.sea;
  if (!sea) {
    ctx.fillStyle = "#0b2028";
    ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
    return;
  }
  // one strip as wide as the canvas; mirrored neighbours fill wide screens
  const width = view.right - view.left;
  const rows = Math.round(SEA_H * view.scale);
  const tall = rows / view.scale; // whole pixels, so that no joint ever shows
  const strip = layer(stage, "sea strip", width * view.scale, rows, (pen) => {
    pen.scale(view.scale, tall === 0 ? 1 : rows / SEA_H);
    pen.translate(-view.left, 0);
    for (let column = Math.floor(view.left / SEA_W); column * SEA_W < view.right; column += 1) {
      pen.save();
      pen.translate(column * SEA_W, 0);
      if (column % 2 !== 0) {
        pen.translate(SEA_W, 0);
        pen.scale(-1, 1);
      }
      pen.drawImage(sea, 0, 0, SEA_W + 0.5, SEA_H);
      pen.restore();
    }
  });
  const lay = (travel: number, x: number) => {
    const offset = Math.round((((travel % tall) + tall) % tall) * view.scale) / view.scale;
    for (let y = view.top + offset - tall; y < view.bottom; y += tall) ctx.drawImage(strip, x, y, width, tall);
  };
  lay(game.traveled, view.left);
  if (stage.calm) return;
  // the swell: the same waves again, drifting a little against themselves
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.globalCompositeOperation = "lighten";
  lay(game.traveled * 1.12 + 210, view.left + Math.sin(game.time * 0.7) * 16);
  ctx.restore();
}

function jag(world: number, seed: number) {
  const ridge = Math.abs(((world * 0.021 + seed) % 2) - 1) - 0.5;
  return Math.sin(world * 0.031 + seed) * 7 + Math.sin(world * 0.09 + seed * 3) * 4 + ridge * 9 + Math.sin(world * 0.37 + seed) * 2;
}

function cliff(ctx: Ctx, game: StraitTrial, stage: Stage, side: -1 | 1) {
  const { view, images } = stage;
  const edge = side < 0 ? game.leftWall : game.rightWall;
  const outer = side < 0 ? view.left - 4 : view.right + 4;
  const outline = (inset: number, seed: number) => {
    const points: Array<[number, number]> = [];
    // fixed to the rock, so the shape slides instead of shimmering
    const step = 11;
    const first = Math.floor((game.traveled + game.shipY - view.bottom) / step) - 1;
    const last = Math.ceil((game.traveled + game.shipY - view.top) / step) + 1;
    for (let index = last; index >= first; index -= 1) {
      const world = index * step;
      points.push([edge - side * (inset + jag(world, seed)), game.traveled + game.shipY - world]);
    }
    return points;
  };
  const shore = outline(-4, side < 0 ? 0.4 : 2.1);
  // foam where the sea meets it
  ctx.lineJoin = "round";
  trace(ctx, shore);
  ctx.strokeStyle = "rgba(150, 196, 204, 0.13)";
  ctx.lineWidth = 26 + Math.sin(game.time * 1.6) * 3;
  ctx.stroke();
  ctx.strokeStyle = "rgba(186, 220, 224, 0.3)";
  ctx.lineWidth = 9;
  ctx.setLineDash([34, 12, 18, 26, 60, 9]);
  ctx.lineDashOffset = -game.traveled;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [points, shade] of [
    [shore, 0.3],
    [outline(-25, side < 0 ? 3.3 : 5.2), 0.62],
  ] as const) {
    trace(ctx, points);
    ctx.lineTo(outer, view.bottom + 20);
    ctx.lineTo(outer, view.top - 20);
    ctx.closePath();
    ctx.fillStyle = "#0a1114";
    ctx.fill();
    if (images.rock) {
      ctx.save();
      ctx.clip();
      const height = images.rock.height * 0.9;
      const width = images.rock.width * 0.9;
      const offset = (((game.traveled - view.top) % height) + height) % height;
      for (let y = view.top + offset - height; y < view.bottom; y += height) {
        for (let x = side < 0 ? edge + 26 - width : edge - 26; side < 0 ? x > outer - width : x < outer; x += width * side) {
          ctx.drawImage(images.rock, x, y, width + 0.5, height + 0.5);
        }
      }
      ctx.fillStyle = `rgba(5, 8, 10, ${shade})`;
      ctx.fillRect(Math.min(outer, edge - 60), view.top - 20, Math.abs(outer - edge) + 60, view.bottom - view.top + 40);
      ctx.restore();
    }
    trace(ctx, points);
    engrave(ctx, shade < 0.5 ? RIM : "rgba(222, 176, 112, 0.4)", shade < 0.5 ? 1.4 : 1, -game.traveled);
  }
}

function reef(ctx: Ctx, stage: Stage, x: number, y: number, r: number, seed: number, time: number, hit: boolean) {
  const image = stage.images.reef;
  const swell = Math.sin(time * 1.9 + seed);
  glow(ctx, x, y, r * 2.3, "rgba(186, 220, 226, 0.5)", 0.3 + swell * 0.07);
  ctx.save();
  ctx.translate(x, y);
  if (seed % 2 === 0) ctx.scale(-1, 1);
  if (image) {
    const width = r * 4.7;
    const height = (width * image.height) / image.width;
    ctx.drawImage(image, -width * 0.5, -height * 0.56, width, height);
  } else {
    ctx.fillStyle = NIGHT;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the sea breaking on it
  ctx.lineCap = "round";
  for (let index = 0; index < 4; index += 1) {
    const age = (time * 0.6 + index / 4 + seed * 0.13) % 1;
    ctx.strokeStyle = `rgba(206, 232, 236, ${0.34 * (1 - age)})`;
    ctx.lineWidth = 1 + age * 1.6;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.62, r * (0.9 + age * 0.75), r * (0.3 + age * 0.26), 0, 0.25 + index * 0.4, 1.5 + index * 0.42);
    ctx.stroke();
  }
  ctx.restore();
  if (hit) glow(ctx, x, y, r * 1.8, "rgba(200, 74, 48, 0.8)", 0.5);
}

const HEAD = 0.37;

/** The neck that uncoils from the cliff. Drawn before the rock, which hides its root. */
function neck(ctx: Ctx, wall: number, tip: number, y: number, time: number) {
  const nape = { x: tip + 104, y: y + 40 };
  const root = { x: Math.max(wall + 54, nape.x + 30), y: y + 30 };
  const path = new Path2D();
  path.moveTo(root.x + 60, root.y - 26);
  path.bezierCurveTo(root.x + 4, root.y + 26, nape.x + 46, nape.y + 74 + Math.sin(time * 3) * 4, nape.x + 1, nape.y);
  ctx.save();
  ctx.strokeStyle = "rgba(2, 6, 8, 0.42)";
  ctx.lineWidth = 50;
  ctx.stroke(path);
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 37;
  ctx.stroke(path);
  ctx.strokeStyle = "#1f363b";
  ctx.lineWidth = 34.4;
  ctx.stroke(path);
  ctx.strokeStyle = "rgba(222, 176, 112, 0.5)";
  ctx.lineWidth = 24;
  ctx.setLineDash([1.6, 6.4]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  ctx.strokeStyle = "#1f363b";
  ctx.lineWidth = 17;
  ctx.stroke(path);
  ctx.restore();
}

/** One of the six painted heads, its snout at \`tip\`. */
function beast(ctx: Ctx, stage: Stage, tip: number, y: number, awake: number, jawsOnly = false) {
  const image = tinted(stage, "sea-head", "rgba(104, 150, 156, 0.14)");
  if (image) {
    const w = jawsOnly ? 190 : image.width;
    const h = jawsOnly ? 262 : image.height;
    ctx.drawImage(image, 0, 0, w, h, tip - 55 * HEAD, y - 192 * HEAD, w * HEAD, h * HEAD);
  } else {
    ctx.fillStyle = NIGHT;
    ctx.beginPath();
    ctx.moveTo(tip, y);
    ctx.lineTo(tip + 40, y - 18);
    ctx.lineTo(tip + 40, y + 16);
    ctx.closePath();
    ctx.fill();
  }
  const eye = { x: tip + 17.5, y: y - 14 };
  glow(ctx, eye.x, eye.y, 20, "rgba(255, 128, 78, 0.95)", 0.3 + awake * 0.65);
  ctx.fillStyle = "#ffcf9c";
  ctx.beginPath();
  ctx.ellipse(eye.x, eye.y, 2.3, 1.4, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

const HULL =
  "M0-56C1.600-50 3.200-45 5.400-40C12.600-26 15.400-9 14.600 12C14.200 25 10 36 3.600 42C3.200 47 1.600 49 0 49C-1.600 49-3.200 47-3.600 42C-10 36-14.200 25-14.600 12C-15.400-9-12.600-26-5.400-40C-3.200-45-1.600-50 0-56Z";

function ship(ctx: Ctx, game: StraitTrial) {
  const t = game.time;
  const struck = t - game.hitFlash < 0.35;
  const tilt = Math.max(-0.25, Math.min(0.25, game.velocity / 900));
  const going = game.sunk ? 0 : 1;
  const beat = t * 5.2;
  ctx.save();
  ctx.translate(game.shipX + (struck ? Math.sin(t * 90) * 3 : 0), game.shipY);

  // wake: a widening trail of broken foam
  ctx.lineCap = "round";
  for (let index = 0; index < 10; index += 1) {
    const age = ((t * 0.95 + index / 10) % 1) * going;
    const slip = -game.velocity * age * 0.07;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = `rgba(214, 236, 238, ${0.5 * (1 - age) ** 1.4})`;
      ctx.lineWidth = 1.4 + age * 3.4;
      ctx.beginPath();
      ctx.moveTo(side * (9 + age * 19) + slip, 38 + age * 104);
      ctx.quadraticCurveTo(side * (15 + age * 25) + slip, 45 + age * 107, side * (11 + age * 30) + slip, 55 + age * 112);
      ctx.stroke();
    }
  }
  const stern = ctx.createLinearGradient(0, 40, 0, 128);
  stern.addColorStop(0, "rgba(206, 230, 234, 0.3)");
  stern.addColorStop(1, "rgba(206, 230, 234, 0)");
  ctx.fillStyle = stern;
  ctx.beginPath();
  ctx.moveTo(-8, 40);
  ctx.lineTo(-20 - game.velocity * 0.05, 128);
  ctx.lineTo(20 - game.velocity * 0.05, 128);
  ctx.lineTo(8, 40);
  ctx.fill();

  ctx.rotate(tilt);
  if (game.sunk) {
    const sink = ease((t - game.hitFlash) / 1.4);
    ctx.scale(1 - sink * 0.45, 1 - sink * 0.45);
    ctx.globalAlpha = 1 - sink * 0.6;
  }
  // the ship's own shadow, and the lantern at the stern
  ctx.fillStyle = "rgba(1, 5, 7, 0.45)";
  ctx.beginPath();
  ctx.ellipse(5, 4, 24, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, 0, 26, 92, "rgba(255, 178, 92, 0.55)", 0.5 + 0.06 * Math.sin(t * 9));

  // foam thrown up by the ram
  ctx.strokeStyle = "rgba(226, 242, 244, 0.72)";
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 1.5, -57);
    ctx.quadraticCurveTo(side * 9, -49, side * 17, -28 + Math.sin(beat) * 2);
    ctx.stroke();
  }

  // oars: a stroke, then a rest
  const perSide = [Math.ceil(game.rowers / 2), Math.floor(game.rowers / 2)];
  const stroke = Math.sin(beat);
  for (let side = 0; side < 2; side += 1) {
    const sign = side === 0 ? -1 : 1;
    for (let index = 0; index < 3; index += 1) {
      const y = -8 + index * 14;
      const manned = index < perSide[side];
      const sweep = manned ? stroke * 8 : 11;
      const tip = { x: sign * 47, y: y + 2 + sweep };
      ctx.save();
      if (!manned) ctx.globalAlpha *= 0.35;
      for (const [color, thick] of [["#0a0d0e", 3.4], ["#dcae6e", 1.5]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(sign * 9, y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
      }
      ctx.translate(tip.x, tip.y);
      ctx.rotate(Math.atan2(2 + sweep, sign * 38));
      ctx.fillStyle = "#dcae6e";
      ctx.strokeStyle = "#0a0d0e";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (manned && Math.cos(beat) > 0.15) {
        ctx.strokeStyle = "rgba(226, 242, 244, 0.66)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y + 3, 5.5, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
    }
  }

  // hull and deck
  const hull = new Path2D(HULL);
  ctx.fillStyle = struck ? "#5a2419" : "#1d1510";
  ctx.fill(hull);
  ctx.save();
  ctx.clip(hull);
  ctx.strokeStyle = "rgba(226, 176, 110, 0.2)";
  ctx.lineWidth = 0.6;
  for (let x = -12; x <= 12; x += 3) {
    ctx.beginPath();
    ctx.moveTo(x, -50);
    ctx.lineTo(x, 48);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(226, 176, 110, 0.85)";
  ctx.lineWidth = 2.2;
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.moveTo(-15, -5.6 + index * 14);
    ctx.lineTo(15, -5.6 + index * 14);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#0a0d0e";
  ctx.lineWidth = 3;
  ctx.stroke(hull);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke(hull);
  // the curl of the stern and the eyes at the prow
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 46, 3.4, -0.4, Math.PI * 1.35);
  ctx.stroke();
  for (const sign of [-1, 1]) {
    ctx.fillStyle = "#f6e3bd";
    ctx.beginPath();
    ctx.ellipse(sign * 5, -36, 1.5, 3, sign * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  // the crew at the benches, and Odysseus at the steering oar
  const man = (x: number, y: number, tunic: string) => {
    ctx.fillStyle = tunic;
    ctx.strokeStyle = "#140c08";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, y, 5.2, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#130d0a";
    ctx.beginPath();
    ctx.arc(x, y - 0.6, 2.7, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let side = 0; side < 2; side += 1) {
    for (let index = 0; index < perSide[side]; index += 1) man((side === 0 ? -1 : 1) * 7.6, -8 + index * 14 + stroke * 2, "#c97a4a");
  }
  if (!game.sunk) man(0, 35, "#e9d9b8");

  // the sail, bellied forward by the storm behind them
  ctx.save();
  ctx.translate(0, -21);
  ctx.rotate(-tilt * 0.7);
  const belly = 13 + Math.sin(t * 2.1) * 1.6;
  const sail = new Path2D();
  sail.moveTo(-30, 5);
  sail.quadraticCurveTo(0, -belly * 1.7, 30, 5);
  sail.quadraticCurveTo(0, -2, -30, 5);
  ctx.fillStyle = "#100d0c";
  ctx.fill(sail);
  ctx.save();
  ctx.clip(sail);
  ctx.strokeStyle = "rgba(222, 176, 112, 0.4)";
  ctx.lineWidth = 0.8;
  for (let x = -24; x <= 24; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x * 0.94, -belly);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(227, 186, 121, 0.95)";
  ctx.lineWidth = 1.2;
  ctx.stroke(sail);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-31, 5.6);
  ctx.quadraticCurveTo(0, -1.4, 31, 5.6);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(0, 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function drawStrait(ctx: Ctx, game: StraitTrial, stage: Stage) {
  const { view, images } = stage;
  const t = game.time;
  water(ctx, game, stage);

  // the whirlpools
  for (const whirl of game.whirls) {
    const y = game.screenY(whirl.d);
    if (y < view.top - 260 || y > view.bottom + 260) continue;
    const pool = images.whirlpool;
    glow(ctx, whirl.x, y, 250, "rgba(3, 9, 12, 0.85)", 0.8);
    for (const [size, speed, alpha] of [
      [228, 0.36, 1],
      [128, 0.72, 0.75],
    ] as const) {
      ctx.save();
      ctx.translate(whirl.x, y);
      ctx.rotate(game.spin * speed);
      ctx.globalAlpha = alpha;
      if (pool) ctx.drawImage(pool, -size, -size, size * 2, size * 2);
      else {
        ctx.strokeStyle = "rgba(140, 190, 205, 0.3)";
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.7, 0, Math.PI * 1.6);
        ctx.stroke();
      }
      ctx.restore();
    }
    glow(ctx, whirl.x, y, 62, "rgba(1, 3, 4, 1)", 1);
  }

  for (const rock of game.rocks) {
    const y = game.screenY(rock.d);
    if (y > view.top - 60 && y < view.bottom + 60) reef(ctx, stage, rock.x, y, rock.r, Math.round(rock.d), t, rock.hit);
  }

  // the reach of each head, before it strikes
  for (const head of game.heads) {
    const y = game.screenY(head.d);
    if (y < view.top - 80 || y > view.bottom + 80 || head.lunge >= 0) continue;
    const edge = game.rightWall - head.reach;
    const near = ease((y - (game.shipY - 460)) / 420);
    const water = ctx.createLinearGradient(game.rightWall, 0, edge, 0);
    water.addColorStop(0, `rgba(208, 84, 58, ${0.1 + near * 0.26})`);
    water.addColorStop(1, "rgba(208, 84, 58, 0)");
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.moveTo(game.rightWall + 8, y - 24);
    ctx.quadraticCurveTo(edge + 40, y - 18, edge, y);
    ctx.quadraticCurveTo(edge + 40, y + 18, game.rightWall + 8, y + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(236, 130, 98, ${0.35 + near * 0.5})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(edge + 13, y - 9);
    ctx.quadraticCurveTo(edge - 5, y, edge + 13, y + 9);
    ctx.stroke();
  }

  // six heads: until they strike, only a snout shows past the rock
  const heads = game.heads
    .map((head) => ({ head, y: game.screenY(head.d), striking: head.lunge >= 0 && head.lunge < 0.9 }))
    .filter(({ y }) => y > view.top - 110 && y < view.bottom + 110);
  for (const { head, y, striking } of heads) {
    const near = head.lunge < 0 ? ease((y - (game.shipY - 460)) / 420) : striking ? 1 : 0;
    const tip = striking ? game.headX(head) : game.rightWall - 18 - near * 26 + Math.sin(t * 1.9 + head.d) * 3;
    neck(ctx, game.rightWall, tip, y, t * (striking ? 3 : 1) + head.d);
    beast(ctx, stage, tip, y, near);
  }

  cliff(ctx, game, stage, -1);
  cliff(ctx, game, stage, 1);

  if (!game.sunk || t - game.hitFlash < 1.4) ship(ctx, game);

  // jaws close over the ship, not under it
  for (const { head, y, striking } of heads) if (striking) beast(ctx, stage, game.headX(head), y, 1, true);

  // night closes in at the edges
  scenery(ctx, stage, "strait light", (pen) => {
    const w = view.right - view.left;
    const h = view.bottom - view.top;
    const dusk = pen.createRadialGradient(360, game.shipY - h * 0.16, 90, 360, game.shipY - h * 0.16, Math.max(w, h) * 0.72);
    dusk.addColorStop(0, "rgba(6, 10, 12, 0)");
    dusk.addColorStop(1, "rgba(6, 10, 12, 0.74)");
    pen.fillStyle = dusk;
    pen.fillRect(view.left, view.top, w, h);
    const top = pen.createLinearGradient(0, view.top, 0, view.top + 70);
    top.addColorStop(0, PAGE_INK);
    top.addColorStop(1, "rgba(9, 13, 16, 0)");
    pen.fillStyle = top;
    pen.fillRect(view.left, view.top, w, 70);
  });
  if (t - game.hitFlash < 0.3) {
    ctx.fillStyle = `rgba(190, 60, 40, ${0.24 * (1 - (t - game.hitFlash) / 0.3)})`;
    ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
  }

  const showing = game.message && (t - game.hitFlash < 1.2 || game.traveled >= game.length || game.sunk);
  announce(ctx, stage, view.top + Math.max(84, (game.shipY - view.top) * 0.3), showing ? game.message : "");
}
