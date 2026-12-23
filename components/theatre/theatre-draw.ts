// Paints a cutscene on the scene's own painting. The painting is cropped
// exactly like the page's <img> (object-fit: cover + the scene's focal
// point), then the camera drifts slowly toward the action. Living details
// (waves, fire, moonlight, ghosts, the whirlpool) and every effect are drawn
// in the painting's pixel space; added figures use the painting's own look —
// near-black silhouettes with a thin bronze rim, at the painted scale.

import { glow, INK, inkGrain, PAPER, seeded, type Ctx } from "../paper-draw.ts";
import { drawBat, drawBird, drawCow, drawDog, drawOwl, drawPerson, drawSeal, drawSheep, type FigureStyle } from "./silhouettes.ts";
import { ART_HEIGHT, ART_WIDTH, coverCrop, type Life } from "./art-maps.ts";
import { type ActorFrame, actorsAt, type Beat, type Cutscene, ease } from "./theatre-core.ts";

const GOLD = "#e8bf7a";
const SILHOUETTE = "#05080a";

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
// The painting's own silhouette life: birds, flocks, seals, the old dog.

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** The painting's rim colour at a different strength. */
function rimAt(rim: string, alpha: number) {
  return rim.replace(/[\d.]+\)$/, `${alpha})`);
}

function drawLife(ctx: Ctx, item: Life, clock: number, paintingRim: string) {
  // distant life sits back in the painting: a quieter rim than the actors
  const rim = rimAt(paintingRim, item.kind === "gull" || item.kind === "bat" ? 0.55 : 0.32);
  const period = item.period ?? 12;
  const phase = item.phase ?? 0;
  const fill = SILHOUETTE;
  switch (item.kind) {
    case "gull":
    case "crow":
    case "dove": {
      let x: number;
      let y: number;
      let dir: 1 | -1;
      let alpha = 1;
      if (item.y2 === undefined) {
        // circling a tree or a tower
        const angle = (clock / period + phase) * Math.PI * 2;
        const radius = item.x2 ?? 120;
        x = item.x + Math.cos(angle) * radius;
        y = item.y + Math.sin(angle) * radius * 0.35;
        dir = Math.sin(angle) > 0 ? -1 : 1;
      } else {
        const k = (clock / period + phase) % 1;
        x = lerp(item.x, item.x2 ?? item.x, k);
        y = lerp(item.y, item.y2, k) + Math.sin(clock * 1.3 + phase * 6) * item.size * 0.25;
        dir = (item.x2 ?? item.x) >= item.x ? 1 : -1;
        alpha = Math.min(1, k / 0.08, (1 - k) / 0.08);
      }
      // gulls glide between bursts of wingbeats; crows and doves keep flapping
      const beat = (clock + phase * 10) % 3;
      const flap = item.kind === "gull" && beat > 1.5 ? 0.3 : clock * (item.kind === "dove" ? 11 : 8) + phase * 5;
      ctx.save();
      ctx.globalAlpha *= alpha;
      // doves are white against the dark tree; gulls and crows are silhouettes
      if (item.kind === "dove") {
        glow(ctx, x, y, item.size * 1.4, "rgba(240, 232, 210, 0.6)", 0.25);
        drawBird(ctx, x, y, item.size, flap, dir, "#ddd6c4", "rgba(40, 36, 30, 0.6)");
      } else {
        drawBird(ctx, x, y, item.size, flap, dir, fill, rim);
      }
      ctx.restore();
      break;
    }
    case "bat": {
      const angle = (clock / period + phase) * Math.PI * 2;
      const radius = item.x2 ?? 150;
      const x = item.x + Math.cos(angle) * radius + Math.sin(angle * 3) * radius * 0.15;
      const y = item.y + Math.sin(angle) * radius * 0.5 + Math.cos(angle * 5) * radius * 0.08;
      drawBat(ctx, x, y, item.size, clock * 16 + phase * 4, fill, rim);
      break;
    }
    case "sheep":
    case "cow": {
      // pace slowly between two spots, pausing at each end
      const cycle = (clock / period + phase) * Math.PI * 2;
      const u = 0.5 - 0.5 * Math.cos(cycle);
      const moving = Math.abs(Math.sin(cycle)) > 0.25;
      const dir: 1 | -1 = Math.sin(cycle) >= 0 ? 1 : -1;
      const x = lerp(item.x, item.x2 ?? item.x, u);
      const step = moving ? clock * 5 : 0;
      if (item.kind === "sheep") drawSheep(ctx, x, item.y, item.size, dir, step, fill, rim);
      else drawCow(ctx, x, item.y, item.size, dir, step, fill, rim);
      break;
    }
    case "seal": {
      const rise = Math.min(1, Math.max(0, Math.sin((clock / period + phase) * Math.PI * 2) * 1.8 - 0.3));
      drawSeal(ctx, item.x, item.y, item.size, rise, clock + phase * 3, fill, rim);
      break;
    }
    case "dog":
      drawDog(ctx, item.x, item.y, item.size, item.dir ?? 1, clock + phase * 10, fill, rim);
      break;
    case "owl":
      drawOwl(ctx, item.x, item.y, item.size, clock + phase * 10, fill, rim);
      break;
    case "rock": {
      // the giants keep hurling stones from the cliff
      const k = (clock / period + phase) % 1;
      const x2 = item.x2 ?? item.x;
      const y2 = item.y2 ?? item.y + 300;
      if (k < 0.4) {
        const q = k / 0.4;
        const x = lerp(item.x, x2, q);
        const y = lerp(item.y, y2, q * q);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(q * 5);
        ctx.fillStyle = fill;
        ctx.strokeStyle = rim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-item.size, -item.size * 0.3);
        ctx.lineTo(-item.size * 0.3, -item.size * 0.9);
        ctx.lineTo(item.size * 0.8, -item.size * 0.5);
        ctx.lineTo(item.size, item.size * 0.4);
        ctx.lineTo(item.size * 0.1, item.size * 0.9);
        ctx.lineTo(-item.size * 0.8, item.size * 0.5);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.restore();
      } else if (k < 0.75) {
        const q = (k - 0.4) / 0.35;
        ctx.save();
        ctx.strokeStyle = `rgba(225, 238, 240, ${0.6 * (1 - q)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x2, y2, item.size * (1 + q * 4), item.size * (0.3 + q), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(230, 240, 242, ${0.7 * (1 - q)})`;
        for (let drop = 0; drop < 6; drop += 1) {
          const angle = -Math.PI / 2 + (drop - 2.5) * 0.35;
          const reach = item.size * 3 * q;
          ctx.fillRect(x2 + Math.cos(angle) * reach, y2 + Math.sin(angle) * reach + q * q * item.size * 3, 3, 3);
        }
        ctx.restore();
      }
      break;
    }
    case "petal": {
      for (let index = 0; index < 4; index += 1) {
        const life = (clock / period + phase + index / 4) % 1;
        const x = item.x + Math.sin(life * 4 + index * 1.7) * 24 + index * 8 - 12;
        const y = item.y - life * 170;
        const alpha = Math.sin(life * Math.PI) * 0.9;
        glow(ctx, x, y, item.size * 2.4, "rgba(255, 226, 160, 0.8)", alpha * 0.5);
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.translate(x, y);
        ctx.rotate(life * 6 + index);
        ctx.fillStyle = "#f6dca0";
        ctx.beginPath();
        ctx.ellipse(0, 0, item.size * 0.35, item.size * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }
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

  // Light catches the painted water in short engraved strokes that drift with
  // the swell, never as a line across the whole picture.
  for (const [x0, y0, x1, y1] of map.sea) {
    const rows = Math.max(3, Math.round((y1 - y0) / 46));
    for (let row = 0; row < rows; row += 1) {
      const y = y0 + 20 + row * ((y1 - y0 - 20) / rows);
      const depth = row / rows;
      ctx.strokeStyle = `rgba(205, 225, 228, ${0.09 + depth * 0.08})`;
      ctx.lineWidth = 1.3 + depth * 1.4;
      ctx.lineCap = "round";
      const stretch = 0.6 + depth;
      ctx.setLineDash([34 * stretch, 96 * stretch, 12 * stretch, 150 * stretch, 22 * stretch, 118 * stretch]);
      ctx.lineDashOffset = row * 173 + clock * (row % 2 === 0 ? 9 : -7) * (1 + depth);
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 22) {
        const wave = Math.sin(x * 0.018 + clock * (1 + depth * 0.8) + row * 1.7) * (4 + depth * 9) * amp;
        if (x === x0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineCap = "butt";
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

  for (const item of map.life ?? []) drawLife(ctx, item, clock, map.rim);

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
  ctx.font = `${Math.round(r * 1.12)}px "Odysseus Text", "Noto Serif TC", "Songti TC", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + r * 0.05);
}

const STYLE: Partial<Record<ActorFrame["kind"], FigureStyle>> = {
  crew: "warrior",
  sailor: "sailor",
  woman: "woman",
  siren: "woman",
  elder: "elder",
  giant: "giant",
  soul: "warrior",
};

let scratch: HTMLCanvasElement | null = null;

/** One of the dead: drawn solid on the side, then laid down see-through in one
 *  piece, so no limb shows through the body. */
function drawShade(ctx: Ctx, x: number, ground: number, height: number, dir: 1 | -1, style: FigureStyle, time: number, alpha: number) {
  const at = ctx.getTransform();
  const box = { x: x - height * 0.7, y: ground - height * 1.35, width: height * 1.4, height: height * 1.42 };
  scratch ??= document.createElement("canvas");
  scratch.width = Math.max(1, Math.ceil(box.width * at.a));
  scratch.height = Math.max(1, Math.ceil(box.height * at.d));
  const pen = scratch.getContext("2d");
  if (!pen) return;
  pen.setTransform(at.a, 0, 0, at.d, -box.x * at.a, -box.y * at.d);
  drawPerson(pen, { x, ground, height, dir, style, pose: "stand", time, prop: "none", fill: "#9fc3cd", rim: "#eaf5f7" });
  // they thin out toward the feet
  pen.globalCompositeOperation = "destination-in";
  const fade = pen.createLinearGradient(0, ground - height, 0, ground);
  fade.addColorStop(0, "#000");
  fade.addColorStop(0.55, "rgba(0, 0, 0, 0.75)");
  fade.addColorStop(1, "rgba(0, 0, 0, 0)");
  pen.fillStyle = fade;
  pen.fillRect(box.x, box.y, box.width, box.height);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(scratch, box.x, box.y, box.width, box.height);
  ctx.restore();
}

/** A steady per-actor offset so a group doesn't move in lockstep. */
function phaseOf(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return (hash / 997) * 6;
}

function drawActor(ctx: Ctx, actor: ActorFrame, scene: Scene) {
  const scale = actor.scale ?? 1;
  const dir: 1 | -1 = actor.flip ? -1 : 1;
  const time = scene.clock + phaseOf(actor.id);
  const rim = scene.cutscene.map.rim;
  ctx.save();
  ctx.globalAlpha = actor.alpha;
  if (actor.kind === "ship") {
    drawShip(ctx, actor, scene.clock);
    ctx.restore();
    return;
  }
  const size = 84 * scale;
  if (actor.kind === "sheep" || actor.kind === "cow") {
    const walking = actor.pose === "walk";
    const step = walking ? time * 6 : 0;
    if (actor.kind === "sheep") drawSheep(ctx, actor.x, actor.y, size, dir, step, SILHOUETTE, rim);
    else drawCow(ctx, actor.x, actor.y, size, dir, step, SILHOUETTE, rim);
    ctx.restore();
    return;
  }
  if (actor.kind === "bird") {
    drawBird(ctx, actor.x, actor.y, size, time * 7, dir, SILHOUETTE, rim);
    ctx.restore();
    return;
  }
  const fall = actor.pose === "fallen" ? 1 : actor.fall;
  if (fall > 0) {
    ctx.translate(actor.x, actor.y);
    ctx.rotate(-dir * fall * 1.45);
    ctx.translate(-actor.x, -actor.y);
  }
  const pose = actor.pose === "fallen" ? "stand" : actor.pose;
  const style = STYLE[actor.kind] ?? "sailor";
  // Figures are as tall as the painting's own people at that spot.
  const height = size * (style === "giant" ? 1.25 : 1);
  const wind = scene.cutscene.beats.some((beat) => beat.fx === "wind" && scene.t >= beat.t && scene.t <= beat.t + beat.dur) ? -dir : 0;
  if (actor.kind === "soul") {
    glow(ctx, actor.x, actor.y - height * 0.5, height * 0.8, "rgba(190, 226, 236, 0.7)", 0.3 * actor.alpha);
    drawShade(ctx, actor.x, actor.y, height, dir, style, time, 0.62);
  } else {
    // a soft contact shadow so the figure stands on the painted ground
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(actor.x, actor.y, height * 0.17, height * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    drawPerson(ctx, { x: actor.x, ground: actor.y, height, dir, style, pose, time, fill: inkGrain(ctx), rim, target: actor.target, wind });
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
      const fade = p < 0.3 ? p / 0.3 : p <= 1 ? 1 : Math.max(beat.to ?? 0.45, 1 - (p - 1) * 0.8);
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
      shade.addColorStop(0, `rgba(3, 6, 8, ${0.3 * ease("out", Math.min(1, p))})`);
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
        const alpha = Math.min(1, local * 4) * Math.max(0, 0.6 - local * 0.37);
        if (alpha <= 0.01) continue;
        drawShade(ctx, gx, gy + 60, 96, index % 2 === 0 ? 1 : -1, index % 3 === 1 ? "woman" : "sailor", clock + index, alpha);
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
      // a fishing net settling: a sagging bag of diamond mesh, fading in
      const drop = ease("out", Math.min(1, p));
      const alpha = 0.6 * Math.min(1, p * 2) * (p > 1 ? Math.max(0.35, 1 - (p - 1)) : 1);
      const top = y - r * 1.2 + drop * r * 0.5;
      const bottom = top + r * 1.3;
      const bag = new Path2D();
      bag.moveTo(x - r * 0.75, top);
      bag.quadraticCurveTo(x, top + r * 0.12, x + r * 0.75, top);
      bag.quadraticCurveTo(x + r * 1.05, top + r * 0.8, x + r * 0.5, bottom);
      bag.quadraticCurveTo(x, bottom + r * 0.25, x - r * 0.5, bottom);
      bag.quadraticCurveTo(x - r * 1.05, top + r * 0.8, x - r * 0.75, top);
      ctx.save();
      ctx.clip(bag);
      ctx.strokeStyle = `rgba(232, 214, 168, ${alpha})`;
      ctx.lineWidth = 1.4;
      const step = r * 0.22;
      for (let k = -r * 2.4; k <= r * 2.4; k += step) {
        ctx.beginPath();
        ctx.moveTo(x + k - r * 1.3, top);
        ctx.quadraticCurveTo(x + k, top + r * 0.75, x + k + r * 1.3, bottom + r * 0.3);
        ctx.moveTo(x + k + r * 1.3, top);
        ctx.quadraticCurveTo(x + k, top + r * 0.75, x + k - r * 1.3, bottom + r * 0.3);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = `rgba(232, 214, 168, ${alpha})`;
      ctx.lineWidth = 2.4;
      ctx.stroke(bag);
      // floats along the rim
      ctx.fillStyle = `rgba(240, 220, 170, ${alpha})`;
      for (let index = 0; index <= 4; index += 1) {
        const k = index / 4;
        ctx.beginPath();
        ctx.arc(x - r * 0.75 + r * 1.5 * k, top + Math.sin(k * Math.PI) * r * 0.06, 3, 0, Math.PI * 2);
        ctx.fill();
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
  /** The scene's painting, or null to draw only what moves, on a clear canvas. */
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
  if (options.image) ctx.drawImage(options.image, 0, 0, ART_WIDTH, ART_HEIGHT);
  drawLiving(ctx, scene);
  for (const beat of cutscene.beats) if (UNDER_FX.has(beat.fx)) drawEffect(ctx, beat, scene);
  for (const actor of actorsAt(cutscene, t)) if (actor.alpha > 0.01) drawActor(ctx, actor, scene);
  for (const beat of cutscene.beats) {
    if (!UNDER_FX.has(beat.fx) && !SCREEN_FX.has(beat.fx)) drawEffect(ctx, beat, scene);
  }
  ctx.restore();

  // Screen-space mood: a tint swells with its moment, then mostly clears so the
  // last tableau is as rich as the painting. Flashes are brief.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const beat of cutscene.beats) {
    if (beat.fx === "tint" && t >= beat.t) {
      const since = (options.move ? clock : Number.POSITIVE_INFINITY) - beat.t - beat.dur;
      const settled = beat.hold ? 1 : 1 - 0.7 * ease("inout", Math.min(1, Math.max(0, since / 1.8)));
      ctx.globalAlpha = (beat.to ?? 0.2) * ease("inout", Math.min(1, progress(beat, t) * 1.5)) * settled;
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
  if (!options.image) {
    ctx.restore();
    return;
  }
  const reach = Math.max(options.width, options.height);
  const vignette = ctx.createRadialGradient(options.width / 2, options.height / 2, reach * 0.3, options.width / 2, options.height / 2, reach * 0.72);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.24)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, options.width, options.height);
  ctx.restore();
}
