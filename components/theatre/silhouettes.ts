// Silhouettes in the paintings' own manner: near-black shapes with a thin
// warm (or cold) rim, a few engraved folds, posed by a small skeleton so the
// same figure can row, haul a rope, kneel, charge or raise a torch.
// Animals and birds follow the same rule. Pure canvas drawing, no DOM.

import { glow, type Ctx } from "../paper-draw.ts";

export type FigureStyle = "warrior" | "sailor" | "woman" | "elder" | "giant";

export type Pose =
  | "stand"
  | "walk"
  | "row"
  | "pull"
  | "kneel"
  | "point"
  | "pointUp"
  | "lunge"
  | "torch"
  | "cup"
  | "ears"
  | "brace"
  | "cheer"
  | "raise"
  | "bound"
  | "draw"
  | "hunch"
  | "embrace"
  | "cling"
  | "fallen";

export type Prop = "none" | "spear" | "sword" | "oar" | "torch" | "cup" | "bow" | "rope" | "staff";

type Skeleton = {
  lean: number;
  head: number;
  frontArm: [number, number];
  backArm: [number, number];
  frontLeg: [number, number];
  backLeg: [number, number];
  prop: Prop;
  propAngle: number;
  shield: boolean;
};

const THIGH = 24;
const SHIN = 23;
const TORSO = 31;
const UPPER_ARM = 17;
const FOREARM = 16;

const down = (angle: number, length: number) => ({ x: Math.sin(angle) * length, y: Math.cos(angle) * length });

/** Joint angles for a pose at time `time` (seconds). Angles: 0 = straight down, positive = toward the facing side. */
function skeletonFor(pose: Pose, style: FigureStyle, time: number, aim: number): Skeleton {
  const breath = Math.sin(time * 1.7) * 0.015;
  const base: Skeleton = {
    lean: 0.02 + breath,
    head: 0,
    frontArm: [0.22, 0.55],
    backArm: [-0.12, -0.05],
    frontLeg: [0.06, 0.02],
    backLeg: [-0.07, -0.04],
    prop: style === "warrior" ? "spear" : style === "elder" ? "staff" : "none",
    propAngle: 0,
    shield: false,
  };
  switch (pose) {
    case "walk": {
      const stride = Math.sin(time * 6.5);
      const lift = Math.max(0, Math.cos(time * 6.5));
      return {
        ...base,
        lean: 0.06,
        frontArm: [-0.35 * stride + 0.1, -0.2 * stride + 0.35],
        backArm: [0.35 * stride - 0.1, 0.3 * stride],
        frontLeg: [0.4 * stride, 0.4 * stride - 0.35 * lift],
        backLeg: [-0.4 * stride, -0.4 * stride - 0.35 * Math.max(0, -Math.cos(time * 6.5))],
      };
    }
    case "row": {
      // reach forward, then haul back: a 1.8 s stroke
      const stroke = 0.5 - 0.5 * Math.cos((time / 1.8) * Math.PI * 2);
      return {
        ...base,
        lean: 0.4 - 0.65 * stroke,
        head: -0.1,
        frontArm: [1.35 - 0.55 * stroke, 1.45 - 0.2 * stroke],
        backArm: [1.2 - 0.55 * stroke, 1.5 - 0.2 * stroke],
        frontLeg: [0.5, 0.05],
        backLeg: [-0.35, -0.2],
        prop: "oar",
        propAngle: 0.55 + 0.35 * stroke,
      };
    }
    case "pull": {
      const heave = 0.5 - 0.5 * Math.cos(time * 3.2);
      return {
        ...base,
        lean: -0.25 - 0.15 * heave,
        frontArm: [1.4 + 0.1 * heave, 1.5],
        backArm: [1.2 + 0.1 * heave, 1.45],
        frontLeg: [0.45, 0.12],
        backLeg: [-0.35, -0.25],
        prop: "rope",
      };
    }
    case "kneel":
      return {
        ...base,
        lean: 0.3 + breath,
        head: 0.25,
        frontArm: [0.75, 1.5],
        backArm: [0.55, 1.3],
        frontLeg: [1.45, 0],
        backLeg: [0.12, -1.5],
        prop: "none",
      };
    case "point":
      return { ...base, lean: 0.06, frontArm: [aim, aim], prop: "none" };
    case "pointUp":
      return { ...base, lean: -0.08, head: -0.35, frontArm: [2.55, 2.6], prop: "none" };
    case "lunge":
      return {
        ...base,
        lean: 0.38,
        frontArm: [1.35, 1.6],
        backArm: [0.7, 1.4],
        frontLeg: [0.75, 0.05],
        backLeg: [-0.6, -0.5],
        prop: "spear",
        propAngle: 1.62,
        shield: style === "warrior",
      };
    case "torch":
      return { ...base, frontArm: [2.55 + Math.sin(time * 1.3) * 0.05, 2.85], prop: "torch" };
    case "cup":
      return { ...base, lean: -0.04, head: -0.2, frontArm: [1.9, 2.75], prop: "cup" };
    case "ears": {
      const sway = Math.sin(time * 2.4) * 0.12;
      return {
        ...base,
        lean: 0.18 + sway,
        head: 0.15,
        frontArm: [2.35, -1.6],
        backArm: [2.1, -1.4],
        frontLeg: [0.2, 0.05],
        backLeg: [-0.2, -0.1],
        prop: "none",
      };
    }
    case "brace":
      return {
        ...base,
        lean: -0.22 + Math.sin(time * 5) * 0.03,
        head: 0.2,
        frontArm: [2.0, -0.6],
        backArm: [0.3, 0.2],
        frontLeg: [0.45, 0.15],
        backLeg: [-0.4, -0.3],
        prop: "none",
        shield: style === "warrior",
      };
    case "cheer": {
      const bounce = Math.abs(Math.sin(time * 4)) * 0.12;
      return { ...base, lean: -0.05, head: -0.2, frontArm: [2.7 - bounce, 3.0], backArm: [2.55 + bounce, 2.9], prop: "none" };
    }
    case "raise":
      return { ...base, frontArm: [2.85, 3.05] };
    case "bound":
      return { ...base, frontArm: [-0.25, -0.1], backArm: [-0.3, -0.15], prop: "none" };
    case "draw":
      return { ...base, lean: -0.02, frontArm: [1.55, 1.57], backArm: [1.45, -1.55], prop: "bow" };
    case "hunch":
      return {
        ...base,
        lean: 0.55,
        head: 0.35,
        frontArm: [0.6, 0.2],
        backArm: [0.2, 0.3],
        frontLeg: [0.25, 0.05],
        backLeg: [-0.15, -0.05],
        prop: "staff",
        propAngle: 0.12,
      };
    case "embrace":
      return { ...base, lean: 0.12, frontArm: [1.25, 2.3], backArm: [1.05, 2.1], prop: "none" };
    case "cling":
      // knees drawn up and fists closed on something in front of him
      return { ...base, head: -0.3, frontArm: [1.7, 2.15], backArm: [1.3, 1.8], frontLeg: [1.25, -0.15], backLeg: [0.95, -0.4], prop: "none" };
    default:
      return base;
  }
}

/** A filled tapered limb from a to b, as its own path. */
function limb(parts: Path2D[], ax: number, ay: number, bx: number, by: number, wa: number, wb: number) {
  const path = new Path2D();
  parts.push(path);
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  path.moveTo(ax + nx * wa, ay + ny * wa);
  path.lineTo(bx + nx * wb, by + ny * wb);
  path.arc(bx, by, wb, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
  path.lineTo(ax - nx * wa, ay - ny * wa);
  path.arc(ax, ay, wa, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true);
  path.closePath();
}

/**
 * Builds a silhouette as separate paths: every moveTo, ellipse or arc starts
 * a new part. Filling parts one by one keeps overlaps solid (one combined
 * path can cancel itself out where parts of opposite winding overlap).
 */
class Shape {
  parts: Path2D[] = [];
  private current: Path2D | null = null;
  private fresh() {
    this.current = new Path2D();
    this.parts.push(this.current);
    return this.current;
  }
  private path() {
    return this.current ?? this.fresh();
  }
  moveTo(x: number, y: number) {
    this.fresh().moveTo(x, y);
  }
  lineTo(x: number, y: number) {
    this.path().lineTo(x, y);
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    this.path().quadraticCurveTo(cx, cy, x, y);
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) {
    this.path().bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
  }
  closePath() {
    this.path().closePath();
  }
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, start: number, end: number) {
    this.fresh().ellipse(x, y, rx, ry, rotation, start, end);
    this.current = null;
  }
  arc(x: number, y: number, r: number, start: number, end: number) {
    this.fresh().arc(x, y, r, start, end);
    this.current = null;
  }
}

export type PersonOptions = {
  x: number;
  ground: number;
  height: number;
  dir: 1 | -1;
  style: FigureStyle;
  pose: Pose;
  time: number;
  fill: string | CanvasPattern;
  rim: string | null;
  /** Where the figure points, hauls or aims (image px). */
  target?: { x: number; y: number };
  /** Wind on the cloak and hair, -1…1. */
  wind?: number;
  /** Carry something other than what the pose brings along. */
  prop?: Prop;
};

/** Draws a posed person. Height is the standing height in image px. */
export function drawPerson(ctx: Ctx, options: PersonOptions) {
  const { x, ground, height, dir, style, pose, time, fill, rim } = options;
  const unit = height / 100;
  // aim angle toward the target, in the figure's own (mirrored) frame
  let aim = 1.4;
  if (options.target) {
    const dx = (options.target.x - x) * dir;
    const dy = options.target.y - (ground - 78 * unit);
    aim = Math.atan2(dx, dy);
  }
  const s = skeletonFor(pose, style, time, aim);
  if (options.prop) s.prop = options.prop;
  const wind = options.wind ?? 0;

  // legs decide how high the hip sits
  const front = [down(s.frontLeg[0], THIGH), down(s.frontLeg[1], SHIN)];
  const back = [down(s.backLeg[0], THIGH), down(s.backLeg[1], SHIN)];
  const reach = Math.max(front[0].y + front[1].y, back[0].y + back[1].y);
  const hip = { x: 0, y: -reach };
  const frontKnee = { x: hip.x + front[0].x, y: hip.y + front[0].y };
  const frontFoot = { x: frontKnee.x + front[1].x, y: frontKnee.y + front[1].y };
  const backKnee = { x: hip.x + back[0].x, y: hip.y + back[0].y };
  const backFoot = { x: backKnee.x + back[1].x, y: backKnee.y + back[1].y };

  const spine = { x: Math.sin(s.lean), y: -Math.cos(s.lean) };
  const neck = { x: hip.x + spine.x * TORSO, y: hip.y + spine.y * TORSO };
  const headAngle = s.lean + s.head;
  const head = { x: neck.x + Math.sin(headAngle) * 9.5, y: neck.y - Math.cos(headAngle) * 9.5 };
  const shoulder = { x: neck.x - spine.x * 3, y: neck.y - spine.y * 3 };
  const frontElbow = { x: shoulder.x + 2 + down(s.frontArm[0], UPPER_ARM).x, y: shoulder.y + down(s.frontArm[0], UPPER_ARM).y };
  const frontHand = { x: frontElbow.x + down(s.frontArm[1], FOREARM).x, y: frontElbow.y + down(s.frontArm[1], FOREARM).y };
  const backElbow = { x: shoulder.x - 2 + down(s.backArm[0], UPPER_ARM).x, y: shoulder.y + down(s.backArm[0], UPPER_ARM).y };
  const backHand = { x: backElbow.x + down(s.backArm[1], FOREARM).x, y: backElbow.y + down(s.backArm[1], FOREARM).y };

  const giant = style === "giant";
  const bulk = giant ? 1.3 : style === "woman" ? 0.85 : 1;
  // Each part is filled on its own: overlapping sub-paths of one path can
  // cancel out under the nonzero rule and punch holes in the silhouette.
  const behind = new Shape();
  const shapes = new Shape();
  const folds = new Path2D();
  const sticks: Array<{ a: { x: number; y: number }; b: { x: number; y: number }; width: number }> = [];

  // the far arm and far leg sit behind the body
  limb(behind.parts, shoulder.x - 2, shoulder.y, backElbow.x, backElbow.y, 3.3 * bulk, 2.7 * bulk);
  limb(behind.parts, backElbow.x, backElbow.y, backHand.x, backHand.y, 2.7 * bulk, 2.1 * bulk);
  limb(behind.parts, hip.x - 1, hip.y, backKnee.x, backKnee.y, 5 * bulk, 3.6 * bulk);
  limb(behind.parts, backKnee.x, backKnee.y, backFoot.x, backFoot.y, 3.6 * bulk, 2.2 * bulk);
  behind.moveTo(backFoot.x - 2, backFoot.y);
  behind.lineTo(backFoot.x + 6, backFoot.y);
  behind.lineTo(backFoot.x + 1, backFoot.y - 3);
  behind.closePath();

  // cloak from the shoulders, lifted by wind and motion
  if (style === "warrior" || style === "elder" || giant) {
    const flutter = Math.sin(time * 3 + x * 0.01) * 2 + wind * 8;
    const hem = { x: hip.x - 12 - spine.x * 4 - flutter, y: Math.min(-8, hip.y + (style === "elder" ? 40 : 14)) };
    behind.moveTo(shoulder.x - 4, shoulder.y - 1);
    behind.bezierCurveTo(shoulder.x - 13 - flutter * 0.4, shoulder.y + 14, hem.x - 2, hem.y - 16, hem.x - 4, hem.y);
    behind.lineTo(hem.x + 4, hem.y - 3);
    behind.lineTo(hem.x + 9, hem.y + 1);
    behind.bezierCurveTo(hip.x - 4, hip.y - 4, neck.x - 2, neck.y + 10, shoulder.x + 1, shoulder.y);
    behind.closePath();
    folds.moveTo(shoulder.x - 6, shoulder.y + 4);
    folds.quadraticCurveTo(hem.x + 2, (shoulder.y + hem.y) / 2, hem.x + 1, hem.y - 2);
  }

  // torso
  const across = { x: -spine.y, y: spine.x };
  const torso = (k: number) => ({ x: hip.x + spine.x * TORSO * k, y: hip.y + spine.y * TORSO * k });
  const waist = torso(0.32);
  const chest = torso(0.88);
  const hw = 7 * bulk;
  const ww = 6 * bulk;
  const cw = 8.6 * bulk;
  shapes.moveTo(hip.x + across.x * hw, hip.y + across.y * hw);
  shapes.lineTo(waist.x + across.x * ww, waist.y + across.y * ww);
  shapes.quadraticCurveTo(chest.x + across.x * (cw + 1.5), chest.y + across.y * (cw + 1.5), neck.x + across.x * 3, neck.y + across.y * 3);
  shapes.lineTo(neck.x - across.x * 3, neck.y - across.y * 3);
  shapes.quadraticCurveTo(chest.x - across.x * cw, chest.y - across.y * cw, waist.x - across.x * ww, waist.y - across.y * ww);
  shapes.lineTo(hip.x - across.x * hw, hip.y - across.y * hw);
  shapes.closePath();

  if (style === "woman" || style === "elder") {
    // a long robe falls from the waist to the feet, following the stance
    const left = Math.min(frontFoot.x, backFoot.x, hip.x - 6) - 5;
    const right = Math.max(frontFoot.x, backFoot.x, hip.x + 6) + 5;
    const kneel = pose === "kneel";
    shapes.moveTo(waist.x - across.x * ww, waist.y - across.y * ww);
    shapes.quadraticCurveTo(left + 2, (waist.y + 0) / 2, left, kneel ? -2 : 0);
    shapes.lineTo(right, kneel ? -2 : 0);
    shapes.quadraticCurveTo(right - 2, (waist.y + 0) / 2, waist.x + across.x * ww, waist.y + across.y * ww);
    shapes.closePath();
    const step = (right - left) / 4;
    for (let index = 1; index < 4; index += 1) {
      folds.moveTo(waist.x + (index - 2) * 2, waist.y + 4);
      folds.quadraticCurveTo(left + step * index - 1, waist.y * 0.45, left + step * index, -2);
    }
    folds.moveTo(waist.x - across.x * ww, waist.y - across.y * ww);
    folds.lineTo(waist.x + across.x * ww, waist.y + across.y * ww);
  } else {
    // near leg and a short chiton with a ragged hem
    limb(shapes.parts, hip.x + 1, hip.y, frontKnee.x, frontKnee.y, 5.2 * bulk, 3.7 * bulk);
    limb(shapes.parts, frontKnee.x, frontKnee.y, frontFoot.x, frontFoot.y, 3.7 * bulk, 2.2 * bulk);
    shapes.moveTo(frontFoot.x - 2, frontFoot.y);
    shapes.lineTo(frontFoot.x + 7, frontFoot.y);
    shapes.lineTo(frontFoot.x + 1, frontFoot.y - 3.5);
    shapes.closePath();
    const thigh = (s.frontLeg[0] + s.backLeg[0]) / 2;
    const hemDrop = 15;
    const hemCenter = { x: hip.x + Math.sin(thigh) * hemDrop, y: hip.y + Math.cos(thigh) * hemDrop * 0.9 };
    const flare = 10 * bulk + Math.abs(s.frontLeg[0] - s.backLeg[0]) * 5;
    shapes.moveTo(waist.x - across.x * (ww + 0.5), waist.y - across.y * (ww + 0.5));
    shapes.lineTo(hemCenter.x - flare, hemCenter.y);
    for (let index = 1; index <= 5; index += 1) {
      const k = index / 5;
      shapes.lineTo(hemCenter.x - flare + flare * 2 * k - flare * 0.2, hemCenter.y + (index % 2 === 0 ? 0 : -2.5));
    }
    shapes.lineTo(hemCenter.x + flare, hemCenter.y);
    shapes.lineTo(waist.x + across.x * (ww + 0.5), waist.y + across.y * (ww + 0.5));
    shapes.closePath();
    folds.moveTo(waist.x - across.x * ww, waist.y - across.y * ww);
    folds.lineTo(waist.x + across.x * ww, waist.y + across.y * ww);
    for (const k of [-0.45, 0, 0.45]) {
      folds.moveTo(waist.x + k * 6, waist.y + 3);
      folds.lineTo(hemCenter.x + k * flare * 0.8, hemCenter.y - 1.5);
    }
  }

  // head, neck, face
  shapes.moveTo(neck.x - 2.6, neck.y + 2);
  shapes.lineTo(neck.x + 2.6, neck.y + 2);
  shapes.lineTo(head.x + 2, head.y + 4);
  shapes.lineTo(head.x - 2, head.y + 4);
  shapes.closePath();
  const hr = 5.4 * (giant ? 1.15 : 1);
  shapes.ellipse(head.x, head.y, hr * 0.95, hr * 1.2, headAngle, 0, Math.PI * 2);
  const face = { x: Math.cos(headAngle), y: Math.sin(headAngle) };
  const nose = { x: head.x + face.x * hr * 0.9, y: head.y + face.y * hr * 0.9 };
  // brow, nose and chin in profile, overlapping the face so they read as one
  shapes.moveTo(head.x + face.x * hr * 0.4 - face.y * hr * 0.5, head.y + face.y * hr * 0.4 - hr * 0.5);
  shapes.lineTo(nose.x + face.x * 2.2, nose.y + face.y * 2.2 + 1.2);
  shapes.lineTo(nose.x + face.x * 0.6, nose.y + 2.6);
  shapes.lineTo(head.x + face.x * hr * 0.85, head.y + hr * 0.85);
  shapes.lineTo(head.x + face.x * hr * 0.2, head.y + hr * 0.9);
  shapes.closePath();
  if (style === "warrior") {
    // crested helmet
    shapes.moveTo(head.x - hr * 1.05, head.y + 1);
    shapes.bezierCurveTo(head.x - hr * 1.2, head.y - hr * 1.7, head.x + hr * 1.2, head.y - hr * 1.7, head.x + hr * 1.15, head.y - 0.5);
    shapes.closePath();
    shapes.moveTo(head.x - hr * 1.55, head.y - hr * 0.2);
    shapes.bezierCurveTo(head.x - hr * 2.0, head.y - hr * 2.5, head.x + hr * 0.5, head.y - hr * 3.0, head.x + hr * 1.25, head.y - hr * 1.6);
    shapes.bezierCurveTo(head.x + hr * 0.5, head.y - hr * 1.7, head.x - hr * 0.4, head.y - hr * 1.5, head.x - hr * 0.7, head.y - hr * 0.9);
    shapes.closePath();
  } else if (style === "woman") {
    // hair gathered high, falling down the back
    shapes.ellipse(head.x - hr * 0.5, head.y - hr * 0.9, hr * 0.7, hr * 0.55, 0, 0, Math.PI * 2);
    shapes.moveTo(head.x - hr * 0.6, head.y - hr * 0.6);
    shapes.bezierCurveTo(head.x - hr * 2 - wind * 4, head.y + hr * 1.5, head.x - hr * 2.2 - wind * 6, head.y + hr * 3.6, head.x - hr * 1.6 - wind * 8, head.y + hr * 5);
    shapes.bezierCurveTo(head.x - hr * 0.8, head.y + hr * 3, head.x - hr * 0.4, head.y + hr * 1.4, head.x, head.y);
    shapes.closePath();
  } else {
    // curls
    for (const [dx, dy] of [
      [-0.7, -0.8],
      [0, -1.05],
      [0.6, -0.9],
      [-1, -0.1],
    ]) {
      shapes.moveTo(head.x + dx * hr + hr * 0.45, head.y + dy * hr);
      shapes.arc(head.x + dx * hr, head.y + dy * hr, hr * 0.45, 0, Math.PI * 2);
    }
    if (style === "elder" || giant) {
      shapes.moveTo(head.x + face.x * hr * 0.2 - 2, head.y + hr * 0.6);
      shapes.bezierCurveTo(head.x + 1, head.y + hr * 2.4, head.x + face.x * hr * 1.2, head.y + hr * 2.1, nose.x, nose.y + 3);
      shapes.closePath();
    }
  }

  // near arm, in front of the body
  limb(shapes.parts, shoulder.x + 2, shoulder.y, frontElbow.x, frontElbow.y, 3.4 * bulk, 2.8 * bulk);
  limb(shapes.parts, frontElbow.x, frontElbow.y, frontHand.x, frontHand.y, 2.8 * bulk, 2.1 * bulk);

  // props
  let flame: { x: number; y: number } | null = null;
  const angleOf = (a: number) => ({ x: Math.sin(a), y: -Math.cos(a) });
  switch (s.prop) {
    case "spear":
    case "staff": {
      const dirSpear = angleOf(s.propAngle);
      const length = s.prop === "spear" ? (pose === "lunge" ? 96 : 120) : 96;
      const grip = s.prop === "spear" ? (pose === "lunge" ? 0.55 : 0.62) : 0.75;
      const tail = { x: frontHand.x - dirSpear.x * length * (1 - grip), y: frontHand.y - dirSpear.y * length * (1 - grip) };
      const tip = { x: frontHand.x + dirSpear.x * length * grip, y: frontHand.y + dirSpear.y * length * grip };
      if (s.prop === "staff" && pose !== "hunch") {
        tail.y = Math.min(tail.y, 0);
      }
      sticks.push({ a: tail, b: tip, width: s.prop === "spear" ? 1.5 : 2 });
      if (s.prop === "spear") {
        const side = { x: -dirSpear.y, y: dirSpear.x };
        shapes.moveTo(tip.x + dirSpear.x * 9, tip.y + dirSpear.y * 9);
        shapes.lineTo(tip.x + side.x * 2.6, tip.y + side.y * 2.6);
        shapes.lineTo(tip.x - side.x * 2.6, tip.y - side.y * 2.6);
        shapes.closePath();
      }
      break;
    }
    case "sword": {
      const along = angleOf(s.propAngle || 0.95);
      const side = { x: -along.y, y: along.x };
      const hilt = { x: frontHand.x + along.x * 2.5, y: frontHand.y + along.y * 2.5 };
      shapes.moveTo(hilt.x + side.x * 1.7, hilt.y + side.y * 1.7);
      shapes.quadraticCurveTo(hilt.x + along.x * 21 + side.x * 2.7, hilt.y + along.y * 21 + side.y * 2.7, hilt.x + along.x * 32, hilt.y + along.y * 32);
      shapes.quadraticCurveTo(hilt.x + along.x * 21 - side.x * 2.7, hilt.y + along.y * 21 - side.y * 2.7, hilt.x - side.x * 1.7, hilt.y - side.y * 1.7);
      shapes.closePath();
      sticks.push({ a: { x: hilt.x + side.x * 4, y: hilt.y + side.y * 4 }, b: { x: hilt.x - side.x * 4, y: hilt.y - side.y * 4 }, width: 1.5 });
      break;
    }
    case "oar": {
      const blade = down(s.propAngle, 1);
      const from = { x: backHand.x - blade.x * 10, y: backHand.y - blade.y * 10 };
      const to = { x: frontHand.x + blade.x * 78, y: frontHand.y + blade.y * 78 };
      sticks.push({ a: from, b: to, width: 1.8 });
      limb(shapes.parts, to.x - blade.x * 16, to.y - blade.y * 16, to.x, to.y, 1.5, 3.6);
      break;
    }
    case "torch": {
      const top = { x: frontHand.x + 1, y: frontHand.y - 15 };
      sticks.push({ a: { x: frontHand.x - 1, y: frontHand.y + 4 }, b: top, width: 1.8 });
      flame = top;
      break;
    }
    case "cup":
      shapes.moveTo(frontHand.x - 5, frontHand.y - 4);
      shapes.quadraticCurveTo(frontHand.x, frontHand.y + 2, frontHand.x + 5, frontHand.y - 4);
      shapes.closePath();
      sticks.push({ a: { x: frontHand.x, y: frontHand.y - 1 }, b: { x: frontHand.x, y: frontHand.y + 2 }, width: 1.2 });
      break;
    case "bow": {
      shapes.moveTo(frontHand.x - 1, frontHand.y - 26);
      shapes.quadraticCurveTo(frontHand.x + 12, frontHand.y, frontHand.x - 1, frontHand.y + 26);
      shapes.quadraticCurveTo(frontHand.x + 8, frontHand.y, frontHand.x - 1, frontHand.y - 26);
      shapes.closePath();
      sticks.push({ a: { x: frontHand.x - 1, y: frontHand.y - 26 }, b: backHand, width: 0.5 });
      sticks.push({ a: backHand, b: { x: frontHand.x - 1, y: frontHand.y + 26 }, width: 0.5 });
      break;
    }
    default:
      break;
  }

  if (s.shield) {
    const center = { x: shoulder.x + 8 + Math.sin(s.lean) * 4, y: shoulder.y + 16 };
    shapes.moveTo(center.x + 12, center.y);
    shapes.ellipse(center.x, center.y, 5.5, 12.5, 0, 0, Math.PI * 2);
    folds.moveTo(center.x + 3, center.y - 9);
    folds.quadraticCurveTo(center.x + 5.5, center.y, center.x + 3, center.y + 9);
  }

  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(unit * dir, unit);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const rimWidth = 1.7 / unit;
  // Far limbs first, outlined and filled, then everything nearer over them:
  // only outer edges keep their rim, so no joints show through the figure.
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = rimWidth;
    for (const part of behind.parts) ctx.stroke(part);
  }
  ctx.fillStyle = fill;
  for (const part of behind.parts) ctx.fill(part);
  if (rim) {
    for (const part of shapes.parts) ctx.stroke(part);
    for (const stick of sticks) {
      ctx.lineWidth = stick.width + rimWidth;
      ctx.beginPath();
      ctx.moveTo(stick.a.x, stick.a.y);
      ctx.lineTo(stick.b.x, stick.b.y);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = fill;
  for (const part of shapes.parts) ctx.fill(part);
  for (const stick of sticks) {
    ctx.lineWidth = stick.width;
    ctx.beginPath();
    ctx.moveTo(stick.a.x, stick.a.y);
    ctx.lineTo(stick.b.x, stick.b.y);
    ctx.stroke();
  }
  if (rim) {
    ctx.globalAlpha *= 0.45;
    ctx.strokeStyle = rim;
    ctx.lineWidth = rimWidth * 0.65;
    ctx.stroke(folds);
  }
  ctx.restore();

  if (flame) {
    const fx = x + flame.x * unit * dir;
    const fy = ground + flame.y * unit;
    const flicker = 0.8 + 0.2 * Math.sin(time * 13 + x);
    glow(ctx, fx, fy - 4 * unit, 26 * unit, "rgba(255, 160, 80, 0.9)", 0.7 * flicker);
    ctx.save();
    ctx.fillStyle = "#ffc874";
    ctx.beginPath();
    ctx.moveTo(fx - 3 * unit, fy);
    ctx.quadraticCurveTo(fx - 3 * unit, fy - 7 * unit * flicker, fx + Math.sin(time * 9) * unit, fy - 12 * unit * flicker);
    ctx.quadraticCurveTo(fx + 3 * unit, fy - 6 * unit, fx + 3 * unit, fy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Animals and birds.

/** Strokes every part's rim, then fills every part, so only the outer rim shows. */
function finish(ctx: Ctx, shape: Shape, fill: string, rim: string | null, rimWidth: number, folds?: Path2D) {
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = rimWidth;
    ctx.lineJoin = "round";
    for (const part of shape.parts) ctx.stroke(part);
  }
  ctx.fillStyle = fill;
  for (const part of shape.parts) ctx.fill(part);
  if (rim && folds) {
    ctx.save();
    ctx.globalAlpha *= 0.4;
    ctx.strokeStyle = rim;
    ctx.lineWidth = rimWidth * 0.6;
    ctx.stroke(folds);
    ctx.restore();
  }
}

/** A gull or crow in flight; `flap` is a phase in radians. Span in px. */
export function drawBird(ctx: Ctx, x: number, y: number, span: number, flap: number, dir: 1 | -1, fill: string, rim: string | null) {
  const half = span / 2;
  const lift = Math.sin(flap);
  const shape = new Shape();
  // wings: gull-shaped, the tips sweep up and down
  for (const side of [-1, 1]) {
    const tip = { x: x + side * half, y: y - lift * half * 0.55 };
    const elbow = { x: x + side * half * 0.42, y: y - lift * half * 0.32 - half * 0.08 };
    shape.moveTo(x, y);
    shape.quadraticCurveTo(elbow.x - side * half * 0.05, elbow.y - half * 0.12, elbow.x, elbow.y);
    shape.quadraticCurveTo(tip.x - side * half * 0.25, tip.y - half * 0.05, tip.x, tip.y);
    shape.quadraticCurveTo(tip.x - side * half * 0.3, tip.y + half * 0.12, elbow.x, elbow.y + half * 0.12);
    shape.quadraticCurveTo(x + side * half * 0.15, y + half * 0.12, x, y + half * 0.08);
    shape.closePath();
  }
  shape.ellipse(x + dir * half * 0.05, y + half * 0.04, half * 0.2, half * 0.07, 0, 0, Math.PI * 2);
  shape.moveTo(x + dir * half * 0.26, y + half * 0.02);
  shape.arc(x + dir * half * 0.24, y + half * 0.02, half * 0.06, 0, Math.PI * 2);
  finish(ctx, shape, fill, rim, Math.max(1, span * 0.03));
}

/** A bat: jagged wings, quick wingbeat. */
export function drawBat(ctx: Ctx, x: number, y: number, span: number, flap: number, fill: string, rim: string | null) {
  const half = span / 2;
  const lift = Math.sin(flap) * half * 0.5;
  const shape = new Shape();
  for (const side of [-1, 1]) {
    shape.moveTo(x, y);
    shape.lineTo(x + side * half * 0.4, y - lift - half * 0.15);
    shape.lineTo(x + side * half, y - lift * 1.2);
    shape.lineTo(x + side * half * 0.8, y - lift * 0.6 + half * 0.12);
    shape.lineTo(x + side * half * 0.6, y - lift * 0.3 + half * 0.04);
    shape.lineTo(x + side * half * 0.42, y - lift * 0.2 + half * 0.16);
    shape.lineTo(x + side * half * 0.2, y + half * 0.06);
    shape.closePath();
  }
  shape.ellipse(x, y + half * 0.04, half * 0.1, half * 0.16, 0, 0, Math.PI * 2);
  finish(ctx, shape, fill, rim, Math.max(1, span * 0.03));
}

function legs(shape: Shape, points: number[], ground: number, top: number, width: number, walk: number) {
  points.forEach((px, index) => {
    const swing = Math.sin(walk + (index % 2 === 0 ? 0 : Math.PI)) * width * 1.8;
    limb(shape.parts, px, top, px + swing, ground, width, width * 0.7);
  });
}

/** A sheep (the Cyclops's flock): a woolly cloud on thin legs. h = height at the back. */
export function drawSheep(ctx: Ctx, x: number, ground: number, h: number, dir: 1 | -1, walk: number, fill: string, rim: string | null) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(dir, 1);
  const shape = new Shape();
  const folds = new Path2D();
  const bodyY = -h * 0.62;
  const bob = Math.abs(Math.sin(walk)) * h * 0.02;
  legs(shape, [-h * 0.42, -h * 0.28, h * 0.22, h * 0.36], 0, bodyY + h * 0.1, h * 0.045, walk);
  for (const [dx, dy, r] of [
    [-0.45, 0, 0.24],
    [-0.2, -0.12, 0.27],
    [0.08, -0.1, 0.27],
    [0.32, -0.02, 0.24],
    [-0.1, 0.1, 0.26],
    [0.2, 0.1, 0.24],
  ]) {
    shape.moveTo(dx * h + r * h, bodyY + dy * h - bob);
    shape.arc(dx * h, bodyY + dy * h - bob, r * h, 0, Math.PI * 2);
    folds.moveTo(dx * h + r * h * 0.6, bodyY + dy * h - bob);
    folds.arc(dx * h, bodyY + dy * h - bob, r * h * 0.6, 0, Math.PI * 0.9);
  }
  // head, low and forward
  shape.ellipse(h * 0.62, bodyY - h * 0.02 - bob, h * 0.17, h * 0.1, 0.5, 0, Math.PI * 2);
  shape.ellipse(h * 0.5, bodyY - h * 0.1 - bob, h * 0.06, h * 0.03, -0.4, 0, Math.PI * 2);
  finish(ctx, shape, fill, rim, Math.max(1.2, h * 0.02), folds);
  ctx.restore();
}

/** One of Helios's cattle: deep body, lyre horns. h = shoulder height. */
export function drawCow(ctx: Ctx, x: number, ground: number, h: number, dir: 1 | -1, walk: number, fill: string, rim: string | null) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(dir, 1);
  const shape = new Shape();
  const top = -h;
  legs(shape, [-h * 0.62, -h * 0.48, h * 0.38, h * 0.52], 0, top + h * 0.45, h * 0.06, walk);
  shape.moveTo(-h * 0.78, top + h * 0.2);
  shape.quadraticCurveTo(-h * 0.7, top - h * 0.05, -h * 0.2, top + h * 0.02);
  shape.quadraticCurveTo(h * 0.35, top - h * 0.12, h * 0.6, top + h * 0.02);
  shape.lineTo(h * 0.68, top + h * 0.55);
  shape.quadraticCurveTo(0, top + h * 0.72, -h * 0.72, top + h * 0.58);
  shape.closePath();
  // tail
  shape.moveTo(-h * 0.77, top + h * 0.15);
  shape.quadraticCurveTo(-h * 0.9, top + h * 0.45, -h * 0.84 + Math.sin(walk * 0.5) * h * 0.04, top + h * 0.7);
  shape.lineTo(-h * 0.8, top + h * 0.7);
  shape.quadraticCurveTo(-h * 0.86, top + h * 0.45, -h * 0.74, top + h * 0.2);
  shape.closePath();
  // head and horns
  const nod = Math.sin(walk) * h * 0.02;
  shape.moveTo(h * 0.58, top + h * 0.05);
  shape.lineTo(h * 0.92, top + h * 0.22 + nod);
  shape.lineTo(h * 0.95, top + h * 0.42 + nod);
  shape.lineTo(h * 0.82, top + h * 0.45 + nod);
  shape.lineTo(h * 0.62, top + h * 0.4);
  shape.closePath();
  // lyre horns: out, then up
  shape.moveTo(h * 0.76, top + h * 0.14 + nod);
  shape.quadraticCurveTo(h * 0.6, top + h * 0.06 + nod, h * 0.66, top - h * 0.1 + nod);
  shape.quadraticCurveTo(h * 0.66, top + h * 0.04 + nod, h * 0.8, top + h * 0.12 + nod);
  shape.closePath();
  shape.moveTo(h * 0.84, top + h * 0.15 + nod);
  shape.quadraticCurveTo(h * 1.0, top + h * 0.08 + nod, h * 0.96, top - h * 0.08 + nod);
  shape.quadraticCurveTo(h * 0.98, top + h * 0.06 + nod, h * 0.86, top + h * 0.19 + nod);
  shape.closePath();
  finish(ctx, shape, fill, rim, Math.max(1.2, h * 0.02));
  ctx.restore();
}

/** A seal's head and neck breaking the water, rings spreading around it. */
export function drawSeal(ctx: Ctx, x: number, water: number, size: number, rise: number, time: number, fill: string, rim: string | null) {
  if (rise > 0.02) {
    const shape = new Shape();
    const lift = size * 1.15 * rise;
    const tilt = Math.sin(time * 0.9) * 0.15;
    // neck
    shape.moveTo(x - size * 0.34, water + 2);
    shape.quadraticCurveTo(x - size * 0.4, water - lift * 0.55, x - size * 0.16, water - lift * 0.8);
    shape.lineTo(x + size * 0.22, water - lift * 0.75);
    shape.quadraticCurveTo(x + size * 0.32, water - lift * 0.4, x + size * 0.3, water + 2);
    shape.closePath();
    // round head, snout to the side
    const hx = x + size * 0.04;
    const hy = water - lift * 0.82;
    shape.ellipse(hx, hy, size * 0.3, size * 0.27, tilt, 0, Math.PI * 2);
    shape.ellipse(hx + size * 0.28, hy + size * 0.08, size * 0.17, size * 0.12, tilt + 0.2, 0, Math.PI * 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - size * 2, water - size * 3, size * 4, size * 3);
    ctx.clip();
    finish(ctx, shape, fill, rim, Math.max(1, size * 0.05));
    // an eye catching the light
    ctx.fillStyle = "rgba(230, 240, 240, 0.8)";
    ctx.beginPath();
    ctx.arc(hx + size * 0.1, hy - size * 0.06, Math.max(0.8, size * 0.035), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  for (let ring = 0; ring < 2; ring += 1) {
    const k = (time * 0.6 + ring * 0.5) % 1;
    ctx.strokeStyle = `rgba(210, 232, 236, ${0.35 * (1 - k) * Math.max(0.3, rise)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, water, size * (0.5 + k * 1.2), size * (0.12 + k * 0.25), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Argos, the old dog by the gate: lying like a sphinx, lifting his head, tail stirring. */
export function drawDog(ctx: Ctx, x: number, ground: number, length: number, dir: 1 | -1, time: number, fill: string, rim: string | null) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(dir, 1);
  const L = length;
  const look = Math.max(0, Math.sin(time * 0.5)) ** 2;
  const shape = new Shape();
  // haunch and back
  shape.moveTo(-L * 0.42, 0);
  shape.bezierCurveTo(-L * 0.5, -L * 0.3, -L * 0.2, -L * 0.34, L * 0.05, -L * 0.27);
  shape.quadraticCurveTo(L * 0.2, -L * 0.25, L * 0.24, -L * 0.18);
  shape.lineTo(L * 0.22, 0);
  shape.closePath();
  // forelegs stretched out on the stones
  shape.moveTo(L * 0.12, -L * 0.09);
  shape.lineTo(L * 0.5, -L * 0.05);
  shape.lineTo(L * 0.52, 0);
  shape.lineTo(L * 0.1, 0);
  shape.closePath();
  // neck and head, rising when he hears his master
  const hx = L * 0.28;
  const hy = -L * (0.3 + 0.1 * look);
  shape.moveTo(L * 0.12, -L * 0.24);
  shape.quadraticCurveTo(L * 0.18, -L * 0.34 - L * 0.06 * look, hx, hy);
  shape.lineTo(hx + L * 0.04, hy + L * 0.12);
  shape.lineTo(L * 0.2, -L * 0.12);
  shape.closePath();
  shape.ellipse(hx, hy, L * 0.085, L * 0.075, 0, 0, Math.PI * 2);
  shape.moveTo(hx + L * 0.04, hy - L * 0.03);
  shape.lineTo(hx + L * 0.2, hy + L * 0.025);
  shape.lineTo(hx + L * 0.19, hy + L * 0.06);
  shape.lineTo(hx + L * 0.03, hy + L * 0.06);
  shape.closePath();
  // ears, drooping
  shape.moveTo(hx - L * 0.06, hy - L * 0.04);
  shape.quadraticCurveTo(hx - L * 0.1, hy + L * 0.02, hx - L * 0.06, hy + L * 0.09);
  shape.lineTo(hx - L * 0.02, hy - L * 0.02);
  shape.closePath();
  // tail
  const wag = Math.sin(time * 6) * look * 0.5;
  shape.moveTo(-L * 0.42, -L * 0.08);
  shape.quadraticCurveTo(-L * 0.6, -L * 0.1 - wag * L * 0.2, -L * 0.68, -L * 0.01 - wag * L * 0.2);
  shape.lineTo(-L * 0.64, 0);
  shape.quadraticCurveTo(-L * 0.56, -L * 0.05, -L * 0.4, -L * 0.03);
  shape.closePath();
  const folds = new Path2D();
  folds.moveTo(-L * 0.28, -L * 0.24);
  folds.quadraticCurveTo(-L * 0.36, -L * 0.1, -L * 0.24, -L * 0.02);
  folds.moveTo(-L * 0.05, -L * 0.24);
  folds.quadraticCurveTo(0, -L * 0.14, -L * 0.04, -L * 0.04);
  finish(ctx, shape, fill, rim, Math.max(1.2, L * 0.02), folds);
  ctx.restore();
}

/** Athena's owl on a branch: ear tufts, blinking amber eyes, a turning head. */
export function drawOwl(ctx: Ctx, x: number, y: number, h: number, time: number, fill: string, rim: string | null) {
  const turn = Math.sin(time * 0.35) * 0.5;
  const shape = new Shape();
  shape.ellipse(x, y - h * 0.32, h * 0.25, h * 0.36, 0, 0, Math.PI * 2);
  shape.ellipse(x + turn * h * 0.05, y - h * 0.78, h * 0.2, h * 0.17, 0, 0, Math.PI * 2);
  for (const side of [-1, 1]) {
    shape.moveTo(x + turn * h * 0.05 + side * h * 0.1, y - h * 0.88);
    shape.lineTo(x + turn * h * 0.05 + side * h * 0.2, y - h * 1.02);
    shape.lineTo(x + turn * h * 0.05 + side * h * 0.19, y - h * 0.82);
    shape.closePath();
  }
  shape.moveTo(x - h * 0.1, y);
  shape.lineTo(x - h * 0.02, y + h * 0.18);
  shape.lineTo(x + h * 0.06, y);
  shape.closePath();
  const folds = new Path2D();
  for (let row = 0; row < 3; row += 1) {
    folds.moveTo(x - h * 0.15, y - h * (0.22 + row * 0.12));
    folds.quadraticCurveTo(x, y - h * (0.16 + row * 0.12), x + h * 0.15, y - h * (0.22 + row * 0.12));
  }
  finish(ctx, shape, fill, rim, Math.max(1, h * 0.03), folds);
  const blink = time % 5 < 0.15;
  if (!blink) {
    for (const side of [-1, 1]) {
      const ex = x + turn * h * 0.12 + side * h * 0.085;
      const ey = y - h * 0.8;
      glow(ctx, ex, ey, h * 0.12, "rgba(255, 190, 90, 0.9)", 0.6);
      ctx.fillStyle = "#ffcf7a";
      ctx.beginPath();
      ctx.arc(ex, ey, h * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
