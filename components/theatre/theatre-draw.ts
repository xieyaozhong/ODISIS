// Paints a paper-theatre cutscene at timeline time `t`. `clock` keeps the
// sea, fire and wind moving after the timeline has finished, so the final
// tableau stays alive while the player reads the result.

import {
  backdrop,
  BRONZE,
  type Ctx,
  FAR,
  figure,
  glow,
  INK,
  MID,
  PAPER,
  paperBand,
  seeded,
  SILHOUETTE,
  vignette,
} from "../paper-draw.ts";
import {
  type ActorFrame,
  actorsAt,
  type Beat,
  type Cutscene,
  ease,
  type Sky,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type Staging,
} from "./theatre-core.ts";

const W = STAGE_WIDTH;
const H = STAGE_HEIGHT;

type Scene = { cutscene: Cutscene; t: number; clock: number };

const SKIES: Record<Sky, [string, string]> = {
  night: ["#070d13", "#15222b"],
  storm: ["#06090c", "#17202a"],
  dawn: ["#1b1a26", "#7a4c36"],
  dusk: ["#120f14", "#5b3122"],
  fog: ["#0c1215", "#26323a"],
};

function progress(beat: Beat, t: number) {
  return beat.dur > 0 ? (t - beat.t) / beat.dur : 1;
}

function active(beat: Beat, t: number, tail = 0) {
  return t >= beat.t && t <= beat.t + beat.dur + tail;
}

/** Swell amplitude for the sea at time t (1 = normal). */
function swellAt(cutscene: Cutscene, t: number) {
  let amp = cutscene.staging.sky === "storm" ? 1.6 : 1;
  for (const beat of cutscene.beats) {
    if (beat.fx !== "swell" || t < beat.t) continue;
    const p = ease("inout", progress(beat, t));
    amp = amp + ((beat.amp ?? 1) - amp) * p;
  }
  return amp;
}

// ---------------------------------------------------------------------------
// Sky and settings.

function drawSky(ctx: Ctx, scene: Scene) {
  const { cutscene, t, clock } = scene;
  const sky = cutscene.staging.sky;
  const [top, bottom] = SKIES[sky];
  backdrop(ctx, W, H, top, bottom);
  if (sky === "night" || sky === "dusk" || sky === "fog") {
    const random = seeded(7);
    let dim = 1;
    for (const beat of cutscene.beats) {
      if (beat.fx === "dimStars" && t >= beat.t) dim = Math.min(dim, 1 - 0.8 * ease("out", progress(beat, t)));
    }
    ctx.fillStyle = PAPER;
    for (let index = 0; index < 60; index += 1) {
      const x = random() * W;
      const y = random() * 140;
      const twinkle = 0.35 + 0.35 * Math.sin(clock * 1.7 + index);
      ctx.globalAlpha = twinkle * dim * (sky === "fog" ? 0.3 : 0.8);
      ctx.fillRect(x, y, 1.2, 1.2);
    }
    ctx.globalAlpha = 1;
  }
  if (sky === "night") {
    glow(ctx, 520, 62, 80, "rgba(220, 230, 235, 0.35)", 1);
    ctx.fillStyle = "#e7e3d6";
    ctx.beginPath();
    ctx.arc(520, 62, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (sky === "dawn" || sky === "dusk") {
    const sunY = sky === "dawn" ? 160 : 150;
    glow(ctx, 470, sunY, 220, sky === "dawn" ? "rgba(255, 190, 120, 0.55)" : "rgba(230, 110, 60, 0.5)", 1);
    ctx.fillStyle = sky === "dawn" ? "#f6cf8f" : "#e58a52";
    ctx.beginPath();
    ctx.arc(470, sunY, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (sky === "storm") {
    ctx.fillStyle = "rgba(30, 38, 46, 0.9)";
    for (let index = 0; index < 5; index += 1) {
      const x = ((index * 170 + clock * 14) % (W + 260)) - 130;
      ctx.beginPath();
      ctx.ellipse(x, 40 + (index % 2) * 26, 150, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSea(ctx: Ctx, scene: Scene, horizon: number) {
  const amp = swellAt(scene.cutscene, scene.t);
  ctx.fillStyle = "#0b1a22";
  ctx.fillRect(0, horizon, W, H - horizon);
  const rows = 9;
  for (let row = 0; row < rows; row += 1) {
    const y = horizon + 6 + row * ((H - horizon) / rows);
    const depth = row / rows;
    ctx.strokeStyle = `rgba(170, 205, 215, ${0.06 + depth * 0.1})`;
    ctx.lineWidth = 1 + depth * 1.4;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 14) {
      const wave = Math.sin(x * 0.03 + scene.clock * (1.1 + depth) + row) * (2 + depth * 6) * amp;
      if (x === -10) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  if (amp > 1.6) {
    // a rising wall of water at the back
    const height = (amp - 1.6) * 42;
    paperBand(ctx, W, horizon - height, horizon + 30, 18 + amp * 4, 31, "rgba(12, 28, 36, 0.95)", scene.clock * 30);
  }
}

function drawSetting(ctx: Ctx, scene: Scene) {
  const { staging } = scene.cutscene;
  const g = staging.ground;
  switch (staging.setting) {
    case "sea":
      drawSea(ctx, scene, 172);
      break;
    case "fleet":
      paperBand(ctx, W, 150, 175, 10, 3, FAR);
      // beacon on the headland
      ctx.fillStyle = MID;
      ctx.beginPath();
      ctx.moveTo(500, 175);
      ctx.quadraticCurveTo(580, 110, 660, 120);
      ctx.lineTo(660, 175);
      ctx.fill();
      glow(ctx, 600, 112, 40, "rgba(240, 140, 70, 0.8)", 0.7 + 0.3 * Math.sin(scene.clock * 9));
      drawSea(ctx, scene, 172);
      break;
    case "cliffs":
      drawSea(ctx, scene, 176);
      ctx.fillStyle = MID;
      ctx.beginPath();
      ctx.moveTo(450, H);
      ctx.lineTo(470, 160);
      ctx.lineTo(500, 140);
      ctx.lineTo(660, 130);
      ctx.lineTo(660, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = MID;
      ctx.beginPath();
      ctx.moveTo(-10, H);
      ctx.lineTo(-10, 150);
      ctx.lineTo(70, 160);
      ctx.lineTo(110, H);
      ctx.fill();
      break;
    case "strait":
      drawSea(ctx, scene, 150);
      for (const side of [-1, 1] as const) {
        ctx.fillStyle = MID;
        ctx.beginPath();
        const edge = side < 0 ? 70 : 570;
        const outer = side < 0 ? -10 : W + 10;
        ctx.moveTo(outer, 0);
        for (let y = 0; y <= H; y += 25) ctx.lineTo(edge - side * (Math.sin(y * 0.07) * 14 + 10), y);
        ctx.lineTo(outer, H);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case "sirens":
      drawSea(ctx, scene, 172);
      break;
    case "shore":
      drawSea(ctx, scene, 178);
      paperBand(ctx, W, 168, 186, 8, 5, FAR);
      paperBand(ctx, W, g - 8, H, 6, 11, "#16130f");
      tree(ctx, 70, g - 4, 1.1, scene.clock);
      tree(ctx, 300, g - 6, 0.8, scene.clock + 2);
      ctx.fillStyle = "rgba(238, 232, 219, 0.55)";
      for (const [x, y] of [[260, g + 10], [300, g + 16], [330, g + 8], [420, g + 14], [460, g + 9]]) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "cave":
      backdrop(ctx, W, H, "#0d0b0a", "#1a130e");
      glow(ctx, 90, g - 40, 220, "rgba(210, 110, 55, 0.55)", 0.75 + 0.2 * Math.sin(scene.clock * 7));
      paperBand(ctx, W, 52, 0, 22, 4, MID);
      ctx.fillStyle = SILHOUETTE;
      ctx.fillRect(0, g, W, H - g);
      // boulder door glimmer at the right
      glow(ctx, 610, g - 70, 120, "rgba(120, 150, 170, 0.4)", 1);
      break;
    case "deck":
      drawSea(ctx, scene, 150);
      ctx.fillStyle = "#120e0b";
      ctx.fillRect(0, g, W, H - g);
      ctx.strokeStyle = "rgba(225, 182, 117, 0.16)";
      for (let x = 0; x < W; x += 46) {
        ctx.beginPath();
        ctx.moveTo(x, g);
        ctx.lineTo(x - 30, H);
        ctx.stroke();
      }
      ctx.fillStyle = INK;
      ctx.fillRect(316, 0, 9, g);
      ctx.fillRect(0, g - 22, W, 5);
      ctx.strokeStyle = "rgba(10, 12, 14, 0.9)";
      ctx.lineWidth = 1.2;
      for (const [x1, x2] of [[320, 40], [320, 600], [320, 130], [320, 520]]) {
        ctx.beginPath();
        ctx.moveTo(x1, 10);
        ctx.lineTo(x2, g - 20);
        ctx.stroke();
      }
      break;
    case "egypt":
      drawSea(ctx, scene, 186);
      paperBand(ctx, W, g - 14, H, 10, 8, "#2a1d12");
      paperBand(ctx, W, g + 4, H, 6, 9, "#1b140d");
      palm(ctx, 90, g - 6, 1);
      palm(ctx, 500, g - 8, 0.8);
      break;
    case "witch":
      paperBand(ctx, W, 150, H, 28, 12, "#0f1612");
      paperBand(ctx, W, 186, H, 20, 13, "#0b100d");
      ctx.fillStyle = SILHOUETTE;
      ctx.fillRect(0, g, W, H - g);
      break;
    case "underworld": {
      backdrop(ctx, W, H, "#0a0f12", "#1a252b");
      ctx.fillStyle = "#05090b";
      ctx.fillRect(0, 196, W, 26);
      ctx.strokeStyle = "rgba(160, 190, 200, 0.08)";
      for (let index = 0; index < 4; index += 1) {
        const y = 200 + index * 6;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 16) {
          const wave = Math.sin(x * 0.02 + scene.clock * 0.6 + index) * 2;
          if (x === 0) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      }
      paperBand(ctx, W, g - 4, H, 6, 14, "#141b1e");
      deadTree(ctx, 90, g, 1);
      deadTree(ctx, 600, g - 4, 0.8);
      break;
    }
    case "meadow":
      paperBand(ctx, W, 176, H, 16, 15, "#3a2a1c");
      paperBand(ctx, W, g - 10, H, 8, 16, "#1c160f");
      break;
    case "calypso":
      drawSea(ctx, scene, 180);
      ctx.fillStyle = "#101712";
      ctx.beginPath();
      ctx.moveTo(380, g);
      ctx.quadraticCurveTo(470, 90, 660, 110);
      ctx.lineTo(660, g);
      ctx.fill();
      ctx.fillStyle = "#050807";
      ctx.beginPath();
      ctx.ellipse(560, g - 20, 40, 52, 0, Math.PI, 0);
      ctx.fill();
      paperBand(ctx, W, g - 4, H, 6, 17, "#1b1913");
      break;
    case "firecircle":
    case "hall":
    case "council":
    case "gate": {
      const warm = staging.setting === "gate" ? "#2a1a12" : "#1c1510";
      backdrop(ctx, W, H, "#0f0c0b", warm);
      if (staging.setting === "gate") {
        paperBand(ctx, W, 150, H, 14, 19, "#1a1412");
      } else {
        for (let x = 40; x < W; x += 140) {
          ctx.fillStyle = FAR;
          ctx.fillRect(x, 20, 24, g - 20);
          ctx.fillRect(x - 7, 14, 38, 10);
          glow(ctx, x + 70, 90, 90, "rgba(214, 120, 60, 0.4)", 0.7 + 0.25 * Math.sin(scene.clock * 8 + x));
        }
        if (staging.setting === "council") {
          ctx.strokeStyle = "rgba(225, 182, 117, 0.3)";
          ctx.beginPath();
          ctx.arc(320, 70, 52, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = SILHOUETTE;
      ctx.fillRect(0, g, W, H - g);
      break;
    }
    case "altars":
      drawSea(ctx, scene, 176);
      paperBand(ctx, W, g - 12, H, 8, 21, "#3a1a12");
      paperBand(ctx, W, g + 6, H, 6, 22, "#1d0f0b");
      break;
    case "ithaca":
      paperBand(ctx, W, 150, H, 24, 23, "#1d1c1a");
      paperBand(ctx, W, 190, H, 14, 24, "#151412");
      tree(ctx, 600, g - 6, 1.1, scene.clock);
      tree(ctx, 110, 196, 0.7, scene.clock + 1);
      ctx.fillStyle = SILHOUETTE;
      ctx.fillRect(0, g, W, H - g);
      break;
  }
}

function tree(ctx: Ctx, x: number, ground: number, scale: number, clock: number) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(scale, scale);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(-8, -40, 2, -70);
  ctx.lineTo(6, -70);
  ctx.quadraticCurveTo(2, -40, 5, 0);
  ctx.fill();
  const sway = Math.sin(clock * 0.8) * 2;
  for (const [dx, dy, r] of [[-18, -78, 22], [12, -88, 26], [28, -70, 18], [-4, -100, 20]]) {
    ctx.beginPath();
    ctx.ellipse(dx + sway, dy, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function palm(ctx: Ctx, x: number, ground: number, scale: number) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(10, -50, 4, -96);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (const angle of [-2.6, -2.1, -1.4, -0.9, -0.4]) {
    ctx.beginPath();
    ctx.moveTo(4, -96);
    ctx.quadraticCurveTo(4 + Math.cos(angle) * 30, -96 + Math.sin(angle) * 30 - 10, 4 + Math.cos(angle) * 46, -86 + Math.sin(angle) * 20);
    ctx.stroke();
  }
  ctx.restore();
}

function deadTree(ctx: Ctx, x: number, ground: number, scale: number) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  for (const [w, x2, y2, x3, y3] of [[6, 0, -60, -20, -96], [4, 0, -50, 24, -86], [3, 4, -74, 30, -110]]) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(x2, y2, x3, y3);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Cast.

function drawShip(ctx: Ctx, actor: ActorFrame, clock: number) {
  const scale = actor.scale ?? 1;
  const bob = Math.sin(clock * 1.3 + actor.x * 0.01) * 2.4;
  ctx.save();
  ctx.translate(actor.x, actor.y + bob);
  ctx.rotate(Math.sin(clock * 1.1 + actor.x) * 0.025);
  ctx.scale(scale * (actor.flip ? -1 : 1), scale);
  // oars
  ctx.strokeStyle = "rgba(10, 12, 14, 0.9)";
  ctx.lineWidth = 2;
  for (let index = 0; index < 6; index += 1) {
    const sweep = Math.sin(clock * 3 + index * 0.4) * 6;
    ctx.beginPath();
    ctx.moveTo(-48 + index * 18, -6);
    ctx.lineTo(-58 + index * 18 + sweep, 16);
    ctx.stroke();
  }
  // hull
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
  ctx.strokeStyle = "rgba(225, 182, 117, 0.6)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-64, -14);
  ctx.lineTo(70, -14);
  ctx.stroke();
  // mast and sail
  ctx.fillStyle = INK;
  ctx.fillRect(-2, -96, 4, 84);
  const billow = Math.sin(clock * 0.9) * 3;
  ctx.fillStyle = "rgba(196, 180, 150, 0.82)";
  ctx.beginPath();
  ctx.moveTo(-34, -88);
  ctx.quadraticCurveTo(-30 + billow, -60, -34, -34);
  ctx.lineTo(34, -34);
  ctx.quadraticCurveTo(38 + billow, -60, 34, -88);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(80, 50, 30, 0.6)";
  ctx.beginPath();
  ctx.arc(0, -61, 9, 0, Math.PI * 2);
  ctx.stroke();
  // crew heads
  ctx.fillStyle = INK;
  for (const x of [-46, -22, 22, 46]) {
    ctx.beginPath();
    ctx.arc(x, -20, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (actor.pose === "bound") {
    figure(ctx, 0, -14, 0.42, 1, INK, 0, { crest: true, pose: "bound" });
    ctx.strokeStyle = "rgba(225, 182, 117, 0.8)";
    ctx.lineWidth = 1.2;
    for (const y of [-34, -26, -20]) {
      ctx.beginPath();
      ctx.moveTo(-5, y);
      ctx.lineTo(5, y + 2);
      ctx.stroke();
    }
  }
  if (actor.tone) {
    for (const [x, y] of [[-6, -100], [6, -100], [-34, -90], [34, -90]]) glow(ctx, x, y, 14, actor.tone, 0.9);
  }
  ctx.restore();
}

function drawAnimal(ctx: Ctx, actor: ActorFrame, clock: number) {
  const scale = actor.scale ?? 1;
  const step = Math.sin(clock * 6 + actor.x * 0.1) * 2;
  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(scale * (actor.flip ? -1 : 1), scale);
  ctx.fillStyle = INK;
  switch (actor.kind) {
    case "sheep":
      ctx.fillStyle = "#1d1a16";
      for (let index = 0; index < 5; index += 1) {
        ctx.beginPath();
        ctx.arc(-16 + index * 8, -18 + (index % 2) * 3, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(20, -20, 6, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      for (const x of [-12, -4, 6, 14]) ctx.fillRect(x + step * (x > 0 ? 1 : -1), -10, 2.5, 10);
      break;
    case "pig":
      ctx.beginPath();
      ctx.ellipse(0, -12, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(18, -14, 6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const x of [-10, -2, 6, 12]) ctx.fillRect(x, -4, 2.5, 4);
      break;
    case "seal":
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.quadraticCurveTo(-10, -18, 14, -16);
      ctx.quadraticCurveTo(26, -16, 24, -6);
      ctx.quadraticCurveTo(10, 2, -24, 0);
      ctx.fill();
      break;
    case "cattle":
      ctx.beginPath();
      ctx.ellipse(0, -22, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(24, -26, 8, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      for (const x of [-14, -6, 8, 16]) ctx.fillRect(x + step * 0.5, -12, 3, 12);
      ctx.strokeStyle = BRONZE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(26, -34, 6, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();
      glow(ctx, 0, -24, 30, "rgba(240, 200, 120, 0.4)", 0.6);
      break;
    case "dog":
      ctx.beginPath();
      ctx.ellipse(0, -10, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(12, -16, 5, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
      for (const x of [-8, -2, 4, 9]) ctx.fillRect(x, -6, 2, 6);
      break;
  }
  ctx.restore();
}

function drawProp(ctx: Ctx, actor: ActorFrame, clock: number, t: number, cutscene: Cutscene) {
  const scale = actor.scale ?? 1;
  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(scale * (actor.flip ? -1 : 1), scale);
  ctx.fillStyle = INK;
  switch (actor.kind) {
    case "fire": {
      const tone = actor.tone ?? "#e0864a";
      glow(ctx, 0, -20, 90, tone, 0.6 + 0.2 * Math.sin(clock * 9));
      for (let index = 0; index < 5; index += 1) {
        const flicker = Math.sin(clock * 11 + index * 2) * 4;
        ctx.fillStyle = index % 2 ? tone : "#f7d08a";
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(-14 + index * 7, 0);
        ctx.quadraticCurveTo(-12 + index * 7 + flicker, -26 - (index % 3) * 8, -6 + index * 7, -40 - (index % 2) * 10 + flicker);
        ctx.quadraticCurveTo(0 + index * 7, -18, 2 + index * 7, 0);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = INK;
      ctx.fillRect(-20, -4, 40, 6);
      break;
    }
    case "altar":
      ctx.fillRect(-16, -30, 32, 30);
      ctx.fillRect(-20, -34, 40, 6);
      glow(ctx, 0, -44, 40, "rgba(240, 140, 70, 0.9)", 0.7 + 0.25 * Math.sin(clock * 10 + actor.x));
      ctx.fillStyle = "#f0a060";
      ctx.beginPath();
      ctx.moveTo(-8, -34);
      ctx.quadraticCurveTo(-4 + Math.sin(clock * 12) * 3, -50, 0, -58);
      ctx.quadraticCurveTo(4, -48, 8, -34);
      ctx.fill();
      break;
    case "axes":
      for (let index = 0; index < 12; index += 1) {
        const x = -130 + index * 23.6;
        ctx.fillStyle = INK;
        ctx.fillRect(x - 1.5, -52, 3, 52);
        ctx.beginPath();
        ctx.moveTo(x - 2, -70);
        ctx.quadraticCurveTo(x - 14, -58, x - 2, -46);
        ctx.lineTo(x + 4, -50);
        ctx.lineTo(x + 4, -66);
        ctx.fill();
        ctx.strokeStyle = BRONZE;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, -58, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    case "tower":
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-10, -150);
      ctx.lineTo(10, -150);
      ctx.lineTo(18, 0);
      ctx.fill();
      ctx.fillRect(-14, -162, 28, 12);
      glow(ctx, 0, -168, 60, "rgba(255, 190, 110, 0.9)", 0.8 + 0.2 * Math.sin(clock * 3));
      break;
    case "house":
      ctx.fillRect(-36, -40, 72, 40);
      ctx.beginPath();
      ctx.moveTo(-44, -40);
      ctx.lineTo(0, -70);
      ctx.lineTo(44, -40);
      ctx.fill();
      glow(ctx, 10, -20, 24, "rgba(240, 160, 90, 0.8)", 0.8);
      ctx.fillStyle = "rgba(180, 190, 195, 0.12)";
      for (let index = 0; index < 4; index += 1) {
        const rise = (clock * 12 + index * 18) % 70;
        ctx.beginPath();
        ctx.arc(18 + Math.sin(clock + index) * 6, -74 - rise, 6 + rise * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "raft":
      for (let index = 0; index < 5; index += 1) ctx.fillRect(-30 + index * 12, -6, 10, 8);
      ctx.fillRect(-2, -50, 3, 46);
      ctx.fillStyle = "rgba(196, 180, 150, 0.6)";
      ctx.fillRect(2, -46, 20, 22);
      break;
    case "table":
      ctx.fillRect(-90, -30, 180, 6);
      ctx.fillRect(-80, -24, 5, 24);
      ctx.fillRect(75, -24, 5, 24);
      ctx.fillStyle = BRONZE;
      for (const x of [-60, -20, 30, 64]) ctx.fillRect(x, -38, 6, 8);
      break;
    case "bed": {
      let grow = 0.35;
      for (const beat of cutscene.beats) if (beat.fx === "grow" && t >= beat.t) grow = 0.35 + 0.65 * ease("out", progress(beat, t));
      ctx.fillRect(-70, -26, 140, 10);
      ctx.fillRect(-70, -40, 8, 40);
      ctx.fillRect(62, -40, 8, 40);
      ctx.fillStyle = "#1a140e";
      ctx.beginPath();
      ctx.moveTo(-8, -26);
      ctx.quadraticCurveTo(-12, -26 - 80 * grow, 0, -26 - 130 * grow);
      ctx.lineTo(8, -26 - 130 * grow);
      ctx.quadraticCurveTo(8, -26 - 70 * grow, 8, -26);
      ctx.fill();
      for (const [dx, dy, r] of [[-30, -150, 34], [20, -170, 40], [44, -140, 26], [-6, -186, 28]]) {
        ctx.beginPath();
        ctx.ellipse(dx * grow, -26 + (dy + 26) * grow, r * grow, r * 0.7 * grow, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "throne":
      ctx.fillRect(-26, -40, 52, 8);
      ctx.fillRect(-26, -110, 8, 110);
      ctx.fillRect(18, -110, 8, 110);
      ctx.fillRect(-26, -112, 52, 10);
      ctx.strokeStyle = BRONZE;
      ctx.strokeRect(-26, -112, 52, 112);
      break;
    case "gateway":
      ctx.fillRect(-90, -170, 22, 170);
      ctx.fillRect(68, -170, 22, 170);
      ctx.fillRect(-104, -190, 208, 24);
      glow(ctx, 0, -60, 90, "rgba(235, 150, 80, 0.6)", 0.8);
      ctx.fillStyle = "#24170f";
      ctx.fillRect(-66, -164, 132, 164);
      break;
    case "lantern":
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(0, -10);
      ctx.stroke();
      glow(ctx, 0, 0, 60, "rgba(240, 170, 90, 0.85)", 0.7 + 0.15 * Math.sin(clock * 5));
      ctx.fillStyle = "#f0b46a";
      ctx.fillRect(-5, -8, 10, 14);
      break;
    case "rock":
      ctx.beginPath();
      ctx.moveTo(-90, 10);
      ctx.lineTo(-60, -40);
      ctx.lineTo(-10, -56);
      ctx.lineTo(50, -34);
      ctx.lineTo(80, 10);
      ctx.fill();
      ctx.fillStyle = "rgba(225, 220, 205, 0.4)";
      for (const [x, y] of [[-30, -30], [-10, -24], [20, -20], [6, -36]]) ctx.fillRect(x, y, 6, 2);
      break;
    case "whirl":
      for (let ring = 5; ring >= 1; ring -= 1) {
        ctx.strokeStyle = `rgba(140, 190, 205, ${0.08 + (5 - ring) * 0.06})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring * 22, ring * 7, 0, clock * 1.6 + ring, clock * 1.6 + ring + Math.PI * 1.6);
        ctx.stroke();
      }
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "scylla":
      for (let index = 0; index < 3; index += 1) {
        const sway = Math.sin(clock * 1.6 + index * 1.7) * 12;
        const headX = -70 - index * 26 + sway;
        const headY = 10 + index * 34 + Math.cos(clock * 1.3 + index) * 8;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 12 - index * 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(90, -40 + index * 20);
        ctx.quadraticCurveTo(10, -60 + index * 30, headX + 12, headY);
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(headX + 16, headY - 9);
        ctx.lineTo(headX - 14, headY - 2);
        ctx.lineTo(headX + 2, headY + 2);
        ctx.lineTo(headX - 10, headY + 8);
        ctx.lineTo(headX + 16, headY + 10);
        ctx.fill();
        ctx.fillStyle = "#d0604a";
        ctx.beginPath();
        ctx.arc(headX + 8, headY - 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
  ctx.restore();
}

function drawFigure(ctx: Ctx, actor: ActorFrame, clock: number) {
  const scale = actor.scale ?? 1;
  const dir: 1 | -1 = actor.flip ? -1 : 1;
  const walk = actor.pose === "walk" ? clock * 9 + actor.x * 0.05 : 0;
  ctx.save();
  const pose = actor.pose === "fallen" ? "stand" : actor.pose;
  switch (actor.kind) {
    case "hero":
      figure(ctx, actor.x, actor.y, scale * 1.08, dir, INK, walk, { crest: pose !== "hunch", pose, rim: "rgba(225,182,117,0.8)" });
      break;
    case "crew":
      figure(ctx, actor.x, actor.y, scale, dir, INK, walk, { pose, rim: actor.tone });
      break;
    case "child":
      figure(ctx, actor.x, actor.y, scale * 0.86, dir, INK, walk, { pose, rim: actor.tone });
      break;
    case "woman":
      if (actor.tone) glow(ctx, actor.x, actor.y - 44 * scale, 50 * scale, actor.tone, 0.35);
      figure(ctx, actor.x, actor.y, scale, dir, INK, walk, { dress: true, hair: true, pose, rim: actor.tone });
      break;
    case "elder":
      figure(ctx, actor.x, actor.y, scale, dir, INK, walk, { beard: true, staff: true, pose: pose === "stand" ? "hunch" : pose });
      break;
    case "king":
      figure(ctx, actor.x, actor.y, scale, dir, INK, walk, { crown: true, dress: true, beard: true, pose });
      break;
    case "giant": {
      figure(ctx, actor.x, actor.y, scale * 1.15, dir, INK, walk, { beard: true, pose });
      const eyeX = actor.x + dir * 1.2 * scale * 1.15;
      const eyeY = actor.y - 76 * scale * 1.15;
      glow(ctx, eyeX, eyeY, 14 * scale, "rgba(230, 110, 70, 0.9)", 0.8);
      break;
    }
    case "god":
      glow(ctx, actor.x, actor.y - 60 * scale, 90 * scale, "rgba(200, 220, 230, 0.6)", 0.6);
      figure(ctx, actor.x, actor.y, scale * 1.3, dir, "rgba(20, 30, 36, 0.9)", walk, { crown: true, staff: true, pose, rim: PAPER });
      break;
    case "ghost":
      ctx.globalAlpha *= 0.55;
      figure(ctx, actor.x, actor.y - 6 + Math.sin(clock * 1.4 + actor.x) * 4, scale, dir, "#9fb6be", 0, { pose: "stand" });
      break;
    case "siren": {
      ctx.save();
      ctx.translate(actor.x, actor.y + Math.sin(clock * 1.5 + actor.x) * 2);
      ctx.scale(scale, scale);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      const flap = Math.sin(clock * 4 + actor.x) * 6;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.quadraticCurveTo(-30, -22 - flap, -34, 4);
      ctx.quadraticCurveTo(-18, -2, -6, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10, -14, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(6, -18);
      ctx.quadraticCurveTo(-2, -4, 4, 6);
      ctx.lineTo(10, -10);
      ctx.fill();
      ctx.restore();
      break;
    }
  }
  if (actor.sigil && actor.alpha > 0.5) {
    const y = actor.y - (actor.kind === "giant" ? 120 : 100) * scale;
    ctx.fillStyle = "rgba(5,7,8,0.75)";
    ctx.beginPath();
    ctx.arc(actor.x, y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = actor.tone ?? BRONZE;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = actor.tone ?? BRONZE;
    ctx.font = '600 12px "Noto Serif TC", "Songti TC", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(actor.sigil, actor.x, y + 1);
  }
  ctx.restore();
}

const ANIMALS = new Set(["sheep", "pig", "seal", "cattle", "dog"]);
const PROPS = new Set([
  "fire",
  "altar",
  "axes",
  "tower",
  "house",
  "raft",
  "table",
  "bed",
  "throne",
  "gateway",
  "lantern",
  "rock",
  "whirl",
  "scylla",
]);

function drawCast(ctx: Ctx, scene: Scene) {
  const actors = actorsAt(scene.cutscene, scene.t).sort((a, b) => {
    const layer = (actor: ActorFrame) => (PROPS.has(actor.kind) && actor.kind !== "fire" && actor.kind !== "lantern" ? 0 : 1);
    return layer(a) - layer(b) || a.y - b.y;
  });
  for (const actor of actors) {
    if (actor.alpha <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = actor.alpha;
    if (actor.fall > 0 || actor.pose === "fallen") {
      const fall = actor.pose === "fallen" ? 1 : actor.fall;
      ctx.translate(actor.x, actor.y);
      ctx.rotate(-(actor.flip ? -1 : 1) * fall * 1.45);
      ctx.translate(-actor.x, -actor.y);
    }
    if (actor.kind === "ship") drawShip(ctx, actor, scene.clock);
    else if (ANIMALS.has(actor.kind)) drawAnimal(ctx, actor, scene.clock);
    else if (PROPS.has(actor.kind)) drawProp(ctx, actor, scene.clock, scene.t, scene.cutscene);
    else drawFigure(ctx, actor, scene.clock);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Effects.

function particles(ctx: Ctx, beat: Beat, t: number, rise: boolean) {
  const p = progress(beat, t);
  if (p < 0 || p > 1.4) return;
  const random = seeded(Math.round((beat.x ?? 0) * 13 + (beat.t * 100)));
  const count = beat.n ?? 16;
  for (let index = 0; index < count; index += 1) {
    const angle = rise ? -Math.PI / 2 + (random() - 0.5) * 1.4 : random() * Math.PI * 2;
    const speed = (rise ? 40 : 70) + random() * 90;
    const delay = rise ? random() * 0.6 : 0;
    const local = Math.max(0, (t - beat.t - delay * beat.dur) / beat.dur);
    if (local <= 0 || local > 1) continue;
    const distance = speed * local * beat.dur;
    const x = (beat.x ?? 0) + Math.cos(angle) * distance + (rise ? Math.sin(local * 6 + index) * 6 : 0);
    const y = (beat.y ?? 0) + Math.sin(angle) * distance + (rise ? 0 : 60 * local * local * beat.dur);
    ctx.globalAlpha = (1 - local) * 0.9;
    ctx.fillStyle = index % 3 === 0 ? PAPER : (beat.color ?? BRONZE);
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + random() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEffect(ctx: Ctx, beat: Beat, scene: Scene) {
  const { t, clock } = scene;
  const p = progress(beat, t);
  if (t < beat.t) return;
  const x = beat.x ?? 0;
  const y = beat.y ?? 0;
  switch (beat.fx) {
    case "burst":
      particles(ctx, beat, t, false);
      break;
    case "embers":
      particles(ctx, { ...beat, dur: beat.dur }, t, true);
      if (p <= 1) particles(ctx, { ...beat, t: beat.t + beat.dur * 0.5, n: Math.round((beat.n ?? 20) / 2) }, t, true);
      break;
    case "ring":
      if (p <= 1) {
        ctx.strokeStyle = beat.color ?? BRONZE;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, (beat.r ?? 40) * ease("out", p), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      break;
    case "glow": {
      const fade = p < 0.3 ? p / 0.3 : p <= 1 ? 1 : Math.max(0.45, 1 - (p - 1) * 0.8);
      glow(ctx, x, y, beat.r ?? 80, beat.color ?? BRONZE, 0.55 * fade);
      break;
    }
    case "arrow": {
      const q = ease("in", Math.min(1, p));
      const ax = x + ((beat.x2 ?? x) - x) * q;
      const ay = y + ((beat.y2 ?? y) - y) * q;
      ctx.strokeStyle = "rgba(255, 225, 170, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + ((beat.x2 ?? x) - x) * Math.max(0, q - 0.35), y + ((beat.y2 ?? y) - y) * Math.max(0, q - 0.35));
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2;
      const angle = Math.atan2((beat.y2 ?? y) - y, (beat.x2 ?? x) - x);
      ctx.beginPath();
      ctx.moveTo(ax - Math.cos(angle) * 22, ay - Math.sin(angle) * 22);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      break;
    }
    case "lightning":
      if (p <= 1) {
        const random = seeded(Math.round(x));
        ctx.strokeStyle = `rgba(235, 242, 248, ${1 - p})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        let bx = x;
        ctx.moveTo(bx, 0);
        for (let by = 20; by < 200; by += 20) {
          bx += (random() - 0.5) * 40;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
        glow(ctx, x, 100, 160, "rgba(220, 235, 245, 0.6)", 1 - p);
      }
      break;
    case "stars": {
      const random = seeded(11 + (beat.n ?? 6));
      const count = Math.min(16, beat.n ?? 6);
      const points = Array.from({ length: count }, (_, index) => ({
        x: 90 + random() * 460,
        y: 24 + random() * 100 + Math.sin(index) * 6,
      }));
      const shown = Math.min(count, Math.floor(ease("out", Math.min(1, p)) * count + 1));
      ctx.strokeStyle = "rgba(240, 210, 150, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let index = 1; index < shown; index += 1) {
        ctx.moveTo(points[index - 1].x, points[index - 1].y);
        ctx.lineTo(points[index].x, points[index].y);
      }
      ctx.stroke();
      for (let index = 0; index < shown; index += 1) {
        glow(ctx, points[index].x, points[index].y, 10, "rgba(255, 230, 170, 0.9)", 0.8 + 0.2 * Math.sin(clock * 3 + index));
        ctx.fillStyle = "#fff0c8";
        ctx.fillRect(points[index].x - 1.2, points[index].y - 1.2, 2.4, 2.4);
      }
      break;
    }
    case "lanterns": {
      const random = seeded(Math.round(x + beat.t * 10));
      const count = beat.n ?? 5;
      for (let index = 0; index < count; index += 1) {
        const delay = index * 0.12;
        const local = Math.max(0, t - beat.t - delay);
        if (local <= 0) continue;
        const lx = x + (random() - 0.5) * 120 + Math.sin(clock * 0.9 + index) * 6;
        const ly = y - local * (22 + random() * 16);
        if (ly < -20) continue;
        glow(ctx, lx, ly, 18, "rgba(255, 180, 100, 0.9)", 0.8);
        ctx.fillStyle = "#f6c27a";
        ctx.fillRect(lx - 3, ly - 4, 6, 8);
      }
      break;
    }
    case "ghosts": {
      const count = beat.n ?? 1;
      for (let index = 0; index < count; index += 1) {
        const local = Math.max(0, (t - beat.t) / beat.dur);
        if (local > 1.6) continue;
        const gx = x + Math.sin(clock * 2 + index) * 6 + index * 20;
        const gy = y - local * 60;
        ctx.globalAlpha = Math.max(0, 0.7 - local * 0.45);
        ctx.fillStyle = "#c9dde2";
        ctx.beginPath();
        ctx.arc(gx, gy, 6, Math.PI, 0);
        ctx.quadraticCurveTo(gx + 8, gy + 18, gx + Math.sin(clock * 5) * 3, gy + 26);
        ctx.quadraticCurveTo(gx - 8, gy + 18, gx - 6, gy);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "wind":
      if (p <= 1.2) {
        const random = seeded(Math.round(beat.t * 100));
        ctx.strokeStyle = "rgba(220, 232, 236, 0.35)";
        ctx.lineWidth = 1.4;
        for (let index = 0; index < (beat.n ?? 14); index += 1) {
          const wy = 30 + random() * 200;
          const wx = ((random() * W + (t - beat.t) * 520 * (beat.dir ?? 1)) % (W + 200)) - 100;
          ctx.globalAlpha = Math.min(1, (1.2 - p) * 2);
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 30, wy - 6, wx + 70, wy);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      break;
    case "sigil":
    case "shatter": {
      if (p > 1.3) break;
      const rise = beat.fx === "sigil" ? -16 * ease("out", Math.min(1, p)) : 0;
      const alpha = p < 0.25 ? p / 0.25 : p > 0.9 ? Math.max(0, 1 - (p - 0.9) / 0.4) : 1;
      if (beat.fx === "shatter" && p > 0.55) {
        const random = seeded(Math.round(x * 7));
        for (let index = 0; index < 10; index += 1) {
          const angle = random() * Math.PI * 2;
          const distance = (p - 0.55) * 70;
          ctx.globalAlpha = Math.max(0, 1 - (p - 0.55) * 1.4);
          ctx.fillStyle = beat.color ?? BRONZE;
          ctx.fillRect(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance + (p - 0.55) * 30, 3, 3);
        }
        ctx.globalAlpha = 1;
        break;
      }
      ctx.globalAlpha = alpha;
      glow(ctx, x, y + rise, 30, beat.color ?? BRONZE, 0.5);
      ctx.fillStyle = "rgba(5,7,8,0.85)";
      ctx.beginPath();
      ctx.arc(x, y + rise, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = beat.color ?? BRONZE;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = beat.color ?? BRONZE;
      ctx.font = '600 15px "Noto Serif TC", "Songti TC", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(beat.text ?? "", x, y + rise + 1);
      ctx.globalAlpha = 1;
      break;
    }
    case "song":
    case "speech": {
      if (p > 1.2) break;
      const count = 4;
      for (let index = 0; index < count; index += 1) {
        const local = (p * 1.4 - index * 0.22) % 1;
        if (local < 0) continue;
        const fromHero = beat.fx === "speech" && index % 2 === 1;
        const ox = fromHero ? beat.x2 ?? x : x;
        const oy = fromHero ? beat.y2 ?? y : y;
        const dir = beat.fx === "speech" ? (fromHero ? -1 : 1) : 1;
        ctx.strokeStyle = beat.color ?? BRONZE;
        ctx.globalAlpha = (1 - local) * 0.8 * Math.min(1, (1.2 - p) * 3);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const r = 10 + local * (beat.fx === "song" ? 110 : 60);
        if (beat.fx === "song") ctx.arc(ox, oy, r, -0.9, 0.9);
        else ctx.arc(ox, oy, r, dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "trident": {
      const rise = ease("out", Math.min(1, p));
      const alpha = Math.min(0.55, rise * 0.55) * (p > 1 ? Math.max(0.25, 1 - (p - 1)) : 1);
      ctx.fillStyle = `rgba(150, 190, 205, ${alpha})`;
      const tx = x;
      const ty = 230 - rise * 150;
      ctx.fillRect(tx - 3, ty, 6, 160);
      for (const dx of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(tx + dx - 5, ty + 10);
        ctx.lineTo(tx + dx, ty - 24);
        ctx.lineTo(tx + dx + 5, ty + 10);
        ctx.fill();
      }
      ctx.fillRect(tx - 24, ty + 6, 48, 6);
      break;
    }
    case "mist": {
      const fade = p < 0.4 ? p / 0.4 : p <= 1 ? 1 : Math.max(0, 1 - (p - 1) * 1.5);
      for (let index = 0; index < 3; index += 1) {
        const mx = ((clock * 14 + index * 230) % (W + 300)) - 150;
        glow(ctx, mx, 190 + index * 18, 170, "rgba(200, 214, 220, 0.5)", 0.45 * fade);
      }
      break;
    }
    case "rope":
      if (p > 0) {
        ctx.strokeStyle = "rgba(225, 182, 117, 0.85)";
        ctx.lineWidth = 1.5;
        const turns = Math.floor(Math.min(1, p) * 4);
        for (let index = 0; index < turns; index += 1) {
          ctx.beginPath();
          ctx.ellipse(x, y + 10 + index * 7, 9, 3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      break;
    case "net": {
      const drop = ease("in", Math.min(1, p));
      const ny = y - 80 + drop * 80;
      const r = beat.r ?? 40;
      ctx.strokeStyle = "rgba(225, 205, 160, 0.7)";
      ctx.lineWidth = 1;
      for (let index = -4; index <= 4; index += 1) {
        ctx.beginPath();
        ctx.moveTo(x + index * (r / 4), ny - r * 0.6);
        ctx.lineTo(x + index * (r / 4) * 0.8, ny + r * 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - r, ny + index * (r / 7));
        ctx.lineTo(x + r, ny + index * (r / 7));
        ctx.stroke();
      }
      break;
    }
    case "beam": {
      const fade = p < 0.3 ? p / 0.3 : p <= 1 ? 1 : Math.max(0.3, 1 - (p - 1));
      const gradient = ctx.createLinearGradient(x, 0, x, y);
      gradient.addColorStop(0, "rgba(255, 240, 200, 0)");
      gradient.addColorStop(1, `rgba(255, 236, 190, ${0.35 * fade})`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(x - 16, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 40, y + 40);
      ctx.lineTo(x - 40, y + 40);
      ctx.fill();
      break;
    }
    case "rain": {
      const fade = p < 0.2 ? p / 0.2 : p <= 1 ? 1 : Math.max(0.5, 1 - (p - 1));
      const random = seeded(29);
      ctx.strokeStyle = `rgba(190, 210, 220, ${0.28 * fade})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let index = 0; index < 70; index += 1) {
        const rx = (random() * (W + 80) + clock * 60) % (W + 80) - 40;
        const ry = (random() * H + clock * 420 * (0.7 + random() * 0.6)) % H;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
      }
      ctx.stroke();
      break;
    }
    case "boulder": {
      if (p > 1) break;
      const q = ease("in", p);
      const bx = x + ((beat.x2 ?? x) - x) * q;
      const by = y + ((beat.y2 ?? y) - y) * q - Math.sin(q * Math.PI) * 60;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(bx, by, 18, 14, q * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(225, 182, 117, 0.4)";
      ctx.stroke();
      break;
    }
  }
}

const OVERLAY_FX = new Set(["flash", "tint", "shake"]);

export function renderCutscene(ctx: Ctx, cutscene: Cutscene, t: number, clock: number) {
  const scene: Scene = { cutscene, t, clock };
  let shake = 0;
  for (const beat of cutscene.beats) {
    if (beat.fx === "shake" && active(beat, t)) shake = Math.max(shake, (beat.amp ?? 4) * (1 - progress(beat, t)));
  }
  ctx.save();
  if (shake > 0) ctx.translate(Math.sin(t * 90) * shake, Math.cos(t * 70) * shake * 0.6);
  drawSky(ctx, scene);
  drawSetting(ctx, scene);
  // Under-cast effects (light behind figures).
  for (const beat of cutscene.beats) {
    if (beat.fx === "glow" || beat.fx === "beam" || beat.fx === "trident" || beat.fx === "stars") drawEffect(ctx, beat, scene);
  }
  drawCast(ctx, scene);
  for (const beat of cutscene.beats) {
    if (OVERLAY_FX.has(beat.fx) || beat.fx === "glow" || beat.fx === "beam" || beat.fx === "trident" || beat.fx === "stars") continue;
    drawEffect(ctx, beat, scene);
  }
  ctx.restore();

  // Mood tints hold once they arrive; flashes are brief.
  for (const beat of cutscene.beats) {
    if (beat.fx === "tint" && t >= beat.t) {
      ctx.globalAlpha = (beat.to ?? 0.2) * ease("inout", Math.min(1, progress(beat, t) * 1.5));
      ctx.fillStyle = beat.color ?? "#000";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (beat.fx === "flash" && active(beat, t)) {
      ctx.globalAlpha = 0.8 * (1 - progress(beat, t));
      ctx.fillStyle = beat.color ?? "#fff";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }
  vignette(ctx, W, H, 0.55);
  // cinema bars
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, 0, W, 8);
  ctx.fillRect(0, H - 8, W, 8);
}

export type { Staging };
