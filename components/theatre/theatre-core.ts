// 紙劇場 — the paper-theatre cutscenes that play after every choice.
// Pure data (no DOM): a staging (setting + cast) for each scene, an action
// read from the choice's own words, and overlays for what actually happened
// (stats, crew, cargo, backlash). The renderer evaluates a cutscene at any
// time t, so playback, replay and tests are all stateless.

import { CARGO_CATALOG, CREW_CATALOG, type CrewId } from "../fleet-engine.ts";

export const STAGE_WIDTH = 640;
export const STAGE_HEIGHT = 300;

export type SettingId =
  | "sea"
  | "fleet"
  | "shore"
  | "cave"
  | "cliffs"
  | "deck"
  | "egypt"
  | "witch"
  | "underworld"
  | "sirens"
  | "strait"
  | "meadow"
  | "calypso"
  | "firecircle"
  | "altars"
  | "ithaca"
  | "hall"
  | "gate"
  | "council";

export type Sky = "night" | "storm" | "dawn" | "dusk" | "fog";

export type ActorKind =
  | "ship"
  | "hero"
  | "crew"
  | "woman"
  | "elder"
  | "king"
  | "child"
  | "giant"
  | "god"
  | "ghost"
  | "siren"
  | "scylla"
  | "whirl"
  | "sheep"
  | "pig"
  | "seal"
  | "cattle"
  | "dog"
  | "fire"
  | "altar"
  | "axes"
  | "tower"
  | "house"
  | "raft"
  | "table"
  | "bed"
  | "throne"
  | "gateway"
  | "lantern"
  | "rock";

export type Pose = "stand" | "walk" | "kneel" | "raise" | "hunch" | "bound" | "draw" | "fallen";

export type Actor = {
  id: string;
  kind: ActorKind;
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
  /** Rim colour (crew accents, divine light). */
  tone?: string;
  alpha?: number;
  pose?: Pose;
  /** Sigil drawn above a joining crew member. */
  sigil?: string;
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
  | "grow";

export type Ease = "linear" | "in" | "out" | "inout";

export type Beat = {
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
  /** Spawned actor (enter beats use fx "move" on a new id). */
  actor?: Actor;
};

export type Staging = {
  setting: SettingId;
  sky: Sky;
  /** Ground/deck line the figures stand on. */
  ground: number;
  cast: Actor[];
  hero: string;
  other?: string;
};

export type Cutscene = {
  key: string;
  staging: Staging;
  beats: Beat[];
  duration: number;
  /** Short line for screen readers. */
  label: string;
};

const GOLD = "#e1b675";
const EMBER = "#e0864a";
const PALE = "#cfe2e8";
const BLOOD = "#c4553d";

// ---------------------------------------------------------------------------
// Stagings.

const ship = (x: number, y: number, scale = 1, extra: Partial<Actor> = {}): Actor => ({
  id: "ship",
  kind: "ship",
  x,
  y,
  scale,
  ...extra,
});
const fig = (id: string, kind: ActorKind, x: number, y: number, extra: Partial<Actor> = {}): Actor => ({
  id,
  kind,
  x,
  y,
  ...extra,
});

type StagingFactory = () => Staging;

const STAGINGS: Record<string, StagingFactory> = {
  sea: () => ({ setting: "sea", sky: "night", ground: 214, cast: [ship(320, 214)], hero: "ship" }),
  storm: () => ({ setting: "sea", sky: "storm", ground: 214, cast: [ship(320, 216)], hero: "ship" }),
  fleet: () => ({
    setting: "fleet",
    sky: "dusk",
    ground: 214,
    cast: [
      fig("ship2", "ship", 470, 198, { scale: 0.62, flip: true }),
      fig("ship3", "ship", 560, 192, { scale: 0.48, flip: true }),
      ship(250, 216),
    ],
    hero: "ship",
    other: "ship2",
  }),
  shore: () => ({
    setting: "shore",
    sky: "dusk",
    ground: 244,
    cast: [
      ship(520, 214, 0.7, { flip: true }),
      fig("crew1", "crew", 158, 244),
      fig("crew2", "crew", 190, 244),
      fig("hero", "hero", 232, 244),
      fig("stranger", "woman", 372, 244, { flip: true }),
    ],
    hero: "hero",
    other: "stranger",
  }),
  cave: () => ({
    setting: "cave",
    sky: "night",
    ground: 252,
    cast: [
      fig("giant", "giant", 505, 252, { scale: 2.25, flip: true }),
      fig("sheep1", "sheep", 300, 252),
      fig("sheep2", "sheep", 352, 254),
      fig("crew1", "crew", 128, 252),
      fig("crew2", "crew", 158, 252),
      fig("hero", "hero", 200, 252),
    ],
    hero: "hero",
    other: "giant",
  }),
  cliffs: () => ({
    setting: "cliffs",
    sky: "night",
    ground: 222,
    cast: [fig("giant", "giant", 548, 142, { scale: 1.2, flip: true }), ship(290, 222)],
    hero: "ship",
    other: "giant",
  }),
  deck: () => ({
    setting: "deck",
    sky: "night",
    ground: 244,
    cast: [
      fig("lantern", "lantern", 320, 168),
      fig("hero", "hero", 230, 244),
      fig("crewA", "crew", 392, 244, { flip: true }),
      fig("crewB", "crew", 440, 244, { flip: true }),
      fig("crewC", "crew", 182, 244),
    ],
    hero: "hero",
    other: "crewA",
  }),
  giantDeck: () => ({
    setting: "deck",
    sky: "night",
    ground: 244,
    cast: [
      fig("lantern", "lantern", 300, 168),
      fig("giant", "giant", 470, 244, { scale: 1.45, flip: true }),
      fig("hero", "hero", 230, 244),
      fig("crewA", "crew", 182, 244),
    ],
    hero: "hero",
    other: "giant",
  }),
  egypt: () => ({
    setting: "egypt",
    sky: "dusk",
    ground: 244,
    cast: [
      fig("tower", "tower", 566, 244),
      fig("seal1", "seal", 300, 252),
      fig("seal2", "seal", 470, 254, { flip: true }),
      fig("crew1", "crew", 176, 244),
      fig("hero", "hero", 218, 244),
      fig("goddess", "woman", 388, 244, { flip: true, tone: PALE }),
    ],
    hero: "hero",
    other: "goddess",
  }),
  witch: () => ({
    setting: "witch",
    sky: "night",
    ground: 246,
    cast: [
      fig("house", "house", 540, 246),
      fig("pig1", "pig", 300, 252),
      fig("pig2", "pig", 336, 254),
      fig("hero", "hero", 206, 246),
      fig("witch", "woman", 408, 246, { flip: true, tone: "#b9a0e0" }),
    ],
    hero: "hero",
    other: "witch",
  }),
  underworld: () => ({
    setting: "underworld",
    sky: "fog",
    ground: 248,
    cast: [
      fig("pit", "fire", 330, 252, { scale: 0.7, tone: "#8fb4c0" }),
      fig("hero", "hero", 236, 248),
      fig("ghost1", "ghost", 396, 238, { flip: true }),
      fig("ghost2", "ghost", 450, 226, { flip: true, alpha: 0.6 }),
      fig("ghost3", "ghost", 498, 240, { flip: true, alpha: 0.45 }),
    ],
    hero: "hero",
    other: "ghost1",
  }),
  sirens: () => ({
    setting: "sirens",
    sky: "fog",
    ground: 214,
    cast: [
      fig("rock", "rock", 140, 222),
      fig("siren1", "siren", 118, 176),
      fig("siren2", "siren", 172, 168),
      ship(400, 216, 1, { pose: "bound" }),
    ],
    hero: "ship",
    other: "siren1",
  }),
  strait: () => ({
    setting: "strait",
    sky: "storm",
    ground: 218,
    cast: [fig("whirl", "whirl", 168, 236), fig("scylla", "scylla", 560, 150), ship(360, 220)],
    hero: "ship",
    other: "scylla",
  }),
  meadow: () => ({
    setting: "meadow",
    sky: "dawn",
    ground: 246,
    cast: [
      fig("cattle1", "cattle", 380, 246),
      fig("cattle2", "cattle", 448, 248),
      fig("cattle3", "cattle", 512, 246, { flip: true }),
      fig("crew1", "crew", 176, 246),
      fig("hero", "hero", 220, 246),
    ],
    hero: "hero",
    other: "cattle1",
  }),
  calypso: () => ({
    setting: "calypso",
    sky: "dawn",
    ground: 246,
    cast: [
      fig("raft", "raft", 150, 240),
      fig("hero", "hero", 262, 246),
      fig("nymph", "woman", 430, 246, { flip: true, tone: "#9fd0c8" }),
    ],
    hero: "hero",
    other: "nymph",
  }),
  firecircle: () => ({
    setting: "firecircle",
    sky: "night",
    ground: 246,
    cast: [
      fig("fire", "fire", 320, 246),
      fig("bard", "crew", 198, 246),
      fig("hero", "hero", 244, 246),
      fig("king", "king", 410, 246, { flip: true }),
      fig("princess", "woman", 456, 246, { flip: true }),
    ],
    hero: "hero",
    other: "king",
  }),
  altars: () => ({
    setting: "altars",
    sky: "dusk",
    ground: 246,
    cast: [
      fig("altar1", "altar", 420, 246),
      fig("altar2", "altar", 480, 246),
      fig("altar3", "altar", 540, 246),
      fig("crew1", "crew", 170, 246),
      fig("hero", "hero", 214, 246),
      fig("elder", "elder", 318, 246, { flip: true }),
      fig("son", "child", 360, 246, { flip: true }),
    ],
    hero: "hero",
    other: "elder",
  }),
  ithaca: () => ({
    setting: "ithaca",
    sky: "dawn",
    ground: 246,
    cast: [
      fig("house", "house", 520, 246, { scale: 0.8 }),
      fig("dog", "dog", 182, 252),
      fig("hero", "hero", 236, 246, { pose: "hunch" }),
      fig("herder", "elder", 330, 246, { flip: true }),
      fig("son", "child", 380, 246, { flip: true }),
    ],
    hero: "hero",
    other: "son",
  }),
  hall: () => ({
    setting: "hall",
    sky: "night",
    ground: 250,
    cast: [
      fig("table", "table", 438, 250),
      fig("suitor1", "crew", 392, 250, { flip: true }),
      fig("suitor2", "crew", 440, 250, { flip: true }),
      fig("suitor3", "crew", 488, 250, { flip: true }),
      fig("queen", "woman", 566, 250, { flip: true }),
      fig("hero", "hero", 214, 250, { pose: "hunch" }),
    ],
    hero: "hero",
    other: "suitor1",
  }),
  bow: () => ({
    setting: "hall",
    sky: "night",
    ground: 250,
    cast: [
      fig("axes", "axes", 400, 250),
      fig("suitor1", "crew", 556, 250, { flip: true, alpha: 0.7 }),
      fig("suitor2", "crew", 596, 250, { flip: true, alpha: 0.6 }),
      fig("son", "child", 180, 250),
      fig("hero", "hero", 230, 250, { pose: "draw" }),
    ],
    hero: "hero",
    other: "axes",
  }),
  gate: () => ({
    setting: "gate",
    sky: "dusk",
    ground: 248,
    cast: [
      fig("gateway", "gateway", 520, 248),
      fig("foe1", "crew", 420, 248, { flip: true }),
      fig("foe2", "crew", 458, 248, { flip: true }),
      fig("foe3", "crew", 494, 248, { flip: true }),
      fig("son", "child", 254, 248),
      fig("hero", "hero", 212, 248),
    ],
    hero: "hero",
    other: "foe1",
  }),
  romance: () => ({
    setting: "deck",
    sky: "night",
    ground: 244,
    cast: [
      fig("lantern", "lantern", 320, 168),
      fig("loverA", "crew", 286, 244),
      fig("loverB", "woman", 354, 244, { flip: true }),
      fig("hero", "hero", 168, 244, { alpha: 0.75 }),
    ],
    hero: "loverA",
    other: "loverB",
  }),
};

const GROUP_STAGING: Record<string, string> = {
  departure: "sea",
  agamemnon: "fleet",
  "crew-rivalry": "deck",
  islands: "shore",
  monsters: "cave",
  "giant-hunger": "giantDeck",
  "proteus-egypt": "egypt",
  "witch-underworld": "witch",
  "sirens-storm": "storm",
  "pylos-oar": "altars",
  homecoming: "ithaca",
};

const SCENE_STAGING: Record<string, string> = {
  s01: "sea",
  ag03: "fleet",
  s05: "cliffs",
  s06: "sea",
  s07: "storm",
  s08: "cliffs",
  op03: "cliffs",
  s11: "underworld",
  ce08: "underworld",
  vi01: "underworld",
  s12: "sirens",
  op01: "sirens",
  s13: "strait",
  s14: "meadow",
  s15: "storm",
  s16: "calypso",
  s17: "firecircle",
  s19: "hall",
  s21: "bow",
  s22: "gate",
  s23: "hall",
  ro01: "romance",
  ro02: "romance",
};

export function stagingFor(sceneId: string, artGroup: string): Staging {
  const key = SCENE_STAGING[sceneId] ?? GROUP_STAGING[artGroup] ?? "sea";
  return STAGINGS[key]();
}

// ---------------------------------------------------------------------------
// Motifs: what the chosen words look like on stage.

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

type Point = { x: number; y: number };

function anchor(staging: Staging, id: string | undefined): Point | null {
  const actor = staging.cast.find((entry) => entry.id === id);
  if (!actor) return null;
  if (actor.kind === "ship") return { x: actor.x, y: actor.y - 34 * (actor.scale ?? 1) };
  if (actor.kind === "giant") return { x: actor.x, y: actor.y - 60 * (actor.scale ?? 1) };
  if (actor.kind === "scylla") return { x: actor.x - 60, y: actor.y + 30 };
  return { x: actor.x, y: actor.y - 44 * (actor.scale ?? 1) };
}

function motifBeats(motif: Motif, staging: Staging, t: number): Beat[] {
  const hero = anchor(staging, staging.hero) ?? { x: 260, y: 200 };
  const heroActor = staging.cast.find((entry) => entry.id === staging.hero);
  const other = anchor(staging, staging.other) ?? { x: hero.x + 190, y: hero.y };
  const mid = { x: (hero.x + other.x) / 2, y: Math.min(hero.y, other.y) - 10 };
  const onShip = heroActor?.kind === "ship";
  switch (motif) {
    case "arrow":
      return [
        { t, dur: 0.3, fx: "pose", id: staging.hero, pose: "draw" },
        { t: t + 0.35, dur: 0.5, fx: "arrow", x: hero.x + 18, y: hero.y + 6, x2: other.x - 8, y2: other.y + 4 },
        { t: t + 0.35, dur: 0.5, fx: "ring", x: hero.x + 14, y: hero.y + 6, r: 26, color: GOLD },
        { t: t + 0.85, dur: 0.7, fx: "burst", x: other.x - 6, y: other.y + 4, n: 14, color: GOLD },
      ];
    case "fire":
      return [
        { t, dur: 1.8, fx: "embers", x: onShip ? hero.x + 40 : mid.x, y: (onShip ? hero.y + 20 : staging.ground - 6), n: 26, color: EMBER },
        { t, dur: 1.8, fx: "glow", x: onShip ? hero.x + 40 : mid.x, y: staging.ground - 20, r: 120, color: EMBER },
        { t: t + 0.1, dur: 1.4, fx: "tint", color: "rgba(224, 120, 60, 1)", to: 0.16 },
      ];
    case "wine":
      return [
        { t, dur: 0.9, fx: "sigil", x: other.x - 30, y: other.y - 10, text: "酒", color: "#c46a7a" },
        { t: t + 0.5, dur: 1.2, fx: "glow", x: other.x, y: other.y, r: 70, color: "#c46a7a" },
        { t: t + 0.9, dur: 0.8, fx: "mist", n: 1 },
      ];
    case "song":
      return [
        { t, dur: 1.8, fx: "song", x: other.x, y: other.y, color: PALE },
        { t: t + 0.6, dur: 1.2, fx: "tint", color: "rgba(150, 190, 210, 1)", to: 0.12 },
      ];
    case "wind":
      return [
        { t, dur: 1.6, fx: "wind", dir: 1, n: 18 },
        ...(onShip
          ? [{ t: t + 0.2, dur: 1.5, fx: "move" as const, id: staging.hero, x: hero.x + 70, y: (heroActor?.y ?? 214), ease: "inout" as const }]
          : []),
      ];
    case "net":
      return [
        { t, dur: 0.8, fx: "net", x: other.x, y: other.y - 10, r: 46 },
        { t: t + 0.8, dur: 0.6, fx: "burst", x: other.x, y: other.y, n: 10, color: PALE },
      ];
    case "oar":
      return [
        { t, dur: 1.6, fx: "swell", amp: 1.2 },
        ...(onShip
          ? [{ t, dur: 1.6, fx: "move" as const, id: staging.hero, x: hero.x + 50, y: heroActor?.y ?? 214, ease: "inout" as const }]
          : [{ t, dur: 1, fx: "move" as const, id: staging.hero, x: hero.x + 36, y: staging.ground, ease: "inout" as const }]),
      ];
    case "bind":
      return [
        { t, dur: 0.2, fx: "pose", id: staging.hero, pose: "bound" },
        { t: t + 0.1, dur: 1.0, fx: "rope", x: hero.x, y: hero.y },
      ];
    case "clash": {
      const heroX = heroActor && !onShip ? heroActor.x : hero.x;
      const meet = { x: (heroX + other.x) / 2, y: staging.ground - 40 };
      return [
        ...(!onShip ? [{ t, dur: 0.5, fx: "move" as const, id: staging.hero, x: meet.x - 18, y: staging.ground, ease: "in" as const }] : []),
        { t: t + 0.5, dur: 0.25, fx: "flash", color: "#fff1d8" },
        { t: t + 0.5, dur: 0.4, fx: "shake", amp: 5 },
        { t: t + 0.5, dur: 0.8, fx: "burst", x: meet.x, y: meet.y, n: 18, color: BLOOD },
        ...(!onShip ? [{ t: t + 0.9, dur: 0.6, fx: "move" as const, id: staging.hero, x: heroX, y: staging.ground, ease: "out" as const }] : []),
      ];
    }
    case "sail":
      return onShip
        ? [
            { t, dur: 2.2, fx: "move", id: staging.hero, x: hero.x + 150, y: heroActor?.y ?? 214, ease: "inout" },
            { t, dur: 2, fx: "swell", amp: 1.1 },
          ]
        : [
            { t, dur: 1.6, fx: "move", id: staging.hero, x: Math.max(40, hero.x - 150), y: staging.ground, ease: "inout" },
            { t: t + 0.2, dur: 1.4, fx: "pose", id: staging.hero, pose: "walk" },
            { t: t + 1.6, dur: 0.2, fx: "pose", id: staging.hero, pose: "stand" },
          ];
    case "gather":
      return [
        ...staging.cast
          .filter((actor) => (actor.kind === "crew" || actor.kind === "child") && actor.id !== staging.hero)
          .slice(0, 3)
          .map((actor, index): Beat => ({
            t: t + index * 0.12,
            dur: 0.9,
            fx: "move",
            id: actor.id,
            x: hero.x + (actor.x < hero.x ? -26 - index * 22 : 30 + index * 22),
            y: actor.y,
            ease: "inout",
          })),
        { t: t + 0.6, dur: 1.4, fx: "glow", x: hero.x, y: hero.y + 10, r: 90, color: GOLD },
      ];
    case "speech":
      return [
        { t, dur: 1.6, fx: "speech", x: hero.x + 10, y: hero.y - 4, x2: other.x - 10, y2: other.y - 4, color: GOLD },
        { t: t + 0.2, dur: 0.2, fx: "pose", id: staging.hero, pose: onShip ? undefined : "raise" },
        { t: t + 1.4, dur: 0.2, fx: "pose", id: staging.hero, pose: onShip ? undefined : "stand" },
      ];
    case "prayer":
      return [
        { t, dur: 0.2, fx: "pose", id: staging.hero, pose: onShip ? undefined : "kneel" },
        { t: t + 0.2, dur: 1.8, fx: "beam", x: hero.x, y: hero.y, color: "#f0d9a8" },
        { t: t + 0.4, dur: 1.5, fx: "glow", x: hero.x, y: hero.y - 40, r: 110, color: "#f0d9a8" },
      ];
    case "mist":
      return [
        { t, dur: 2, fx: "mist", n: 2 },
        { t: t + 0.4, dur: 1.4, fx: "fade", id: staging.hero, to: 0.45 },
        { t: t + 1.8, dur: 0.6, fx: "fade", id: staging.hero, to: 1 },
      ];
    case "herd": {
      const herd = staging.cast.filter((actor) => ["sheep", "cattle", "seal", "pig"].includes(actor.kind));
      return herd.length
        ? herd.map((actor, index): Beat => ({
            t: t + index * 0.15,
            dur: 1.5,
            fx: "move",
            id: actor.id,
            x: actor.x - 120,
            y: actor.y,
            ease: "inout",
          }))
        : [{ t, dur: 1.2, fx: "glow", x: other.x, y: other.y, r: 70, color: GOLD }];
    }
    case "disguise":
      return [
        { t, dur: 0.6, fx: "fade", id: staging.hero, to: 0.15 },
        { t: t + 0.5, dur: 0.9, fx: "burst", x: hero.x, y: hero.y, n: 16, color: PALE },
        { t: t + 0.6, dur: 0.2, fx: "pose", id: staging.hero, pose: onShip ? undefined : "hunch" },
        { t: t + 0.8, dur: 0.6, fx: "fade", id: staging.hero, to: 1 },
      ];
    case "stars":
      return [{ t, dur: 1.8, fx: "stars", n: 7 }];
    case "embrace":
      return [
        { t, dur: 1.2, fx: "move", id: staging.other ?? staging.hero, x: hero.x + 34, y: staging.ground, ease: "inout" },
        { t: t + 0.9, dur: 1.4, fx: "lanterns", x: hero.x + 18, y: hero.y, n: 5 },
      ];
    case "lanterns":
      return [{ t, dur: 2, fx: "lanterns", x: hero.x, y: hero.y + 10, n: 7 }];
    case "yield":
      return [
        { t, dur: 0.3, fx: "pose", id: staging.hero, pose: onShip ? undefined : "kneel" },
        { t: t + 0.3, dur: 1.2, fx: "glow", x: hero.x, y: hero.y + 20, r: 60, color: GOLD },
        { t: t + 1.6, dur: 0.3, fx: "pose", id: staging.hero, pose: onShip ? undefined : "stand" },
      ];
    case "boulder":
      return [
        { t, dur: 1.1, fx: "boulder", x: other.x - 10, y: other.y - 20, x2: hero.x + 30, y2: staging.ground },
        { t: t + 1.1, dur: 0.4, fx: "shake", amp: 6 },
        { t: t + 1.1, dur: 0.9, fx: "burst", x: hero.x + 30, y: staging.ground - 6, n: 20, color: PALE },
      ];
  }
}

// ---------------------------------------------------------------------------
// Outcome overlays: the consequence made visible.

export type CutsceneInput = {
  sceneId: string;
  artGroup: string;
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

function crewProfile(id: string | undefined) {
  return id && id in CREW_CATALOG ? CREW_CATALOG[id as CrewId] : null;
}

function outcomeBeats(input: CutsceneInput, staging: Staging, start: number): Beat[] {
  const beats: Beat[] = [];
  const hero = anchor(staging, staging.hero) ?? { x: 260, y: 200 };
  const onShip = staging.cast.find((actor) => actor.id === staging.hero)?.kind === "ship";
  let t = start;
  const stats = input.statChanges ?? {};

  if ((stats.wrath ?? 0) > 0) {
    beats.push(
      { t, dur: 1.4, fx: "swell", amp: 1 + (stats.wrath ?? 0) * 0.6 },
      { t: t + 0.25, dur: 0.35, fx: "lightning", x: 470 + ((input.sceneId.length * 37) % 120) },
      { t: t + 0.25, dur: 0.3, fx: "flash", color: "#dfe9f0" },
    );
    if ((stats.wrath ?? 0) >= 2) beats.push({ t: t + 0.3, dur: 1.4, fx: "trident", x: 520 });
    t += 0.5;
  } else if ((stats.wrath ?? 0) < 0) {
    beats.push({ t, dur: 1.4, fx: "swell", amp: 0.4 }, { t, dur: 1.6, fx: "glow", x: 520, y: 60, r: 120, color: "#dfe6ea" });
  }
  if ((stats.wit ?? 0) > 0) {
    beats.push({ t, dur: 1.6, fx: "stars", n: 5 + (stats.wit ?? 0) * 2 });
  } else if ((stats.wit ?? 0) < 0) {
    beats.push({ t, dur: 1.2, fx: "dimStars" });
  }
  if ((stats.hearts ?? 0) > 0) {
    beats.push({ t: t + 0.2, dur: 1.8, fx: "lanterns", x: hero.x, y: hero.y + (onShip ? 20 : 0), n: 3 + (stats.hearts ?? 0) * 2 });
  } else if ((stats.hearts ?? 0) < 0) {
    beats.push({ t, dur: 1.4, fx: "tint", color: "rgba(80, 110, 140, 1)", to: 0.22 });
    for (const actor of staging.cast.filter((entry) => entry.kind === "crew" && entry.id !== staging.hero).slice(0, 2)) {
      beats.push({ t, dur: 1, fx: "move", id: actor.id, x: actor.x + (actor.x < hero.x ? -40 : 40), y: actor.y, ease: "out" });
    }
  }

  let lost = 0;
  let joined = 0;
  let cargo = 0;
  for (const event of input.fleetEvents ?? []) {
    if (event.type === "crew-lost" && lost < 3) {
      const victims = staging.cast.filter((actor) => actor.kind === "crew" && actor.id !== staging.hero);
      const victim = victims[lost];
      const when = start + 0.5 + lost * 0.35;
      if (victim) {
        beats.push({ t: when, dur: 0.9, fx: "fall", id: victim.id });
        beats.push({ t: when + 0.5, dur: 1.4, fx: "ghosts", x: victim.x, y: victim.y - 40, n: 1 });
      } else {
        beats.push({ t: when, dur: 1.6, fx: "ghosts", x: hero.x + 20 - lost * 26, y: hero.y, n: 1 });
      }
      lost += 1;
    } else if (event.type === "crew-joined" && joined < 2) {
      const profile = crewProfile(event.crewId);
      const id = `joined-${joined}`;
      const crewId = event.crewId ?? "";
      const kind: ActorKind =
        crewId === "polyphemus"
          ? "giant"
          : crewId === "ligeia"
            ? "siren"
            : ["eidothea", "circe", "cassandra", "nausicaa", "ianthe"].includes(crewId)
              ? "woman"
              : "crew";
      const when = start + 0.3 + joined * 0.4;
      const tone = profile?.accent ?? GOLD;
      const shipActor = staging.cast.find((actor) => actor.id === staging.hero && actor.kind === "ship");
      if (shipActor) {
        // Boarding at sea: the newcomer appears on deck in a glow.
        const deckY = shipActor.y - 14 * (shipActor.scale ?? 1);
        const x = shipActor.x - 30 + joined * 26;
        beats.push({
          t: when,
          dur: 0.05,
          fx: "move",
          id,
          x,
          y: deckY,
          actor: { id, kind, x, y: deckY, scale: kind === "giant" ? 0.42 : 0.46, tone, sigil: profile?.sigil, alpha: 0 },
        });
        beats.push({ t: when + 0.05, dur: 0.9, fx: "fade", id, to: 1 });
        beats.push({ t: when, dur: 1.4, fx: "glow", x, y: deckY - 20, r: 60, color: tone });
        beats.push({ t: when, dur: 1, fx: "ring", x, y: deckY - 20, r: 50, color: tone });
      } else {
        const ground = staging.ground;
        const targetX = hero.x - 46 - joined * 34;
        beats.push({
          t: when,
          dur: 1.3,
          fx: "move",
          id,
          x: targetX,
          y: ground,
          ease: "out",
          actor: { id, kind, x: -30, y: ground, scale: kind === "giant" ? 1.2 : 1, tone, sigil: profile?.sigil, pose: "walk" },
        });
        beats.push({ t: when + 1.3, dur: 0.2, fx: "pose", id, pose: "stand" });
        beats.push({ t: when + 1.2, dur: 1.2, fx: "glow", x: targetX, y: ground - 40, r: 60, color: tone });
      }
      joined += 1;
    } else if (event.type === "crew-departed") {
      const leaver = staging.cast.find((actor) => actor.kind === "crew" && actor.id !== staging.hero);
      if (leaver) {
        beats.push({ t: start + 0.4, dur: 1.6, fx: "move", id: leaver.id, x: -40, y: leaver.y, ease: "in" });
        beats.push({ t: start + 0.4, dur: 0.2, fx: "pose", id: leaver.id, pose: "walk" });
      }
    } else if ((event.type === "item-in" || event.type === "item-out") && cargo < 2) {
      beats.push({
        t: start + 0.6 + cargo * 0.45,
        dur: 1.4,
        fx: event.type === "item-in" ? "sigil" : "shatter",
        x: hero.x + (cargo % 2 === 0 ? -34 : 34),
        y: hero.y - 30,
        text: itemSigil(event.text),
        color: event.type === "item-in" ? GOLD : "#9aa4a8",
      });
      cargo += 1;
    }
  }

  if (input.backlash) {
    beats.push(
      { t: start + 0.2, dur: 0.3, fx: "flash", color: "#ffd9cf" },
      { t: start + 0.2, dur: 0.6, fx: "shake", amp: 7 },
      { t: start + 0.2, dur: 1.4, fx: "tint", color: "rgba(196, 85, 61, 1)", to: 0.26 },
      { t: start + 0.3, dur: 1.2, fx: "ring", x: hero.x, y: hero.y, r: 150, color: BLOOD },
    );
  }
  return beats;
}

// ---------------------------------------------------------------------------
// Signature moments for the best-known scenes, and each setting's ambience.

type Signature = (label: string, staging: Staging) => Beat[];

const SIGNATURES: Record<string, Signature> = {
  // The stake in the Cyclops's eye.
  s04: (label, staging) => {
    if (!/醉|無人|動手|假意/.test(label)) return [];
    const giant = staging.cast.find((actor) => actor.id === "giant");
    if (!giant) return [];
    const eye = { x: giant.x + 2, y: giant.y - 76 * (giant.scale ?? 1) * 1.15 };
    return [
      { t: 1.15, dur: 0.45, fx: "arrow", x: 230, y: 214, x2: eye.x, y2: eye.y },
      { t: 1.15, dur: 0.45, fx: "embers", x: 230, y: 214, n: 10, color: EMBER },
      { t: 1.6, dur: 0.3, fx: "flash", color: "#ffd2a8" },
      { t: 1.6, dur: 0.6, fx: "shake", amp: 7 },
      { t: 1.6, dur: 1, fx: "burst", x: eye.x, y: eye.y, n: 24, color: EMBER },
      { t: 1.62, dur: 0.2, fx: "pose", id: "giant", pose: "raise" },
    ];
  },
  // Shouting the true name: a hill of stone answers.
  s05: (label) =>
    /喊出|奧德修斯之名/.test(label)
      ? [
          { t: 1.1, dur: 1.2, fx: "boulder", x: 520, y: 110, x2: 330, y2: 214 },
          { t: 2.3, dur: 0.4, fx: "shake", amp: 6 },
          { t: 2.3, dur: 0.9, fx: "burst", x: 330, y: 206, n: 22, color: PALE },
        ]
      : [{ t: 0.4, dur: 2.4, fx: "mist", n: 2 }],
  // The bag of winds.
  s06: (label) =>
    /隱瞞|獨自/.test(label)
      ? [
          { t: 1.4, dur: 0.6, fx: "sigil", x: 320, y: 150, text: "風", color: PALE },
          { t: 2.0, dur: 1.8, fx: "wind", dir: -1, n: 26 },
          { t: 2.0, dur: 0.4, fx: "shake", amp: 5 },
        ]
      : [{ t: 0.6, dur: 1.4, fx: "sigil", x: 320, y: 150, text: "風", color: PALE }],
  s07: () => [
    { t: 0.3, dur: 2.2, fx: "wind", dir: -1, n: 30 },
    { t: 0.3, dur: 2, fx: "swell", amp: 2.2 },
  ],
  // Lotus pollen drifting over the beach.
  s02: () => [{ t: 0, dur: 3.2, fx: "embers", x: 360, y: 250, n: 30, color: "#f2ede0" }],
  // The witch's cup.
  s09: (label) =>
    /誓|解藥/.test(label)
      ? [{ t: 1.2, dur: 1.2, fx: "burst", x: 318, y: 236, n: 18, color: "#c7b3ee" }]
      : [],
  s11: () => [{ t: 0.2, dur: 2.8, fx: "ghosts", x: 470, y: 230, n: 3 }],
  s12: () => [{ t: 0, dur: 3.6, fx: "song", x: 150, y: 172, color: PALE }],
  s14: (label) =>
    /宰殺/.test(label)
      ? [
          { t: 1.3, dur: 0.6, fx: "fall", id: "cattle1" },
          { t: 1.4, dur: 1.6, fx: "tint", color: "rgba(150, 40, 30, 1)", to: 0.22 },
          { t: 1.6, dur: 1.6, fx: "glow", x: 470, y: 150, r: 160, color: "#f6cf8f" },
        ]
      : [],
  // Zeus answers the slaughter of the sun's cattle.
  s15: () => [
    { t: 0.3, dur: 0.35, fx: "lightning", x: 380 },
    { t: 0.3, dur: 0.3, fx: "flash", color: "#e6eef2" },
    { t: 0.3, dur: 0.5, fx: "shake", amp: 6 },
    { t: 0.3, dur: 2.6, fx: "rain", n: 1 },
  ],
  s16: () => [{ t: 0.2, dur: 3, fx: "glow", x: 430, y: 200, r: 130, color: "#9fd0c8" }],
  s17: () => [{ t: 0, dur: 3.4, fx: "embers", x: 320, y: 240, n: 24, color: EMBER }],
  // The last arrow.
  s23: (label) => [
    { t: 0.2, dur: 0.3, fx: "pose", id: "hero", pose: "draw" },
    { t: 0.6, dur: 0.6, fx: "arrow", x: 250, y: 204, x2: 392, y2: 210 },
    ...(/放下|不|饒|談/.test(label) ? [] : [{ t: 1.2, dur: 0.9, fx: "fall" as const, id: "suitor1" }]),
  ],
};

/** Each setting's own weather and life, regardless of the choice. */
function ambience(staging: Staging): Beat[] {
  switch (staging.setting) {
    case "sirens":
      return [{ t: 0, dur: 3.6, fx: "song", x: 150, y: 172, color: PALE }];
    case "underworld":
      return [{ t: 0.4, dur: 3, fx: "ghosts", x: 520, y: 236, n: 2 }];
    case "strait":
      return [{ t: 0, dur: 3.4, fx: "rain", n: 1 }];
    case "firecircle":
    case "altars":
      return [{ t: 0.1, dur: 3, fx: "embers", x: staging.setting === "altars" ? 480 : 320, y: 220, n: 14, color: EMBER }];
    default:
      return staging.sky === "storm" ? [{ t: 0, dur: 3.4, fx: "rain", n: 1 }] : [];
  }
}

export function cutsceneDuration(beats: Beat[]) {
  return beats.reduce((end, beat) => Math.max(end, beat.t + beat.dur), 0) + 0.5;
}

export function buildCutscene(input: CutsceneInput): Cutscene {
  const staging = stagingFor(input.sceneId, input.artGroup);
  const motifs = motifsFor(input.choiceLabel);
  const beats: Beat[] = [...ambience(staging), ...(SIGNATURES[input.sceneId]?.(input.choiceLabel, staging) ?? [])];
  motifs.forEach((motif, index) => beats.push(...motifBeats(motif, staging, 0.25 + index * 0.9)));
  const actionEnd = Math.max(1.4, cutsceneDuration(beats) - 0.6);
  beats.push(...outcomeBeats(input, staging, Math.min(actionEnd, 2.1)));
  beats.sort((a, b) => a.t - b.t);
  return {
    key: `${input.sceneId}:${input.choiceLabel}`,
    staging,
    beats,
    duration: Math.min(5.2, cutsceneDuration(beats)),
    label: `演出：${input.choiceLabel}`,
  };
}

// ---------------------------------------------------------------------------
// Ending finales.

export const ENDING_IDS = ["e1", "e2", "e3", "e4", "e5", "e6", "e7"] as const;

export function buildEnding(endingId: string): Cutscene | null {
  switch (endingId) {
    case "e1": {
      const staging: Staging = {
        setting: "hall",
        sky: "night",
        ground: 250,
        cast: [
          fig("bed", "bed", 430, 250),
          fig("hero", "hero", 200, 250, { pose: "draw" }),
          fig("queen", "woman", 560, 250, { flip: true }),
        ],
        hero: "hero",
        other: "queen",
      };
      return finale("e1", staging, "橄欖木婚床：放下弓，兩人走近", [
        { t: 0.4, dur: 1.4, fx: "grow", x: 430, y: 250, n: 1 },
        { t: 1.6, dur: 0.3, fx: "pose", id: "hero", pose: "stand" },
        { t: 1.9, dur: 0.8, fx: "sigil", x: 230, y: 180, text: "弓", color: GOLD },
        { t: 2.2, dur: 1.8, fx: "move", id: "hero", x: 360, y: 250, ease: "inout" },
        { t: 2.2, dur: 0.2, fx: "pose", id: "hero", pose: "walk" },
        { t: 2.4, dur: 1.6, fx: "move", id: "queen", x: 400, y: 250, ease: "inout" },
        { t: 4.0, dur: 0.2, fx: "pose", id: "hero", pose: "stand" },
        { t: 4.1, dur: 2.2, fx: "lanterns", x: 380, y: 200, n: 9 },
        { t: 4.2, dur: 2, fx: "glow", x: 400, y: 200, r: 160, color: GOLD },
      ]);
    }
    case "e2": {
      const staging: Staging = {
        setting: "hall",
        sky: "night",
        ground: 250,
        cast: [
          fig("throne", "throne", 430, 250),
          fig("foe1", "crew", 300, 250, { flip: true }),
          fig("foe2", "crew", 350, 250, { flip: true }),
          fig("hero", "hero", 200, 250, { pose: "draw" }),
          fig("queen", "woman", 590, 250, { flip: true, alpha: 0.7 }),
        ],
        hero: "hero",
        other: "foe1",
      };
      return finale("e2", staging, "血色王座：勝利的大廳一片冰冷", [
        { t: 0.3, dur: 0.5, fx: "arrow", x: 218, y: 204, x2: 296, y2: 210 },
        { t: 0.8, dur: 0.9, fx: "fall", id: "foe1" },
        { t: 1.0, dur: 0.5, fx: "arrow", x: 218, y: 204, x2: 346, y2: 210 },
        { t: 1.5, dur: 0.9, fx: "fall", id: "foe2" },
        { t: 1.6, dur: 2.4, fx: "tint", color: "rgba(150, 30, 24, 1)", to: 0.34 },
        { t: 2.0, dur: 0.3, fx: "pose", id: "hero", pose: "stand" },
        { t: 2.2, dur: 2, fx: "move", id: "hero", x: 420, y: 250, ease: "inout" },
        { t: 2.2, dur: 0.2, fx: "pose", id: "hero", pose: "walk" },
        { t: 3.0, dur: 1.6, fx: "move", id: "queen", x: 640, y: 250, ease: "in" },
        { t: 4.2, dur: 0.2, fx: "pose", id: "hero", pose: "stand" },
        { t: 4.2, dur: 2.2, fx: "embers", x: 430, y: 240, n: 30, color: BLOOD },
      ]);
    }
    case "e3": {
      const staging = STAGINGS.calypso();
      staging.cast.push(fig("ship", "ship", 250, 236, { scale: 0.55 }));
      return finale("e3", staging, "不老的囚徒：船離去，他留在永恆的岸邊", [
        { t: 0.3, dur: 3.4, fx: "move", id: "ship", x: 40, y: 230, ease: "in" },
        { t: 0.6, dur: 2.4, fx: "fade", id: "ship", to: 0 },
        { t: 1.0, dur: 3, fx: "stars", n: 12 },
        { t: 1.6, dur: 1.6, fx: "move", id: "nymph", x: 320, y: 246, ease: "inout" },
        { t: 3.2, dur: 2.6, fx: "glow", x: 300, y: 200, r: 180, color: "#9fd0c8" },
        { t: 3.6, dur: 0.3, fx: "pose", id: "hero", pose: "kneel" },
      ]);
    }
    case "e4": {
      const staging = STAGINGS.storm();
      return finale("e4", staging, "海神收債：浪牆合攏", [
        { t: 0.2, dur: 4.6, fx: "swell", amp: 3.4 },
        { t: 0.5, dur: 0.4, fx: "lightning", x: 500 },
        { t: 0.5, dur: 0.3, fx: "flash", color: "#e6eef2" },
        { t: 0.8, dur: 2.6, fx: "trident", x: 470 },
        { t: 1.6, dur: 0.4, fx: "lightning", x: 180 },
        { t: 1.6, dur: 0.4, fx: "shake", amp: 8 },
        { t: 2.2, dur: 2, fx: "move", id: "ship", x: 320, y: 300, ease: "in" },
        { t: 2.4, dur: 1.8, fx: "fade", id: "ship", to: 0 },
        { t: 3.6, dur: 2.4, fx: "tint", color: "rgba(2, 6, 10, 1)", to: 0.72 },
      ]);
    }
    case "e5": {
      const staging = STAGINGS.gate();
      staging.cast = [
        fig("gateway", "gateway", 520, 248),
        fig("queen", "woman", 520, 248, { alpha: 0 }),
        fig("c1", "crew", 120, 248),
        fig("c2", "crew", 160, 248),
        fig("c3", "child", 196, 248),
        fig("hero", "hero", 240, 248),
      ];
      staging.sky = "dawn";
      return finale("e5", staging, "新伊薩卡：宮門打開，眾人一起抵達", [
        { t: 0.3, dur: 1.6, fx: "glow", x: 520, y: 200, r: 160, color: "#f3d7a0" },
        { t: 0.6, dur: 1.2, fx: "fade", id: "queen", to: 1 },
        { t: 1.4, dur: 2.6, fx: "move", id: "hero", x: 420, y: 248, ease: "inout" },
        { t: 1.4, dur: 0.2, fx: "pose", id: "hero", pose: "walk" },
        { t: 1.6, dur: 2.6, fx: "move", id: "c1", x: 330, y: 248, ease: "inout" },
        { t: 1.8, dur: 2.6, fx: "move", id: "c2", x: 360, y: 248, ease: "inout" },
        { t: 2.0, dur: 2.6, fx: "move", id: "c3", x: 392, y: 248, ease: "inout" },
        { t: 4.1, dur: 0.2, fx: "pose", id: "hero", pose: "stand" },
        { t: 4.2, dur: 2.4, fx: "lanterns", x: 400, y: 200, n: 10 },
      ]);
    }
    case "e6": {
      const staging: Staging = {
        setting: "council",
        sky: "night",
        ground: 250,
        cast: [
          fig("table", "table", 320, 250, { scale: 1.4 }),
          fig("a", "woman", 230, 250),
          fig("hero", "hero", 270, 250),
          fig("b", "crew", 370, 250, { flip: true }),
          fig("c", "woman", 410, 250, { flip: true }),
        ],
        hero: "hero",
        other: "b",
      };
      return finale("e6", staging, "凡人的星圖：神諭被放到桌上，由眾人共同決定", [
        { t: 0.4, dur: 3.4, fx: "stars", n: 16 },
        { t: 1.2, dur: 1.2, fx: "sigil", x: 320, y: 140, text: "冠", color: "#9aa4a8" },
        { t: 2.4, dur: 1.2, fx: "shatter", x: 320, y: 140, text: "冠", color: "#9aa4a8" },
        { t: 2.8, dur: 2.6, fx: "speech", x: 250, y: 200, x2: 390, y2: 200, color: GOLD },
        { t: 3.6, dur: 2.4, fx: "glow", x: 320, y: 220, r: 170, color: GOLD },
      ]);
    }
    case "e7": {
      const staging: Staging = {
        setting: "sea",
        sky: "dawn",
        ground: 214,
        cast: [fig("ship", "ship", 180, 214, { tone: GOLD })],
        hero: "ship",
      };
      return finale("e7", staging, "第十三艘船：四盞燈駛向未命名的港", [
        { t: 0.3, dur: 4.6, fx: "move", id: "ship", x: 520, y: 206, ease: "inout" },
        { t: 0.6, dur: 4, fx: "lanterns", x: 240, y: 170, n: 4 },
        { t: 2.0, dur: 3, fx: "glow", x: 560, y: 170, r: 200, color: "#f3c98f" },
        { t: 3.0, dur: 2.4, fx: "stars", n: 6 },
      ]);
    }
  }
  return null;
}

function finale(id: string, staging: Staging, label: string, beats: Beat[]): Cutscene {
  return { key: `ending:${id}`, staging, beats, duration: cutsceneDuration(beats) + 0.6, label };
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
  for (const actor of cutscene.staging.cast) {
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
