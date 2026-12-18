// Paints a cutscene on the scene's own painting. The painting is cropped
// exactly like the page's <img> (object-fit: cover + the scene's focal
// point), then the camera drifts slowly toward the action. Living details
// (waves, fire, moonlight, ghosts, the whirlpool) and every effect are drawn
// in the painting's pixel space; added figures use the painting's own look —
// near-black silhouettes with a thin bronze rim, at the painted scale.

import { glow, INK, PAPER, seeded, type Ctx } from "../paper-draw.ts";
import { ART_HEIGHT, ART_WIDTH, coverCrop } from "./art-maps.ts";
import { type ActorFrame, actorsAt, type Beat, type Cutscene, ease } from "./theatre-core.ts";

const GOLD = "#e8bf7a";

type Scene = { cutscene: Cutscene; t: number; clock: number };

function progress(beat: Beat, t: number) {
  return beat.dur > 0 ? (t - beat.t) / beat.dur : 1;
}

function swellAt(cutscene: Cutscene, t: number) {
  let amp = cutscene.art === "sirens-storm" ? 1.5 : 1;
  for (const beat of cutscene.beats) {
    if (beat.fx !== "swell" || t < beat.t) continue;
    amp += ((beat.amp ?? 1) - amp) * ease("inout", Math.min(1, progress(beat, t)));
  }
  return amp;
}

/** The painted rectangle on screen at time t: the page's cover crop, then a slow push-in. */
export function cameraAt(cutscene: Cutscene, t: number, viewWidth: number, viewHeight: number, move = true) {
  const crop = coverCrop(viewWidth, viewHeight, cutscene.focal);
  const p = move ? ease("inout", Math.min(1, Math.max(0, t) / Math.max(1, cutscene.duration))) : 0;
  // 1.012 matches the page image's own slight scale, so the hand-off is seamless.
  const zoom = 1.012 + 0.06 * p;
  const width = crop.width / zoom;
  const height = crop.height / zoom;
  const centerX = crop.x + crop.width / 2;
  const centerY = crop.y + crop.height / 2;
  const cx = centerX + (cutscene.focus.x - centerX) * 0.32 * p;
  const cy = centerY + (cutscene.focus.y - centerY) * 0.32 * p;
  const x = Math.min(ART_WIDTH - width, Math.max(0, cx - width / 2));
  const y = Math.min(ART_HEIGHT - height, Math.max(0, cy - height / 2));
  return { x, y, width, height, scale: viewWidth / width };
}

// ---------------------------------------------------------------------------
// The living painting.

function drawLiving(ctx: Ctx, scene: Scene) {
  const { cutscene, clock } = scene;
  const map = cutscene.map;
  const amp = swellAt(cutscene, scene.t);

  for (const [x, y, r] of map.moons) glow(ctx, x, y, r * 3, "rgba(230, 238, 240, 0.55)", 0.16 + 0.08 * Math.sin(clock * 0.8));

  map.fires.forEach(([x, y, r], index) => {
    const flicker = 0.55 + 0.25 * Math.sin(clock * 9 + index * 1.7) * Math.sin(clock * 5.3 + index);
    glow(ctx, x, y, r * 2.2, "rgba(255, 150, 80, 0.7)", flicker * 0.5);
    const random = seeded(index * 97 + 5);
    for (let spark = 0; spark < 4; spark += 1) {
      const speed = 0.35 + random() * 0.3;
      const offset = random();
      const drift = (random() - 0.5) * r;
      const life = (clock * speed + offset) % 1;
      ctx.globalAlpha = (1 - life) * 0.8;
      ctx.fillStyle = "#ffc27a";
      ctx.beginPath();
      ctx.arc(x + drift + Math.sin(life * 6 + spark) * 8, y - life * r * 2.4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  (map.smoke ?? []).forEach((point, index) => {
    for (let puff = 0; puff < 3; puff += 1) {
      const life = (clock * 0.18 + puff / 3 + index * 0.21) % 1;
      glow(ctx, point.x + Math.sin(life * 4 + index) * 20, point.y - life * 180, 40 + life * 60, "rgba(210, 205, 195, 0.5)", (1 - life) * 0.2);
    }
  });

  // Engraved wave lines move over the painted water.
  for (const [x0, y0, x1, y1] of map.sea) {
    const rows = Math.max(3, Math.round((y1 - y0) / 46));
    for (let row = 0; row < rows; row += 1) {
      const y = y0 + 20 + row * ((y1 - y0 - 20) / rows);
      const depth = row / rows;
      ctx.strokeStyle = `rgba(205, 225, 228, ${0.05 + depth * 0.06})`;
      ctx.lineWidth = 1.4 + depth * 1.8;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 22) {
        const wave = Math.sin(x * 0.018 + clock * (1 + depth * 0.8) + row * 1.7) * (4 + depth * 9) * amp;
        if (x === x0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
    if (amp > 1.6) {
      ctx.fillStyle = `rgba(6, 16, 22, ${Math.min(0.45, (amp - 1.6) * 0.22)})`;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }

  if (map.whirl) {
    const [cx, cy, rx, ry] = map.whirl;
    for (let ring = 1; ring <= 6; ring += 1) {
      const k = ring / 6;
      ctx.strokeStyle = `rgba(200, 228, 236, ${0.06 + (1 - k) * 0.14})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const start = clock * (1.6 - k) + ring;
      ctx.ellipse(cx, cy, rx * k, ry * k, 0, start, start + Math.PI * 1.3);
      ctx.stroke();
    }
  }

  if (map.ghosts) {
    const [x0, y0, x1, y1] = map.ghosts;
    const random = seeded(41);
    for (let index = 0; index < 7; index += 1) {
      const x = x0 + random() * (x1 - x0);
      const y = y0 + random() * (y1 - y0);
      glow(ctx, x, y, 90, "rgba(190, 230, 240, 0.6)", 0.1 + 0.1 * Math.sin(clock * 1.3 + index * 2));
    }
  }

  if (map.lightning) {
    const cycle = clock % 6.5;
    if (cycle < 0.18) {
      const bolt = map.lightning[Math.floor(clock / 6.5) % map.lightning.length];
      glow(ctx, bolt.x, bolt.y, 380, "rgba(220, 236, 246, 0.8)", (0.18 - cycle) * 3);
    }
  }
}

// ---------------------------------------------------------------------------
// Added figures, drawn the way the painting draws people.

function drawShip(ctx: Ctx, actor: ActorFrame, clock: number) {
  const scale = actor.scale ?? 1;
  ctx.save();
  ctx.translate(actor.x, actor.y + Math.sin(clock * 1.3) * 3);
  ctx.scale(scale, scale);
  ctx.shadowColor = "rgba(222, 168, 98, 0.9)";
  ctx.shadowBlur = 4;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-86, -24);
  ctx.quadraticCurveTo(-78, -6, -60, 0);
  ctx.lineTo(62, 0);
  ctx.quadraticCurveTo(84, -6, 92, -30);
  ctx.quadraticCurveTo(84, -18, 70, -14);
  ctx.lineTo(-64, -14);
  ctx.quadraticCurveTo(-80, -16, -86, -24);
  ctx.fill();
  ctx.fillRect(-2, -96, 4, 84);
  ctx.beginPath();
  ctx.moveTo(-34, -88);
  ctx.quadraticCurveTo(-30, -60, -34, -34);
  ctx.lineTo(34, -34);
  ctx.quadraticCurveTo(38, -60, 34, -88);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  if (actor.tone) {
    for (const [x, y] of [
      [-30, -92],
      [-10, -100],
      [10, -100],
      [30, -92],
    ]) {
      glow(ctx, x, y, 16, actor.tone, 0.95);
    }
  }
  ctx.restore();
}

function drawBadge(ctx: Ctx, x: number, y: number, r: number, text: string, color: string) {
  ctx.fillStyle = "rgba(5,7,8,0.62)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = `600 ${Math.round(r * 1.05)}px "Noto Serif TC", "Songti TC", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + r * 0.05);
}

type FigureKind = "man" | "woman" | "giant";

/**
 * A figure in the painting's manner: an organic black silhouette (chiton,
 * cloak, sandals, crested helmet or long hair) with a thin warm rim. Built in
 * a 100-unit-tall frame, feet at (0, 0), facing right.
 */
function paintedFigure(
  ctx: Ctx,
  x: number,
  ground: number,
  height: number,
  dir: 1 | -1,
  kind: FigureKind,
  pose: string,
  walk: number,
  fill: string,
  rim: string | null,
) {
  const unit = height / 100;
  const stride = pose === "walk" ? Math.sin(walk) * 6 : 0;
  const swing = pose === "walk" ? Math.cos(walk) * 4 : 0;
  const shapes: Path2D[] = [];
  const limbs: Array<{ path: Path2D; width: number }> = [];

  // Cloak, behind everything.
  const cloak = new Path2D();
  cloak.moveTo(-6, -82);
  cloak.bezierCurveTo(-14, -70, -17 - swing * 0.4, -48, -19 - swing, -30);
  cloak.lineTo(-15 - swing, -33);
  cloak.lineTo(-13 - swing, -28);
  cloak.bezierCurveTo(-10, -48, -7, -62, -2, -76);
  cloak.closePath();
  if (kind !== "woman") shapes.push(cloak);

  if (kind === "woman") {
    // Long peplos falling to the ground, gathered at the waist.
    const robe = new Path2D();
    robe.moveTo(-7, -82);
    robe.bezierCurveTo(-11, -70, -7, -60, -7, -56);
    robe.bezierCurveTo(-10, -40, -14 - stride * 0.3, -14, -16 - stride * 0.5, 0);
    robe.lineTo(-6, -1);
    robe.lineTo(-2, 0);
    robe.lineTo(4, -1);
    robe.lineTo(12 + stride * 0.5, 0);
    robe.bezierCurveTo(10, -18, 8, -40, 6, -56);
    robe.bezierCurveTo(8, -62, 9, -72, 7, -82);
    robe.closePath();
    shapes.push(robe);
    // Hair down the back.
    const hair = new Path2D();
    hair.moveTo(-2, -99);
    hair.bezierCurveTo(-9, -96, -10, -84, -11, -70);
    hair.bezierCurveTo(-8, -72, -5, -78, -3, -84);
    hair.closePath();
    shapes.push(hair);
  } else {
    // Legs with calves and sandals.
    const legs = new Path2D();
    const back = -3 - stride;
    const front = 3 + stride;
    legs.moveTo(-6, -44);
    legs.bezierCurveTo(-7 + back * 0.3, -30, -6 + back * 0.6, -22, -5 + back * 0.8, -14);
    legs.bezierCurveTo(-4 + back, -8, -4 + back, -4, -4 + back, -2);
    legs.lineTo(-7 + back, 0);
    legs.lineTo(-1 + back, 0);
    legs.bezierCurveTo(-1 + back, -6, -1 + back * 0.6, -16, 0, -30);
    legs.bezierCurveTo(1 + front * 0.3, -18, 1 + front * 0.7, -8, 1 + front, -2);
    legs.lineTo(0 + front, 0);
    legs.lineTo(7 + front, 0);
    legs.bezierCurveTo(5 + front, -3, 5 + front, -10, 5 + front * 0.8, -16);
    legs.bezierCurveTo(6 + front * 0.5, -26, 6, -36, 6, -44);
    legs.closePath();
    shapes.push(legs);
    // Chiton with a ragged hem.
    const tunic = new Path2D();
    tunic.moveTo(-9, -80);
    tunic.bezierCurveTo(-11, -70, -9, -62, -8, -58);
    tunic.bezierCurveTo(-10, -52, -11, -46, -12, -40);
    tunic.lineTo(-8, -42);
    tunic.lineTo(-5, -39);
    tunic.lineTo(-1, -41);
    tunic.lineTo(3, -38);
    tunic.lineTo(7, -41);
    tunic.lineTo(11, -39);
    tunic.bezierCurveTo(10, -46, 9, -52, 8, -58);
    tunic.bezierCurveTo(10, -64, 11, -72, 9, -80);
    tunic.bezierCurveTo(4, -84, -4, -84, -9, -80);
    tunic.closePath();
    shapes.push(tunic);
  }

  // Neck and head.
  const head = new Path2D();
  head.moveTo(-2, -82);
  head.lineTo(3, -82);
  head.lineTo(3, -87);
  head.ellipse(1.2, -93, 5, 6.3, 0, Math.PI * 0.55, Math.PI * 2.45);
  head.closePath();
  // nose and chin
  head.moveTo(5.6, -95);
  head.lineTo(7.4, -91.5);
  head.lineTo(5.4, -90.5);
  head.closePath();
  shapes.push(head);
  if (kind === "man") {
    // Crested helmet.
    const helmet = new Path2D();
    helmet.moveTo(-4.5, -92);
    helmet.bezierCurveTo(-5, -101, 6, -103, 6.6, -95);
    helmet.lineTo(-4.5, -92);
    helmet.moveTo(-6, -96);
    helmet.bezierCurveTo(-8, -106, 2, -110, 8, -104);
    helmet.bezierCurveTo(3, -106, -2, -104, -3, -98);
    helmet.closePath();
    shapes.push(helmet);
  } else if (kind === "giant") {
    const beard = new Path2D();
    beard.moveTo(-2, -92);
    beard.bezierCurveTo(-4, -82, 2, -78, 7, -82);
    beard.lineTo(6, -90);
    beard.closePath();
    shapes.push(beard);
  }

  // Arms.
  const backArm = new Path2D();
  backArm.moveTo(-6, -79);
  backArm.quadraticCurveTo(-9 - swing * 0.6, -66, -8 - swing, -54);
  limbs.push({ path: backArm, width: 3.6 });
  const frontArm = new Path2D();
  frontArm.moveTo(6, -79);
  if (pose === "raise") {
    frontArm.quadraticCurveTo(12, -88, 13, -104);
  } else if (pose === "draw") {
    frontArm.quadraticCurveTo(14, -78, 24, -78);
  } else if (pose === "bound") {
    frontArm.quadraticCurveTo(7, -66, 4, -58);
  } else {
    frontArm.quadraticCurveTo(10 + swing * 0.6, -68, 13 + swing, -58);
  }
  limbs.push({ path: frontArm, width: 3.6 });
  if (kind === "man" && pose !== "draw" && pose !== "bound") {
    // A spear, held upright.
    const spear = new Path2D();
    const hand = pose === "raise" ? 13 : 13 + swing;
    spear.moveTo(hand, -118);
    spear.lineTo(hand, 2);
    limbs.push({ path: spear, width: 1.4 });
    const tip = new Path2D();
    tip.moveTo(hand, -126);
    tip.lineTo(hand + 2, -116);
    tip.lineTo(hand - 2, -116);
    tip.closePath();
    shapes.push(tip);
  }

  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(unit * dir, unit);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (rim) {
    // Pass 1: rim. The fill pass covers its inner half, leaving a thin outline.
    const rimWidth = 1.7 / unit;
    ctx.strokeStyle = rim;
    ctx.lineWidth = rimWidth;
    for (const shape of shapes) ctx.stroke(shape);
    for (const limb of limbs) {
      ctx.lineWidth = limb.width + rimWidth;
      ctx.stroke(limb.path);
    }
  }
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  for (const shape of shapes) ctx.fill(shape);
  for (const limb of limbs) {
    ctx.lineWidth = limb.width;
    ctx.stroke(limb.path);
  }
  if (rim) {
    // Engraved folds, like the hatching inside the painted figures.
    const folds = new Path2D();
    if (kind === "woman") {
      folds.moveTo(-3, -54);
      folds.quadraticCurveTo(-6, -28, -9 - stride * 0.4, -4);
      folds.moveTo(1, -54);
      folds.quadraticCurveTo(0, -28, -1, -3);
      folds.moveTo(4, -54);
      folds.quadraticCurveTo(6, -30, 8 + stride * 0.4, -4);
      folds.moveTo(-7, -57);
      folds.lineTo(7, -57);
    } else {
      folds.moveTo(-8, -58);
      folds.lineTo(8, -58);
      folds.moveTo(-4, -56);
      folds.lineTo(-6, -42);
      folds.moveTo(1, -56);
      folds.lineTo(1, -41);
      folds.moveTo(5, -56);
      folds.lineTo(7, -42);
      folds.moveTo(-7, -76);
      folds.quadraticCurveTo(-12, -58, -15 - swing, -34);
    }
    ctx.globalAlpha *= 0.45;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.1 / unit;
    ctx.stroke(folds);
  }
  ctx.restore();
}

function drawActor(ctx: Ctx, actor: ActorFrame, scene: Scene) {
  const scale = actor.scale ?? 1;
  const dir: 1 | -1 = actor.flip ? -1 : 1;
  const walk = actor.pose === "walk" ? scene.clock * 7 + actor.x * 0.01 : 0;
  ctx.save();
  ctx.globalAlpha = actor.alpha;
  if (actor.kind === "ship") {
    drawShip(ctx, actor, scene.clock);
    ctx.restore();
    return;
  }
  const fall = actor.pose === "fallen" ? 1 : actor.fall;
  if (fall > 0) {
    ctx.translate(actor.x, actor.y);
    ctx.rotate(-dir * fall * 1.45);
    ctx.translate(-actor.x, -actor.y);
  }
  const pose = actor.pose === "fallen" ? "stand" : actor.pose ?? "stand";
  const kind: FigureKind = actor.kind === "woman" || actor.kind === "siren" ? "woman" : actor.kind === "giant" ? "giant" : "man";
  // Figures are as tall as the painting's own people at that spot.
  const height = 84 * scale * (kind === "giant" ? 1.25 : 1);
  if (actor.kind === "soul") {
    ctx.shadowColor = "rgba(200, 230, 238, 0.9)";
    ctx.shadowBlur = 14;
    paintedFigure(ctx, actor.x, actor.y, height, dir, "man", "stand", 0, "rgba(200, 226, 234, 0.34)", "rgba(220, 240, 246, 0.55)");
    ctx.shadowBlur = 0;
  } else {
    // A soft contact shadow so the figure stands on the painted ground.
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(actor.x, actor.y, height * 0.16, height * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    if (actor.tone) glow(ctx, actor.x, actor.y - height * 0.55, height * 0.6, actor.tone, 0.22);
    paintedFigure(ctx, actor.x, actor.y, height, dir, kind, pose, walk, "#05080a", scene.cutscene.map.rim);
  }
  if (actor.sigil && actor.alpha > 0.4) {
    const r = Math.max(11, height * 0.075);
    ctx.globalAlpha = actor.alpha * 0.9;
    drawBadge(ctx, actor.x, actor.y - height * 1.3 - r * 0.2, r, actor.sigil, actor.tone ?? GOLD);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Effects.

function particles(ctx: Ctx, beat: Beat, t: number, mode: "burst" | "rise" | "splash") {
  const p = progress(beat, t);
  if (p < 0 || p > 1) return;
  const random = seeded(Math.round((beat.x ?? 0) * 13 + beat.t * 100));
  const count = beat.n ?? 16;
  const reach = beat.r ?? 160;
  for (let index = 0; index < count; index += 1) {
    const spread = random();
    const angle =
      mode === "rise" ? -Math.PI / 2 + (spread - 0.5) * 1.2 : mode === "splash" ? -Math.PI / 2 + (spread - 0.5) * 2.2 : spread * Math.PI * 2;
    const speed = 0.4 + random() * 0.6;
    const delay = mode === "rise" ? random() * 0.5 : 0;
    const size = random();
    const local = (p - delay) / (1 - delay);
    if (local <= 0 || local > 1) continue;
    const distance = reach * speed * ease("out", local);
    const sway = mode === "rise" ? Math.sin(local * 6 + index) * reach * 0.06 : 0;
    const x = (beat.x ?? 0) + Math.cos(angle) * distance + sway;
    const y = (beat.y ?? 0) + Math.sin(angle) * distance + (mode === "rise" ? 0 : reach * 0.9 * local * local);
    ctx.globalAlpha = (1 - local) * 0.9;
    ctx.fillStyle = mode === "splash" ? "rgba(230, 240, 242, 0.9)" : index % 3 === 0 ? PAPER : beat.color ?? GOLD;
    ctx.beginPath();
    ctx.arc(x, y, (mode === "splash" ? 3 : 2.2) + size * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEffect(ctx: Ctx, beat: Beat, scene: Scene) {
  const { t, clock, cutscene } = scene;
  if (t < beat.t) return;
  const p = progress(beat, t);
  const x = beat.x ?? 0;
  const y = beat.y ?? 0;
  const r = beat.r ?? 120;
  const map = cutscene.map;
  switch (beat.fx) {
    case "burst":
      particles(ctx, beat, t, "burst");
      break;
    case "embers":
      particles(ctx, beat, t, "rise");
      break;
    case "splash":
      particles(ctx, beat, t, "splash");
      particles(ctx, { ...beat, t: beat.t + beat.dur * 0.35, n: Math.round((beat.n ?? 20) * 0.6) }, t, "splash");
      break;
    case "ring":
      if (p <= 1) {
        ctx.strokeStyle = beat.color ?? GOLD;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, r * ease("out", p)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      break;
    case "glow": {
      const fade = p < 0.3 ? p / 0.3 : p <= 1 ? 1 : Math.max(0.45, 1 - (p - 1) * 0.8);
      glow(ctx, x, y, r, beat.color ?? GOLD, 0.5 * fade);
      break;
    }
    case "arrow": {
      if (p > 1.6) break;
      const q = ease("in", Math.min(1, p));
      const x2 = beat.x2 ?? x;
      const y2 = beat.y2 ?? y;
      const ax = x + (x2 - x) * q;
      const ay = y + (y2 - y) * q;
      const angle = Math.atan2(y2 - y, x2 - x);
      const back = Math.max(0, q - 0.35);
      ctx.globalAlpha = p > 1 ? Math.max(0, 1 - (p - 1) / 0.6) : 1;
      ctx.strokeStyle = "rgba(255, 228, 175, 0.4)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + (x2 - x) * back, y + (y2 - y) * back);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.strokeStyle = beat.color ?? PAPER;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax - Math.cos(angle) * 70, ay - Math.sin(angle) * 70);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      glow(ctx, ax, ay, 40, "rgba(255, 230, 180, 0.9)", 0.6);
      ctx.globalAlpha = 1;
      break;
    }
    case "lightning":
      if (p <= 1) {
        const random = seeded(Math.round(x));
        ctx.strokeStyle = `rgba(238, 246, 252, ${1 - p})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        let bx = x + 60;
        ctx.moveTo(bx, Math.max(0, map.sky[1] - 20));
        for (let by = map.sky[1]; by < y + 60; by += 40) {
          bx += (random() - 0.5) * 90;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
        glow(ctx, x, y, 420, "rgba(220, 235, 245, 0.7)", 1 - p);
      }
      break;
    case "stars": {
      const [sx0, sy0, sx1, sy1] = map.sky;
      const insetX = (sx1 - sx0) * 0.1;
      const insetY = (sy1 - sy0) * 0.16;
      const [x0, y0, x1, y1] = [sx0 + insetX, sy0 + insetY, sx1 - insetX, sy1 - insetY];
      const random = seeded(11 + (beat.n ?? 6));
      const count = Math.min(16, beat.n ?? 6);
      const points = Array.from({ length: count }, () => ({ x: x0 + random() * (x1 - x0), y: y0 + random() * (y1 - y0) }));
      points.sort((a, b) => a.x - b.x);
      // the line reaches each star in turn
      const reach = ease("out", Math.min(1, p)) * (count - 1);
      let dim = 1;
      for (const other of cutscene.beats) {
        if (other.fx === "dimStars" && t >= other.t) dim = Math.min(dim, 1 - ease("out", Math.min(1, progress(other, t))));
      }
      ctx.globalAlpha = dim;
      ctx.strokeStyle = "rgba(244, 214, 152, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let index = 1; index < count && index - 1 < reach; index += 1) {
        const k = Math.min(1, reach - (index - 1));
        ctx.lineTo(points[index - 1].x + (points[index].x - points[index - 1].x) * k, points[index - 1].y + (points[index].y - points[index - 1].y) * k);
      }
      ctx.stroke();
      for (let index = 0; index < count && index <= reach + 0.001; index += 1) {
        const twinkle = 0.75 + 0.25 * Math.sin(clock * 3 + index * 1.7);
        const point = points[index];
        glow(ctx, point.x, point.y, 30, "rgba(255, 230, 170, 0.95)", 0.8 * twinkle);
        ctx.strokeStyle = `rgba(255, 244, 214, ${0.9 * twinkle})`;
        ctx.lineWidth = 1.6;
        const spike = 9 * twinkle;
        ctx.beginPath();
        ctx.moveTo(point.x - spike, point.y);
        ctx.lineTo(point.x + spike, point.y);
        ctx.moveTo(point.x, point.y - spike);
        ctx.lineTo(point.x, point.y + spike);
        ctx.stroke();
        ctx.fillStyle = "#fff3d4";
        ctx.beginPath();
        ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "dimStars": {
      // The painted sky itself darkens, fading out toward the horizon.
      const bottom = map.sky[3] + 120;
      const shade = ctx.createLinearGradient(0, 0, 0, bottom);
      shade.addColorStop(0, `rgba(3, 6, 8, ${0.4 * ease("out", Math.min(1, p))})`);
      shade.addColorStop(1, "rgba(3, 6, 8, 0)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, ART_WIDTH, bottom);
      break;
    }
    case "lanterns": {
      // Paper sky lanterns: lit from inside, swaying as they climb, fading high up.
      const random = seeded(Math.round(x + beat.t * 10));
      const size = Math.max(12, r * 0.085);
      for (let index = 0; index < (beat.n ?? 5); index += 1) {
        const lane = (random() - 0.5) * r * 2;
        const lift = size * (4 + random() * 2.5);
        const phase = random() * Math.PI * 2;
        const local = t - beat.t - index * 0.16;
        if (local <= 0) continue;
        const sway = Math.sin(clock * 0.9 + phase) * size * 0.8;
        const lx = x + lane + sway;
        const ly = y - local * lift - size;
        const fadeIn = Math.min(1, local / 0.5);
        const fadeOut = Math.max(0, Math.min(1, (ly + size * 4) / (size * 8)));
        const alpha = fadeIn * fadeOut;
        if (alpha <= 0.01) continue;
        const flicker = 0.85 + 0.15 * Math.sin(clock * 11 + phase);
        glow(ctx, lx, ly, size * 3.2, "rgba(255, 170, 90, 0.9)", 0.55 * alpha * flicker);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(lx, ly);
        ctx.rotate(Math.sin(clock * 0.9 + phase) * 0.12);
        const body = ctx.createLinearGradient(0, -size, 0, size);
        body.addColorStop(0, "#ffdca0");
        body.addColorStop(0.7, "#f6a75a");
        body.addColorStop(1, "#c8692e");
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.moveTo(-size * 0.55, -size);
        ctx.lineTo(size * 0.55, -size);
        ctx.quadraticCurveTo(size * 0.62, 0, size * 0.42, size);
        ctx.lineTo(-size * 0.42, size);
        ctx.quadraticCurveTo(-size * 0.62, 0, -size * 0.55, -size);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 246, 220, 0.95)";
        ctx.beginPath();
        ctx.ellipse(0, size * 0.72, size * 0.16, size * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "ghosts": {
      const random = seeded(Math.round(x));
      const local = (t - beat.t) / beat.dur;
      for (let index = 0; index < (beat.n ?? 1); index += 1) {
        const lane = (random() - 0.5) * r * 2;
        const rise = random() * 60;
        if (local > 1.6) continue;
        const gx = x + lane + Math.sin(clock * 1.6 + index) * 14;
        const gy = y - local * 140 - rise;
        ctx.globalAlpha = Math.max(0, 0.55 - local * 0.33);
        ctx.fillStyle = "#cfe4ea";
        ctx.beginPath();
        ctx.arc(gx, gy, 14, Math.PI, 0);
        ctx.quadraticCurveTo(gx + 18, gy + 40, gx + Math.sin(clock * 5 + index) * 6, gy + 60);
        ctx.quadraticCurveTo(gx - 18, gy + 40, gx - 14, gy);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "wind":
      if (p <= 1.2) {
        const random = seeded(Math.round(beat.t * 100));
        ctx.strokeStyle = "rgba(226, 236, 240, 0.45)";
        ctx.lineWidth = 3;
        const span = ART_WIDTH + 400;
        for (let index = 0; index < (beat.n ?? 20); index += 1) {
          const wy = 40 + random() * (ART_HEIGHT - 200);
          const speed = 1100 + random() * 600;
          const start = random() * ART_WIDTH;
          const wx = ((((start + (t - beat.t) * speed * (beat.dir ?? 1)) % span) + span) % span) - 200;
          ctx.globalAlpha = Math.min(1, (1.2 - p) * 2) * 0.8;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 70, wy - 14, wx + 170, wy);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      break;
    case "stream": {
      // The water slides past: faint glints on open water, never across the hull.
      const sea = map.sea[0];
      if (!sea || p > 1.3) break;
      const spot = cutscene.spot;
      const random = seeded(77);
      ctx.strokeStyle = "rgba(220, 236, 240, 0.2)";
      ctx.lineWidth = 2;
      for (let index = 0; index < 22; index += 1) {
        const sy = sea[1] + 20 + random() * (sea[3] - sea[1] - 20);
        const start = random() * ART_WIDTH;
        const sx = (((start + (t - beat.t) * 700 * (beat.dir ?? -1)) % ART_WIDTH) + ART_WIDTH) % ART_WIDTH;
        if (Math.abs(sx - spot.hero.x) < spot.figureH * 1.6 && sy < spot.ground + spot.figureH * 0.8) continue;
        ctx.globalAlpha = Math.min(1, (1.3 - p) * 2);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 30, sy - 3, sx + 60, sy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "sigil":
    case "shatter": {
      if (p > 1.3) break;
      if (beat.fx === "shatter" && p > 0.55) {
        const random = seeded(Math.round(x * 7));
        for (let index = 0; index < 14; index += 1) {
          const angle = random() * Math.PI * 2;
          const distance = (p - 0.55) * r * 4;
          ctx.globalAlpha = Math.max(0, 1 - (p - 0.55) * 1.4);
          ctx.fillStyle = beat.color ?? GOLD;
          ctx.fillRect(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance + (p - 0.55) * r * 2, 6, 6);
        }
        ctx.globalAlpha = 1;
        break;
      }
      const rise = beat.fx === "sigil" ? -r * ease("out", Math.min(1, p)) : 0;
      const alpha = p < 0.25 ? p / 0.25 : p > 0.9 ? Math.max(0, 1 - (p - 0.9) / 0.4) : 1;
      ctx.globalAlpha = alpha;
      glow(ctx, x, y + rise, r * 2.4, beat.color ?? GOLD, 0.45);
      drawBadge(ctx, x, y + rise, r, beat.text ?? "", beat.color ?? GOLD);
      ctx.globalAlpha = 1;
      break;
    }
    case "song":
    case "speech": {
      if (p > 1.2) break;
      for (let index = 0; index < 4; index += 1) {
        const local = (p * 1.4 - index * 0.22) % 1;
        if (local < 0) continue;
        const fromOther = beat.fx === "speech" && index % 2 === 1;
        const ox = fromOther ? beat.x2 ?? x : x;
        const oy = fromOther ? beat.y2 ?? y : y;
        const tx = fromOther ? x : beat.x2 ?? x + 1;
        const ty = fromOther ? y : beat.y2 ?? y;
        const facing = beat.fx === "speech" ? Math.atan2(ty - oy, tx - ox) : Math.PI / 2;
        ctx.strokeStyle = beat.color ?? GOLD;
        ctx.globalAlpha = (1 - local) * 0.8 * Math.min(1, (1.2 - p) * 3);
        ctx.lineWidth = 4;
        ctx.beginPath();
        const radius = 20 + local * r;
        const half = beat.fx === "song" ? 1.1 : 0.7;
        ctx.arc(ox, oy, radius, facing - half, facing + half);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "trident": {
      // Poseidon's trident rising out of the water, ghostly and lit from within.
      const rise = ease("out", Math.min(1, p));
      const alpha = Math.min(0.6, rise * 0.6) * (p > 1 ? Math.max(0, 1 - (p - 1) * 0.9) : 1);
      if (alpha <= 0) break;
      const height = r * 1.7;
      const base = y + r * 0.2;
      const top = base - rise * height;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = "rgba(170, 225, 240, 0.9)";
      ctx.shadowBlur = 24;
      ctx.strokeStyle = "rgba(200, 236, 246, 0.95)";
      ctx.lineCap = "round";
      ctx.lineWidth = r * 0.045;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x, top + r * 0.32);
      ctx.stroke();
      ctx.lineWidth = r * 0.035;
      ctx.beginPath();
      // crossbar curving up into the outer prongs
      ctx.moveTo(x - r * 0.26, top);
      ctx.quadraticCurveTo(x - r * 0.26, top + r * 0.32, x, top + r * 0.32);
      ctx.quadraticCurveTo(x + r * 0.26, top + r * 0.32, x + r * 0.26, top);
      ctx.moveTo(x, top + r * 0.32);
      ctx.lineTo(x, top - r * 0.08);
      ctx.stroke();
      ctx.fillStyle = "rgba(220, 244, 250, 0.95)";
      for (const [px, py] of [
        [x - r * 0.26, top],
        [x, top - r * 0.08],
        [x + r * 0.26, top],
      ]) {
        ctx.beginPath();
        ctx.moveTo(px - r * 0.05, py + r * 0.02);
        ctx.lineTo(px, py - r * 0.16);
        ctx.lineTo(px + r * 0.05, py + r * 0.02);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Water pours off it where it breaks the surface.
      glow(ctx, x, base, r * 0.6, "rgba(190, 230, 240, 0.7)", alpha * 0.6);
      break;
    }
    case "mist": {
      const fade = p < 0.4 ? p / 0.4 : p <= 1 ? 1 : Math.max(0.2, 1 - (p - 1) * 1.5);
      for (let index = 0; index < (beat.n ?? 2) + 1; index += 1) {
        const mx = ((clock * 40 + index * 560) % (ART_WIDTH + 800)) - 400;
        glow(ctx, mx, 520 + index * 80, 520, "rgba(206, 218, 222, 0.5)", 0.4 * fade);
      }
      break;
    }
    case "rope": {
      // A glint running around the painted ropes: thin front arcs only.
      const fade = p < 0.3 ? p / 0.3 : p <= 1 ? 1 : Math.max(0, 1 - (p - 1) * 1.2);
      if (fade <= 0) break;
      ctx.lineWidth = 2.4;
      for (let index = 0; index < 3; index += 1) {
        const local = Math.min(1, Math.max(0, p * 1.6 - index * 0.25));
        if (local <= 0) continue;
        ctx.strokeStyle = `rgba(240, 200, 130, ${0.7 * fade})`;
        ctx.beginPath();
        ctx.ellipse(x, y + index * r * 0.55, r * 0.9, r * 0.24, 0, 0.1, 0.1 + Math.PI * local);
        ctx.stroke();
      }
      break;
    }
    case "net": {
      // A fishing net settling over its target: sagging cords, fading in.
      const drop = ease("out", Math.min(1, p));
      const alpha = 0.55 * Math.min(1, p * 2) * (p > 1 ? Math.max(0.3, 1 - (p - 1)) : 1);
      const top = y - r * 1.4 + drop * r * 0.6;
      ctx.strokeStyle = `rgba(232, 214, 168, ${alpha})`;
      ctx.lineWidth = 1.6;
      for (let index = 0; index <= 6; index += 1) {
        const k = index / 6;
        const rowY = top + k * r * 1.4;
        const half = r * (0.55 + k * 0.45);
        ctx.beginPath();
        ctx.moveTo(x - half, rowY);
        ctx.quadraticCurveTo(x, rowY + r * 0.16, x + half, rowY);
        ctx.stroke();
      }
      for (let index = -4; index <= 4; index += 1) {
        ctx.beginPath();
        ctx.moveTo(x + index * r * 0.14, top);
        ctx.quadraticCurveTo(x + index * r * 0.2, top + r * 0.8, x + index * r * 0.25, top + r * 1.45);
        ctx.stroke();
      }
      break;
    }
    case "beam": {
      // Light falling on the figure from above: soft, layered shafts.
      const fade = p < 0.3 ? p / 0.3 : p <= 1 ? 1 : Math.max(0.3, 1 - (p - 1));
      const bottom = y + r * 0.8;
      for (let layer = 0; layer < 6; layer += 1) {
        const k = 1 - layer / 6;
        const gradient = ctx.createLinearGradient(x, 0, x, bottom);
        gradient.addColorStop(0, "rgba(255, 240, 200, 0)");
        gradient.addColorStop(0.6, `rgba(255, 236, 190, ${0.05 * fade})`);
        gradient.addColorStop(1, "rgba(255, 236, 190, 0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.3 * k, 0);
        ctx.lineTo(x + r * 0.3 * k, 0);
        ctx.lineTo(x + r * k, bottom);
        ctx.lineTo(x - r * k, bottom);
        ctx.fill();
      }
      break;
    }
    case "boulder": {
      if (p > 1) break;
      const q = ease("in", p);
      const bx = x + ((beat.x2 ?? x) - x) * q;
      const by = y + ((beat.y2 ?? y) - y) * q - Math.sin(q * Math.PI) * 140;
      const random = seeded(Math.round(x + y));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(q * 4);
      ctx.beginPath();
      for (let index = 0; index < 9; index += 1) {
        const angle = (index / 9) * Math.PI * 2;
        const radius = r * (0.75 + random() * 0.35);
        if (index === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.85);
        else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.85);
      }
      ctx.closePath();
      ctx.strokeStyle = "rgba(222, 168, 98, 0.8)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#0b0e10";
      ctx.fill();
      ctx.restore();
      // a trail of grit behind it
      for (let index = 1; index <= 6; index += 1) {
        const back = Math.max(0, q - index * 0.03);
        const gx = x + ((beat.x2 ?? x) - x) * back;
        const gy = y + ((beat.y2 ?? y) - y) * back - Math.sin(back * Math.PI) * 140;
        ctx.fillStyle = `rgba(20, 24, 26, ${0.6 - index * 0.08})`;
        ctx.beginPath();
        ctx.arc(gx + (random() - 0.5) * 30, gy + (random() - 0.5) * 30, 5 + random() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "rain": {
      const fade = p < 0.2 ? p / 0.2 : p <= 1 ? 1 : Math.max(0.5, 1 - (p - 1));
      const random = seeded(29);
      ctx.strokeStyle = `rgba(200, 218, 226, ${0.28 * fade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let index = 0; index < 120; index += 1) {
        const startX = random() * (ART_WIDTH + 200);
        const startY = random() * ART_HEIGHT;
        const speed = 0.7 + random() * 0.6;
        const rx = ((startX + clock * 140) % (ART_WIDTH + 200)) - 100;
        const ry = (startY + clock * 1100 * speed) % ART_HEIGHT;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 40);
      }
      ctx.stroke();
      break;
    }
    case "sand": {
      if ((beat.n ?? 1) > 1) {
        // Dust kicked up along the ground.
        particles(ctx, { ...beat, y: beat.y ?? 0 }, t, "splash");
        break;
      }
      // A thin stream of falling grains: the hourglass.
      ctx.fillStyle = "rgba(240, 210, 150, 0.9)";
      for (let index = 0; index < 18; index += 1) {
        const life = (clock * 1.4 + index / 18) % 1;
        ctx.globalAlpha = 0.8 * (1 - life * 0.5);
        ctx.fillRect(x - 1.5 + Math.sin(index * 7) * 1.5, y - r + life * r * 2, 3, 3);
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
}

// Beats that only change actors or the whole frame.
const SCREEN_FX = new Set(["flash", "tint", "shake", "swell", "move", "fade", "pose", "fall"]);
// Light that sits behind figures.
const UNDER_FX = new Set(["glow", "beam", "trident", "stars", "dimStars"]);

export type RenderOptions = {
  /** Canvas size in device pixels. */
  width: number;
  height: number;
  /** The scene's painting, graded like the page's own <img>. */
  image: CanvasImageSource | null;
  /** Slow camera push-in (off for reduced motion). */
  move: boolean;
};

export function renderCutscene(ctx: Ctx, cutscene: Cutscene, t: number, clock: number, options: RenderOptions) {
  const scene: Scene = { cutscene, t, clock };
  const camera = cameraAt(cutscene, t, options.width, options.height, options.move);
  let shake = 0;
  for (const beat of cutscene.beats) {
    if (beat.fx === "shake" && t >= beat.t && t <= beat.t + beat.dur) shake = Math.max(shake, (beat.amp ?? 8) * (1 - progress(beat, t)));
  }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Until the painting is ready, the page's own <img> shows through.
  if (options.image) {
    ctx.fillStyle = "#05080a";
    ctx.fillRect(0, 0, options.width, options.height);
  } else {
    ctx.clearRect(0, 0, options.width, options.height);
  }
  const jitterX = shake ? Math.sin(t * 90) * shake : 0;
  const jitterY = shake ? Math.cos(t * 70) * shake * 0.6 : 0;
  ctx.setTransform(camera.scale, 0, 0, camera.scale, (jitterX - camera.x) * camera.scale, (jitterY - camera.y) * camera.scale);
  // The painting arrives already graded like the page's <img> (see grade.ts).
  if (options.image) ctx.drawImage(options.image, 0, 0, ART_WIDTH, ART_HEIGHT);
  drawLiving(ctx, scene);
  for (const beat of cutscene.beats) if (UNDER_FX.has(beat.fx)) drawEffect(ctx, beat, scene);
  for (const actor of actorsAt(cutscene, t)) if (actor.alpha > 0.01) drawActor(ctx, actor, scene);
  for (const beat of cutscene.beats) {
    if (!UNDER_FX.has(beat.fx) && !SCREEN_FX.has(beat.fx)) drawEffect(ctx, beat, scene);
  }
  ctx.restore();

  // Screen-space mood: tints hold once they arrive, flashes are brief.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const beat of cutscene.beats) {
    if (beat.fx === "tint" && t >= beat.t) {
      ctx.globalAlpha = (beat.to ?? 0.2) * ease("inout", Math.min(1, progress(beat, t) * 1.5));
      ctx.fillStyle = beat.color ?? "#000";
      ctx.fillRect(0, 0, options.width, options.height);
    }
    if (beat.fx === "flash" && t >= beat.t && t <= beat.t + beat.dur) {
      ctx.globalAlpha = 0.45 * (1 - progress(beat, t));
      ctx.fillStyle = beat.color ?? "#fff";
      ctx.fillRect(0, 0, options.width, options.height);
    }
  }
  ctx.globalAlpha = 1;
  const reach = Math.max(options.width, options.height);
  const vignette = ctx.createRadialGradient(options.width / 2, options.height / 2, reach * 0.3, options.width / 2, options.height / 2, reach * 0.72);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, options.width, options.height);
  ctx.restore();
}
