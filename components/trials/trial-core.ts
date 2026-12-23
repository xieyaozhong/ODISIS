// Interactive trials: four short canvas games played inside key scenes.
// This file is pure simulation (no DOM), so each game can be driven by a
// test bot in Node. Drawing lives in trial-draw.ts, the React shell in
// TrialOverlay.tsx.

export type TrialId = "cyclops" | "strait" | "bow" | "gate";
export type Stars = 0 | 1 | 2 | 3;
export type StatKey = "wit" | "hearts" | "wrath";
export type TrialStats = Record<StatKey, number>;

export type TrialDefinition = {
  id: TrialId;
  sceneId: string;
  kind: "trial" | "battle";
  kicker: string;
  title: string;
  teaser: string;
  goal: string;
  controls: { pointer: string; keys: string };
  /** What 1, 2 and 3 stars mean. */
  stars: [string, string, string];
  theme: "monster" | "storm" | "battle";
};

export const TRIALS: Record<TrialId, TrialDefinition> = {
  cyclops: {
    id: "cyclops",
    sceneId: "s04",
    kind: "trial",
    kicker: "第四歌・試煉",
    title: "羊腹之下",
    teaser: "抓緊羊腹，從瞎眼巨人的手下溜出洞口。",
    goal: "六名同伴各自抓緊一頭公羊的肚腹。瞎眼巨人坐在洞口，用手摸過每一頭羊的背——在他的手落下前換到另一列。",
    controls: { pointer: "點公羊上方或下方換列", keys: "↑ ↓ 或 W S 換列" },
    stars: ["逃出 2 人", "逃出 4 人", "六人全數逃出"],
    theme: "monster",
  },
  strait: {
    id: "strait",
    sceneId: "s13",
    kind: "trial",
    kicker: "第十三歌・試煉",
    title: "刀鋒潮流",
    teaser: "在漩渦與海怪之間掌舵，盡量保住槳手。",
    goal: "左邊是吞船漩渦，右邊是六首海怪。沿著細如刀鋒的第三道潮流掌舵，盡量保住槳手。",
    controls: { pointer: "按住並左右拖曳掌舵", keys: "← → 或 A D 掌舵" },
    stars: ["船沒有沉", "損失不超過 3 名槳手", "損失不超過 1 名槳手"],
    theme: "storm",
  },
  bow: {
    id: "bow",
    sceneId: "s21",
    kind: "trial",
    kicker: "第二十一歌・試煉",
    title: "十二斧",
    teaser: "拉滿舊弓，讓一支箭穿過十二柄斧。",
    goal: "拉滿舊弓，在準星掠過斧孔連線的那一刻放弦。拉得太久，手臂會開始發抖。三支箭，取最好的一支。",
    controls: { pointer: "按住拉弓，放開放箭", keys: "按住空白鍵拉弓，放開放箭" },
    stars: ["穿過 5 斧", "穿過 9 斧", "穿過全部 12 斧"],
    theme: "battle",
  },
  gate: {
    id: "gate",
    sceneId: "s22",
    kind: "battle",
    kicker: "第二十二歌・戰役",
    title: "宮門箭雨",
    teaser: "守住廣場上的盾牆，擋下三波求婚者。",
    goal: "求婚者分三波衝出宮門。點選敵人放箭、先解決標槍手，守住廣場上的盾牆。雅典娜之盾能讓敵陣凍結一次。",
    controls: { pointer: "點敵人放箭，按「雅典娜之盾」凍結敵陣", keys: "空白鍵射最近的敵人，E 舉盾" },
    stars: ["防線未破", "防線剩 5 以上", "防線剩 8 以上"],
    theme: "battle",
  },
};

export const TRIAL_BY_SCENE: Record<string, TrialId> = Object.fromEntries(
  Object.values(TRIALS).map((trial) => [trial.sceneId, trial.id]),
);

export function trialFlag(id: TrialId) {
  return `trial_${id}`;
}

// ---------------------------------------------------------------------------
// Rewards: good play steadies the voyage — extreme stats drift back toward 5.

export type RewardChange = { stat: StatKey; from: number; to: number };

export function trialReward(stats: TrialStats, stars: Stars) {
  const steps = stars >= 3 ? 2 : stars === 2 ? 1 : 0;
  const order: StatKey[] = ["wit", "hearts", "wrath"];
  const ranked = order
    .map((stat, index) => ({ stat, index, distance: Math.abs(stats[stat] - 5) }))
    .filter((entry) => entry.distance > 0)
    .sort((a, b) => b.distance - a.distance || a.index - b.index)
    .slice(0, steps);
  const next = { ...stats };
  const changes: RewardChange[] = ranked.map(({ stat }) => {
    const from = stats[stat];
    const to = from + (from > 5 ? -1 : 1);
    next[stat] = to;
    return { stat, from, to };
  });
  return { stats: next, changes };
}

export const STAT_LABELS: Record<StatKey, string> = { wit: "智謀", hearts: "人心", wrath: "神怒" };

// ---------------------------------------------------------------------------
// Shared game plumbing.

export type TrialInput = {
  pointerX: number;
  pointerY: number;
  pointerDown: boolean;
  /** Pointer presses this frame (virtual coordinates). */
  taps: Array<{ x: number; y: number }>;
  left: boolean;
  right: boolean;
  /** Key edges this frame. */
  upPressed: boolean;
  downPressed: boolean;
  action: boolean;
  actionPressed: boolean;
  specialPressed: boolean;
};

export function emptyInput(): TrialInput {
  return {
    pointerX: 0,
    pointerY: 0,
    pointerDown: false,
    taps: [],
    left: false,
    right: false,
    upPressed: false,
    downPressed: false,
    action: false,
    actionPressed: false,
    specialPressed: false,
  };
}

export type TrialEvent =
  | "draw"
  | "release"
  | "ring"
  | "thunk"
  | "perfect"
  | "warn"
  | "pat"
  | "caught"
  | "escape"
  | "bite"
  | "sunk"
  | "arrow"
  | "hit"
  | "shield"
  | "lineHit"
  | "wave"
  | "aegis"
  | "victory"
  | "defeat";

export type HudItem = { label: string; value: string; tone?: "good" | "bad" };

export const TRIAL_WIDTH = 720;

/** On an upright screen the picture stays this short, and the rest is kept for the thumbs; only the sea takes it all. */
export const TRIAL_TALLEST: Record<TrialId, number> = { bow: 440, gate: 520, cyclops: 900, strait: 1180 };
const PADS = 230; // CSS pixels under the cave, for the two pads

export function trialHeight(viewWidth: number, viewHeight: number, tallest = 1180) {
  const ratio = viewHeight / Math.max(1, viewWidth);
  return Math.round(Math.min(tallest, Math.max(405, TRIAL_WIDTH * ratio)));
}

/** The height a trial is played at on a stage of this size (CSS pixels). */
export function stageHeight(id: TrialId, viewWidth: number, viewHeight: number) {
  const pads = id === "cyclops" && viewHeight > viewWidth ? PADS : 0;
  return trialHeight(viewWidth, viewHeight - pads, TRIAL_TALLEST[id]);
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

// ---------------------------------------------------------------------------
// 十二斧 — draw, steady, release.

export const BOW_RINGS = 12;
export const RING_RADIUS = 5.5;

export class BowTrial {
  readonly id = "bow" as const;
  readonly width = TRIAL_WIDTH;
  readonly height: number;
  time = 0;
  done = false;
  arrowsLeft = 3;
  best = 0;
  lastRings: number | null = null;
  drawing = false;
  drawTime = 0;
  power = 0;
  readonly archerX = 96;
  readonly groundY: number;
  readonly ringY: number;
  readonly ringXs: number[];
  ringFlash: number[] = Array(BOW_RINGS).fill(-10);
  arrow: { x: number; y0: number; x0: number; power: number; passed: number; stopX: number | null; t: number } | null =
    null;
  pause = 0;
  message = "";

  constructor(height: number) {
    this.height = height;
    this.groundY = Math.round(Math.min(height * 0.64, height / 2 + 150));
    this.ringY = this.groundY - 66;
    this.ringXs = Array.from({ length: BOW_RINGS }, (_, index) => 290 + (index * 380) / (BOW_RINGS - 1));
  }

  sway(time = this.time) {
    const fatigue = this.drawTime > 2.4 ? 1 + (this.drawTime - 2.4) * 0.9 : 1;
    const settle = this.drawing ? 1 : 1.35;
    return 22 * fatigue * settle * (0.72 * Math.sin(1.9 * time) + 0.28 * Math.sin(4.3 * time + 1));
  }

  aimY() {
    return this.ringY + this.sway();
  }

  ringOffset(index: number, time = this.time) {
    return 2.2 * Math.sin(1.3 * time + index * 0.7);
  }

  drop(x: number, x0: number, power: number) {
    const span = (x - x0) / (this.ringXs[BOW_RINGS - 1] - x0);
    return (2 + 46 * (1 - power) ** 2) * span * span;
  }

  step(dt: number, input: TrialInput): TrialEvent[] {
    const events: TrialEvent[] = [];
    if (this.done) return events;
    this.time += dt;
    const holding = input.pointerDown || input.action;

    if (this.arrow) {
      const arrow = this.arrow;
      const speed = 1100 + 900 * arrow.power;
      arrow.t += dt;
      const nextX = arrow.x + speed * dt;
      while (arrow.passed < BOW_RINGS && arrow.stopX === null && this.ringXs[arrow.passed] <= nextX) {
        const index = arrow.passed;
        const ringX = this.ringXs[index];
        const y = arrow.y0 + this.drop(ringX, arrow.x0, arrow.power);
        if (Math.abs(y - (this.ringY + this.ringOffset(index))) <= RING_RADIUS) {
          arrow.passed += 1;
          this.ringFlash[index] = this.time;
          events.push("ring");
        } else {
          arrow.stopX = ringX - 7;
          events.push("thunk");
        }
      }
      arrow.x = arrow.stopX ?? Math.min(nextX, this.width - 18);
      if (arrow.stopX !== null || arrow.x >= this.width - 18) {
        this.lastRings = arrow.passed;
        this.best = Math.max(this.best, arrow.passed);
        this.message =
          arrow.passed === BOW_RINGS
            ? "十二斧貫穿"
            : arrow.passed === 0
              ? arrow.power < 0.5
                ? "弓沒有拉滿"
                : "箭撞上第一柄斧"
              : `穿過 ${arrow.passed} 斧`;
        if (arrow.passed === BOW_RINGS) events.push("perfect");
        this.arrow = null;
        this.pause = 1.3;
      }
      return events;
    }

    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0 && (this.arrowsLeft === 0 || this.best === BOW_RINGS)) this.done = true;
      return events;
    }

    if (holding && !this.drawing) {
      this.drawing = true;
      this.drawTime = 0;
      this.message = "";
      events.push("draw");
    }
    if (this.drawing) {
      this.drawTime += dt;
      const fullDraw = Math.min(1, this.drawTime / 1.1);
      this.power = this.drawTime > 2.4 ? Math.max(0.55, 1 - (this.drawTime - 2.4) * 0.25) : fullDraw;
      if (!holding) {
        this.drawing = false;
        this.arrowsLeft -= 1;
        this.arrow = {
          x: this.archerX + 24,
          x0: this.archerX + 24,
          y0: this.aimY(),
          power: this.power,
          passed: 0,
          stopX: null,
          t: 0,
        };
        this.drawTime = 0;
        events.push("release");
      }
    } else {
      this.power = Math.max(0, this.power - dt * 3);
    }
    return events;
  }

  /** How far the string is drawn now; it is slack again once the arrow has left. */
  tension() {
    return this.arrow || this.pause > 0 ? 0 : this.power;
  }

  score() {
    return this.best;
  }

  stars(): Stars {
    if (this.best >= BOW_RINGS) return 3;
    if (this.best >= 9) return 2;
    if (this.best >= 5) return 1;
    return 0;
  }

  hud(): HudItem[] {
    return [
      { label: "箭", value: `${this.arrowsLeft} / 3` },
      { label: "最佳", value: `${this.best} / ${BOW_RINGS}`, tone: this.best === BOW_RINGS ? "good" : undefined },
      {
        label: "張力",
        value: `${Math.round(this.tension() * 100)}%`,
        tone: this.drawTime > 2.4 ? "bad" : this.tension() >= 0.85 ? "good" : undefined,
      },
    ];
  }
}

// ---------------------------------------------------------------------------
// 羊腹之下 — read the blind giant's hand and change lanes.

type Pat = { at: number; lanes: number[]; warn: number; landed: boolean };

export class CyclopsTrial {
  readonly id = "cyclops" as const;
  readonly width = TRIAL_WIDTH;
  readonly height: number;
  readonly runs = 6;
  readonly startX = 70;
  readonly exitX = 610;
  readonly laneGap: number;
  readonly centerY: number;
  time = 0;
  done = false;
  run = 0;
  escaped = 0;
  caught = 0;
  lane = 1;
  laneVisual = 1;
  x = 70;
  runTime = 0;
  pats: Pat[] = [];
  handLanes: number[] = [];
  handTimer = 0;
  pause = 0.8;
  outcome: "escape" | "caught" | null = null;
  message = "";
  private random: () => number;

  constructor(height: number, seed = 4) {
    this.height = height;
    this.laneGap = Math.min(96, Math.round(height * 0.16));
    this.centerY = Math.round(height * 0.56);
    this.random = rng(seed);
    this.planRun();
  }

  laneY(lane: number) {
    return this.centerY + (lane - 1) * this.laneGap;
  }

  speed() {
    return 104 + this.run * 13;
  }

  warnTime() {
    return Math.max(0.58, 0.86 - this.run * 0.05);
  }

  private planRun() {
    const crossing = (this.exitX - this.startX) / this.speed();
    const marks = this.run < 2 ? [0.3, 0.62, 0.93] : this.run < 4 ? [0.24, 0.46, 0.68, 0.93] : [0.2, 0.38, 0.55, 0.72, 0.93];
    this.pats = marks.map((mark, index) => {
      const last = index === marks.length - 1;
      const first = Math.floor(this.random() * 3);
      const lanes = last ? [first, (first + 1 + Math.floor(this.random() * 2)) % 3] : [first];
      return { at: mark * crossing, lanes, warn: this.warnTime(), landed: false };
    });
  }

  /** Lanes the hand is feeling for right now (warning or landing). */
  threatened() {
    return this.pats.filter(
      (pat) => !pat.landed && this.runTime >= pat.at - pat.warn && this.runTime < pat.at,
    );
  }

  step(dt: number, input: TrialInput): TrialEvent[] {
    const events: TrialEvent[] = [];
    if (this.done) return events;
    this.time += dt;
    this.laneVisual += (this.lane - this.laneVisual) * Math.min(1, dt * 16);
    if (this.handTimer > 0) this.handTimer -= dt;

    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0) {
        if (this.run >= this.runs) {
          this.done = true;
        } else {
          this.outcome = null;
          this.message = "";
          this.x = this.startX;
          this.runTime = 0;
          this.lane = 1;
          this.laneVisual = 1;
          this.planRun();
        }
      }
      return events;
    }

    let move = 0;
    if (input.upPressed) move -= 1;
    if (input.downPressed) move += 1;
    for (const tap of input.taps) {
      const ramY = this.laneY(this.lane);
      if (tap.y < ramY - 24) move -= 1;
      else if (tap.y > ramY + 24) move += 1;
    }
    if (move !== 0) this.lane = clamp(this.lane + Math.sign(move), 0, 2);

    this.runTime += dt;
    this.x = Math.min(this.exitX, this.x + this.speed() * dt);

    for (const pat of this.pats) {
      if (!pat.landed && this.runTime >= pat.at - pat.warn && this.runTime - dt < pat.at - pat.warn) {
        events.push("warn");
      }
      if (!pat.landed && this.runTime >= pat.at) {
        pat.landed = true;
        this.handLanes = pat.lanes;
        this.handTimer = 0.38;
        events.push("pat");
        if (pat.lanes.includes(this.lane)) {
          this.caught += 1;
          this.outcome = "caught";
          this.message = "巨人摸到了你的人";
          events.push("caught");
          this.finishRun();
          return events;
        }
      }
    }

    if (this.x >= this.exitX) {
      this.escaped += 1;
      this.outcome = "escape";
      this.message = this.escaped === this.runs ? "六人全數逃出" : "又一人逃出洞口";
      events.push("escape");
      this.finishRun();
    }
    return events;
  }

  private finishRun() {
    this.run += 1;
    this.pause = 1.1;
  }

  score() {
    return this.escaped;
  }

  stars(): Stars {
    if (this.escaped >= 6) return 3;
    if (this.escaped >= 4) return 2;
    if (this.escaped >= 2) return 1;
    return 0;
  }

  hud(): HudItem[] {
    return [
      { label: "逃出", value: `${this.escaped} / ${this.runs}`, tone: "good" },
      { label: "被抓", value: `${this.caught}`, tone: this.caught > 0 ? "bad" : undefined },
      { label: "公羊", value: `${Math.min(this.run + 1, this.runs)} / ${this.runs}` },
    ];
  }
}

// ---------------------------------------------------------------------------
// 刀鋒潮流 — steer between the whirlpool (left) and the six-headed monster (right).

type Head = { d: number; reach: number; lunge: number; struck: boolean };
type Whirl = { d: number; x: number };
type Rock = { d: number; x: number; r: number; hit: boolean };

export class StraitTrial {
  readonly id = "strait" as const;
  readonly width = TRIAL_WIDTH;
  readonly height: number;
  readonly length = 3000;
  readonly leftWall = 60;
  readonly rightWall = 660;
  readonly shipY: number;
  readonly scale = 1;
  time = 0;
  done = false;
  traveled = 0;
  shipX = 360;
  velocity = 0;
  rowers = 6;
  sunk = false;
  heads: Head[] = [];
  whirls: Whirl[] = [];
  rocks: Rock[] = [];
  spin = 0;
  safeUntil = 0;
  hitFlash = -10;
  message = "";
  private finishTimer = 0;

  constructor(height: number, seed = 9) {
    this.height = height;
    this.shipY = Math.round(height * 0.76);
    const random = rng(seed);
    for (let d = 420; d < this.length - 160; d += 170 + random() * 140) {
      this.heads.push({ d, reach: 190 + random() * 150, lunge: -1, struck: false });
    }
    for (let d = 700; d < this.length - 200; d += 520 + random() * 220) {
      this.whirls.push({ d, x: 140 + random() * 70 });
    }
    for (let d = 300; d < this.length - 120; d += 95 + random() * 120) {
      const x = this.leftWall + 50 + random() * (this.rightWall - this.leftWall - 100);
      const nearWhirl = this.whirls.some((whirl) => Math.abs(whirl.d - d) < 120 && Math.abs(whirl.x - x) < 150);
      if (!nearWhirl) this.rocks.push({ d, x, r: 16 + random() * 12, hit: false });
    }
  }

  screenY(d: number) {
    return this.shipY - (d - this.traveled) * this.scale;
  }

  speed() {
    return 96;
  }

  headX(head: Head) {
    const phase = head.lunge < 0 ? 0 : Math.min(1, head.lunge / 0.22) - Math.max(0, (head.lunge - 0.5) / 0.4);
    return this.rightWall - head.reach * clamp(phase, 0, 1);
  }

  whirlPull(whirl: Whirl) {
    const dy = this.screenY(whirl.d) - this.shipY;
    const dx = whirl.x - this.shipX;
    const distance = Math.hypot(dx, dy);
    return { dx, dy, distance };
  }

  step(dt: number, input: TrialInput): TrialEvent[] {
    const events: TrialEvent[] = [];
    if (this.done) return events;
    this.time += dt;
    this.spin += dt * 2.4;

    if (this.finishTimer > 0) {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) this.done = true;
      return events;
    }

    this.traveled += this.speed() * dt;
    const steer = 150 + 22 * this.rowers;
    let target = this.velocity;
    if (input.pointerDown) {
      target = clamp((input.pointerX - this.shipX) * 5, -steer, steer);
    } else if (input.left || input.right) {
      target = (input.right ? steer : 0) - (input.left ? steer : 0);
    } else {
      target = 0;
    }
    this.velocity += (target - this.velocity) * Math.min(1, dt * 7);

    let pull = 0;
    for (const whirl of this.whirls) {
      const { dx, distance } = this.whirlPull(whirl);
      if (distance < 210) {
        pull += Math.sign(dx) * 150 * (1 - distance / 210) ** 2;
      }
      if (distance < 34) {
        this.sunk = true;
        this.message = "漩渦吞沒了船";
        events.push("sunk");
        this.finishTimer = 1.2;
        return events;
      }
    }

    this.shipX = clamp(this.shipX + (this.velocity + pull) * dt, this.leftWall + 22, this.rightWall - 22);

    for (const rock of this.rocks) {
      if (rock.hit) continue;
      const dy = Math.abs(this.screenY(rock.d) - this.shipY);
      if (dy < rock.r + 30 && Math.abs(rock.x - this.shipX) < rock.r + 14) {
        rock.hit = true;
        if (this.time >= this.safeUntil && this.loseRower(events, "船撞上暗礁")) return events;
      }
    }

    for (const head of this.heads) {
      const y = this.screenY(head.d);
      if (head.lunge < 0 && y >= this.shipY - 6) {
        head.lunge = 0;
        events.push("warn");
      }
      if (head.lunge >= 0) {
        head.lunge += dt;
        if (!head.struck && head.lunge >= 0.16 && head.lunge <= 0.5 && this.shipX + 17 > this.headX(head)) {
          head.struck = true;
          if (this.loseRower(events, "海怪叼走一名槳手")) return events;
        }
      }
    }

    if (this.traveled >= this.length) {
      this.message = this.rowers === 6 ? "全員通過海峽" : `通過海峽，失去 ${6 - this.rowers} 人`;
      events.push("victory");
      this.finishTimer = 1;
    }
    return events;
  }

  /** Returns true when the voyage is over. */
  private loseRower(events: TrialEvent[], message: string) {
    this.rowers = Math.max(0, this.rowers - 1);
    this.hitFlash = this.time;
    this.safeUntil = this.time + 0.9;
    this.message = message;
    events.push("bite");
    if (this.rowers === 0) {
      this.sunk = true;
      this.message = "沒有人能再划槳";
      events.push("sunk");
      this.finishTimer = 1.2;
      return true;
    }
    return false;
  }

  score() {
    return this.sunk ? 0 : this.rowers;
  }

  stars(): Stars {
    if (this.sunk) return 0;
    const lost = 6 - this.rowers;
    if (lost <= 1) return 3;
    if (lost <= 3) return 2;
    return 1;
  }

  hud(): HudItem[] {
    return [
      { label: "槳手", value: `${this.rowers} / 6`, tone: this.rowers < 6 ? "bad" : "good" },
      { label: "航程", value: `${Math.min(100, Math.round((this.traveled / this.length) * 100))}%` },
    ];
  }
}

// ---------------------------------------------------------------------------
// 宮門箭雨 — a short real-time defence.

export type EnemyKind = "sword" | "shield" | "javelin";
export type Enemy = {
  id: number;
  kind: EnemyKind;
  x: number;
  hp: number;
  engaged: number;
  throwTimer: number;
  hitFlash: number;
  dead: boolean;
};
type Missile = { from: number; to: number; target: number; t: number; duration: number };
type Javelin = { x: number; t: number };

const WAVES: EnemyKind[][] = [
  ["sword", "sword", "javelin", "sword", "shield", "sword", "sword", "javelin"],
  ["sword", "shield", "javelin", "sword", "sword", "javelin", "shield", "sword", "sword", "shield", "sword"],
  [
    "shield", "sword", "javelin", "sword", "shield", "javelin", "sword", "sword",
    "javelin", "shield", "sword", "sword", "shield", "sword",
  ],
];

export class GateBattle {
  readonly id = "gate" as const;
  readonly width = TRIAL_WIDTH;
  readonly height: number;
  readonly groundY: number;
  readonly lineX = 128;
  readonly archerX = 70;
  readonly spawnX = 760;
  readonly javelinStop = 390;
  time = 0;
  done = false;
  line = 10;
  arrows = 6;
  refill = 0;
  wave = 0;
  spawnIndex = 0;
  spawnTimer = 1.2;
  wavePause = 0;
  enemies: Enemy[] = [];
  missiles: Missile[] = [];
  javelins: Javelin[] = [];
  aegisReady = true;
  aegisTime = 0;
  shake = 0;
  kills = 0;
  message = "第一波";
  messageUntil = 1.8;
  victory = false;
  private nextId = 1;
  private finishTimer = 0;

  constructor(height: number) {
    this.height = height;
    this.groundY = Math.round(Math.min(height * 0.72, height / 2 + 170));
  }

  enemyY() {
    return this.groundY;
  }

  living() {
    return this.enemies.filter((enemy) => !enemy.dead);
  }

  enemyAt(x: number, y: number) {
    let best: Enemy | null = null;
    let bestDistance = Infinity;
    for (const enemy of this.living()) {
      const dx = Math.abs(x - enemy.x);
      const dy = y - (this.groundY - 34);
      if (dx < 34 && dy > -70 && dy < 60 && dx < bestDistance) {
        best = enemy;
        bestDistance = dx;
      }
    }
    return best;
  }

  priorityTarget() {
    const living = this.living().filter(
      (enemy) => !this.missiles.some((missile) => missile.target === enemy.id && enemy.hp <= 1),
    );
    const throwers = living.filter((enemy) => enemy.kind === "javelin" && enemy.x <= this.javelinStop + 40);
    const pool = throwers.length ? throwers : living;
    return pool.sort((a, b) => a.x - b.x)[0] ?? null;
  }

  fire(target: Enemy, events: TrialEvent[]) {
    if (this.arrows <= 0) return;
    this.arrows -= 1;
    const distance = Math.abs(target.x - this.archerX);
    this.missiles.push({ from: this.archerX + 10, to: target.x, target: target.id, t: 0, duration: 0.08 + distance / 1500 });
    events.push("arrow");
  }

  step(dt: number, input: TrialInput): TrialEvent[] {
    const events: TrialEvent[] = [];
    if (this.done) return events;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.message && this.wavePause <= 0 && this.time > this.messageUntil && this.finishTimer <= 0) this.message = "";

    if (this.finishTimer > 0) {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) this.done = true;
      return events;
    }

    const frozen = this.time < this.aegisTime;
    if (input.specialPressed && this.aegisReady) {
      this.aegisReady = false;
      this.aegisTime = this.time + 3.5;
      this.javelins = [];
      events.push("aegis");
    }

    this.refill += dt;
    while (this.refill >= 1.25) {
      this.refill -= 1.25;
      this.arrows = Math.min(6, this.arrows + 1);
    }

    for (const tap of input.taps) {
      const target = this.enemyAt(tap.x, tap.y);
      if (target) this.fire(target, events);
    }
    if (input.actionPressed) {
      const target = this.priorityTarget();
      if (target) this.fire(target, events);
    }

    // Spawning.
    if (this.wave < WAVES.length) {
      if (this.wavePause > 0) {
        this.wavePause -= dt;
        if (this.wavePause <= 0) this.message = "";
      } else {
        this.spawnTimer -= dt;
        const roster = WAVES[this.wave];
        if (this.spawnTimer <= 0 && this.spawnIndex < roster.length) {
          const kind = roster[this.spawnIndex];
          this.enemies.push({
            id: this.nextId++,
            kind,
            x: this.spawnX,
            hp: kind === "shield" ? 2 : 1,
            engaged: 0,
            throwTimer: 1.6,
            hitFlash: -10,
            dead: false,
          });
          this.spawnIndex += 1;
          this.spawnTimer = [1.0, 0.8, 0.64][this.wave];
          if (this.spawnIndex === 1 && this.wave > 0) this.message = "";
        }
        if (this.spawnIndex >= roster.length && this.living().length === 0) {
          this.wave += 1;
          this.spawnIndex = 0;
          this.spawnTimer = 0.6;
          if (this.wave < WAVES.length) {
            this.wavePause = 2.2;
            this.message = this.wave === 1 ? "第二波" : "最後一波";
            events.push("wave");
          }
        }
      }
    }

    // Arrows in flight.
    this.missiles = this.missiles.filter((missile) => {
      missile.t += dt;
      const target = this.enemies.find((enemy) => enemy.id === missile.target);
      if (target && !target.dead) missile.to = target.x;
      if (missile.t < missile.duration) return true;
      if (target && !target.dead) {
        target.hp -= 1;
        target.hitFlash = this.time;
        if (target.hp <= 0) {
          target.dead = true;
          this.kills += 1;
          events.push("hit");
        } else {
          events.push("shield");
        }
      }
      return false;
    });

    // Enemies.
    for (const enemy of this.enemies) {
      if (enemy.dead || frozen) continue;
      const speed = enemy.kind === "shield" ? 50 : enemy.kind === "javelin" ? 70 : 66;
      if (enemy.kind === "javelin" && enemy.x <= this.javelinStop) {
        enemy.throwTimer -= dt;
        if (enemy.throwTimer <= 0) {
          enemy.throwTimer = 2.5;
          this.javelins.push({ x: enemy.x - 10, t: 0 });
        }
        continue;
      }
      if (enemy.x > this.lineX + 22) {
        enemy.x -= speed * dt;
        continue;
      }
      enemy.engaged += dt;
      if (enemy.engaged >= 0.5 && enemy.engaged - dt < 0.5) this.damage(1, events);
      if (enemy.engaged >= 1.7) {
        enemy.dead = true;
        this.kills += 1;
      }
    }

    this.javelins = this.javelins.filter((javelin) => {
      javelin.t += dt;
      if (javelin.t >= 1) {
        this.damage(1, events);
        return false;
      }
      return true;
    });

    if (this.line <= 0) {
      this.line = 0;
      this.message = "盾牆被衝破";
      events.push("defeat");
      this.finishTimer = 1.4;
    } else if (this.wave >= WAVES.length) {
      this.victory = true;
      this.message = "宮門前恢復寂靜";
      events.push("victory");
      this.finishTimer = 1.2;
    }
    return events;
  }

  private damage(amount: number, events: TrialEvent[]) {
    this.line = Math.max(0, this.line - amount);
    this.shake = 1;
    events.push("lineHit");
  }

  score() {
    return this.line;
  }

  stars(): Stars {
    if (!this.victory || this.line <= 0) return 0;
    if (this.line >= 8) return 3;
    if (this.line >= 5) return 2;
    return 1;
  }

  hud(): HudItem[] {
    return [
      { label: "防線", value: `${this.line} / 10`, tone: this.line <= 4 ? "bad" : "good" },
      { label: "箭", value: `${this.arrows} / 6` },
      { label: "波次", value: `${Math.min(this.wave + 1, WAVES.length)} / ${WAVES.length}` },
    ];
  }
}

export type TrialGame = BowTrial | CyclopsTrial | StraitTrial | GateBattle;

export function createTrial(id: TrialId, height: number, seed = 1): TrialGame {
  switch (id) {
    case "bow":
      return new BowTrial(height);
    case "cyclops":
      return new CyclopsTrial(height, seed + 3);
    case "strait":
      return new StraitTrial(height, seed + 8);
    case "gate":
      return new GateBattle(height);
  }
}
