// Plays the score and the bowstring release.
//
// The instruments arrive as one sheet of sounds (made by our own programs in
// scripts/, no recordings) and are cut into notes here. The graph and scheduling
// helpers take any BaseAudioContext, so the same code can be rendered offline
// for checks; the live engine at the bottom drives them with a lookahead timer.

import { impulseResponse, midiToHz, mulberry32, noiseBurst, pluckString } from "./sound-synth.ts";
import {
  barSeconds,
  chordForBar,
  composeBar,
  inScale,
  releasePhrase,
  rootForBar,
  THEMES,
  type Intensity,
  type ScoreEvent,
  type Theme,
  type ThemeId,
} from "./score.ts";
import { SCORE_FILE, SCORE_SAMPLES, type SampleName } from "./score-samples.ts";

const MUSIC_LEVEL = 0.72;
const SFX_LEVEL = 0.9;
const HALL_SECONDS = 3.6;

// ---------------------------------------------------------------------------
// Instruments

type Note = { midi: number; buffer: AudioBuffer; loop: readonly [number, number] | null };
export type Kit = Record<SampleName, Note[]>;

/** Decoders pad the start of the sheet differently; its opening click shows by how much. */
function findClick(data: Float32Array, rate: number) {
  let at = 0;
  for (let index = 1; index < Math.min(data.length, rate * 0.25); index += 1) {
    if (Math.abs(data[index]) > Math.abs(data[at])) at = index;
  }
  return at;
}

/** Cut the sheet into notes, blending the end of every sustained one into its own loop. */
export async function cutKit(context: BaseAudioContext, sheet: AudioBuffer): Promise<Kit> {
  const rate = sheet.sampleRate;
  const data = sheet.getChannelData(0);
  const click = findClick(data, rate);
  const kit = {} as Kit;
  for (const name of Object.keys(SCORE_SAMPLES) as SampleName[]) {
    kit[name] = SCORE_SAMPLES[name].map((span) => {
      const start = click + Math.round(span.at * rate);
      const samples = data.slice(start, start + Math.round(span.length * rate));
      let loop: Note["loop"] = null;
      if (span.loop && span.fade) {
        const [from, to] = span.loop.map((time) => Math.min(samples.length, Math.round(time * rate)));
        const blend = Math.min(from, Math.round(span.fade * rate));
        // A crowd adds up like noise, a single voice like a wave.
        const crowd = span.fade > 0.2;
        for (let index = 0; index < blend; index += 1) {
          const x = index / blend;
          const out = crowd ? Math.cos((x * Math.PI) / 2) : 1 - x;
          const into = crowd ? Math.sin((x * Math.PI) / 2) : x;
          samples[to - blend + index] = samples[to - blend + index] * out + samples[from - blend + index] * into;
        }
        loop = [from / rate, to / rate];
      }
      const buffer = context.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      return { midi: span.midi, buffer, loop };
    });
    // Give the page a turn between instruments.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return kit;
}

function nearest(notes: Note[], midi: number) {
  return notes.reduce((best, note) => (Math.abs(note.midi - midi) < Math.abs(best.midi - midi) ? note : best));
}

/**
 * Where everyone stands: level, how much of them reaches us by way of the hall,
 * left-right place, how wide a section spreads, and how far off (a dull edge).
 */
type Seat = { level: number; hall: number; pan: number; width: number; tone?: number; drive?: boolean };

const SEATS: Record<SampleName, Seat> = {
  celli: { level: 0.125, hall: 0.4, pan: 0.22, width: 0.3 },
  marcato: { level: 0.17, hall: 0.3, pan: 0.16, width: 0 },
  violas: { level: 0.08, hall: 0.5, pan: -0.3, width: 0.4 },
  men: { level: 0.11, hall: 0.55, pan: 0.1, width: 0.55 },
  menopen: { level: 0.13, hall: 0.6, pan: 0, width: 0.7 },
  chant: { level: 0.42, hall: 0.6, pan: 0, width: 0 },
  women: { level: 0.09, hall: 0.65, pan: -0.1, width: 0.7 },
  hum: { level: 0.085, hall: 0.6, pan: -0.05, width: 0.6 },
  solo: { level: 0.36, hall: 0.6, pan: 0.06, width: 0, tone: 6500 },
  reed: { level: 0.3, hall: 0.55, pan: -0.14, width: 0, tone: 6500 },
  drum: { level: 1, hall: 0.5, pan: 0, width: 0, drive: true },
  drumsoft: { level: 0.85, hall: 0.5, pan: 0, width: 0, drive: true },
  tom: { level: 0.62, hall: 0.5, pan: 0.2, width: 0, drive: true },
  dum: { level: 0.6, hall: 0.35, pan: -0.12, width: 0 },
  tek: { level: 0.42, hall: 0.4, pan: 0.18, width: 0 },
  gong: { level: 0.55, hall: 0.6, pan: -0.2, width: 0 },
  bow: { level: 0.6, hall: 0.45, pan: -0.06, width: 0 },
  lyre: { level: 0.28, hall: 0.5, pan: -0.24, width: 0 },
};

// ---------------------------------------------------------------------------
// The room

export type SoundGraph = {
  context: BaseAudioContext;
  kit: Kit | null;
  /** Dry and hall sides of the music, then the same for everything the player does. */
  music: GainNode;
  musicHall: GainNode;
  duck: GainNode;
  duckHall: GainNode;
  sfx: GainNode;
  sfxHall: GainNode;
  drive: Float32Array<ArrayBuffer>;
  noise: AudioBuffer;
  plucks: Map<number, { buffer: AudioBuffer; rate: number }>;
  timeline: Array<{ time: number; root: number; scale: readonly number[] }>;
};

function gainNode(context: BaseAudioContext, value: number) {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

function curve(shape: (x: number) => number) {
  const points = new Float32Array(1025);
  for (let index = 0; index < points.length; index += 1) points[index] = shape(index / 512 - 1);
  return points;
}

function pannerNode(context: BaseAudioContext, pan: number) {
  if (typeof context.createStereoPanner !== "function") return gainNode(context, 1);
  const node = context.createStereoPanner();
  node.pan.value = Math.max(-1, Math.min(1, pan));
  return node;
}

function toBuffer(context: BaseAudioContext, samples: Float32Array) {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return buffer;
}

const halls = new Map<number, Float32Array[]>();

/** The hall takes a moment to work out, so it is kept, and made ready before the first tap. */
function hallFor(rate: number) {
  let hall = halls.get(rate);
  if (!hall) {
    hall = impulseResponse(rate, HALL_SECONDS);
    halls.set(rate, hall);
  }
  return hall;
}

export function createSoundGraph(context: BaseAudioContext, kit: Kit | null = null): SoundGraph {
  const rate = context.sampleRate;

  // Everything leaves through a gentle compressor and a rounded ceiling.
  const master = gainNode(context, 0.9);
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -15;
  compressor.knee.value = 12;
  compressor.ratio.value = 2.2;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.3;
  const ceiling = context.createWaveShaper();
  ceiling.curve = curve((x) => {
    const size = Math.abs(x);
    return Math.sign(x) * (size < 0.6 ? size : 0.6 + 0.36 * Math.tanh((size - 0.6) / 0.36));
  });
  master.connect(compressor).connect(ceiling).connect(context.destination);

  const hall = context.createConvolver();
  hall.normalize = false;
  const [left, right] = hallFor(rate);
  const tail = context.createBuffer(2, left.length, rate);
  tail.copyToChannel(left as Float32Array<ArrayBuffer>, 0);
  tail.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
  hall.buffer = tail;
  hall.connect(master);

  const music = gainNode(context, 0);
  const musicHall = gainNode(context, 0);
  const duck = gainNode(context, 1);
  const duckHall = gainNode(context, 1);
  // Far more edge than a hall would leave, or the voices sink into fog on a phone.
  const edge = context.createBiquadFilter();
  edge.type = "highshelf";
  edge.frequency.value = 2100;
  edge.gain.value = 9;
  music.connect(duck).connect(edge).connect(master);
  musicHall.connect(duckHall).connect(hall);

  const sfx = gainNode(context, SFX_LEVEL);
  const sfxHall = gainNode(context, SFX_LEVEL);
  sfx.connect(master);
  sfxHall.connect(hall);

  return {
    context,
    kit,
    music,
    musicHall,
    duck,
    duckHall,
    sfx,
    sfxHall,
    drive: curve((x) => Math.tanh(x * 2.6) / Math.tanh(2.6)),
    noise: toBuffer(context, noiseBurst(rate, 1.5)),
    plucks: new Map(),
    timeline: [],
  };
}

/** Move a level from wherever it is now. (Firefox cannot tell us the current value, so none is asked for.) */
function glide(param: AudioParam, time: number, target: number, seconds: number) {
  if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(time);
  else param.cancelScheduledValues(time);
  param.setTargetAtTime(target, time, seconds / 5);
}

export function fadeMusic(graph: SoundGraph, time: number, level: number, seconds: number) {
  glide(graph.music.gain, time, level * MUSIC_LEVEL, seconds);
  glide(graph.musicHall.gain, time, level * MUSIC_LEVEL, seconds);
}

// ---------------------------------------------------------------------------
// One theme at a time: each has its own set of seats, so that two can cross.

type Strip = { near: GainNode; far: GainNode };

export type Run = {
  theme: Theme;
  dry: GainNode;
  hall: GainNode;
  strips: Map<SampleName, Strip>;
  ground: OscillatorNode;
  sources: Set<AudioScheduledSourceNode>;
};

function stripFor(graph: SoundGraph, run: Run, voice: SampleName): Strip {
  const existing = run.strips.get(voice);
  if (existing) return existing;
  const { context } = graph;
  const seat = SEATS[voice];
  const near = gainNode(context, seat.level);
  const far = seat.width > 0 ? gainNode(context, seat.level) : near;
  let out: AudioNode = gainNode(context, 1);
  if (seat.width > 0) {
    near.connect(pannerNode(context, seat.pan - seat.width)).connect(out);
    far.connect(pannerNode(context, seat.pan + seat.width)).connect(out);
  } else {
    let mono: AudioNode = near;
    if (seat.tone) {
      const tone = context.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = seat.tone;
      tone.Q.value = 0.5;
      mono = mono.connect(tone);
    }
    if (seat.drive) {
      const shaper = context.createWaveShaper();
      shaper.curve = graph.drive;
      mono = mono.connect(shaper).connect(gainNode(context, 0.62));
    }
    const place = pannerNode(context, seat.pan);
    mono.connect(place);
    out = place;
  }
  out.connect(run.dry);
  out.connect(gainNode(context, seat.hall)).connect(run.hall);
  const strip = { near, far };
  run.strips.set(voice, strip);
  return strip;
}

function keep(run: Run, source: AudioScheduledSourceNode) {
  run.sources.add(source);
  source.onended = () => run.sources.delete(source);
}

/** Seat the players of a theme: silent instruments, a ground tone and the weather. */
export function startRun(graph: SoundGraph, theme: Theme, time: number, fadeIn = 0.6): Run {
  const { context } = graph;
  const dry = gainNode(context, 0);
  const hall = gainNode(context, 0);
  for (const { gain } of [dry, hall]) {
    gain.setValueAtTime(0, time);
    gain.linearRampToValueAtTime(1, time + fadeIn);
  }
  dry.connect(graph.music);
  hall.connect(graph.musicHall);

  // The ground under the strings, felt more than heard.
  const ground = context.createOscillator();
  ground.frequency.value = midiToHz(rootForBar(0, theme));
  const groundLevel = gainNode(context, 0);
  groundLevel.gain.setValueAtTime(0, time);
  groundLevel.gain.linearRampToValueAtTime(0.026, time + 3);
  ground.connect(groundLevel).connect(dry);
  ground.start(time);

  const run: Run = { theme, dry, hall, strips: new Map(), ground, sources: new Set([ground]) };

  // Wind and surf: looped noise through a slowly wandering band.
  if (theme.air > 0) {
    const wind = context.createBufferSource();
    wind.buffer = graph.noise;
    wind.loop = true;
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 620;
    band.Q.value = 0.8;
    const gust = context.createOscillator();
    gust.frequency.value = 0.09;
    gust.connect(gainNode(context, 360)).connect(band.frequency);
    // It comes in gusts: a steady hiss would sit on the voices like fog.
    const air = gainNode(context, 0);
    air.gain.setValueAtTime(0, time);
    air.gain.linearRampToValueAtTime(theme.air * 0.55, time + 3);
    gust.connect(gainNode(context, theme.air * 0.45)).connect(air.gain);
    wind.connect(band).connect(air).connect(dry);
    air.connect(gainNode(context, 0.4)).connect(hall);
    wind.start(time);
    gust.start(time);
    run.sources.add(wind);
    run.sources.add(gust);
  }
  return run;
}

/** Let a theme sink away and clear its seats. */
export function endRun(run: Run, time: number, seconds = 2.6) {
  glide(run.dry.gain, time, 0, seconds);
  glide(run.hall.gain, time, 0, seconds);
  for (const source of run.sources) {
    try {
      source.stop(time + seconds + 0.1);
    } catch {
      // Already over.
    }
  }
}

type Sustain = {
  midi: number;
  time: number;
  seconds: number;
  gain: number;
  attack: number;
  release: number;
  from?: number;
  to?: number;
  slide?: number;
  /** Where in the sample to begin. */
  offset?: number;
  /** Melodies lean into the middle of a note. */
  swell?: boolean;
  seed: number;
};

/** A held note. Sections play it twice, slightly apart in pitch and place. */
function sustain(graph: SoundGraph, run: Run, voice: SampleName, note: Sustain) {
  const { context, kit } = graph;
  if (!kit) return;
  const sample = nearest(kit[voice], note.midi);
  if (!sample.loop) return;
  const strip = stripFor(graph, run, voice);
  const random = mulberry32(note.seed);
  const section = SEATS[voice].width > 0;
  const end = note.time + note.seconds;
  const slide = Math.min(note.slide ?? 0, note.seconds * 0.4);
  const release = note.to ? Math.max(0.05, slide) : note.release;
  const attack = Math.min(note.attack, note.seconds * 0.45);

  for (const seat of section ? [strip.near, strip.far] : [strip.near]) {
    const source = context.createBufferSource();
    source.buffer = sample.buffer;
    source.loop = true;
    [source.loopStart, source.loopEnd] = sample.loop;
    const drift = (random() - 0.5) * (section ? 0.12 : 0.05);
    const rate = (midi: number) => 2 ** ((midi + drift - sample.midi) / 12);
    const speed = source.playbackRate;
    if (note.from && slide > 0) {
      speed.setValueAtTime(rate(note.from), note.time);
      speed.exponentialRampToValueAtTime(rate(note.midi), note.time + slide);
    } else {
      speed.setValueAtTime(rate(note.midi), note.time);
    }
    if (note.to && slide > 0) {
      speed.setValueAtTime(rate(note.midi), end);
      speed.exponentialRampToValueAtTime(rate(note.to), end + slide);
    }

    // Closed until the note begins, or a single stray sample would click.
    const envelope = gainNode(context, 0);
    const { gain } = envelope;
    gain.setValueAtTime(0, note.time);
    if (note.swell && note.seconds > 0.7) {
      gain.linearRampToValueAtTime(note.gain * 0.8, note.time + attack);
      gain.linearRampToValueAtTime(note.gain, note.time + Math.max(attack + 0.05, note.seconds * 0.5));
      gain.linearRampToValueAtTime(note.gain * 0.78, end);
    } else {
      gain.linearRampToValueAtTime(note.gain * 0.9, note.time + attack);
      gain.setValueAtTime(note.gain * 0.9, end);
    }
    gain.linearRampToValueAtTime(0, end + release);
    source.connect(envelope).connect(seat);

    const offset = note.offset ?? random() * (sample.loop[1] - 0.3);
    source.start(note.time, offset);
    source.stop(end + release + 0.05);
    keep(run, source);
  }
}

/** Drums follow the theme's own tuning, this many semitones above its biggest drum. */
const DRUM_TUNING: Partial<Record<SampleName, number>> = { drum: 0, drumsoft: 0, tom: 10, dum: 15, tek: 29 };

type Strike = { midi: number; time: number; gain: number; seconds?: number; seed: number };

/** Anything struck or plucked. */
function strike(graph: SoundGraph, run: Run, voice: SampleName, { midi, time, gain, seconds, seed }: Strike) {
  const { context, kit } = graph;
  if (!kit) return;
  const random = mulberry32(seed);
  const tuning = DRUM_TUNING[voice];
  const source = context.createBufferSource();
  const level = gainNode(context, gain);
  if (tuning === undefined) {
    const sample = nearest(kit[voice], midi);
    source.buffer = sample.buffer;
    source.playbackRate.value = 2 ** ((midi - sample.midi) / 12);
    source.connect(level);
  } else {
    // Two takes of every blow, never quite the same, and a light one is a dull one.
    const sample = kit[voice][Math.floor(random() * kit[voice].length)];
    source.buffer = sample.buffer;
    source.playbackRate.value = 2 ** ((run.theme.drum + tuning - sample.midi + (random() - 0.5) * 0.5) / 12);
    const skin = context.createBiquadFilter();
    skin.type = "lowpass";
    skin.frequency.value = 700 + 9000 * gain * gain;
    skin.Q.value = 0.4;
    source.connect(skin).connect(level);
  }
  level.connect(stripFor(graph, run, voice).near);
  source.start(time);
  if (seconds) {
    level.gain.setValueAtTime(gain, time + seconds);
    level.gain.linearRampToValueAtTime(0, time + seconds + 0.12);
    source.stop(time + seconds + 0.15);
  }
  keep(run, source);
}

/** Schedule one bar of a theme starting at `time`. */
export function scheduleBar(graph: SoundGraph, run: Run, bar: number, time: number, intensity: Intensity) {
  const { theme } = run;
  const root = rootForBar(bar, theme);
  graph.timeline.push({ time, root, scale: theme.scale });
  if (graph.timeline.length > 16) graph.timeline.splice(0, graph.timeline.length - 16);
  if (chordForBar(bar, theme).begins) run.ground.frequency.setTargetAtTime(midiToHz(root), time, 0.25);

  const now = graph.context.currentTime;
  const human = mulberry32(bar * 31 + 17);
  const near = (at: number, spread: number) => Math.max(now, at + (human() - 0.5) * spread);
  composeBar(bar, intensity, theme).forEach((event, index) => {
    const { voice, midi, velocity, length } = event;
    const seed = bar * 101 + index * 7 + 3;
    const at = time + event.step * theme.eighth;
    if (event.sung) {
      singLine(graph, run, event, near(at, 0.02), seed);
    } else if (length) {
      // Beds breathe in a little early and leave late, so chords melt into each other.
      const seconds = length * theme.eighth;
      const start = Math.max(now, at - 0.18);
      sustain(graph, run, voice, {
        midi,
        time: start,
        seconds: at + seconds - 0.1 - start,
        gain: velocity,
        attack: Math.min(1.2, seconds * 0.34),
        release: 1.7,
        seed,
      });
    } else if (voice === "marcato") {
      // Basses below, cellos an octave above: the low strings always play in pairs.
      const stroke = { time: near(at, 0.012), seconds: theme.eighth * 1.7, seed };
      strike(graph, run, voice, { ...stroke, midi, gain: velocity });
      strike(graph, run, voice, { ...stroke, midi: midi + 12, gain: velocity * 1.25 });
    } else {
      strike(graph, run, voice, { midi, time: near(at, 0.012), gain: velocity, seed });
    }
  });
}

/** One note of a melody, sliding out of the last and into the next. */
function singLine(graph: SoundGraph, run: Run, event: ScoreEvent, time: number, seed: number) {
  const seconds = (event.length ?? 1) * run.theme.eighth;
  const section = SEATS[event.voice].width > 0;
  const tied = event.from !== undefined;
  sustain(graph, run, event.voice, {
    midi: event.midi,
    time,
    seconds,
    gain: event.velocity * (section ? 2.6 : 1),
    attack: section ? (tied ? 0.16 : 0.5) : tied ? 0.09 : 0.05,
    release: section ? 1.4 : 0.7,
    from: event.from,
    to: event.to,
    slide: section ? 0.16 : 0.1,
    // The first note of a breath keeps its onset; the rest are already sounding.
    offset: section ? undefined : tied ? (seconds < 0.7 ? 0.18 : 0.42) : 0,
    swell: true,
    seed,
  });
}

export function harmonyAt(graph: SoundGraph, time: number) {
  let root: number = rootForBar(0);
  let scale: readonly number[] = THEMES.ash.scale;
  for (const entry of graph.timeline) {
    if (entry.time <= time) {
      root = entry.root;
      scale = entry.scale;
    }
  }
  return { root, scale };
}

// ---------------------------------------------------------------------------
// What the player does

/** `tone` keeps only what lies below it, `cut` only what lies above. */
type Cue = { time: number; gain: number; midi?: number; hall?: number; pan?: number; tone?: number; cut?: number; seconds?: number };

/** One sound from the kit, outside the music. */
function cue(graph: SoundGraph, voice: SampleName, { time, gain, midi, hall = 0.3, pan = 0, tone, cut, seconds }: Cue) {
  const { context, kit } = graph;
  if (!kit) return;
  const sample = midi === undefined ? kit[voice][Math.floor(Math.random() * kit[voice].length)] : nearest(kit[voice], midi);
  const source = context.createBufferSource();
  source.buffer = sample.buffer;
  source.playbackRate.value = 2 ** (((midi ?? sample.midi) - sample.midi) / 12);
  const level = gainNode(context, seconds ? 0 : gain);
  let out: AudioNode = source;
  if (tone || cut) {
    const filter = context.createBiquadFilter();
    filter.type = tone ? "lowpass" : "highpass";
    filter.frequency.value = tone ?? cut ?? 0;
    out = source.connect(filter);
  }
  out.connect(level);
  const place = pannerNode(context, pan);
  level.connect(place).connect(graph.sfx);
  place.connect(gainNode(context, hall)).connect(graph.sfxHall);
  if (sample.loop) {
    source.loop = true;
    [source.loopStart, source.loopEnd] = sample.loop;
  }
  source.start(time);
  if (seconds) {
    level.gain.setValueAtTime(0, time);
    level.gain.linearRampToValueAtTime(gain, time + Math.min(0.5, seconds * 0.4));
    level.gain.linearRampToValueAtTime(0, time + seconds);
    source.stop(time + seconds + 0.05);
  }
}

/** A plain plucked string for the moments before the instruments have arrived. */
function plainPluck(graph: SoundGraph, midi: number, time: number, gain: number) {
  const { context } = graph;
  let entry = graph.plucks.get(midi);
  if (!entry) {
    const { samples, rate } = pluckString(context.sampleRate, midiToHz(midi), 2, { brightness: 0.7, t60: 1.6, seed: midi });
    entry = { buffer: toBuffer(context, samples), rate };
    graph.plucks.set(midi, entry);
  }
  const source = context.createBufferSource();
  source.buffer = entry.buffer;
  source.playbackRate.value = entry.rate;
  const level = gainNode(context, gain);
  source.connect(level).connect(graph.sfx);
  level.connect(gainNode(context, 0.4)).connect(graph.sfxHall);
  source.start(time);
}

/** Filtered noise that starts, sweeps and stops: the crack of a string, an arrow passing. */
function gustOfAir(
  graph: SoundGraph,
  time: number,
  { type, from, to, q, gain, rise, fall, pan = [0, 0] }: {
    type: BiquadFilterType; from: number; to: number; q: number; gain: number; rise: number; fall: number; pan?: readonly [number, number];
  },
) {
  const { context } = graph;
  const end = time + rise + fall;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, time);
  filter.frequency.exponentialRampToValueAtTime(to, end);
  const level = gainNode(context, 0);
  level.gain.setValueAtTime(0.0001, time);
  level.gain.exponentialRampToValueAtTime(gain, time + rise);
  level.gain.exponentialRampToValueAtTime(0.0001, end);
  const place = pannerNode(context, pan[0]);
  if ("pan" in place && pan[0] !== pan[1]) {
    place.pan.setValueAtTime(pan[0], time);
    place.pan.linearRampToValueAtTime(pan[1], end);
  }
  const source = context.createBufferSource();
  source.buffer = graph.noise;
  source.connect(filter).connect(level).connect(place).connect(graph.sfx);
  place.connect(gainNode(context, 0.25)).connect(graph.sfxHall);
  source.start(time, 0.1, rise + fall + 0.05);
}

/**
 * The bow lets go: a dry crack, a string as thick as a finger shaking the bow,
 * the floor dropping away under it, the arrow tearing past, and two low notes
 * of the lyre in answer.
 */
export function scheduleRelease(graph: SoundGraph, time: number, variant: number) {
  const { context } = graph;
  const { root, scale } = harmonyAt(graph, time);
  const rightward = variant % 2 === 0 ? 1 : -1;

  gustOfAir(graph, time, { type: "highpass", from: 2200, to: 2600, q: 0.7, gain: 0.55, rise: 0.002, fall: 0.06 });
  gustOfAir(graph, time + 0.03, {
    type: "bandpass", from: 3200, to: 420, q: 1.3, gain: 0.26, rise: 0.08, fall: 0.46, pan: [-0.6 * rightward, 0.7 * rightward],
  });

  if (graph.kit) {
    cue(graph, "bow", { time, gain: 0.55, midi: root, hall: 0.35, pan: -0.08 });
    cue(graph, "bow", { time, gain: 0.34, midi: root - 12, hall: 0.2, pan: 0.08 });
    // The bite of the same string, which is all that a phone can carry of it.
    cue(graph, "bow", { time: time + 0.003, gain: 1.5, midi: root + 12, hall: 0.4, cut: 420 });
    cue(graph, "bow", { time: time + 0.003, gain: 0.9, midi: root, hall: 0.3, cut: 380, pan: 0.12 });
    cue(graph, "drum", { time: time + 0.012, gain: 0.5, midi: 33, hall: 0.6, tone: 900 });
    releasePhrase(root, variant, scale).forEach((midi, index) => {
      cue(graph, "lyre", { time: time + 0.44 + index * 0.34, gain: 0.22 - index * 0.05, midi, hall: 0.5, pan: (0.3 - index * 0.5) * rightward });
    });
  } else {
    plainPluck(graph, root + 12, time, 0.6);
    plainPluck(graph, root, time, 0.5);
  }

  const drop = context.createOscillator();
  drop.frequency.setValueAtTime(118, time);
  drop.frequency.exponentialRampToValueAtTime(41, time + 0.2);
  const floor = gainNode(context, 0);
  floor.gain.setValueAtTime(0.0001, time);
  floor.gain.exponentialRampToValueAtTime(0.36, time + 0.012);
  floor.gain.exponentialRampToValueAtTime(0.0001, time + 0.85);
  drop.connect(floor).connect(graph.sfx);
  drop.start(time);
  drop.stop(time + 0.9);

  // The music holds its breath for the shot.
  for (const { gain } of [graph.duck, graph.duckHall]) {
    glide(gain, time, 0.42, 0.05);
    gain.setTargetAtTime(1, time + 0.4, 0.42);
  }
}

// Lighter sounds for the trials and for what befalls the ship.

/** A quick arrow loosed in battle: crack and a short, bright string. */
export function scheduleArrow(graph: SoundGraph, time: number) {
  const { root } = harmonyAt(graph, time);
  gustOfAir(graph, time, { type: "highpass", from: 2800, to: 3000, q: 0.7, gain: 0.22, rise: 0.002, fall: 0.04 });
  gustOfAir(graph, time + 0.02, { type: "bandpass", from: 3600, to: 900, q: 1.4, gain: 0.12, rise: 0.04, fall: 0.22, pan: [-0.5, 0.4] });
  cue(graph, "bow", { time, gain: 0.7, midi: root + 12 + (Math.random() - 0.5) * 0.6, pan: -0.35, hall: 0.18, cut: 160 });
}

/** A body blow, a shield struck, an axe-head hit. */
export function scheduleImpact(graph: SoundGraph, time: number, strength: number) {
  cue(graph, "tom", { time, gain: 0.8 * strength, midi: 43, hall: 0.35 });
  cue(graph, "drum", { time, gain: 0.5 * strength, midi: 36, hall: 0.4, tone: 1400 });
}

/** Something went wrong: a low gong and a far-off groan under a dull thud. */
export function scheduleDanger(graph: SoundGraph, time: number) {
  cue(graph, "drum", { time, gain: 0.85, midi: 31, hall: 0.6 });
  cue(graph, "gong", { time, gain: 0.26, midi: 35, hall: 0.4 });
  cue(graph, "chant", { time: time + 0.03, gain: 0.3, midi: 41, hall: 0.6, tone: 1500 });
}

/** A soft warning tick (a hand about to fall, a head about to strike). */
export function scheduleWarn(graph: SoundGraph, time: number) {
  cue(graph, "tek", { time, gain: 0.5, pan: 0.3, hall: 0.2 });
}

/** A rising lyre figure, `steps` notes long (rings, escapes, stars). */
export function scheduleChime(graph: SoundGraph, time: number, steps: number) {
  const { root, scale } = harmonyAt(graph, time);
  const tones: number[] = [];
  for (let midi = root + 24; tones.length < 8; midi += 1) if (inScale(midi, scale)) tones.push(midi);
  for (let index = 0; index < Math.max(1, Math.min(steps, 8)); index += 1) {
    cue(graph, "lyre", { time: time + index * 0.09, gain: 0.3, midi: tones[index], pan: -0.3 + index * 0.1, hall: 0.4 });
  }
}

/** Athena's aegis: voices and bronze open like a shield. */
export function scheduleAegis(graph: SoundGraph, time: number) {
  const { root, scale } = harmonyAt(graph, time);
  const fifth = inScale(root + 31, scale) ? 31 : 29;
  cue(graph, "gong", { time, gain: 0.3, midi: root + 7, hall: 0.5 });
  [24, fifth, 36].forEach((interval, index) => {
    cue(graph, "women", { time: time + index * 0.05, gain: 0.16, midi: root + interval, pan: -0.5 + index * 0.5, hall: 0.8, seconds: 2.2 });
  });
}

// ---------------------------------------------------------------------------
// Live engine (browser only)

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
};

let liveContext: AudioContext | null = null;
let graph: SoundGraph | null = null;
let assetBase = "";
let kit: Kit | null = null;
let kitRequest: Promise<void> | null = null;
let kitAttempts = 0;
let enabled = true;
let musicWanted = false;
let musicPlaying = false;
let intensity: Intensity = 0;
let theme: Theme = THEMES.ash;
let run: Run | null = null;
let nextBarTime = 0;
let bar = 0;
let timer: number | null = null;
let releaseVariant = 0;
let listenersAttached = false;

function decode(context: BaseAudioContext, bytes: ArrayBuffer) {
  // The callback form also works in older Safari.
  return new Promise<AudioBuffer>((resolve, reject) => {
    void context.decodeAudioData(bytes, resolve, reject)?.catch(reject);
  });
}

/** Fetch and unpack the instruments once; try again later if the network failed. */
function loadKit() {
  if (kit || typeof window === "undefined") return Promise.resolve();
  if (kitAttempts >= 3) return Promise.resolve();
  kitRequest ??= (async () => {
    kitAttempts += 1;
    try {
      const response = await fetch(`${assetBase}/${SCORE_FILE}`);
      if (!response.ok) throw new Error(String(response.status));
      const bytes = await response.arrayBuffer();
      const Offline = window.OfflineAudioContext ?? (window as WebkitWindow).webkitOfflineAudioContext;
      const bench = new Offline(1, 1, 44_100);
      kit = await cutKit(bench, await decode(bench, bytes));
      // Most devices run at this rate; the others work theirs out on the first tap.
      hallFor(48_000);
      if (graph) graph.kit = kit;
      sync();
    } catch {
      kitRequest = null;
    }
  })();
  return kitRequest;
}

/** Tell the engine where the site keeps its files, and start fetching once the page is quiet. */
export function prepareSound(base: string) {
  assetBase = base;
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    if (enabled) void loadKit();
  }, 1200);
}

function context() {
  if (liveContext) return liveContext;
  if (typeof window === "undefined") return null;
  const Constructor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
  if (!Constructor) return null;
  try {
    liveContext = new Constructor({ latencyHint: "interactive" });
  } catch {
    return null;
  }
  graph = createSoundGraph(liveContext, kit);
  attachLifecycleListeners();
  return liveContext;
}

function attachLifecycleListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  document.addEventListener("visibilitychange", () => {
    if (!liveContext) return;
    if (document.hidden) {
      void liveContext.suspend().catch(() => undefined);
    } else if (enabled) {
      void liveContext.resume().catch(() => undefined);
    }
  });
}

function scheduler() {
  if (!liveContext || !graph || !run) return;
  const now = liveContext.currentTime;
  if (nextBarTime < now - 0.05) nextBarTime = now + 0.08;
  while (nextBarTime < now + 0.4) {
    scheduleBar(graph, run, bar, nextBarTime, intensity);
    nextBarTime += barSeconds(theme);
    bar += 1;
  }
}

/** Bring a theme in from its first bar while the last one sinks away. */
function enterTheme(next: Theme) {
  if (!liveContext || !graph) return;
  const now = liveContext.currentTime;
  if (run) endRun(run, now);
  theme = next;
  bar = 0;
  nextBarTime = now + 0.25;
  run = startRun(graph, theme, now + 0.05);
  scheduler();
}

function startMusic() {
  if (musicPlaying || !liveContext || !graph?.kit) return;
  musicPlaying = true;
  fadeMusic(graph, liveContext.currentTime, 1, 1.2);
  enterTheme(theme);
  timer = window.setInterval(scheduler, 60);
}

function stopMusic() {
  if (!musicPlaying || !liveContext || !graph) return;
  musicPlaying = false;
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  fadeMusic(graph, liveContext.currentTime, 0, 1.2);
  if (run) endRun(run, liveContext.currentTime, 1.4);
  run = null;
}

function sync() {
  if (enabled && musicWanted && liveContext?.state === "running") startMusic();
  else stopMusic();
}

/** Call from a user gesture (click / key / touch) so browsers allow audio. */
export function unlockSound() {
  if (!enabled) return;
  const audio = context();
  if (!audio) return;
  void loadKit();
  if (audio.state !== "running") {
    void audio.resume().then(sync).catch(() => undefined);
  } else {
    sync();
  }
}

export function setSoundEnabled(next: boolean) {
  enabled = next;
  if (!liveContext) return;
  if (next) {
    void liveContext.resume().then(sync).catch(() => undefined);
  } else {
    sync();
  }
}

export function setMusicActive(active: boolean) {
  musicWanted = active;
  if (liveContext) sync();
}

export function setMusicIntensity(next: Intensity) {
  intensity = next;
}

/** Cross into another theme. */
export function setMusicTheme(next: ThemeId) {
  const target = THEMES[next];
  if (!target || target === theme) return;
  if (musicPlaying) enterTheme(target);
  else theme = target;
}

/** Run a cue on the live graph, if there is sound to be had. */
function live(schedule: (graph: SoundGraph, time: number) => void) {
  if (!enabled) return;
  const audio = context();
  if (!audio || !graph) return;
  if (audio.state !== "running") void audio.resume().then(sync).catch(() => undefined);
  schedule(graph, audio.currentTime + 0.008);
}

/** The bowstring snaps — played on every choice. */
export function playBowRelease() {
  live((graph, time) => scheduleRelease(graph, time, releaseVariant));
  releaseVariant += 1;
}

export const playArrow = () => live(scheduleArrow);
export const playImpact = (strength = 1) => live((graph, time) => scheduleImpact(graph, time, strength));
export const playDanger = () => live(scheduleDanger);
export const playWarn = () => live(scheduleWarn);
export const playChime = (steps = 1) => live((graph, time) => scheduleChime(graph, time, steps));
export const playAegis = () => live(scheduleAegis);
