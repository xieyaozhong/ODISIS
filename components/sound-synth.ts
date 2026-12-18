// Original procedural score and sound design for Odysseus.
// Everything here is pure math (no DOM) so it can be unit-tested in Node:
// a small modal composer with one theme per stretch of the voyage, plus
// sample generators for a plucked lyre/bowstring, frame drum, bronze gong
// and reverb tail. Nothing here quotes or imitates an existing score.

export type Intensity = 0 | 1 | 2;

export type ThemeId =
  | "ash"
  | "enchanted"
  | "monster"
  | "storm"
  | "proteus"
  | "underworld"
  | "homecoming"
  | "battle"
  | "requiem"
  | "triumph";

export type ScoreVoice = "bass" | "lyre" | "drum" | "gong" | "tick" | "pad";

export type ScoreEvent = {
  step: number;
  voice: ScoreVoice;
  midi: number;
  velocity: number;
  pan?: number;
  /** Pad notes only: how many steps the chord is held. */
  length?: number;
};

type Hit = { step: number; velocity: number };
type BassHit = Hit & { interval: number };

export type Theme = {
  id: ThemeId;
  label: string;
  /** Eighth-note grid of one bar. */
  steps: number;
  eighth: number;
  /** Pitch classes of the mode (0 = C). */
  scale: readonly number[];
  /** MIDI bass root for each bar of the cycle. */
  roots: readonly number[];
  bass: readonly BassHit[];
  /** Ghost notes added under pressure. */
  bassFill: readonly BassHit[];
  lyre: { chance: number; every: number; low: number; high: number; slots: readonly number[] };
  drum: readonly Hit[];
  drumFill: readonly Hit[];
  /** Ticks (a dry wooden pulse) once intensity reaches this level; 3 = never. */
  tickFrom: 0 | 1 | 2 | 3;
  gongEvery: number;
  /** Sustained choir-like chord every N bars (0 = none). */
  padEvery: number;
  drone: { level: number; cutoff: number };
  /** Wind/surf noise level (storm seas). */
  air: number;
  /** Lowest intensity this theme plays at. */
  floor: Intensity;
};

const PHRYGIAN_D = [2, 3, 5, 7, 9, 10, 0];

export const THEMES: Record<ThemeId, Theme> = {
  // 戰後灰燼 — the taut bowstring pulse in 7/8 (2+2+3), D Phrygian.
  ash: {
    id: "ash",
    label: "灰燼",
    steps: 7,
    eighth: 0.27,
    scale: PHRYGIAN_D,
    roots: [38, 38, 39, 38, 36, 34, 39, 38],
    bass: [
      { step: 0, interval: 0, velocity: 1 },
      { step: 2, interval: 7, velocity: 0.55 },
      { step: 4, interval: 12, velocity: 0.72 },
      { step: 5, interval: 7, velocity: 0.42 },
      { step: 6, interval: 0, velocity: 0.5 },
    ],
    bassFill: [
      { step: 1, interval: 0, velocity: 0.28 },
      { step: 3, interval: 0, velocity: 0.3 },
    ],
    lyre: { chance: 0.62, every: 2, low: 62, high: 74, slots: [0, 2, 4, 5] },
    drum: [{ step: 0, velocity: 0.42 }],
    drumFill: [{ step: 4, velocity: 0.48 }, { step: 2, velocity: 0.32 }, { step: 5, velocity: 0.3 }],
    tickFrom: 2,
    gongEvery: 8,
    padEvery: 0,
    drone: { level: 0.055, cutoff: 620 },
    air: 0,
    floor: 0,
  },
  // 魔島・忘憂 — lotus, Circe, Calypso: floating 6/8 harp-lyre in D Lydian.
  enchanted: {
    id: "enchanted",
    label: "魔島",
    steps: 6,
    eighth: 0.34,
    scale: [2, 4, 6, 8, 9, 11, 1],
    roots: [38, 40, 38, 35, 38, 40, 42, 38],
    bass: [
      { step: 0, interval: 0, velocity: 0.62 },
      { step: 3, interval: 7, velocity: 0.36 },
    ],
    bassFill: [{ step: 5, interval: 12, velocity: 0.26 }],
    lyre: { chance: 0.95, every: 1, low: 69, high: 86, slots: [0, 1, 2, 3, 4, 5] },
    drum: [],
    drumFill: [{ step: 0, velocity: 0.3 }],
    tickFrom: 3,
    gongEvery: 0,
    padEvery: 4,
    drone: { level: 0.035, cutoff: 950 },
    air: 0,
    floor: 0,
  },
  // 巨怪 — Cyclops, Laestrygonians, Scylla: heavy 5/8 in C Phrygian, the b2 growls.
  monster: {
    id: "monster",
    label: "巨怪",
    steps: 5,
    eighth: 0.3,
    scale: [0, 1, 3, 5, 7, 8, 10],
    roots: [36, 36, 37, 36, 36, 32, 37, 36],
    bass: [
      { step: 0, interval: 0, velocity: 1 },
      { step: 2, interval: 0, velocity: 0.5 },
      { step: 3, interval: 1, velocity: 0.62 },
      { step: 4, interval: 0, velocity: 0.42 },
    ],
    bassFill: [{ step: 1, interval: 12, velocity: 0.3 }],
    lyre: { chance: 0.28, every: 2, low: 55, high: 67, slots: [0, 3] },
    drum: [{ step: 0, velocity: 0.78 }, { step: 3, velocity: 0.56 }],
    drumFill: [{ step: 2, velocity: 0.36 }, { step: 4, velocity: 0.3 }],
    tickFrom: 1,
    gongEvery: 4,
    padEvery: 0,
    drone: { level: 0.07, cutoff: 420 },
    air: 0,
    floor: 1,
  },
  // 風暴海 — Aeolus, Sirens, Helios, thunder: driving 9/8 (2+2+2+3) in E Phrygian.
  storm: {
    id: "storm",
    label: "風暴",
    steps: 9,
    eighth: 0.19,
    scale: [4, 5, 7, 9, 11, 0, 2],
    roots: [40, 40, 41, 40, 38, 36, 41, 40],
    bass: [
      { step: 0, interval: 0, velocity: 1 },
      { step: 1, interval: 12, velocity: 0.4 },
      { step: 2, interval: 0, velocity: 0.62 },
      { step: 3, interval: 12, velocity: 0.4 },
      { step: 4, interval: 0, velocity: 0.62 },
      { step: 5, interval: 12, velocity: 0.4 },
      { step: 6, interval: 0, velocity: 0.7 },
      { step: 8, interval: 7, velocity: 0.45 },
    ],
    bassFill: [{ step: 7, interval: 7, velocity: 0.35 }],
    lyre: { chance: 0.5, every: 2, low: 64, high: 76, slots: [0, 2, 4, 6] },
    drum: [{ step: 0, velocity: 0.6 }, { step: 6, velocity: 0.45 }],
    drumFill: [{ step: 2, velocity: 0.36 }, { step: 4, velocity: 0.36 }],
    tickFrom: 2,
    gongEvery: 8,
    padEvery: 0,
    drone: { level: 0.05, cutoff: 700 },
    air: 0.11,
    floor: 1,
  },
  // 法羅斯・異鄉 — Egypt and the shape-shifter: 8/8 dum-tek, D Hijaz.
  proteus: {
    id: "proteus",
    label: "異鄉",
    steps: 8,
    eighth: 0.24,
    scale: [2, 3, 6, 7, 9, 10, 0],
    roots: [38, 38, 39, 38, 36, 38, 39, 38],
    bass: [
      { step: 0, interval: 0, velocity: 0.9 },
      { step: 3, interval: 0, velocity: 0.6 },
      { step: 4, interval: 7, velocity: 0.55 },
      { step: 6, interval: 12, velocity: 0.45 },
    ],
    bassFill: [{ step: 7, interval: 7, velocity: 0.3 }],
    lyre: { chance: 0.8, every: 2, low: 62, high: 77, slots: [0, 2, 3, 5, 6] },
    drum: [{ step: 0, velocity: 0.6 }, { step: 3, velocity: 0.42 }],
    drumFill: [{ step: 4, velocity: 0.5 }],
    tickFrom: 0,
    gongEvery: 0,
    padEvery: 0,
    drone: { level: 0.05, cutoff: 760 },
    air: 0,
    floor: 0,
  },
  // 冥府 — the shore of the dead: slow A Aeolian, choir and gong, no drum.
  underworld: {
    id: "underworld",
    label: "冥府",
    steps: 4,
    eighth: 0.55,
    scale: [9, 11, 0, 2, 4, 5, 7],
    roots: [33, 33, 29, 31],
    bass: [{ step: 0, interval: 0, velocity: 0.6 }],
    bassFill: [{ step: 2, interval: 7, velocity: 0.3 }],
    lyre: { chance: 0.32, every: 2, low: 76, high: 88, slots: [1, 3] },
    drum: [],
    drumFill: [],
    tickFrom: 3,
    gongEvery: 4,
    padEvery: 2,
    drone: { level: 0.06, cutoff: 420 },
    air: 0.03,
    floor: 0,
  },
  // 伊薩卡 — homecoming: warm G Dorian in 3+3+2.
  homecoming: {
    id: "homecoming",
    label: "故土",
    steps: 8,
    eighth: 0.25,
    scale: [7, 9, 10, 0, 2, 4, 5],
    roots: [43, 43, 41, 43, 36, 38, 41, 43],
    bass: [
      { step: 0, interval: 0, velocity: 0.9 },
      { step: 3, interval: 7, velocity: 0.55 },
      { step: 6, interval: 12, velocity: 0.6 },
      { step: 7, interval: 7, velocity: 0.4 },
    ],
    bassFill: [{ step: 2, interval: 0, velocity: 0.28 }, { step: 5, interval: 0, velocity: 0.28 }],
    lyre: { chance: 0.7, every: 2, low: 67, high: 79, slots: [0, 3, 5, 6] },
    drum: [{ step: 0, velocity: 0.45 }],
    drumFill: [{ step: 3, velocity: 0.38 }, { step: 6, velocity: 0.38 }],
    tickFrom: 2,
    gongEvery: 8,
    padEvery: 8,
    drone: { level: 0.05, cutoff: 800 },
    air: 0,
    floor: 0,
  },
  // 戰鬥 — trials and the hall battle: fast 7/8 drive, D Phrygian.
  battle: {
    id: "battle",
    label: "戰鬥",
    steps: 7,
    eighth: 0.17,
    scale: PHRYGIAN_D,
    roots: [38, 38, 39, 38, 36, 36, 39, 38],
    bass: [
      { step: 0, interval: 0, velocity: 1 },
      { step: 1, interval: 0, velocity: 0.45 },
      { step: 2, interval: 7, velocity: 0.7 },
      { step: 3, interval: 0, velocity: 0.45 },
      { step: 4, interval: 12, velocity: 0.8 },
      { step: 5, interval: 7, velocity: 0.5 },
      { step: 6, interval: 1, velocity: 0.6 },
    ],
    bassFill: [],
    lyre: { chance: 0.55, every: 2, low: 62, high: 74, slots: [0, 2, 4] },
    drum: [{ step: 0, velocity: 0.8 }, { step: 2, velocity: 0.5 }, { step: 4, velocity: 0.65 }],
    drumFill: [{ step: 6, velocity: 0.45 }, { step: 5, velocity: 0.3 }],
    tickFrom: 1,
    gongEvery: 4,
    padEvery: 0,
    drone: { level: 0.065, cutoff: 560 },
    air: 0,
    floor: 1,
  },
  // 安魂曲 — the dark endings: D Aeolian, slow, choir and single gong.
  requiem: {
    id: "requiem",
    label: "安魂",
    steps: 6,
    eighth: 0.45,
    scale: [2, 4, 5, 7, 9, 10, 0],
    roots: [38, 34, 36, 33],
    bass: [{ step: 0, interval: 0, velocity: 0.55 }],
    bassFill: [],
    lyre: { chance: 0.5, every: 2, low: 62, high: 74, slots: [0, 2, 4] },
    drum: [],
    drumFill: [],
    tickFrom: 3,
    gongEvery: 16,
    padEvery: 2,
    drone: { level: 0.045, cutoff: 480 },
    air: 0,
    floor: 0,
  },
  // 歸來 — the hopeful endings: D Mixolydian, open fifths and lyre.
  triumph: {
    id: "triumph",
    label: "歸來",
    steps: 6,
    eighth: 0.3,
    scale: [2, 4, 6, 7, 9, 11, 0],
    roots: [38, 43, 36, 38],
    bass: [
      { step: 0, interval: 0, velocity: 0.7 },
      { step: 3, interval: 7, velocity: 0.45 },
    ],
    bassFill: [],
    lyre: { chance: 0.9, every: 1, low: 66, high: 81, slots: [0, 2, 3, 5] },
    drum: [{ step: 0, velocity: 0.3 }],
    drumFill: [],
    tickFrom: 3,
    gongEvery: 16,
    padEvery: 2,
    drone: { level: 0.04, cutoff: 900 },
    air: 0,
    floor: 0,
  },
};

export function barSeconds(theme: Theme) {
  return theme.steps * theme.eighth;
}

// Back-compat constants for the opening theme.
export const STEPS_PER_BAR = THEMES.ash.steps;
export const EIGHTH_SECONDS = THEMES.ash.eighth;
export const BAR_SECONDS = barSeconds(THEMES.ash);
export const BARS_PER_CYCLE = 8;

export function midiToHz(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function pitchClass(midi: number) {
  return ((midi % 12) + 12) % 12;
}

export function inScale(midi: number, scale: readonly number[] = PHRYGIAN_D) {
  return scale.includes(pitchClass(midi));
}

/** Move a note down to the nearest tone of the mode. */
export function snapToScale(midi: number, scale: readonly number[]) {
  for (let offset = 0; offset < 12; offset += 1) {
    if (inScale(midi - offset, scale)) return midi - offset;
  }
  return midi;
}

/** Deterministic PRNG so every voyage hears the same, but varied, score. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rootForBar(barIndex: number, theme: Theme = THEMES.ash) {
  const length = theme.roots.length;
  return theme.roots[((barIndex % length) + length) % length];
}

export function scaleTonesBetween(low: number, high: number, scale: readonly number[] = PHRYGIAN_D) {
  const tones: number[] = [];
  for (let midi = low; midi <= high; midi += 1) {
    if (inScale(midi, scale)) tones.push(midi);
  }
  return tones;
}

/** Root, third and fifth of the mode above `root`, voiced as a pad chord. */
export function chordTones(root: number, scale: readonly number[]) {
  const third = inScale(root + 3, scale) ? root + 3 : root + 4;
  const fifth = inScale(root + 7, scale) ? root + 7 : snapToScale(root + 7, scale);
  return [root, third, fifth].map((midi) => snapToScale(midi, scale));
}

/** The notes for one bar of a theme. */
export function composeBar(
  barIndex: number,
  intensity: Intensity,
  theme: Theme = THEMES.ash,
): ScoreEvent[] {
  const level = Math.max(intensity, theme.floor) as Intensity;
  const root = rootForBar(barIndex, theme);
  const events: ScoreEvent[] = [];
  const random = mulberry32(0x0d155 + barIndex * 7919 + theme.id.length * 104729);
  const scale = theme.scale;

  const bassHits = level >= 1 ? [...theme.bass, ...theme.bassFill] : theme.bass;
  for (const hit of bassHits) {
    events.push({
      step: hit.step,
      voice: "bass",
      midi: snapToScale(root + hit.interval, scale),
      velocity: hit.velocity,
    });
  }

  const lyreChance = Math.min(1, theme.lyre.chance + (level === 2 ? 0.25 : 0));
  if (barIndex % theme.lyre.every === theme.lyre.every - 1 && random() < lyreChance) {
    const tones = scaleTonesBetween(theme.lyre.low, theme.lyre.high, scale).filter(
      (midi) => pitchClass(midi - root) !== 1 && pitchClass(midi - root) !== 6,
    );
    const slots = theme.lyre.slots;
    const noteCount = Math.min(slots.length, 2 + Math.floor(random() * 3));
    let previous = Math.floor(random() * tones.length);
    for (let index = 0; index < noteCount; index += 1) {
      const leap = Math.floor(random() * 5) - 2;
      previous = Math.max(0, Math.min(tones.length - 1, previous + leap));
      events.push({
        step: slots[index],
        voice: "lyre",
        midi: tones[previous],
        velocity: 0.38 + random() * 0.22,
        pan: -0.35 + random() * 0.7,
      });
    }
  }

  const pressure = level === 0 ? 0.85 : 1;
  for (const hit of theme.drum) {
    events.push({ step: hit.step, voice: "drum", midi: 0, velocity: hit.velocity * pressure });
  }
  if (level >= 1) {
    const fills = level === 2 ? theme.drumFill : theme.drumFill.slice(0, 1);
    for (const hit of fills) events.push({ step: hit.step, voice: "drum", midi: 0, velocity: hit.velocity });
  }
  if (theme.tickFrom <= level) {
    for (let step = 0; step < theme.steps; step += 1) {
      events.push({ step, voice: "tick", midi: 0, velocity: step % 2 === 0 ? 0.5 : 0.3 });
    }
  }

  if (theme.gongEvery > 0) {
    const every = level === 2 ? Math.max(2, theme.gongEvery / 2) : theme.gongEvery;
    if (barIndex % every === 0) {
      events.push({
        step: 0,
        voice: "gong",
        midi: snapToScale(root - 12, scale),
        velocity: level === 2 ? 0.55 : 0.38,
      });
    }
  }

  if (theme.padEvery > 0 && barIndex % theme.padEvery === 0) {
    const length = theme.steps * theme.padEvery;
    chordTones(root + 12, scale).forEach((midi, index) => {
      events.push({ step: 0, voice: "pad", midi, velocity: 0.5 - index * 0.08, length });
    });
  }

  return events;
}

/** A short lyre answer that follows each bowstring release. */
export function releasePhrase(root: number, variant: number, scale: readonly number[] = PHRYGIAN_D) {
  const fifth = root + 7 + 12;
  const octave = root + 24;
  const phrases = [
    [fifth, octave],
    [octave, fifth],
    [fifth, octave - 2, octave],
    [octave + 3, octave],
  ];
  return phrases[((variant % phrases.length) + phrases.length) % phrases.length].map((midi) =>
    snapToScale(midi, scale),
  );
}

export function intensityForStats(stats: { wit: number; hearts: number; wrath: number }): Intensity {
  const distance = Math.max(
    Math.abs(stats.wit - 5),
    Math.abs(stats.hearts - 5),
    Math.abs(stats.wrath - 5),
  );
  if (distance >= 4) return 2;
  if (distance >= 3) return 1;
  return 0;
}

const SCENE_THEMES: Array<[ThemeId, string[]]> = [
  ["ash", ["s01", "ag01", "ag02", "ag03", "ag04", "ag05", "ce02", "ce06", "ce09"]],
  ["enchanted", ["s02", "s09", "s10", "ci03", "s16", "s17", "ce01", "ce07"]],
  ["monster", ["s03", "s04", "ci02", "s05", "s08", "op03", "s13", "ce04"]],
  ["storm", ["s06", "s07", "s12", "ci04", "op01", "s14", "s15"]],
  ["proteus", ["pr01", "pr02", "pr03", "pr04", "pr05", "ci05", "op02"]],
  ["underworld", ["s11", "ce08", "vi01"]],
  [
    "homecoming",
    ["py01", "py02", "py03", "py04", "py05", "s18", "s19", "s20", "s21", "s23", "ce10", "ce11", "ce12", "ro01", "ro02"],
  ],
  ["battle", ["s22"]],
  ["triumph", ["e1", "e5", "e6", "e7"]],
  ["requiem", ["e2", "e3", "e4"]],
];

const THEME_BY_SCENE = new Map<string, ThemeId>(
  SCENE_THEMES.flatMap(([theme, scenes]) => scenes.map((scene) => [scene, theme] as const)),
);

/**
 * Theme for a scene. Crew interludes that sit between regions keep whatever
 * is already playing, so `fallback` is returned for unmapped scenes.
 */
export function themeForScene(sceneId: string, fallback: ThemeId = "ash"): ThemeId {
  return THEME_BY_SCENE.get(sceneId) ?? fallback;
}

// ---------------------------------------------------------------------------
// Sample generators. All return mono Float32Arrays peaking just under 1.

type PluckOptions = {
  /** 0 = soft gut string, 1 = bright bowstring snap. */
  brightness?: number;
  /** Seconds for the string to fall 60 dB. */
  t60?: number;
  seed?: number;
};

/**
 * Karplus–Strong plucked string. The delay line is an integer length, so
 * callers should play the buffer back at `rate` to land exactly on pitch.
 */
export function pluckString(
  sampleRate: number,
  frequency: number,
  seconds: number,
  { brightness = 0.5, t60 = 1.6, seed = 1 }: PluckOptions = {},
) {
  const period = Math.max(2, Math.round(sampleRate / frequency));
  const rate = frequency / (sampleRate / period);
  const random = mulberry32(seed);
  const line = new Float32Array(period);
  const smoothing = 0.12 + 0.88 * Math.max(0, Math.min(1, brightness));
  let previous = 0;
  for (let index = 0; index < period; index += 1) {
    previous += smoothing * (random() * 2 - 1 - previous);
    line[index] = previous;
  }
  // Remove DC from the excitation so the string settles to silence.
  const mean = line.reduce((sum, value) => sum + value, 0) / period;
  for (let index = 0; index < period; index += 1) line[index] -= mean;

  const loopGain = Math.pow(0.001, 1 / Math.max(0.05, t60 * (sampleRate / period)));
  const length = Math.max(1, Math.round(sampleRate * seconds));
  const out = new Float32Array(length);
  let cursor = 0;
  for (let index = 0; index < length; index += 1) {
    const next = (cursor + 1) % period;
    const value = line[cursor];
    out[index] = value;
    line[cursor] = loopGain * 0.5 * (value + line[next]);
    cursor = next;
  }
  return { samples: finish(out, sampleRate), rate };
}

export function frameDrum(sampleRate: number, seed = 7) {
  const length = Math.round(sampleRate * 0.7);
  const out = new Float32Array(length);
  const random = mulberry32(seed);
  let phase = 0;
  let noise = 0;
  for (let index = 0; index < length; index += 1) {
    const time = index / sampleRate;
    const frequency = 52 + 88 * Math.exp(-time * 22);
    phase += (2 * Math.PI * frequency) / sampleRate;
    const body = Math.sin(phase) * Math.exp(-time * 6.5);
    noise += 0.18 * (random() * 2 - 1 - noise);
    const slap = noise * Math.exp(-time * 70) * 0.9;
    out[index] = body + slap;
  }
  return finish(out, sampleRate);
}

export function bronzeGong(sampleRate: number, frequency: number, seconds = 4.5) {
  const partials = [
    { ratio: 1, gain: 1, decay: 0.9 },
    { ratio: 1.47, gain: 0.62, decay: 1.25 },
    { ratio: 2.09, gain: 0.5, decay: 1.6 },
    { ratio: 2.56, gain: 0.34, decay: 2.1 },
    { ratio: 3.21, gain: 0.26, decay: 2.8 },
    { ratio: 4.13, gain: 0.16, decay: 3.6 },
  ];
  const length = Math.round(sampleRate * seconds);
  const out = new Float32Array(length);
  const bloom = Math.max(1, Math.round(sampleRate * 0.012));
  for (const partial of partials) {
    // Each partial is a slowly beating pair (±2 cents), rotated as a phasor
    // instead of calling Math.sin per sample — fast enough for phones.
    for (const cents of [-2, 2]) {
      const omega = (2 * Math.PI * frequency * partial.ratio * 2 ** (cents / 1200)) / sampleRate;
      const damping = Math.exp(-partial.decay / sampleRate);
      const cos = Math.cos(omega) * damping;
      const sin = Math.sin(omega) * damping;
      let x = 0;
      let y = 0.5 * partial.gain;
      for (let index = 0; index < length; index += 1) {
        const nextX = x * cos - y * sin;
        y = x * sin + y * cos;
        x = nextX;
        out[index] += index < bloom ? (y * index) / bloom : y;
      }
    }
  }
  return finish(out, sampleRate);
}

export function noiseBurst(sampleRate: number, seconds: number, seed = 3) {
  const random = mulberry32(seed);
  const length = Math.max(1, Math.round(sampleRate * seconds));
  const out = new Float32Array(length);
  for (let index = 0; index < length; index += 1) out[index] = random() * 2 - 1;
  return out;
}

export function tick(sampleRate: number) {
  const length = Math.round(sampleRate * 0.03);
  const out = new Float32Array(length);
  const random = mulberry32(11);
  let previous = 0;
  for (let index = 0; index < length; index += 1) {
    const value = random() * 2 - 1;
    // Crude high-pass: a dry wooden click, not a hiss.
    out[index] = (value - previous) * Math.exp(-(index / sampleRate) * 260);
    previous = value;
  }
  return finish(out, sampleRate);
}

/** Stereo reverb tail: decaying noise that darkens as it fades. */
export function impulseResponse(sampleRate: number, seconds = 2.6, seed = 21) {
  const length = Math.round(sampleRate * seconds);
  const channels = [new Float32Array(length), new Float32Array(length)];
  channels.forEach((channel, channelIndex) => {
    const random = mulberry32(seed + channelIndex * 101);
    let filtered = 0;
    for (let index = 0; index < length; index += 1) {
      const time = index / sampleRate;
      const darkening = 0.85 * Math.exp(-time * 1.6) + 0.06;
      filtered += darkening * (random() * 2 - 1 - filtered);
      const preDelay = time < 0.012 ? 0 : 1;
      channel[index] = filtered * Math.exp(-time * (6.9 / seconds)) * preDelay;
    }
  });
  return channels;
}

/** Normalise to -1 dBFS and add short fades so no buffer ever clicks. */
function finish(samples: Float32Array, sampleRate: number) {
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  const gain = peak > 0 ? 0.89 / peak : 0;
  const fadeIn = Math.min(samples.length, Math.round(sampleRate * 0.0015));
  const fadeOut = Math.min(samples.length, Math.round(sampleRate * 0.03));
  for (let index = 0; index < samples.length; index += 1) {
    let envelope = 1;
    if (index < fadeIn) envelope = index / fadeIn;
    const fromEnd = samples.length - 1 - index;
    if (fromEnd < fadeOut) envelope *= fromEnd / fadeOut;
    samples[index] *= gain * envelope;
  }
  return samples;
}
