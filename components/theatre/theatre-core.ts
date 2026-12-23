// 紙劇場 — cutscenes that play on the scene's own painting after every choice.
// Pure data (no DOM). Everything is placed in the painting's pixel space
// (1600 × 900) using the anchor maps in art-maps.ts, so effects land on the
// painted hero, the Cyclops's eye, the whirlpool or the twelve axes, and any
// added silhouettes stand on the painted ground at the painted scale.

import { CREW_STYLE } from "../crew/crew-figures.ts";
import { CARGO_CATALOG, type CrewId } from "../fleet-engine.ts";
import type { Pose } from "./silhouettes.ts";
import {
  ART_HEIGHT,
  ART_WIDTH,
  type ArtMap,
  artMapFor,
  type ArtSpot,
  parseFocal,
  type Pt,
  spotFor,
} from "./art-maps.ts";

export const STAGE_WIDTH = ART_WIDTH;
export const STAGE_HEIGHT = ART_HEIGHT;

export type { Pose };

/** Who an actor is: people are drawn by silhouettes.ts in the painting's manner. */
export type ActorKind =
  | "crew"
  | "sailor"
  | "woman"
  | "elder"
  | "giant"
  | "siren"
  | "soul"
  | "ship"
  | "sheep"
  | "cow"
  | "bird";

export type Actor = {
  id: string;
  kind: ActorKind;
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
  tone?: string;
  alpha?: number;
  pose?: Pose;
  /** What the figure points at, hauls toward or aims at (image px). */
  target?: Pt;
};

export type Fx =
  | "move"
  | "fade"
  | "pose"
  | "fall"
  | "flash"
  | "shake"
  | "tint"
  | "lightning"
  | "burst"
  | "ring"
  | "glow"
  | "arrow"
  | "swell"
  | "stars"
  | "dimStars"
  | "lanterns"
  | "ghosts"
  | "wind"
  | "embers"
  | "sigil"
  | "shatter"
  | "song"
  | "speech"
  | "rain"
  | "trident"
  | "mist"
  | "rope"
  | "net"
  | "beam"
  | "boulder"
  | "stream"
  | "splash"
  | "sand";

export type Ease = "linear" | "in" | "out" | "inout";

export type Beat = {
  /** A tint that stays at full strength instead of clearing after its moment. */
  hold?: boolean;
  t: number;
  dur: number;
  fx: Fx;
  id?: string;
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  n?: number;
  r?: number;
  to?: number;
  amp?: number;
  dir?: number;
  color?: string;
  text?: string;
  pose?: Pose;
  ease?: Ease;
  actor?: Actor;
};

export type Cutscene = {
  key: string;
  art: string;
  focal: { x: number; y: number };
  map: ArtMap;
  spot: ArtSpot;
  /** The camera drifts toward this point while the scene plays. */
  focus: Pt;
  cast: Actor[];
  beats: Beat[];
  duration: number;
  label: string;
};

const GOLD = "#e8bf7a";
const EMBER = "#ee9255";
const PALE = "#d3e6ec";
const BLOOD = "#d0604a";

export type Motif =
  | "arrow"
  | "fire"
  | "wine"
  | "song"
  | "wind"
  | "net"
  | "clash"
  | "sail"
  | "gather"
  | "speech"
  | "prayer"
  | "mist"
  | "bind"
  | "herd"
  | "disguise"
  | "stars"
  | "embrace"
  | "lanterns"
  | "yield"
  | "boulder"
  | "oar";

const MOTIF_WORDS: Array<[RegExp, Motif]> = [
  [/箭|弓|射/, "arrow"],
  [/崖石|巨石|石/, "boulder"],
  [/火|燒|焚|燃|煙/, "fire"],
  [/酒|杯|醉|解藥/, "wine"],
  [/歌|唱|和聲|潮歌/, "song"],
  [/風|袋|帆/, "wind"],
  [/網|繩結|索/, "net"],
  [/槳|舵/, "oar"],
  [/綁|桅|塞耳|蠟/, "bind"],
  [/劍|刀|殺|戰|攻|血|刺|單挑|夜襲|武裝|蠻力|動手|鞭/, "clash"],
  [/羊|牛|海豹/, "herd"],
  [/偽裝|變形|假扮|乞丐|假意/, "disguise"],
  [/星|航圖|潮序|潮汐|預言|預兆|神諭/, "stars"],
  [/愛|情|相愛|抱/, "embrace"],
  [/燈/, "lanterns"],
  [/神|祈|禱|祭|獻|誓|贖罪/, "prayer"],
  [/霧|夢|睡|沉默|悄悄|秘密|隱瞞/, "mist"],
  [/逃|離開|撤|划|航行|出航|啟航|南下|折返|轉舵|追|先走|返島|漂流|越過|穿越|通過/, "sail"],
  [/說|談|問|告訴|名|故事|證詞|承認|公開|揭露|請|邀|建議|發言/, "speech"],
  [/留|等|守|停|靠岸|上岸|分給|平分|一起|共同|同行|全船|輪流/, "gather"],
  [/讓|交給|放下|拒絕|接受|默許/, "yield"],
];

export function motifsFor(text: string): Motif[] {
  const found: Motif[] = [];
  for (const [pattern, motif] of MOTIF_WORDS) {
    if (pattern.test(text) && !found.includes(motif)) found.push(motif);
    if (found.length === 2) break;
  }
  return found.length ? found : ["gather"];
}


// ---------------------------------------------------------------------------
// Motifs on the painting.

function between(a: Pt, b: Pt, k = 0.5): Pt {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

function motifBeats(motif: Motif, map: ArtMap, spot: ArtSpot, t: number): Beat[] {
  const hero = spot.hero;
  const other = spot.other;
  const unit = spot.figureH / 200;
  const mid = between(hero, other);
  switch (motif) {
    case "arrow":
      return [
        { t, dur: 0.6, fx: "arrow", x: hero.x + 40 * unit, y: hero.y, x2: other.x, y2: other.y },
        { t, dur: 0.5, fx: "ring", x: hero.x + 30 * unit, y: hero.y, r: 90 * unit, color: GOLD },
        { t: t + 0.6, dur: 0.8, fx: "burst", x: other.x, y: other.y, n: 18, r: 120 * unit, color: GOLD },
      ];
    case "fire": {
      const fire = map.fires[0];
      const at = fire ? { x: fire[0], y: fire[1] } : between(hero, other, 0.3);
      return [
        { t, dur: 2, fx: "embers", x: at.x, y: at.y, n: 34, r: 240, color: EMBER },
        { t, dur: 2, fx: "glow", x: at.x, y: at.y - 30, r: 320, color: EMBER },
        { t: t + 0.1, dur: 1.4, fx: "tint", color: "rgba(224, 120, 60, 1)", to: 0.12 },
      ];
    }
    case "wine":
      return [
        { t, dur: 1, fx: "sigil", x: other.x, y: other.y - 60 * unit, r: 34 * unit, text: "酒", color: "#d98a9a" },
        { t: t + 0.4, dur: 1.4, fx: "glow", x: other.x, y: other.y, r: 200 * unit, color: "#c46a7a" },
      ];
    case "song":
      return [
        { t, dur: 2, fx: "song", x: other.x, y: other.y, r: 360 * unit, color: PALE },
        { t: t + 0.5, dur: 1.4, fx: "tint", color: "rgba(150, 190, 210, 1)", to: 0.1 },
      ];
    case "wind":
      return [{ t, dur: 1.8, fx: "wind", dir: 1, n: 26 }];
    case "net":
      // nets and ropes are cast onto the ground near the target, never over a face in the sky
      return [{ t, dur: 0.9, fx: "net", x: other.x, y: Math.max(other.y, spot.ground - spot.figureH * 0.75), r: 120 * unit }];
    case "oar":
    case "sail":
      return [
        { t, dur: 2.2, fx: "stream", dir: -1 },
        { t, dur: 2.2, fx: "splash", x: hero.x + 60 * unit, y: spot.ground, n: 20, r: 80 * unit },
        { t, dur: 2, fx: "swell", amp: 1.4 },
      ];
    case "bind":
      return [{ t, dur: 1.2, fx: "rope", x: hero.x, y: hero.y - 20 * unit, r: 46 * unit }];
    case "clash":
      return [
        { t: t + 0.2, dur: 0.25, fx: "flash", color: "#fff1d8" },
        { t: t + 0.2, dur: 0.45, fx: "shake", amp: 14 },
        { t: t + 0.2, dur: 0.9, fx: "burst", x: mid.x, y: mid.y, n: 26, r: 220 * unit, color: BLOOD },
        { t: t + 0.2, dur: 0.7, fx: "ring", x: mid.x, y: mid.y, r: 260 * unit, color: BLOOD },
      ];
    case "gather":
      return [
        { t, dur: 1.8, fx: "glow", x: hero.x, y: hero.y, r: 260 * unit, color: GOLD },
        { t: t + 0.3, dur: 1.8, fx: "lanterns", x: hero.x, y: hero.y, n: 4, r: 160 * unit },
      ];
    case "speech":
      return [{ t, dur: 1.8, fx: "speech", x: hero.x, y: hero.y - 30 * unit, x2: other.x, y2: other.y, r: 160 * unit, color: GOLD }];
    case "prayer":
      return [
        { t, dur: 2, fx: "beam", x: hero.x, y: hero.y, r: 90 * unit, color: "#f0d9a8" },
        { t: t + 0.3, dur: 1.6, fx: "glow", x: hero.x, y: hero.y - 60 * unit, r: 260 * unit, color: "#f0d9a8" },
      ];
    case "mist":
      return [{ t, dur: 2.2, fx: "mist", n: 3 }];
    case "herd":
      return [{ t, dur: 1.6, fx: "sand", x: other.x, y: spot.ground, n: 30, r: 260 * unit }];
    case "disguise":
      return [
        { t, dur: 1, fx: "burst", x: hero.x, y: hero.y, n: 22, r: 160 * unit, color: PALE },
        { t: t + 0.2, dur: 1.4, fx: "mist", n: 1 },
      ];
    case "stars":
      return [{ t, dur: 2, fx: "stars", n: 7 }];
    case "embrace":
    case "lanterns":
      return [{ t, dur: 2.2, fx: "lanterns", x: mid.x, y: mid.y, n: motif === "embrace" ? 5 : 7, r: 220 * unit }];
    case "yield":
      return [{ t, dur: 1.6, fx: "glow", x: hero.x, y: hero.y + 40 * unit, r: 200 * unit, color: GOLD }];
    case "boulder":
      return [
        { t, dur: 1.1, fx: "boulder", x: other.x, y: other.y, x2: hero.x, y2: spot.ground, r: 46 * unit },
        { t: t + 1.1, dur: 0.4, fx: "shake", amp: 16 },
        { t: t + 1.1, dur: 1, fx: "splash", x: hero.x, y: spot.ground, n: 30, r: 160 * unit },
      ];
  }
  return [];
}

// ---------------------------------------------------------------------------
// Signature moments, painted where the painting put them.

type Signature = (label: string, spot: ArtSpot) => Beat[];

const SIGNATURES: Record<string, Signature> = {
  // The stake in the Cyclops's eye (the painted eye).
  s04: (label) =>
    /醉|無人|動手|假意/.test(label)
      ? [
          { t: 1.1, dur: 0.5, fx: "arrow", x: 330, y: 620, x2: 600, y2: 165, color: EMBER },
          { t: 1.1, dur: 0.6, fx: "embers", x: 330, y: 620, n: 14, r: 160, color: EMBER },
          { t: 1.6, dur: 0.3, fx: "flash", color: "#ffd2a8" },
          { t: 1.6, dur: 0.6, fx: "shake", amp: 18 },
          { t: 1.6, dur: 1.2, fx: "burst", x: 607, y: 157, n: 30, r: 220, color: EMBER },
          { t: 1.6, dur: 2, fx: "glow", x: 607, y: 157, r: 160, color: "#ff7a4a" },
        ]
      : [],
  // Shouting the true name: another stone leaves the painted hand.
  s05: (label) =>
    /喊出|奧德修斯之名/.test(label)
      ? [
          { t: 1.0, dur: 1.2, fx: "boulder", x: 1000, y: 290, x2: 1370, y2: 690, r: 70 },
          { t: 2.2, dur: 0.5, fx: "shake", amp: 16 },
          { t: 2.2, dur: 1.2, fx: "splash", x: 1370, y: 690, n: 36, r: 220 },
        ]
      : [{ t: 0.3, dur: 2.6, fx: "mist", n: 3 }],
  s06: (label) =>
    /隱瞞|獨自/.test(label)
      ? [
          { t: 1.2, dur: 0.8, fx: "sigil", x: 260, y: 380, r: 40, text: "風", color: PALE },
          { t: 1.9, dur: 2, fx: "wind", dir: -1, n: 34 },
          { t: 1.9, dur: 0.5, fx: "shake", amp: 12 },
        ]
      : [{ t: 0.5, dur: 1.6, fx: "sigil", x: 260, y: 380, r: 40, text: "風", color: PALE }],
  s07: () => [
    { t: 0.2, dur: 2.4, fx: "wind", dir: -1, n: 40 },
    { t: 0.2, dur: 2.2, fx: "swell", amp: 2.4 },
  ],
  s02: () => [{ t: 0, dur: 3.4, fx: "embers", x: 420, y: 760, n: 40, r: 420, color: "#f2ede0" }],
  s09: (label) =>
    /誓|解藥|劍/.test(label) ? [{ t: 1.1, dur: 1.4, fx: "burst", x: 850, y: 125, n: 26, r: 200, color: "#c7b3ee" }] : [],
  s11: () => [{ t: 0.2, dur: 3, fx: "ghosts", x: 1300, y: 640, n: 4, r: 260 }],
  s12: () => [
    { t: 0, dur: 3.8, fx: "song", x: 240, y: 150, r: 420, color: PALE },
    { t: 0.6, dur: 3.2, fx: "song", x: 980, y: 170, r: 380, color: PALE },
  ],
  s13: (label) =>
    /斯庫拉|犧牲/.test(label)
      ? [
          { t: 1.2, dur: 0.6, fx: "arrow", x: 1180, y: 250, x2: 700, y2: 470, color: "#1a1f22" },
          { t: 1.8, dur: 0.9, fx: "burst", x: 700, y: 470, n: 24, r: 160, color: BLOOD },
          { t: 1.8, dur: 0.4, fx: "shake", amp: 12 },
        ]
      : [],
  s15: () => [
    { t: 0.3, dur: 0.4, fx: "lightning", x: 870, y: 300 },
    { t: 0.3, dur: 0.3, fx: "flash", color: "#e6eef2" },
    { t: 0.3, dur: 0.5, fx: "shake", amp: 14 },
    { t: 0.3, dur: 3, fx: "rain", n: 1 },
  ],
  s16: () => [{ t: 0.2, dur: 3, fx: "glow", x: 1425, y: 470, r: 220, color: "#9fd0c8" }],
  s21: (label) =>
    /箭|斧|弓/.test(label)
      ? [
          { t: 0.4, dur: 0.9, fx: "arrow", x: 545, y: 448, x2: 1268, y2: 552, color: "#fff2d0" },
          ...[680, 825, 955, 1060, 1145, 1215].map(
            (x, index): Beat => ({
              t: 0.45 + ((x - 545) / (1268 - 545)) * 0.9 * 0.9,
              dur: 0.6,
              fx: "ring",
              x,
              y: 448 + ((x - 545) / (1268 - 545)) * 104,
              r: 46,
              color: index === 5 ? "#ffe3a8" : GOLD,
            }),
          ),
          { t: 1.35, dur: 1.2, fx: "burst", x: 1268, y: 552, n: 22, r: 160, color: GOLD },
        ]
      : [],
  s23: (label) => [
    { t: 0.4, dur: 0.7, fx: "arrow", x: 545, y: 448, x2: /放下|不|饒|談/.test(label) ? 900 : 1380, y2: 520, color: "#fff2d0" },
  ],
};

/** Each painting's own weather, regardless of the choice. */
function ambience(art: string, map: ArtMap): Beat[] {
  const beats: Beat[] = [];
  if (art === "sirens-storm") beats.push({ t: 0, dur: 3.6, fx: "rain", n: 1 });
  if (map.ghosts) beats.push({ t: 0.4, dur: 3, fx: "ghosts", x: (map.ghosts[0] + map.ghosts[2]) / 2, y: map.ghosts[3] - 120, n: 2, r: 220 });
  return beats;
}

// ---------------------------------------------------------------------------
// Outcome overlays.

export type CutsceneInput = {
  sceneId: string;
  /** Background painting (scene art file). */
  artGroup: string;
  /** The scene's object-position, e.g. "50% 44%". */
  focal?: string;
  choiceLabel: string;
  result?: string;
  statChanges?: Partial<Record<"wit" | "hearts" | "wrath", number>>;
  fleetEvents?: Array<{ type: string; text: string; crewId?: string }>;
  backlash?: boolean;
};

function itemSigil(text: string) {
  for (const item of Object.values(CARGO_CATALOG)) {
    if (text.startsWith(item.name)) return item.sigil;
  }
  return "物";
}

function crewKind(crewId: string): ActorKind {
  if (crewId === "ligeia") return "siren";
  const style = crewId in CREW_STYLE ? CREW_STYLE[crewId as CrewId] : "warrior";
  return style === "warrior" ? "crew" : style;
}

/** Hands out the painting's free standing places, nearest the hero first. */
export type Slots = { take: () => number | null };

function slotsFor(spot: ArtSpot): Slots {
  const free = [...spot.stand];
  return { take: () => free.shift() ?? null };
}

function outcomeBeats(input: CutsceneInput, map: ArtMap, spot: ArtSpot, start: number, slots: Slots): Beat[] {
  const beats: Beat[] = [];
  const hero = spot.hero;
  const unit = spot.figureH / 200;
  const scale = spot.figureH / 84;
  const stats = input.statChanges ?? {};
  const seaRect = map.sea[0];
  // The sea nearest the action, so the god's answer lands where the page is looking.
  const seaMid = seaRect
    ? {
        x: Math.min(seaRect[2] - 100, Math.max(seaRect[0] + 100, (hero.x + spot.other.x) / 2)),
        y: seaRect[1] + 40,
      }
    : { x: 1200, y: 560 };
  const bolt = map.lightning?.[0] ?? { x: (map.sky[0] + map.sky[2]) * 0.55, y: map.sky[3] };

  if ((stats.wrath ?? 0) > 0) {
    const far = map.lightning?.[1] ?? { x: map.sky[0] + (map.sky[2] - map.sky[0]) * 0.2, y: map.sky[3] };
    beats.push(
      { t: start, dur: 1.6, fx: "swell", amp: 1.6 + (stats.wrath ?? 0) * 0.7 },
      { t: start + 0.25, dur: 0.4, fx: "lightning", x: bolt.x, y: bolt.y },
      { t: start + 0.25, dur: 0.3, fx: "flash", color: "#dfe9f0" },
      // the sky stays heavy, and the god strikes again further off
      { t: start + 0.3, dur: 1.8, fx: "tint", color: "rgba(8, 16, 26, 1)", to: 0.16 + (stats.wrath ?? 0) * 0.05 },
      { t: start + 1.3, dur: 0.35, fx: "lightning", x: far.x, y: far.y },
    );
    if ((stats.wrath ?? 0) >= 2) {
      // sized so its prongs stay inside the painting
      const size = Math.min(260, Math.max(140, (seaMid.y + 40) / 2.1));
      beats.push({ t: start + 0.35, dur: 1.6, fx: "trident", x: seaMid.x, y: seaMid.y, r: size });
    }
  } else if ((stats.wrath ?? 0) < 0) {
    beats.push({ t: start, dur: 1.6, fx: "swell", amp: 0.5 });
    const moon = map.moons[0];
    if (moon) beats.push({ t: start, dur: 1.8, fx: "glow", x: moon[0], y: moon[1], r: moon[2] * 5, color: "#e6ecef" });
  }
  if ((stats.wit ?? 0) > 0) beats.push({ t: start, dur: 1.8, fx: "stars", n: 5 + (stats.wit ?? 0) * 2 });
  else if ((stats.wit ?? 0) < 0) beats.push({ t: start, dur: 1.4, fx: "dimStars" });
  if ((stats.hearts ?? 0) > 0) {
    beats.push({ t: start + 0.2, dur: 2, fx: "lanterns", x: hero.x, y: hero.y, n: 3 + (stats.hearts ?? 0) * 2, r: 200 * unit });
  } else if ((stats.hearts ?? 0) < 0) {
    beats.push({ t: start, dur: 1.4, fx: "tint", color: "rgba(8, 18, 30, 1)", to: 0.28 });
  }

  let lost = 0;
  let joined = 0;
  let cargo = 0;
  for (const event of input.fleetEvents ?? []) {
    if (event.type === "crew-lost" && lost < 3) {
      // A pale outline of the fallen rises from where they stood.
      const x = slots.take() ?? spot.stand[lost % spot.stand.length];
      const id = `soul-${lost}`;
      const when = start + 0.4 + lost * 0.35;
      beats.push({
        t: when,
        dur: 0.05,
        fx: "move",
        id,
        x,
        y: spot.ground,
        actor: { id, kind: "soul", x, y: spot.ground, scale, alpha: 0 },
      });
      beats.push({ t: when + 0.05, dur: 0.4, fx: "fade", id, to: 0.85 });
      beats.push({ t: when + 0.5, dur: 1.6, fx: "move", id, x, y: spot.ground - spot.figureH * 0.7, ease: "out" });
      beats.push({ t: when + 0.6, dur: 1.4, fx: "fade", id, to: 0 });
      lost += 1;
    } else if (event.type === "crew-joined" && joined < 2) {
      const id = `joined-${joined}`;
      const kind = crewKind(event.crewId ?? "");
      const target = slots.take() ?? spot.stand[joined % spot.stand.length];
      const from = target + (target < hero.x ? -1 : 1) * spot.figureH * 1.2;
      const when = start + 0.2 + joined * 0.45;
      beats.push({
        t: when,
        dur: 1.4,
        fx: "move",
        id,
        x: target,
        y: spot.ground,
        ease: "out",
        actor: {
          id,
          kind,
          x: from,
          y: spot.ground,
          scale: kind === "giant" ? scale * 1.3 : scale,
          flip: target > hero.x,
          pose: "walk",
          alpha: 0,
        },
      });
      beats.push({ t: when, dur: 0.6, fx: "fade", id, to: 1 });
      beats.push({ t: when + 1.4, dur: 0.2, fx: "pose", id, pose: "stand" });
      beats.push({ t: when + 1.3, dur: 1.4, fx: "glow", x: target, y: spot.ground - spot.figureH * 0.5, r: spot.figureH * 0.9, color: GOLD, to: 0 });
      joined += 1;
    } else if (event.type === "crew-departed") {
      const x = slots.take() ?? spot.stand[0];
      const id = "departing";
      beats.push({
        t: start + 0.3,
        dur: 0.05,
        fx: "move",
        id,
        x,
        y: spot.ground,
        actor: { id, kind: "crew", x, y: spot.ground, scale, flip: x < hero.x, pose: "walk", alpha: 0 },
      });
      beats.push({ t: start + 0.35, dur: 0.4, fx: "fade", id, to: 1 });
      beats.push({ t: start + 0.5, dur: 1.8, fx: "move", id, x: x + (x < hero.x ? -1 : 1) * spot.figureH * 1.6, y: spot.ground, ease: "in" });
      beats.push({ t: start + 1.4, dur: 0.9, fx: "fade", id, to: 0 });
    } else if ((event.type === "item-in" || event.type === "item-out") && cargo < 2) {
      beats.push({
        t: start + 0.6 + cargo * 0.45,
        dur: 1.4,
        fx: event.type === "item-in" ? "sigil" : "shatter",
        x: hero.x + (cargo % 2 === 0 ? -1 : 1) * 70 * unit,
        y: hero.y - 120 * unit,
        r: 34 * Math.max(0.8, unit),
        text: itemSigil(event.text),
        color: event.type === "item-in" ? GOLD : "#a4adb0",
      });
      cargo += 1;
    }
  }

  if (input.backlash) {
    beats.push(
      { t: start + 0.2, dur: 0.3, fx: "flash", color: "#ffd9cf" },
      { t: start + 0.2, dur: 0.6, fx: "shake", amp: 18 },
      { t: start + 0.2, dur: 1.4, fx: "tint", color: "rgba(120, 30, 18, 1)", to: 0.2 },
      { t: start + 0.3, dur: 1.2, fx: "ring", x: hero.x, y: hero.y, r: 420 * unit, color: BLOOD },
    );
  }
  return beats;
}

// ---------------------------------------------------------------------------
// The crew act the choice out, in silhouette, on the painting's free ground.

type CastPlan = {
  kind: ActorKind;
  pose: Pose;
  count: number;
  /** What they face, point at or haul toward. */
  aim?: "other" | "hero" | "sky" | "mast";
  /** Pose once the action has landed. */
  then?: Pose;
  walkIn?: boolean;
};

const CAST: Partial<Record<Motif, CastPlan>> = {
  arrow: { kind: "crew", pose: "point", count: 1, aim: "other", then: "cheer" },
  fire: { kind: "sailor", pose: "torch", count: 2, aim: "other" },
  wine: { kind: "sailor", pose: "cup", count: 1, aim: "hero" },
  song: { kind: "sailor", pose: "ears", count: 2, aim: "other" },
  wind: { kind: "sailor", pose: "brace", count: 2, aim: "other" },
  net: { kind: "sailor", pose: "pull", count: 2, aim: "other" },
  oar: { kind: "sailor", pose: "row", count: 2, aim: "other" },
  sail: { kind: "sailor", pose: "pull", count: 2, aim: "mast" },
  bind: { kind: "sailor", pose: "pull", count: 2, aim: "hero" },
  clash: { kind: "crew", pose: "lunge", count: 2, aim: "other" },
  gather: { kind: "sailor", pose: "walk", count: 2, aim: "hero", then: "cheer", walkIn: true },
  speech: { kind: "sailor", pose: "stand", count: 2, aim: "hero", then: "raise" },
  prayer: { kind: "sailor", pose: "kneel", count: 2, aim: "other" },
  disguise: { kind: "elder", pose: "hunch", count: 1, aim: "hero" },
  stars: { kind: "sailor", pose: "pointUp", count: 1, aim: "sky" },
  lanterns: { kind: "sailor", pose: "kneel", count: 2, aim: "hero", then: "cheer" },
  embrace: { kind: "woman", pose: "walk", count: 2, aim: "hero", then: "embrace", walkIn: true },
  yield: { kind: "crew", pose: "kneel", count: 2, aim: "hero" },
  boulder: { kind: "sailor", pose: "brace", count: 2, aim: "other" },
  mist: { kind: "sailor", pose: "stand", count: 1, aim: "other" },
};

function castBeats(motif: Motif, map: ArtMap, spot: ArtSpot, slots: Slots, t: number): Beat[] {
  const beats: Beat[] = [];
  const scale = spot.figureH / 84;
  if (motif === "herd") {
    // the flock (or Helios's cattle) crosses the painted ground — only where
    // the painting has ground for animals (never across open water)
    if (!map.herd) return beats;
    const kind: ActorKind = map.herd;
    const size = kind === "cow" ? spot.figureH * 0.45 : spot.figureH * 0.42;
    const dir = spot.other.x >= spot.hero.x ? 1 : -1;
    for (let index = 0; index < 3; index += 1) {
      const id = `herd-${index}`;
      const x0 = spot.hero.x + dir * (spot.figureH * 0.35 + index * size * 1.5);
      const y = spot.ground + index * spot.figureH * 0.02;
      beats.push({
        t: t + index * 0.2,
        dur: 0.6,
        fx: "fade",
        id,
        to: 1,
        actor: { id, kind, x: x0, y, scale: size / 84, flip: dir < 0, pose: "walk", alpha: 0 },
      });
      beats.push({ t: t + index * 0.2, dur: 3.6, fx: "move", id, x: x0 + dir * spot.figureH * 1.1, y, ease: "linear" });
    }
    return beats;
  }
  const plan = CAST[motif];
  if (!plan) return beats;
  const count = Math.min(plan.count, spot.cast ?? plan.count);
  const mast = { x: spot.hero.x, y: spot.ground - spot.figureH * 1.7 };
  for (let index = 0; index < count; index += 1) {
    const x = slots.take();
    if (x === null) break;
    const id = `cast-${index}`;
    const kind: ActorKind = plan.kind === "woman" && index === 1 ? "sailor" : plan.kind;
    const aim =
      plan.aim === "hero"
        ? { x: spot.hero.x, y: spot.hero.y }
        : plan.aim === "sky"
          ? { x: x + (spot.other.x - x) * 0.3, y: 0 }
          : plan.aim === "mast"
            ? mast
            : { x: spot.other.x, y: spot.other.y };
    const facing = aim.x < x;
    const startX = plan.walkIn ? x + (x < spot.hero.x ? -1 : 1) * spot.figureH * 0.9 : x;
    const appear = Math.max(0.05, t - 0.2 + index * 0.15);
    beats.push({
      t: appear,
      dur: 0.5,
      fx: "fade",
      id,
      to: 1,
      actor: {
        id,
        kind,
        x: startX,
        // the second figure stands a step further back: a little smaller, a little higher
        y: spot.ground - (index > 0 ? spot.figureH * 0.03 : 0),
        scale: scale * (index > 0 ? 0.93 : 1),
        flip: plan.walkIn ? startX > x : facing,
        pose: plan.pose,
        target: aim,
        alpha: 0,
      },
    });
    if (plan.walkIn) beats.push({ t: appear, dur: 1.3, fx: "move", id, x, y: spot.ground - (index > 0 ? spot.figureH * 0.03 : 0), ease: "out" });
    if (plan.then) beats.push({ t: t + 1.2 + index * 0.1, dur: 0.1, fx: "pose", id, pose: plan.then });
  }
  return beats;
}

export function cutsceneDuration(beats: Beat[]) {
  return beats.reduce((end, beat) => Math.max(end, beat.t + beat.dur), 0) + 0.5;
}

export function buildCutscene(input: CutsceneInput): Cutscene {
  const art = input.artGroup;
  const map = artMapFor(art);
  const focal = parseFocal(input.focal ?? "50% 50%");
  const spot = spotFor(art, focal.x);
  const motifs = motifsFor(input.choiceLabel);
  const action: Beat[] = [];
  motifs.forEach((motif, index) => action.push(...motifBeats(motif, map, spot, 0.25 + index * 0.9)));
  const signature = SIGNATURES[input.sceneId]?.(input.choiceLabel, spot) ?? [];
  const beats = [...ambience(art, map), ...signature, ...action];
  const outcomeStart = Math.min(Math.max(1.4, cutsceneDuration(action) - 0.6), 2.1);
  // arrivals and the fallen claim their places first; the crew take the rest
  const slots = slotsFor(spot);
  beats.push(...outcomeBeats(input, map, spot, outcomeStart, slots));
  beats.push(...castBeats(motifs[0], map, spot, slots, 0.25));
  beats.sort((a, b) => a.t - b.t);
  return {
    key: `${input.sceneId}:${input.choiceLabel}`,
    art,
    focal,
    map,
    spot,
    focus: between(spot.hero, spot.other, motifs[0] === "arrow" || motifs[0] === "song" ? 0.6 : 0.4),
    cast: [],
    beats,
    duration: Math.min(5.2, cutsceneDuration(beats)),
    label: `演出：${input.choiceLabel}`,
  };
}

// ---------------------------------------------------------------------------
// Ending finales on the endings panorama.

/** A painting with nothing happening on it: only its own sea, fires and birds move. */
export function stillOf(art: string, focalText: string): Cutscene {
  const focal = parseFocal(focalText);
  return {
    key: `still:${art}`,
    art,
    focal,
    map: artMapFor(art),
    spot: spotFor(art, focal.x),
    focus: { x: ART_WIDTH / 2, y: ART_HEIGHT / 2 },
    cast: [],
    beats: [],
    duration: 1,
    label: "",
  };
}

export const ENDING_IDS = ["e1", "e2", "e3", "e4", "e5", "e6", "e7"] as const;

const ENDING_FOCAL: Record<string, string> = {
  e1: "25% 50%",
  e2: "38% 46%",
  e3: "50% 42%",
  e4: "63% 46%",
  e5: "75% 50%",
  e6: "82% 42%",
  e7: "90% 54%",
};

/** A figure that fades in at its place (image px, standing height `height`). */
function person(
  id: string,
  kind: ActorKind,
  x: number,
  ground: number,
  height: number,
  flip: boolean,
  pose: Pose,
  at: number,
  target?: Pt,
): Beat[] {
  return [
    {
      t: at,
      dur: 0.6,
      fx: "fade",
      id,
      to: 1,
      actor: { id, kind, x, y: ground, scale: height / 84, flip, pose, alpha: 0, target },
    },
  ];
}

export function buildEnding(endingId: string, focalText?: string): Cutscene | null {
  if (!(endingId in ENDING_FOCAL)) return null;
  const map = artMapFor("endings");
  const focal = parseFocal(focalText ?? ENDING_FOCAL[endingId]);
  const spot = spotFor("endings", focal.x);
  const finale = (label: string, beats: Beat[], focus: Pt, cast: Actor[] = []): Cutscene => ({
    key: `ending:${endingId}`,
    art: "endings",
    focal,
    map,
    spot,
    focus,
    cast,
    beats: beats.sort((a, b) => a.t - b.t),
    duration: cutsceneDuration(beats) + 0.6,
    label,
  });
  switch (endingId) {
    case "e1":
      return finale(
        "橄欖木婚床：放下弓，燈火在床邊亮起",
        [
          { t: 0.3, dur: 2.4, fx: "glow", x: 190, y: 520, r: 260, color: "#f3c98f" },
          { t: 0.6, dur: 2.6, fx: "glow", x: 210, y: 230, r: 320, color: "#c9d98a" },
          { t: 1.4, dur: 1.2, fx: "sigil", x: 580, y: 650, r: 30, text: "弓", color: GOLD },
          { t: 2.2, dur: 2.8, fx: "lanterns", x: 200, y: 500, n: 9, r: 150 },
          // she waits by the bed; he walks in, and they hold each other
          ...person("penelope", "woman", 300, 587, 112, false, "stand", 0.2),
          ...person("odysseus", "sailor", 440, 587, 118, true, "walk", 0.4),
          { t: 0.4, dur: 2, fx: "move", id: "odysseus", x: 352, y: 587, ease: "out" },
          { t: 2.4, dur: 0.1, fx: "pose", id: "odysseus", pose: "embrace" },
          { t: 2.4, dur: 0.1, fx: "pose", id: "penelope", pose: "embrace" },
        ],
        { x: 260, y: 470 },
      );
    case "e2":
      return finale(
        "血色王座：勝利的大廳一片冰冷",
        [
          { t: 0.3, dur: 2.6, fx: "tint", color: "rgba(120, 22, 16, 1)", to: 0.28 },
          { t: 0.6, dur: 2, fx: "glow", x: 490, y: 520, r: 240, color: "#c84a3a" },
          { t: 1.0, dur: 3.2, fx: "embers", x: 490, y: 600, n: 34, r: 260, color: BLOOD },
          { t: 2.2, dur: 1.4, fx: "glow", x: 630, y: 715, r: 120, color: GOLD },
          // the victor stands before the empty throne, then sinks to his knees
          ...person("victor", "crew", 640, 655, 150, true, "stand", 0.3),
          { t: 2.6, dur: 0.1, fx: "pose", id: "victor", pose: "kneel" },
        ],
        { x: 520, y: 560 },
      );
    case "e3":
      return finale(
        "不老的囚徒：沙漏停在永恆的岸邊",
        [
          { t: 0.2, dur: 4.6, fx: "sand", x: 722, y: 560, n: 1, r: 30 },
          { t: 0.6, dur: 3.4, fx: "stars", n: 12 },
          { t: 1.4, dur: 3, fx: "glow", x: 800, y: 300, r: 300, color: "#9fd0c8" },
          { t: 2.4, dur: 2.4, fx: "mist", n: 2 },
          // the goddess beside the hourglass holds him to the shore
          ...person("calypso", "woman", 640, 640, 196, false, "stand", 0.3, { x: 790, y: 470 }),
          { t: 1.6, dur: 0.1, fx: "pose", id: "calypso", pose: "point" },
        ],
        { x: 770, y: 460 },
      );
    case "e4":
      return finale(
        "海神收債：浪牆合攏，船墜入深淵",
        [
          { t: 0.2, dur: 4.6, fx: "swell", amp: 3.2 },
          { t: 0.4, dur: 0.4, fx: "lightning", x: 1000, y: 260 },
          { t: 0.4, dur: 0.3, fx: "flash", color: "#e6eef2" },
          { t: 0.8, dur: 2.6, fx: "trident", x: 1000, y: 520, r: 250 },
          { t: 1.0, dur: 3.6, fx: "splash", x: 1040, y: 700, n: 60, r: 260 },
          { t: 1.5, dur: 0.5, fx: "shake", amp: 16 },
          { t: 3.4, dur: 2.2, fx: "tint", color: "rgba(2, 6, 10, 1)", to: 0.42, hold: true },
          // the birds flee the chasm
          ...[0, 1, 2].flatMap((index): Beat[] => [
            ...person(`bird-${index}`, "bird", 980 + index * 40, 600 - index * 30, 30 - index * 4, false, "stand", 0.6 + index * 0.2),
            { t: 0.6 + index * 0.2, dur: 3.2, fx: "move", id: `bird-${index}`, x: 1180 + index * 130, y: 230 - index * 40, ease: "in" },
          ]),
        ],
        { x: 1030, y: 600 },
      );
    case "e5":
      return finale(
        "新伊薩卡：日出照進打開的城門",
        [
          { t: 0.3, dur: 3, fx: "glow", x: 1570, y: 330, r: 420, color: "#ffd59a" },
          { t: 0.8, dur: 3, fx: "beam", x: 1460, y: 420, r: 160, color: "#f3d7a0" },
          { t: 1.6, dur: 3, fx: "lanterns", x: 1380, y: 420, n: 12, r: 260 },
          // people walk in through the open gate, toward the sunrise
          ...[0, 1, 2, 3].flatMap((index): Beat[] => {
            const id = `citizen-${index}`;
            const kind: ActorKind = index === 1 ? "woman" : index === 3 ? "elder" : "sailor";
            return [
              ...person(id, kind, 1120 - index * 42, 522, 84, false, "walk", 0.3 + index * 0.35),
              { t: 0.3 + index * 0.35, dur: 4, fx: "move", id, x: 1250 - index * 34, y: 522, ease: "out" },
              { t: 4.3 + index * 0.35, dur: 0.1, fx: "pose", id, pose: index === 0 ? "cheer" : "stand" },
            ];
          }),
        ],
        { x: 1420, y: 380 },
      );
    case "e6":
      return finale(
        "凡人的星圖：神諭被放到桌上，由眾人共同決定",
        [
          { t: 0.4, dur: 3.4, fx: "stars", n: 16 },
          { t: 1.2, dur: 1.2, fx: "sigil", x: 1290, y: 470, r: 40, text: "冠", color: "#a4adb0" },
          { t: 2.4, dur: 1.2, fx: "shatter", x: 1290, y: 470, r: 40, text: "冠", color: "#a4adb0" },
          { t: 2.6, dur: 2.6, fx: "speech", x: 1240, y: 560, x2: 1460, y2: 560, r: 150, color: GOLD },
          { t: 3.4, dur: 2.4, fx: "glow", x: 1350, y: 620, r: 320, color: GOLD },
          // an elder stands to speak, and raises a hand when the crown breaks
          ...person("elder", "elder", 1170, 690, 186, false, "stand", 0.4),
          { t: 2.6, dur: 0.1, fx: "pose", id: "elder", pose: "raise" },
        ],
        { x: 1330, y: 560 },
      );
    case "e7":
      return finale(
        "第十三艘船：四盞燈駛向未命名的港",
        [
          { t: 0.3, dur: 3, fx: "glow", x: 1570, y: 330, r: 460, color: "#ffd59a" },
          { t: 0.4, dur: 4.8, fx: "move", id: "ship", x: 1100, y: 424, ease: "inout" },
          { t: 0.4, dur: 1, fx: "fade", id: "ship", to: 1 },
          { t: 1.2, dur: 3.6, fx: "glow", x: 1000, y: 430, r: 240, color: "#f2c27a" },
          { t: 2.4, dur: 2.6, fx: "stars", n: 6 },
        ],
        { x: 1000, y: 430 },
        [{ id: "ship", kind: "ship", x: 870, y: 452, scale: 0.34, tone: GOLD, alpha: 0 }],
      );
  }
  return null;
}

// ---------------------------------------------------------------------------
// Evaluation helpers shared by the renderer and the tests.

export function ease(kind: Ease | undefined, value: number) {
  const p = Math.min(1, Math.max(0, value));
  switch (kind) {
    case "in":
      return p * p;
    case "out":
      return 1 - (1 - p) * (1 - p);
    case "linear":
      return p;
    default:
      return p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
  }
}

export type ActorFrame = Actor & { x: number; y: number; alpha: number; pose: Pose; fall: number };

/** Where every actor is at time t. */
export function actorsAt(cutscene: Cutscene, time: number): ActorFrame[] {
  const frames = new Map<string, ActorFrame>();
  for (const actor of cutscene.cast) {
    frames.set(actor.id, { ...actor, alpha: actor.alpha ?? 1, pose: actor.pose ?? "stand", fall: 0 });
  }
  for (const beat of cutscene.beats) {
    if (beat.t > time) break;
    if (beat.actor && !frames.has(beat.actor.id)) {
      frames.set(beat.actor.id, { ...beat.actor, alpha: beat.actor.alpha ?? 1, pose: beat.actor.pose ?? "stand", fall: 0 });
    }
    const frame = beat.id ? frames.get(beat.id) : undefined;
    if (!frame) continue;
    const progress = beat.dur > 0 ? (time - beat.t) / beat.dur : 1;
    switch (beat.fx) {
      case "move": {
        const p = ease(beat.ease, progress);
        frame.x = frame.x + ((beat.x ?? frame.x) - frame.x) * p;
        frame.y = frame.y + ((beat.y ?? frame.y) - frame.y) * p;
        break;
      }
      case "fade":
        frame.alpha = frame.alpha + ((beat.to ?? 1) - frame.alpha) * ease("inout", progress);
        break;
      case "pose":
        if (beat.pose) frame.pose = beat.pose;
        break;
      case "fall":
        frame.fall = ease("in", progress);
        frame.alpha = 1 - 0.75 * ease("in", progress);
        if (progress >= 1) frame.pose = "fallen";
        break;
    }
  }
  return [...frames.values()];
}
