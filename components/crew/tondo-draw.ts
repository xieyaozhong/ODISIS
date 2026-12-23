// Everyone aboard as the picture inside a Greek drinking cup: a black figure
// on a disc of fired clay, ringed in black. Drawn on a 100 × 100 field with
// the same posable silhouettes the cutscenes and the ship use, plus the one
// thing each person is known for.

import type { CrewId } from "../fleet-engine.ts";
import { seeded, type Ctx } from "../paper-draw.ts";
import { drawBird, drawOwl, drawPerson, drawSeal, type FigureStyle, type Pose, type Prop } from "../theatre/silhouettes.ts";

export type TondoId = CrewId | "captain";
/** met: fired clay. lost: ash, with a crack through it. unknown: unfired, only a shadow. */
export type TondoState = "met" | "lost" | "unknown";

type Extra = (ctx: Ctx, fill: string, line: string) => void;

type Portrait = {
  style: FigureStyle;
  pose: Pose;
  /** Moment of the pose's own motion (rowing, hauling…). */
  time?: number;
  prop?: Prop;
  x?: number;
  ground?: number;
  height?: number;
  dir?: 1 | -1;
  behind?: Extra;
  front?: Extra;
};

function stroke(ctx: Ctx, line: string, width: number, draw: () => void) {
  ctx.strokeStyle = line;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  draw();
  ctx.stroke();
}

function solid(ctx: Ctx, fill: string, line: string, draw: () => void) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  ctx.lineWidth = 0.7;
  ctx.fill();
  ctx.stroke();
}

/** Curling waves along the bottom of the disc. */
const waves: Extra = (ctx, fill, line) => {
  solid(ctx, fill, line, () => {
    ctx.moveTo(0, 100);
    ctx.lineTo(0, 86);
    for (let x = 0; x < 100; x += 14) {
      ctx.bezierCurveTo(x + 4, 86, x + 5, 78, x + 11, 79);
      ctx.bezierCurveTo(x + 15, 80, x + 13, 85, x + 10, 84);
      ctx.bezierCurveTo(x + 11, 87, x + 13, 87, x + 14, 86);
    }
    ctx.lineTo(100, 100);
    ctx.closePath();
  });
};

/** A pair of folded siren's wings behind the shoulders. */
const wings: Extra = (ctx, fill, line) => {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(50 + side * 5, 46);
    ctx.scale(side, 1);
    solid(ctx, fill, line, () => {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(6, -18, 20, -30, 36, -28);
      ctx.bezierCurveTo(34, -16, 33, -4, 27, 8);
      ctx.bezierCurveTo(22, 18, 12, 24, 3, 22);
      ctx.closePath();
    });
    for (let feather = 0; feather < 5; feather += 1) {
      stroke(ctx, line, 0.7, () => {
        ctx.moveTo(3 + feather, 6 + feather * 2.4);
        ctx.quadraticCurveTo(16 + feather, -6 + feather * 5, 33 - feather * 2, -20 + feather * 8);
      });
    }
    ctx.restore();
  }
};

const PORTRAITS: Record<TondoId, Portrait> = {
  // The bearded traveller's cap is how Greek painters mark Odysseus.
  captain: {
    style: "elder",
    pose: "draw",
    x: 35,
    front: (ctx, fill, line) => {
      solid(ctx, fill, line, () => {
        ctx.moveTo(24.5, 29);
        ctx.bezierCurveTo(27, 20, 32, 12.5, 35, 11);
        ctx.bezierCurveTo(38.5, 14, 42, 21, 43, 28.5);
        ctx.quadraticCurveTo(34, 31.5, 24.5, 29);
      });
      stroke(ctx, line, 0.6, () => {
        ctx.moveTo(25.6, 26);
        ctx.quadraticCurveTo(34, 28.6, 42.4, 25.8);
      });
    },
  },
  eurylocus: { style: "warrior", pose: "stand", dir: -1, x: 53 },
  polites: { style: "sailor", pose: "point", x: 42 },
  perimedes: { style: "sailor", pose: "row", time: 0.35, x: 38, front: waves },
  elpenor: {
    style: "sailor",
    pose: "pull",
    x: 40,
    behind: (ctx, fill, line) => {
      solid(ctx, fill, line, () => ctx.rect(68, 0, 5, 100));
      stroke(ctx, fill, 1.6, () => {
        ctx.moveTo(40, 22);
        ctx.lineTo(100, 14);
      });
      stroke(ctx, fill, 0.9, () => {
        ctx.moveTo(70, 8);
        ctx.lineTo(60, 60);
      });
    },
  },
  eurybates: {
    style: "sailor",
    pose: "cup",
    prop: "none",
    x: 41,
    front: (ctx, fill, line) => {
      // the herald's staff with its two snakes
      stroke(ctx, fill, 1.9, () => {
        ctx.moveTo(71, 30);
        ctx.lineTo(71, 92);
      });
      stroke(ctx, fill, 1.7, () => {
        ctx.ellipse(71, 26, 4.8, 4.2, 0, 0, Math.PI * 2);
        ctx.moveTo(66.5, 13.5);
        ctx.quadraticCurveTo(66.5, 21.5, 71, 21.8);
        ctx.quadraticCurveTo(75.5, 21.5, 75.5, 13.5);
      });
      stroke(ctx, line, 0.4, () => {
        ctx.moveTo(72, 33);
        ctx.lineTo(72, 90);
      });
    },
  },
  antiphus: { style: "sailor", pose: "draw", dir: -1, x: 65 },
  ianthe: {
    style: "woman",
    pose: "point",
    x: 42,
    front: (ctx, fill, line) => {
      // the lotus she turns into medicine
      stroke(ctx, fill, 1.4, () => {
        ctx.moveTo(84, 60);
        ctx.quadraticCurveTo(85, 48, 79, 36);
      });
      for (const [dx, dy, rotation] of [
        [-4.5, 1, -0.75],
        [4.5, 1, 0.75],
        [0, -1.5, 0],
      ]) {
        solid(ctx, fill, line, () => ctx.ellipse(78 + dx, 30 + dy, 2.8, 7, rotation, 0, Math.PI * 2));
      }
    },
  },
  polyphemus: {
    style: "giant",
    pose: "brace",
    x: 50,
    ground: 168,
    height: 152,
    front: (ctx, fill) => {
      solid(ctx, "#ead9b8", fill, () => ctx.ellipse(43.5, 36, 4.6, 3, 0.15, 0, Math.PI * 2));
      solid(ctx, fill, fill, () => ctx.arc(44.4, 36.1, 1.5, 0, Math.PI * 2));
    },
  },
  circe: { style: "woman", pose: "cup", x: 44, height: 122, ground: 144 },
  ligeia: { style: "woman", pose: "raise", x: 50, behind: wings },
  nausithous: {
    style: "sailor",
    pose: "pointUp",
    x: 42,
    behind: (ctx, fill) => {
      // the star he steers by
      ctx.save();
      ctx.translate(74, 29);
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let point = 0; point < 16; point += 1) {
        const angle = (point / 16) * Math.PI * 2;
        const reach = point % 2 === 0 ? (point % 4 === 0 ? 8 : 5) : 2;
        ctx.lineTo(Math.sin(angle) * reach, -Math.cos(angle) * reach);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
  },
  cassandra: {
    style: "woman",
    pose: "pointUp",
    x: 40,
    // the bird of omen only she can read
    behind: (ctx, fill, line) => drawBird(ctx, 72, 27, 30, 0.9, -1, fill, line),
  },
  eidothea: {
    style: "woman",
    pose: "point",
    dir: -1,
    x: 60,
    front: (ctx, fill, line) => {
      drawSeal(ctx, 27, 84, 32, 1, 0.4, fill, line);
      waves(ctx, fill, line);
    },
  },
  mentes: {
    style: "elder",
    pose: "stand",
    x: 52,
    front: (ctx, fill, line) => drawOwl(ctx, 37, 53, 22, 1, fill, line),
  },
  neoptolemus: { style: "warrior", pose: "lunge", x: 38, ground: 134 },
  nausicaa: {
    style: "woman",
    pose: "cup",
    prop: "none",
    x: 38,
    ground: 147,
    front: (ctx, fill, line) => {
      // the ball game on the beach that woke Odysseus
      solid(ctx, fill, line, () => ctx.arc(70, 22, 6.6, 0, Math.PI * 2));
      stroke(ctx, line, 0.7, () => {
        ctx.moveTo(65.5, 17.5);
        ctx.quadraticCurveTo(72, 22, 65.5, 26.5);
        ctx.moveTo(74.5, 17.5);
        ctx.quadraticCurveTo(68, 22, 74.5, 26.5);
      });
    },
  },
  telemachus: {
    style: "sailor",
    pose: "brace",
    x: 40,
    behind: (ctx, fill) => {
      // watching the horizon for one sail
      stroke(ctx, fill, 1.2, () => {
        ctx.moveTo(54, 70);
        ctx.lineTo(96, 70);
      });
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(70, 65);
      ctx.quadraticCurveTo(78, 71, 87, 64);
      ctx.lineTo(84, 70);
      ctx.lineTo(73, 70);
      ctx.closePath();
      ctx.moveTo(73, 53);
      ctx.quadraticCurveTo(75, 58, 73, 63);
      ctx.lineTo(84, 63);
      ctx.quadraticCurveTo(86, 58, 84, 53);
      ctx.closePath();
      ctx.fill();
    },
  },
};

/** Which way a portrait looks as drawn. */
export function portraitFaces(id: TondoId): "left" | "right" {
  return PORTRAITS[id].dir === -1 ? "left" : "right";
}

const CLAY = {
  met: { light: "#d2885a", mid: "#bb6a40", dark: "#84432a", ring: "#120c09", line: "rgba(226, 158, 110, 0.85)", fill: "#150e0b" },
  lost: { light: "#7d7a72", mid: "#5f5d57", dark: "#3c3b38", ring: "#101010", line: "rgba(176, 172, 160, 0.75)", fill: "#141414" },
  unknown: { light: "#1b2327", mid: "#161d21", dark: "#10161a", ring: "#090d10", line: "rgba(0, 0, 0, 0)", fill: "#0c1114" },
};

/** Paints a portrait on a square canvas `size` device pixels wide. */
export function drawTondo(ctx: Ctx, id: TondoId, state: TondoState, size: number, accent: string) {
  const colors = CLAY[state];
  const portrait = PORTRAITS[id];
  ctx.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  ctx.clearRect(0, 0, 100, 100);

  ctx.save();
  ctx.beginPath();
  ctx.arc(50, 50, 49.5, 0, Math.PI * 2);
  ctx.clip();
  const clay = ctx.createRadialGradient(38, 30, 6, 50, 52, 54);
  clay.addColorStop(0, colors.light);
  clay.addColorStop(0.55, colors.mid);
  clay.addColorStop(1, colors.dark);
  ctx.fillStyle = clay;
  ctx.fillRect(0, 0, 100, 100);
  if (state !== "unknown") {
    // flecks and wheel marks in the clay
    const random = seeded(id.length * 31 + id.charCodeAt(0) * 7 + id.charCodeAt(1));
    ctx.fillStyle = "rgba(60, 24, 12, 0.22)";
    for (let fleck = 0; fleck < 46; fleck += 1) {
      const r = random() * 0.7 + 0.2;
      ctx.beginPath();
      ctx.arc(random() * 100, random() * 100, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const radius of [14, 25, 35]) stroke(ctx, "rgba(70, 28, 14, 0.07)", 0.8, () => ctx.arc(50, 50, radius + random() * 4, 0, Math.PI * 2));
  }

  portrait.behind?.(ctx, colors.fill, colors.line);
  drawPerson(ctx, {
    x: portrait.x ?? 50,
    ground: portrait.ground ?? 142,
    height: portrait.height ?? 120,
    dir: portrait.dir ?? 1,
    style: portrait.style,
    pose: portrait.pose,
    time: portrait.time ?? 0,
    prop: portrait.prop,
    fill: colors.fill,
    rim: state === "unknown" ? null : colors.line,
  });
  portrait.front?.(ctx, colors.fill, colors.line);
  if (state === "lost") {
    // broken and set aside
    stroke(ctx, "rgba(8, 8, 8, 0.95)", 1.5, () => {
      ctx.moveTo(71, 0);
      ctx.lineTo(63, 17);
      ctx.lineTo(68, 29);
      ctx.lineTo(55, 46);
      ctx.lineTo(59, 61);
      ctx.lineTo(41, 78);
      ctx.lineTo(36, 100);
      ctx.moveTo(55, 46);
      ctx.lineTo(37, 41);
    });
  }
  ctx.restore();

  // the rim: a black band with one line in the person's own colour
  stroke(ctx, colors.ring, 7, () => ctx.arc(50, 50, 46.5, 0, Math.PI * 2));
  stroke(ctx, state === "met" ? accent : state === "lost" ? "rgba(176, 172, 160, 0.6)" : "rgba(236, 228, 211, 0.16)", 1.3, () =>
    ctx.arc(50, 50, 46.4, 0, Math.PI * 2),
  );
}
