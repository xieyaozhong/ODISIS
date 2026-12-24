// The score of Odysseus: ten pieces, one for each stretch of the voyage.
//
// Slow, dark and modal: long string drones, low men's voices, a lamenting reed,
// one far-off singer and heavy drums that gather over sixteen bars and fall away
// again. Everything here is original and written out by hand as plain data plus
// pure functions (no DOM), so Node can check it; the melodies grow from one idea,
// the falling Greek tetrachord, bent into the mode of each place.
//
// scripts/instruments.c makes the sounds, sound-engine.ts plays them.

import { mulberry32 } from "./sound-synth.ts";
import type { SampleName } from "./score-samples.ts";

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

export type ScoreVoice = SampleName;

export type ScoreEvent = {
  /** Eighth notes from the bar line; may fall between two steps. */
  step: number;
  voice: ScoreVoice;
  /** 0 for drums, which the theme tunes. */
  midi: number;
  velocity: number;
  /** Sustained voices only: how many steps the note is held. */
  length?: number;
  /** Part of a melody, with the notes it slides from and into. */
  sung?: boolean;
  from?: number;
  to?: number;
};

/** How full the music is: 0 bare, 1 a pulse, 2 fuller, 3 the height, 4 under great pressure. */
type Level = 0 | 1 | 2 | 3 | 4;

/** Pitches from low strings up to high voices, held for a number of bars. */
type Chord = { bars: number; low: number[]; mid: number[]; high: number[] };
type Register = "low" | "mid" | "high";

type Bed = { voice: ScoreVoice; part: Register; from: Level; velocity: number };
/** Drum strokes: [step, velocity]. */
type Beat = { voice: ScoreVoice; from: Level; hits: Array<[number, number]>; every?: number; until?: Level };
/** Repeated figures: [step, semitones above the root, velocity], or a rung of the chord for the lyre. */
type Figure = { voice: ScoreVoice; from: Level; notes: Array<[number, number, number]>; every?: number; rungs?: boolean };
/** Melodies: [pitch, steps]; pitch 0 is a breath. */
export type Phrase = { bar: number; from: Level; velocity: number; voices: [ScoreVoice, ScoreVoice]; notes: Array<[number, number]> };

export type Theme = {
  id: ThemeId;
  label: string;
  /** Eighth-note steps in one bar, and the length of one step in seconds. */
  steps: number;
  eighth: number;
  /** Pitch classes of the mode (0 = C). */
  scale: readonly number[];
  /** Pitch of the biggest drum. */
  drum: number;
  chords: Chord[];
  /** Fullness of each of the sixteen bars, before the story adds its own pressure. */
  arc: Level[];
  beds: Bed[];
  beats: Beat[];
  figures: Figure[];
  phrases: Phrase[];
  /** Wind and surf. */
  air: number;
};

/** One cycle: every theme gathers and falls away over sixteen bars. */
export const BARS_PER_CYCLE = 16;

const PHRYGIAN_D = [2, 3, 5, 7, 9, 10, 0];

export const THEMES: Record<ThemeId, Theme> = {
  // 戰後灰燼 — oars in a slow seven (2+2+3) and a reed over the burnt city. D Phrygian.
  ash: {
    id: "ash",
    label: "灰燼",
    steps: 7,
    eighth: 0.4,
    scale: PHRYGIAN_D,
    drum: 33,
    chords: [
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 65] },
      { bars: 2, low: [39, 46], mid: [51, 58], high: [63, 67] },
      { bars: 2, low: [38, 45], mid: [50, 53, 57], high: [62, 69] },
      { bars: 2, low: [43, 50], mid: [50, 55, 58], high: [62, 70] },
      { bars: 2, low: [36, 43], mid: [48, 51, 55], high: [60, 67] },
      { bars: 2, low: [39, 46], mid: [51, 55, 58], high: [63, 70] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
    ],
    arc: [0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 1, 0],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.8 },
      { voice: "men", part: "mid", from: 1, velocity: 0.6 },
      { voice: "violas", part: "high", from: 2, velocity: 0.55 },
      { voice: "menopen", part: "mid", from: 3, velocity: 0.8 },
      { voice: "women", part: "high", from: 3, velocity: 0.7 },
    ],
    beats: [
      { voice: "drumsoft", from: 0, until: 0, hits: [[0, 0.7]] },
      { voice: "drum", from: 1, hits: [[0, 0.75]] },
      { voice: "drumsoft", from: 1, hits: [[4, 0.5]] },
      { voice: "drumsoft", from: 2, hits: [[2, 0.36]] },
      { voice: "tom", from: 3, hits: [[5, 0.4], [6, 0.52]] },
      { voice: "tom", from: 4, hits: [[3, 0.36]] },
      { voice: "chant", from: 3, hits: [[0, 0.7]] },
      { voice: "gong", from: 0, every: 8, hits: [[0, 0.4]] },
    ],
    figures: [
      { voice: "bow", from: 0, every: 2, notes: [[0, 0, 0.5]] },
      { voice: "marcato", from: 2, notes: [[0, 0, 0.75], [2, 0, 0.4], [4, 7, 0.55], [5, 0, 0.35], [6, 0, 0.45]] },
    ],
    phrases: [
      {
        bar: 2,
        from: 0,
        velocity: 0.62,
        voices: ["reed", "solo"],
        notes: [
          [0, 1], [69, 4], [70, 1], [69, 1], [67, 3], [65, 1], [67, 1], [69, 2],
          [67, 4], [65, 2], [63, 4], [65, 1], [67, 3], [65, 2], [63, 1], [62, 9], [0, 2],
        ],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.66,
        voices: ["solo", "reed"],
        notes: [
          [0, 1], [70, 2], [74, 4], [72, 2], [70, 2], [69, 3], [67, 4], [69, 1], [70, 1], [72, 3],
          [70, 1], [67, 4], [70, 3], [69, 1], [67, 1], [65, 2], [67, 3], [65, 1], [63, 3], [62, 10], [0, 4],
        ],
      },
    ],
    air: 0,
  },
  // 魔島・忘憂 — lotus, Circe, Calypso: no drums, a slow lyre and voices that will not land. D Lydian.
  enchanted: {
    id: "enchanted",
    label: "魔島",
    steps: 6,
    eighth: 0.42,
    scale: [2, 4, 6, 8, 9, 11, 1],
    drum: 33,
    chords: [
      { bars: 2, low: [38, 45], mid: [57, 61, 64], high: [69, 73] },
      { bars: 2, low: [38, 45], mid: [57, 61, 66], high: [73, 76] },
      { bars: 2, low: [40, 47], mid: [56, 59, 64], high: [68, 71] },
      { bars: 2, low: [38, 45], mid: [57, 62, 66], high: [69, 73] },
      { bars: 2, low: [35, 42], mid: [57, 62, 66], high: [69, 74] },
      { bars: 2, low: [42, 49], mid: [57, 61, 64], high: [69, 73] },
      { bars: 2, low: [40, 47], mid: [56, 59, 66], high: [68, 71] },
      { bars: 2, low: [38, 45], mid: [57, 64, 66], high: [69, 73] },
    ],
    arc: [0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 1, 1, 0],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.45 },
      { voice: "hum", part: "mid", from: 0, velocity: 0.62 },
      { voice: "violas", part: "high", from: 1, velocity: 0.34 },
      { voice: "women", part: "high", from: 2, velocity: 0.42 },
    ],
    beats: [
      { voice: "dum", from: 2, hits: [[0, 0.32], [3, 0.2]] },
      { voice: "drumsoft", from: 3, hits: [[0, 0.5]] },
      { voice: "gong", from: 0, every: 16, hits: [[0, 0.26]] },
    ],
    figures: [
      { voice: "lyre", from: 0, rungs: true, notes: [[0, 0, 0.6], [1, 1, 0.38], [2, 2, 0.42], [3, 4, 0.5], [4, 3, 0.36], [5, 2, 0.32]] },
    ],
    phrases: [
      {
        bar: 2,
        from: 0,
        velocity: 0.56,
        voices: ["solo", "reed"],
        notes: [[0, 2], [69, 4], [68, 2], [66, 1], [68, 3], [71, 6], [68, 3], [66, 3], [64, 3], [66, 6], [0, 3]],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.56,
        voices: ["reed", "solo"],
        notes: [
          [0, 1], [74, 3], [73, 2], [71, 4], [73, 1], [71, 1], [69, 3], [66, 3], [69, 2], [68, 1], [66, 3],
          [68, 6], [71, 3], [68, 3], [66, 3], [64, 3], [62, 4], [0, 2],
        ],
      },
    ],
    air: 0,
  },
  // 巨怪 — Cyclops, Laestrygonians, Scylla: footsteps in five (3+2) and voices a semitone apart. C Phrygian.
  monster: {
    id: "monster",
    label: "巨怪",
    steps: 5,
    eighth: 0.36,
    scale: [0, 1, 3, 5, 7, 8, 10],
    drum: 31,
    chords: [
      { bars: 2, low: [36, 43], mid: [43, 48], high: [60, 63] },
      { bars: 2, low: [36, 43], mid: [43, 48, 49], high: [60, 63] },
      { bars: 2, low: [37, 44], mid: [44, 49, 53], high: [61, 65] },
      { bars: 2, low: [36, 43], mid: [43, 48, 55], high: [60, 63] },
      { bars: 2, low: [36, 43], mid: [48, 49, 55], high: [60, 61] },
      { bars: 2, low: [36, 44], mid: [48, 51, 56], high: [60, 63] },
      { bars: 2, low: [34, 46], mid: [46, 49, 53], high: [61, 65] },
      { bars: 2, low: [36, 43], mid: [43, 48], high: [60, 67] },
    ],
    arc: [1, 1, 1, 1, 2, 2, 1, 1, 2, 2, 2, 2, 3, 3, 1, 1],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.8 },
      { voice: "men", part: "mid", from: 0, velocity: 0.62 },
      { voice: "menopen", part: "mid", from: 3, velocity: 0.5 },
      { voice: "violas", part: "high", from: 3, velocity: 0.45 },
    ],
    beats: [
      { voice: "drum", from: 0, hits: [[0, 0.95], [3, 0.62]] },
      { voice: "tom", from: 2, hits: [[2, 0.36], [4, 0.5]] },
      { voice: "tom", from: 3, hits: [[1, 0.3]] },
      { voice: "drum", from: 4, hits: [[4, 0.5]] },
      { voice: "chant", from: 1, every: 2, hits: [[0, 0.7]] },
      { voice: "chant", from: 3, hits: [[3, 0.55]] },
      { voice: "gong", from: 0, every: 8, hits: [[0, 0.5]] },
    ],
    figures: [
      { voice: "marcato", from: 1, notes: [[0, 0, 0.9], [1, 0, 0.35], [2, 1, 0.5], [3, 0, 0.7], [4, 0, 0.4]] },
      { voice: "bow", from: 0, every: 4, notes: [[0, 0, 0.5]] },
    ],
    phrases: [
      {
        bar: 2,
        from: 0,
        velocity: 0.7,
        voices: ["menopen", "menopen"],
        notes: [[48, 3], [49, 2], [48, 5], [49, 3], [51, 2], [53, 5], [51, 2], [49, 3], [48, 5]],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.55,
        voices: ["women", "violas"],
        notes: [[60, 5], [61, 5], [63, 5], [60, 5], [61, 3], [65, 2], [63, 5], [60, 5], [0, 5]],
      },
    ],
    air: 0,
  },
  // 風暴海 — Aeolus, Sirens, Helios, thunder: low strings that never stop, in nine (2+2+2+3). E Phrygian.
  storm: {
    id: "storm",
    label: "風暴",
    steps: 9,
    eighth: 0.23,
    scale: [4, 5, 7, 9, 11, 0, 2],
    drum: 28,
    chords: [
      { bars: 2, low: [40, 47], mid: [47, 52, 55], high: [64, 71] },
      { bars: 2, low: [40, 47], mid: [47, 52, 55], high: [67, 71] },
      { bars: 2, low: [41, 48], mid: [48, 53, 57], high: [69, 72] },
      { bars: 2, low: [40, 47], mid: [47, 52, 55], high: [64, 67] },
      { bars: 2, low: [36, 43], mid: [48, 52, 55], high: [67, 72] },
      { bars: 2, low: [33, 45], mid: [48, 52, 57], high: [69, 72] },
      { bars: 2, low: [41, 48], mid: [48, 53, 57], high: [69, 77] },
      { bars: 2, low: [40, 47], mid: [47, 52], high: [71, 76] },
    ],
    arc: [1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 2, 1],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.55 },
      { voice: "men", part: "mid", from: 1, velocity: 0.55 },
      { voice: "violas", part: "high", from: 2, velocity: 0.42 },
      { voice: "menopen", part: "mid", from: 3, velocity: 0.5 },
    ],
    beats: [
      { voice: "drum", from: 0, hits: [[0, 0.85], [6, 0.5]] },
      { voice: "drumsoft", from: 1, hits: [[2, 0.3], [4, 0.36]] },
      { voice: "tom", from: 2, hits: [[7, 0.3], [8, 0.46]] },
      { voice: "tom", from: 3, hits: [[2, 0.4], [4, 0.42]] },
      { voice: "drum", from: 4, hits: [[4, 0.5]] },
      { voice: "chant", from: 3, hits: [[0, 0.6]] },
      { voice: "gong", from: 0, every: 16, hits: [[0, 0.45]] },
    ],
    figures: [
      {
        voice: "marcato",
        from: 0,
        notes: [[0, 0, 0.85], [1, 0, 0.32], [2, 0, 0.55], [3, 0, 0.3], [4, 7, 0.55], [5, 0, 0.3], [6, 0, 0.75], [7, 7, 0.4], [8, 1, 0.46]],
      },
    ],
    phrases: [
      {
        bar: 2,
        from: 0,
        velocity: 0.6,
        voices: ["solo", "reed"],
        notes: [
          [0, 2], [71, 7], [72, 2], [71, 4], [67, 3], [69, 6], [72, 5], [71, 1], [69, 6],
          [67, 4], [69, 2], [71, 3], [67, 2], [65, 1], [64, 6],
        ],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.62,
        voices: ["women", "violas"],
        notes: [
          [67, 9], [72, 6], [71, 3], [69, 9], [72, 4], [74, 2], [76, 3], [77, 6], [76, 3],
          [74, 3], [72, 3], [69, 3], [71, 14], [0, 4],
        ],
      },
    ],
    air: 0.024,
  },
  // 法羅斯・異鄉 — Egypt and the shape-shifter: a hand drum and a reed that keeps turning. D Hijaz.
  proteus: {
    id: "proteus",
    label: "異鄉",
    steps: 8,
    eighth: 0.29,
    scale: [2, 3, 6, 7, 9, 10, 0],
    drum: 33,
    chords: [
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 66] },
      { bars: 2, low: [39, 46], mid: [51, 58], high: [63, 70] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
      { bars: 2, low: [43, 50], mid: [50, 55, 58], high: [67, 70] },
      { bars: 2, low: [36, 43], mid: [51, 55, 60], high: [63, 67] },
      { bars: 2, low: [39, 46], mid: [51, 58], high: [63, 70] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
    ],
    arc: [0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 0],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.6 },
      { voice: "men", part: "mid", from: 1, velocity: 0.48 },
      { voice: "violas", part: "high", from: 2, velocity: 0.36 },
      { voice: "women", part: "high", from: 3, velocity: 0.42 },
    ],
    beats: [
      { voice: "dum", from: 0, hits: [[0, 0.8], [4, 0.58]] },
      { voice: "tek", from: 0, hits: [[1, 0.36], [3, 0.46], [6, 0.42]] },
      { voice: "tek", from: 2, hits: [[2, 0.2], [7, 0.26]] },
      { voice: "drum", from: 2, hits: [[0, 0.6]] },
      { voice: "tom", from: 3, hits: [[3, 0.32], [6, 0.42]] },
    ],
    figures: [
      { voice: "lyre", from: 0, notes: [[0, 12, 0.55], [2, 19, 0.4], [3, 20, 0.35], [4, 19, 0.42], [6, 16, 0.4], [7, 13, 0.32]] },
    ],
    phrases: [
      {
        bar: 2,
        from: 0,
        velocity: 0.6,
        voices: ["reed", "solo"],
        notes: [
          [0, 1], [69, 3], [70, 1], [69, 1], [67, 1], [66, 1], [67, 1], [69, 7],
          [70, 2], [69, 1], [67, 1], [66, 2], [67, 5], [66, 1], [63, 2], [66, 2], [63, 1], [62, 12], [0, 3],
        ],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.62,
        voices: ["solo", "reed"],
        notes: [
          [70, 3], [74, 3], [72, 1], [70, 1], [69, 2], [70, 1], [69, 1], [67, 4], [72, 3], [70, 1], [69, 1], [67, 1], [69, 2],
          [67, 6], [0, 2], [70, 1], [69, 1], [67, 2], [66, 2], [63, 2], [66, 3], [67, 1], [66, 2], [63, 2], [62, 11], [0, 5],
        ],
      },
    ],
    air: 0,
  },
  // 冥府 — the shore of the dead: a slow heart, a breath of voices, one singer a long way off. A Aeolian.
  underworld: {
    id: "underworld",
    label: "冥府",
    steps: 4,
    eighth: 0.82,
    scale: [9, 11, 0, 2, 4, 5, 7],
    drum: 33,
    chords: [
      { bars: 2, low: [33, 45], mid: [52, 57], high: [60, 64] },
      { bars: 2, low: [33, 45], mid: [52, 57], high: [60, 69] },
      { bars: 2, low: [41, 48], mid: [53, 57], high: [60, 65] },
      { bars: 2, low: [36, 45], mid: [52, 57], high: [60, 64] },
      { bars: 2, low: [38, 45], mid: [53, 57], high: [62, 65] },
      { bars: 2, low: [40, 45], mid: [52, 57], high: [60, 64, 69] },
      { bars: 1, low: [41, 48], mid: [53, 57], high: [60, 65] },
      { bars: 1, low: [40, 47], mid: [52, 55], high: [59, 64] },
      { bars: 2, low: [33, 45], mid: [52, 57], high: [64, 69] },
    ],
    arc: [0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 2, 1, 0, 0],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.5 },
      { voice: "men", part: "mid", from: 0, velocity: 0.48 },
      { voice: "hum", part: "high", from: 0, velocity: 0.5 },
      { voice: "women", part: "high", from: 2, velocity: 0.36 },
      { voice: "violas", part: "high", from: 3, velocity: 0.4 },
    ],
    beats: [
      { voice: "drumsoft", from: 0, hits: [[0, 0.52], [0.42, 0.32]] },
      { voice: "drum", from: 3, hits: [[0, 0.6]] },
      { voice: "gong", from: 0, every: 8, hits: [[0, 0.4]] },
    ],
    figures: [{ voice: "bow", from: 0, every: 4, notes: [[2, 0, 0.26]] }],
    phrases: [
      {
        bar: 2,
        from: 0,
        velocity: 0.56,
        voices: ["solo", "reed"],
        notes: [[0, 1], [76, 3], [74, 1], [72, 1], [71, 2], [72, 3], [69, 5], [71, 1], [69, 5], [0, 2]],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.58,
        voices: ["solo", "reed"],
        notes: [
          [74, 3], [77, 1], [76, 2], [74, 2], [72, 1], [71, 1], [69, 2], [72, 6], [74, 1], [72, 1], [71, 4], [69, 6], [0, 2],
        ],
      },
    ],
    air: 0.007,
  },
  // 伊薩卡 — homecoming: warm strings, a lyre in 3+3+2 and a reed that looks up. G Dorian.
  homecoming: {
    id: "homecoming",
    label: "故土",
    steps: 8,
    eighth: 0.33,
    scale: [7, 9, 10, 0, 2, 4, 5],
    drum: 31,
    chords: [
      { bars: 2, low: [43, 50], mid: [55, 58, 62], high: [67, 74] },
      { bars: 2, low: [36, 43], mid: [55, 60, 64], high: [67, 72] },
      { bars: 2, low: [43, 50], mid: [55, 58, 62], high: [70, 74] },
      { bars: 2, low: [41, 48], mid: [57, 60, 65], high: [69, 72] },
      { bars: 2, low: [34, 46], mid: [58, 62, 65], high: [70, 74] },
      { bars: 2, low: [41, 48], mid: [57, 60, 65], high: [69, 72] },
      { bars: 2, low: [36, 48], mid: [55, 60, 64], high: [67, 76] },
      { bars: 2, low: [43, 50], mid: [55, 62], high: [67, 74] },
    ],
    arc: [0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 0],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.62 },
      { voice: "violas", part: "mid", from: 0, velocity: 0.46 },
      { voice: "hum", part: "mid", from: 1, velocity: 0.4 },
      { voice: "men", part: "low", from: 2, velocity: 0.42 },
      { voice: "women", part: "high", from: 2, velocity: 0.4 },
    ],
    beats: [
      { voice: "dum", from: 1, hits: [[0, 0.5], [3, 0.32], [6, 0.36]] },
      { voice: "drumsoft", from: 2, hits: [[0, 0.55]] },
      { voice: "tek", from: 2, hits: [[4, 0.2]] },
      { voice: "drum", from: 3, hits: [[0, 0.6], [6, 0.4]] },
    ],
    figures: [
      {
        voice: "lyre",
        from: 0,
        rungs: true,
        notes: [[0, 0, 0.55], [1, 1, 0.35], [2, 2, 0.4], [3, 3, 0.5], [4, 2, 0.32], [5, 1, 0.35], [6, 4, 0.48], [7, 2, 0.32]],
      },
    ],
    phrases: [
      {
        bar: 1,
        from: 0,
        velocity: 0.6,
        voices: ["reed", "violas"],
        notes: [
          [0, 3], [67, 3], [69, 2], [70, 3], [69, 3], [67, 2], [64, 6], [67, 2], [70, 3], [72, 3], [74, 8],
          [72, 5], [70, 3], [69, 8], [0, 2],
        ],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.6,
        voices: ["solo", "reed"],
        notes: [
          [70, 3], [74, 8], [72, 3], [70, 2], [72, 6], [69, 2], [72, 3], [74, 3], [72, 2], [76, 6], [74, 2],
          [72, 3], [70, 3], [69, 2], [67, 11], [0, 5],
        ],
      },
    ],
    air: 0,
  },
  // 戰鬥 — trials and the hall battle: a fast seven, every drum, shouted voices. D Phrygian.
  battle: {
    id: "battle",
    label: "戰鬥",
    steps: 7,
    eighth: 0.2,
    scale: PHRYGIAN_D,
    drum: 33,
    chords: [
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
      { bars: 2, low: [39, 46], mid: [51, 58], high: [63, 70] },
      { bars: 2, low: [38, 45], mid: [50, 53, 57], high: [62, 65] },
      { bars: 2, low: [36, 43], mid: [48, 51, 55], high: [60, 67] },
      { bars: 2, low: [39, 46], mid: [51, 55, 58], high: [67, 70] },
      { bars: 2, low: [43, 50], mid: [50, 55, 58], high: [67, 74] },
      { bars: 2, low: [39, 46], mid: [51, 55, 58], high: [70, 75] },
    ],
    arc: [1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 2],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.5 },
      { voice: "violas", part: "high", from: 1, velocity: 0.42 },
      { voice: "menopen", part: "mid", from: 2, velocity: 0.72 },
      { voice: "women", part: "high", from: 3, velocity: 0.55 },
    ],
    beats: [
      { voice: "drum", from: 0, hits: [[0, 0.95], [2, 0.5], [4, 0.75]] },
      { voice: "tom", from: 1, hits: [[5, 0.3], [6, 0.46]] },
      { voice: "tom", from: 3, hits: [[1, 0.3], [3, 0.36]] },
      { voice: "drum", from: 3, hits: [[6, 0.6]] },
      { voice: "chant", from: 2, hits: [[0, 0.7]] },
      { voice: "chant", from: 3, hits: [[4, 0.5]] },
      { voice: "gong", from: 0, every: 8, hits: [[0, 0.5]] },
    ],
    figures: [
      {
        voice: "marcato",
        from: 0,
        notes: [[0, 0, 0.9], [1, 0, 0.4], [2, 7, 0.65], [3, 0, 0.4], [4, 12, 0.72], [5, 7, 0.4], [6, 1, 0.6]],
      },
    ],
    phrases: [
      {
        bar: 4,
        from: 0,
        velocity: 0.62,
        voices: ["women", "violas"],
        notes: [[70, 14], [69, 14], [67, 7], [72, 7], [70, 14], [74, 7], [70, 7], [75, 7], [74, 4], [72, 3]],
      },
    ],
    air: 0,
  },
  // 安魂曲 — the dark endings: a singer, low voices, and a drum very far away. D Aeolian.
  requiem: {
    id: "requiem",
    label: "安魂",
    steps: 6,
    eighth: 0.5,
    scale: [2, 4, 5, 7, 9, 10, 0],
    drum: 33,
    chords: [
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 65] },
      { bars: 2, low: [34, 46], mid: [50, 53], high: [62, 65] },
      { bars: 2, low: [41, 48], mid: [48, 57], high: [60, 65] },
      { bars: 2, low: [36, 43], mid: [52, 55], high: [60, 64] },
      { bars: 2, low: [43, 50], mid: [50, 58], high: [62, 67] },
      { bars: 2, low: [41, 45], mid: [50, 57], high: [62, 65] },
      { bars: 2, low: [33, 45], mid: [52, 57], high: [60, 64] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 69] },
    ],
    arc: [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 0, 0],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.55 },
      { voice: "men", part: "mid", from: 0, velocity: 0.52 },
      { voice: "hum", part: "high", from: 0, velocity: 0.42 },
      { voice: "violas", part: "high", from: 1, velocity: 0.36 },
      { voice: "women", part: "high", from: 2, velocity: 0.36 },
    ],
    beats: [
      { voice: "drumsoft", from: 0, every: 4, hits: [[0, 0.5]] },
      { voice: "gong", from: 0, every: 16, hits: [[0, 0.34]] },
    ],
    figures: [{ voice: "lyre", from: 1, every: 2, rungs: true, notes: [[0, 0, 0.36], [3, 2, 0.26]] }],
    phrases: [
      {
        bar: 1,
        from: 0,
        velocity: 0.58,
        voices: ["solo", "reed"],
        notes: [
          [0, 1], [69, 3], [67, 1], [65, 3], [62, 4], [65, 1], [67, 1], [70, 4], [69, 6], [67, 2], [65, 1], [67, 3], [64, 8], [0, 4],
        ],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.6,
        voices: ["solo", "reed"],
        notes: [
          [74, 4], [72, 1], [70, 3], [67, 4], [69, 3], [70, 1], [69, 2], [65, 6], [67, 2], [65, 1], [64, 5], [67, 1], [64, 3], [62, 8], [0, 4],
        ],
      },
    ],
    air: 0,
  },
  // 歸來 — the hopeful endings: every voice of the crew at last, in broad six. D Mixolydian.
  triumph: {
    id: "triumph",
    label: "歸來",
    steps: 6,
    eighth: 0.38,
    scale: [2, 4, 6, 7, 9, 11, 0],
    drum: 33,
    chords: [
      { bars: 2, low: [38, 45], mid: [50, 57], high: [62, 66, 69] },
      { bars: 2, low: [36, 43], mid: [48, 55], high: [60, 64, 67] },
      { bars: 2, low: [43, 50], mid: [50, 55, 59], high: [62, 67, 71] },
      { bars: 2, low: [42, 50], mid: [50, 57], high: [62, 66, 69] },
      { bars: 2, low: [35, 47], mid: [50, 54, 59], high: [62, 66, 71] },
      { bars: 2, low: [43, 50], mid: [50, 55, 59], high: [62, 67, 71] },
      { bars: 2, low: [36, 48], mid: [52, 55, 60], high: [64, 67, 72] },
      { bars: 2, low: [38, 45], mid: [50, 57], high: [66, 69, 74] },
    ],
    arc: [0, 1, 1, 1, 2, 2, 1, 1, 2, 2, 3, 3, 3, 3, 2, 1],
    beds: [
      { voice: "celli", part: "low", from: 0, velocity: 0.52 },
      { voice: "men", part: "mid", from: 0, velocity: 0.58 },
      { voice: "hum", part: "high", from: 0, velocity: 0.42 },
      { voice: "violas", part: "high", from: 1, velocity: 0.36 },
      { voice: "menopen", part: "mid", from: 2, velocity: 0.8 },
      { voice: "women", part: "high", from: 2, velocity: 0.78 },
    ],
    beats: [
      { voice: "dum", from: 0, hits: [[0, 0.4]] },
      { voice: "drumsoft", from: 1, hits: [[0, 0.58]] },
      { voice: "drum", from: 2, hits: [[0, 0.7]] },
      { voice: "tom", from: 2, hits: [[5, 0.34]] },
      { voice: "tom", from: 3, hits: [[4, 0.3]] },
      { voice: "gong", from: 0, every: 16, hits: [[0, 0.34]] },
    ],
    figures: [
      { voice: "lyre", from: 0, rungs: true, notes: [[0, 0, 0.44], [1, 1, 0.3], [2, 2, 0.34], [3, 4, 0.42], [4, 3, 0.3], [5, 2, 0.28]] },
    ],
    phrases: [
      {
        bar: 1,
        from: 0,
        velocity: 0.6,
        voices: ["reed", "violas"],
        notes: [
          [0, 3], [69, 3], [67, 2], [64, 1], [67, 3], [69, 1], [71, 1], [72, 4], [71, 6], [74, 3], [71, 3], [69, 9], [0, 3],
        ],
      },
      {
        bar: 8,
        from: 0,
        velocity: 0.62,
        voices: ["solo", "reed"],
        notes: [
          [74, 4], [71, 2], [69, 2], [71, 1], [74, 3], [71, 4], [69, 2], [67, 3], [69, 3], [72, 4], [71, 2], [69, 3], [67, 3], [69, 9], [0, 3],
        ],
      },
    ],
    air: 0,
  },
};

export function barSeconds(theme: Theme) {
  return theme.steps * theme.eighth;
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

function placeInCycle(bar: number) {
  return ((bar % BARS_PER_CYCLE) + BARS_PER_CYCLE) % BARS_PER_CYCLE;
}

/** The chord sounding in a bar, and whether it begins there. */
export function chordForBar(bar: number, theme: Theme = THEMES.ash) {
  let start = 0;
  const place = placeInCycle(bar);
  for (const chord of theme.chords) {
    if (place < start + chord.bars) return { chord, begins: place === start };
    start += chord.bars;
  }
  return { chord: theme.chords[0], begins: false };
}

export function rootForBar(bar: number, theme: Theme = THEMES.ash) {
  return chordForBar(bar, theme).chord.low[0];
}

export function levelForBar(bar: number, intensity: Intensity, theme: Theme = THEMES.ash) {
  return Math.min(4, theme.arc[placeInCycle(bar)] + intensity) as Level;
}

/** The chord as a ladder for the lyre, from the octave above the bass upward. */
function ladder(chord: Chord) {
  const rungs = new Set([...chord.low.map((midi) => midi + 12), ...chord.mid, ...chord.high]);
  return [...rungs].sort((a, b) => a - b);
}

/**
 * Who sings each phrase as the cycles go by. A long stay in one place hears the
 * melody come and go instead of the same tune every time.
 */
const SINGERS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [0, 1],
  [-1, 0],
];

/** Everything that begins in one bar of a theme. The same bar always sounds the same. */
export function composeBar(bar: number, intensity: Intensity, theme: Theme = THEMES.ash): ScoreEvent[] {
  const place = placeInCycle(bar);
  const cycle = Math.floor(bar / BARS_PER_CYCLE);
  const level = levelForBar(bar, intensity, theme);
  const { chord, begins } = chordForBar(bar, theme);
  const root = chord.low[0];
  const random = mulberry32(0x0d155 + bar * 7919 + theme.id.length * 104729);
  const lift = 0.84 + level * 0.055;
  const events: ScoreEvent[] = [];
  const add = (event: ScoreEvent) => {
    events.push({ ...event, velocity: Math.min(1, event.velocity * lift * (0.94 + random() * 0.12)) });
  };

  if (begins) {
    for (const bed of theme.beds) {
      if (level < bed.from) continue;
      for (const midi of chord[bed.part]) {
        add({ step: 0, voice: bed.voice, midi, velocity: bed.velocity, length: chord.bars * theme.steps });
      }
    }
  }

  for (const beat of theme.beats) {
    if (level < beat.from || level > (beat.until ?? 4) || place % (beat.every ?? 1) !== 0) continue;
    for (const [step, velocity] of beat.hits) {
      const midi = beat.voice === "gong" ? root : beat.voice === "chant" ? root + 12 : 0;
      add({ step, voice: beat.voice, midi, velocity });
    }
  }

  const rungs = ladder(chord);
  for (const figure of theme.figures) {
    if (level < figure.from || place % (figure.every ?? 1) !== 0) continue;
    for (const [step, tone, velocity] of figure.notes) {
      const midi = figure.rungs ? rungs[Math.min(tone, rungs.length - 1)] : snapToScale(root + tone, theme.scale);
      add({ step, voice: figure.voice, midi, velocity });
    }
  }

  const singers = SINGERS[((cycle % SINGERS.length) + SINGERS.length) % SINGERS.length];
  theme.phrases.forEach((phrase, index) => {
    const singer = singers[index];
    if (singer < 0 || level < phrase.from) return;
    let at = (phrase.bar - place) * theme.steps;
    phrase.notes.forEach(([midi, length], position) => {
      if (midi > 0 && at >= 0 && at < theme.steps) {
        const before = phrase.notes[position - 1]?.[0] || undefined;
        const after = phrase.notes[position + 1]?.[0] || undefined;
        // Higher and longer notes lean out a little, as a singer would.
        const lean = 0.92 + Math.min(0.12, length * 0.012) + (before && midi > before ? 0.05 : 0);
        add({ step: at, voice: phrase.voices[singer], midi, velocity: phrase.velocity * lean, length, sung: true, from: before, to: after });
      }
      at += length;
    });
  });

  return events;
}

/** Two low plucked notes that answer each loosed bowstring. */
export function releasePhrase(root: number, variant: number, scale: readonly number[] = PHRYGIAN_D) {
  const phrases = [
    [19, 12],
    [12, 19],
    [15, 12],
    [24, 19],
  ];
  return phrases[((variant % phrases.length) + phrases.length) % phrases.length].map((interval) =>
    snapToScale(root + interval, scale),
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
