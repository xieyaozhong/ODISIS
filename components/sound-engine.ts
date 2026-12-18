// Web Audio runtime for the original score and the bowstring release.
// The graph and scheduling helpers take any BaseAudioContext so the same
// code can be rendered offline for checks; the live engine below drives them
// with a lookahead timer.

import {
  barSeconds,
  bronzeGong,
  composeBar,
  frameDrum,
  impulseResponse,
  midiToHz,
  mulberry32,
  noiseBurst,
  pluckString,
  releasePhrase,
  rootForBar,
  THEMES,
  tick,
  type Intensity,
  type Theme,
  type ThemeId,
} from "./sound-synth.ts";

const MUSIC_LEVEL = 0.55;
const SFX_LEVEL = 0.85;
const GONG_MIDI = 26;

type PluckVoice = { brightness: number; t60: number; seconds: number };

const BASS_VOICE: PluckVoice = { brightness: 0.34, t60: 1.05, seconds: 1.3 };
const LYRE_VOICE: PluckVoice = { brightness: 0.62, t60: 2.3, seconds: 2.6 };
const BOWSTRING_VOICE: PluckVoice = { brightness: 0.96, t60: 0.85, seconds: 1.2 };
const BOW_BODY_VOICE: PluckVoice = { brightness: 0.7, t60: 0.55, seconds: 0.8 };

export type SoundGraph = {
  context: BaseAudioContext;
  master: GainNode;
  music: GainNode;
  duck: GainNode;
  sfx: GainNode;
  drone: Drone | null;
  plucks: Map<string, { buffer: AudioBuffer; rate: number }>;
  drum: AudioBuffer;
  tick: AudioBuffer;
  gong: AudioBuffer;
  noise: AudioBuffer;
  timeline: Array<{ time: number; root: number; scale: readonly number[] }>;
};

type Drone = {
  oscillators: OscillatorNode[];
  sources: AudioScheduledSourceNode[];
  voices: Array<{ oscillator: OscillatorNode; interval: number }>;
  output: GainNode;
  filter: BiquadFilterNode;
  air: GainNode;
};

function toBuffer(context: BaseAudioContext, samples: Float32Array) {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return buffer;
}

export function createSoundGraph(context: BaseAudioContext): SoundGraph {
  const rate = context.sampleRate;
  const master = context.createGain();
  master.gain.value = 0.9;
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 12;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.25;
  master.connect(compressor).connect(context.destination);

  const reverb = context.createConvolver();
  const [left, right] = impulseResponse(rate, 2.6);
  const tail = context.createBuffer(2, left.length, rate);
  tail.copyToChannel(left as Float32Array<ArrayBuffer>, 0);
  tail.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
  reverb.buffer = tail;
  const reverbReturn = context.createGain();
  reverbReturn.gain.value = 0.3;
  reverb.connect(reverbReturn).connect(master);

  const music = context.createGain();
  music.gain.value = 0;
  const duck = context.createGain();
  music.connect(duck).connect(master);
  const musicSend = context.createGain();
  musicSend.gain.value = 0.55;
  duck.connect(musicSend).connect(reverb);

  const sfx = context.createGain();
  sfx.gain.value = SFX_LEVEL;
  sfx.connect(master);
  const sfxSend = context.createGain();
  sfxSend.gain.value = 0.35;
  sfx.connect(sfxSend).connect(reverb);

  return {
    context,
    master,
    music,
    duck,
    sfx,
    drone: null,
    plucks: new Map(),
    drum: toBuffer(context, frameDrum(rate)),
    tick: toBuffer(context, tick(rate)),
    gong: toBuffer(context, bronzeGong(rate, midiToHz(GONG_MIDI), 4)),
    noise: toBuffer(context, noiseBurst(rate, 0.6)),
    timeline: [],
  };
}

function pluckBuffer(graph: SoundGraph, midi: number, voice: PluckVoice) {
  const key = `${midi}:${voice.brightness}:${voice.t60}`;
  let entry = graph.plucks.get(key);
  if (!entry) {
    const { samples, rate } = pluckString(
      graph.context.sampleRate,
      midiToHz(midi),
      voice.seconds,
      { brightness: voice.brightness, t60: voice.t60, seed: midi * 13 + 5 },
    );
    entry = { buffer: toBuffer(graph.context, samples), rate };
    graph.plucks.set(key, entry);
  }
  return entry;
}

function play(
  graph: SoundGraph,
  buffer: AudioBuffer,
  time: number,
  gain: number,
  destination: AudioNode,
  { rate = 1, pan = 0 }: { rate?: number; pan?: number } = {},
) {
  const { context } = graph;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const level = context.createGain();
  level.gain.value = gain;
  source.connect(level);
  if (pan !== 0 && typeof context.createStereoPanner === "function") {
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    level.connect(panner).connect(destination);
  } else {
    level.connect(destination);
  }
  source.start(time);
  return source;
}

function playPluck(
  graph: SoundGraph,
  midi: number,
  voice: PluckVoice,
  time: number,
  gain: number,
  destination: AudioNode,
  pan = 0,
) {
  const { buffer, rate } = pluckBuffer(graph, midi, voice);
  return play(graph, buffer, time, gain, destination, { rate, pan });
}

/** Reed-like drone (a nod to the aulos) under the plucked ostinato. */
export function startDrone(graph: SoundGraph, time: number, root: number, theme: Theme = THEMES.ash) {
  if (graph.drone) return graph.drone;
  const { context } = graph;
  const output = context.createGain();
  output.gain.setValueAtTime(0, time);
  output.gain.linearRampToValueAtTime(theme.drone.level, time + 3);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = theme.drone.cutoff;
  filter.Q.value = 0.8;
  const sweep = context.createOscillator();
  sweep.frequency.value = 0.06;
  const sweepDepth = context.createGain();
  sweepDepth.gain.value = 240;
  sweep.connect(sweepDepth).connect(filter.frequency);
  const vibrato = context.createOscillator();
  vibrato.frequency.value = 4.6;
  const vibratoDepth = context.createGain();
  vibratoDepth.gain.value = 6;
  vibrato.connect(vibratoDepth);

  const voices: Drone["voices"] = [];
  const layers: Array<{ type: OscillatorType; interval: number; detune: number; gain: number }> = [
    { type: "sawtooth", interval: 12, detune: -7, gain: 0.5 },
    { type: "sawtooth", interval: 12, detune: 7, gain: 0.5 },
    { type: "triangle", interval: 19, detune: 0, gain: 0.32 },
    { type: "sine", interval: 0, detune: 0, gain: 0.9 },
  ];
  for (const layer of layers) {
    const oscillator = context.createOscillator();
    oscillator.type = layer.type;
    oscillator.frequency.value = midiToHz(root + layer.interval);
    oscillator.detune.value = layer.detune;
    if (layer.type === "sawtooth") vibratoDepth.connect(oscillator.detune);
    const level = context.createGain();
    level.gain.value = layer.gain;
    oscillator.connect(level).connect(filter);
    voices.push({ oscillator, interval: layer.interval });
  }
  filter.connect(output).connect(graph.music);

  // Wind and surf: looped noise through a slowly wandering band-pass.
  const surf = context.createBufferSource();
  surf.buffer = graph.noise;
  surf.loop = true;
  const surfBand = context.createBiquadFilter();
  surfBand.type = "bandpass";
  surfBand.frequency.value = 700;
  surfBand.Q.value = 0.7;
  const gust = context.createOscillator();
  gust.frequency.value = 0.11;
  const gustDepth = context.createGain();
  gustDepth.gain.value = 420;
  gust.connect(gustDepth).connect(surfBand.frequency);
  const air = context.createGain();
  air.gain.setValueAtTime(0, time);
  air.gain.linearRampToValueAtTime(theme.air, time + 3);
  surf.connect(surfBand).connect(air).connect(graph.music);

  const oscillators = [sweep, vibrato, gust, ...voices.map((voice) => voice.oscillator)];
  oscillators.forEach((oscillator) => oscillator.start(time));
  surf.start(time);
  graph.drone = { oscillators, sources: [surf], voices, output, filter, air };
  return graph.drone;
}

export function stopDrone(graph: SoundGraph, time: number) {
  const drone = graph.drone;
  if (!drone) return;
  graph.drone = null;
  for (const gain of [drone.output.gain, drone.air.gain]) {
    gain.cancelScheduledValues(time);
    gain.setTargetAtTime(0, time, 0.4);
  }
  [...drone.oscillators, ...drone.sources].forEach((source) => source.stop(time + 2.5));
}

/** Glide the drone and surf into a new theme's colour. */
export function retuneDrone(graph: SoundGraph, time: number, theme: Theme) {
  const drone = graph.drone;
  if (!drone) return;
  drone.output.gain.setTargetAtTime(theme.drone.level, time, 0.8);
  drone.filter.frequency.setTargetAtTime(theme.drone.cutoff, time, 0.8);
  drone.air.gain.setTargetAtTime(theme.air, time, 1.2);
}

/** A soft choir-like chord held for `seconds`. */
function playPad(graph: SoundGraph, midi: number, time: number, seconds: number, gain: number) {
  const { context } = graph;
  const level = context.createGain();
  const attack = Math.min(1.2, seconds * 0.35);
  const release = Math.min(1.6, seconds * 0.4);
  level.gain.setValueAtTime(0.0001, time);
  level.gain.linearRampToValueAtTime(gain * 0.06, time + attack);
  level.gain.setValueAtTime(gain * 0.06, time + seconds - release);
  level.gain.linearRampToValueAtTime(0.0001, time + seconds);
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1300;
  tone.connect(level).connect(graph.music);
  for (const detune of [-9, 9]) {
    const oscillator = context.createOscillator();
    oscillator.type = "triangle";
    oscillator.frequency.value = midiToHz(midi);
    oscillator.detune.value = detune;
    oscillator.connect(tone);
    oscillator.start(time);
    oscillator.stop(time + seconds + 0.05);
  }
}

/** Schedule one bar of a theme starting at `time`. */
export function scheduleBar(
  graph: SoundGraph,
  bar: number,
  time: number,
  intensity: Intensity,
  theme: Theme = THEMES.ash,
) {
  const root = rootForBar(bar, theme);
  graph.timeline.push({ time, root, scale: theme.scale });
  if (graph.timeline.length > 16) graph.timeline.splice(0, graph.timeline.length - 16);

  graph.drone?.voices.forEach(({ oscillator, interval }) => {
    oscillator.frequency.setTargetAtTime(midiToHz(root + interval), time, 0.12);
  });

  const humanize = mulberry32(bar * 31 + 17);
  for (const event of composeBar(bar, intensity, theme)) {
    const at = time + event.step * theme.eighth + (humanize() - 0.5) * 0.012;
    switch (event.voice) {
      case "bass":
        playPluck(graph, event.midi, BASS_VOICE, at, event.velocity * 0.62, graph.music);
        break;
      case "lyre":
        playPluck(graph, event.midi, LYRE_VOICE, at, event.velocity * 0.5, graph.music, event.pan ?? 0);
        break;
      case "drum":
        play(graph, graph.drum, at, event.velocity * 0.55, graph.music);
        break;
      case "tick":
        play(graph, graph.tick, at, event.velocity * 0.1, graph.music, { pan: 0.25 });
        break;
      case "gong":
        play(graph, graph.gong, at, event.velocity * 0.4, graph.music, {
          rate: 2 ** ((event.midi - GONG_MIDI) / 12),
        });
        break;
      case "pad":
        playPad(graph, event.midi, at, (event.length ?? theme.steps) * theme.eighth, event.velocity);
        break;
    }
  }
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

/**
 * The bow lets go: a dry crack, the string's twang settling onto pitch,
 * the arrow tearing left to right, and a short lyre answer in the mode.
 */
export function scheduleRelease(graph: SoundGraph, time: number, variant: number) {
  const { context } = graph;
  const { root, scale } = harmonyAt(graph, time);

  const crackFilter = context.createBiquadFilter();
  crackFilter.type = "highpass";
  crackFilter.frequency.value = 2400;
  const crackLevel = context.createGain();
  crackLevel.gain.setValueAtTime(0.0001, time);
  crackLevel.gain.exponentialRampToValueAtTime(0.5, time + 0.002);
  crackLevel.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
  const crack = context.createBufferSource();
  crack.buffer = graph.noise;
  crack.connect(crackFilter).connect(crackLevel).connect(graph.sfx);
  crack.start(time, 0, 0.07);

  const twang = pluckBuffer(graph, root + 12, BOWSTRING_VOICE);
  const string = play(graph, twang.buffer, time, 0.8, graph.sfx);
  string.playbackRate.setValueAtTime(twang.rate * 1.08, time);
  string.playbackRate.exponentialRampToValueAtTime(twang.rate, time + 0.07);
  playPluck(graph, root, BOW_BODY_VOICE, time, 0.45, graph.sfx);

  const whooshStart = time + 0.03;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.3;
  band.frequency.setValueAtTime(3400, whooshStart);
  band.frequency.exponentialRampToValueAtTime(480, whooshStart + 0.45);
  const whooshLevel = context.createGain();
  whooshLevel.gain.setValueAtTime(0.0001, whooshStart);
  whooshLevel.gain.exponentialRampToValueAtTime(0.3, whooshStart + 0.08);
  whooshLevel.gain.exponentialRampToValueAtTime(0.0001, whooshStart + 0.5);
  const whoosh = context.createBufferSource();
  whoosh.buffer = graph.noise;
  whoosh.connect(band).connect(whooshLevel);
  if (typeof context.createStereoPanner === "function") {
    const panner = context.createStereoPanner();
    panner.pan.setValueAtTime(-0.55, whooshStart);
    panner.pan.linearRampToValueAtTime(0.65, whooshStart + 0.5);
    whooshLevel.connect(panner).connect(graph.sfx);
  } else {
    whooshLevel.connect(graph.sfx);
  }
  whoosh.start(whooshStart, 0.05, 0.55);

  releasePhrase(root, variant, scale).forEach((midi, index) => {
    playPluck(graph, midi, LYRE_VOICE, time + 0.17 + index * 0.18, 0.34, graph.sfx, 0.2 - index * 0.2);
  });

  // Let the strike sit on top of the underscore for a moment.
  graph.duck.gain.cancelScheduledValues(time);
  graph.duck.gain.setValueAtTime(1, time);
  graph.duck.gain.linearRampToValueAtTime(0.5, time + 0.03);
  graph.duck.gain.setTargetAtTime(1, time + 0.3, 0.3);
}

// ---------------------------------------------------------------------------
// Live engine (browser only).

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let liveContext: AudioContext | null = null;
let graph: SoundGraph | null = null;
let enabled = true;
let musicWanted = false;
let musicPlaying = false;
let intensity: Intensity = 0;
let theme: Theme = THEMES.ash;
let pendingTheme: Theme | null = null;
let nextBarTime = 0;
let bar = 0;
let timer: number | null = null;
let releaseVariant = 0;
let listenersAttached = false;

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
  graph = createSoundGraph(liveContext);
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
  if (!liveContext || !graph) return;
  const now = liveContext.currentTime;
  if (nextBarTime < now - 0.05) nextBarTime = now + 0.08;
  while (nextBarTime < now + 0.35) {
    if (pendingTheme) {
      // Themes change on a bar line and start from the top of their cycle.
      theme = pendingTheme;
      pendingTheme = null;
      bar = 0;
      retuneDrone(graph, nextBarTime, theme);
    }
    scheduleBar(graph, bar, nextBarTime, intensity, theme);
    nextBarTime += barSeconds(theme);
    bar += 1;
  }
}

function startMusic() {
  if (musicPlaying || !liveContext || !graph) return;
  musicPlaying = true;
  const now = liveContext.currentTime;
  bar = 0;
  if (pendingTheme) {
    theme = pendingTheme;
    pendingTheme = null;
  }
  nextBarTime = now + 0.12;
  graph.music.gain.cancelScheduledValues(now);
  graph.music.gain.setValueAtTime(graph.music.gain.value, now);
  graph.music.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 2.5);
  startDrone(graph, now, rootForBar(0, theme), theme);
  scheduler();
  timer = window.setInterval(scheduler, 60);
}

function stopMusic() {
  if (!musicPlaying || !liveContext || !graph) return;
  musicPlaying = false;
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  const now = liveContext.currentTime;
  graph.music.gain.cancelScheduledValues(now);
  graph.music.gain.setValueAtTime(graph.music.gain.value, now);
  graph.music.gain.linearRampToValueAtTime(0, now + 1.2);
  stopDrone(graph, now + 1.2);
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

/** Switch the underscore to another theme at the next bar line. */
export function setMusicTheme(next: ThemeId) {
  const target = THEMES[next];
  if (!target || (target === theme && !pendingTheme) || target === pendingTheme) return;
  pendingTheme = target === theme ? null : target;
}

/** The bowstring snaps — played on every choice. */
export function playBowRelease() {
  if (!enabled) return;
  const audio = context();
  if (!audio || !graph) return;
  if (audio.state !== "running") void audio.resume().then(sync).catch(() => undefined);
  scheduleRelease(graph, audio.currentTime + 0.01, releaseVariant);
  releaseVariant += 1;
}

// ---------------------------------------------------------------------------
// Lighter cues for the trials.

function liveGraph() {
  if (!enabled) return null;
  const audio = context();
  if (!audio || !graph) return null;
  if (audio.state !== "running") void audio.resume().then(sync).catch(() => undefined);
  return { audio, graph };
}

/** A quick arrow loosed in battle: crack and a short, bright string. */
export function playArrow() {
  const live = liveGraph();
  if (!live) return;
  const { audio, graph: g } = live;
  const time = audio.currentTime + 0.005;
  const { root } = harmonyAt(g, time);
  const crack = audio.createBufferSource();
  crack.buffer = g.noise;
  const band = audio.createBiquadFilter();
  band.type = "highpass";
  band.frequency.value = 2800;
  const level = audio.createGain();
  level.gain.setValueAtTime(0.25, time);
  level.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  crack.connect(band).connect(level).connect(g.sfx);
  crack.start(time, Math.random() * 0.3, 0.05);
  const string = pluckBuffer(g, root + 24, BOWSTRING_VOICE);
  play(g, string.buffer, time, 0.32, g.sfx, { rate: string.rate * (0.97 + Math.random() * 0.06), pan: -0.4 });
}

/** A body blow, a shield struck, an axe-head hit. */
export function playImpact(strength = 1) {
  const live = liveGraph();
  if (!live) return;
  const { audio, graph: g } = live;
  play(g, g.drum, audio.currentTime + 0.005, 0.5 * strength, g.sfx, { rate: 1.25 });
}

/** Something went wrong: a low gong under a dull thud. */
export function playDanger() {
  const live = liveGraph();
  if (!live) return;
  const { audio, graph: g } = live;
  const time = audio.currentTime + 0.005;
  play(g, g.drum, time, 0.6, g.sfx, { rate: 0.8 });
  play(g, g.gong, time, 0.28, g.sfx, { rate: 0.9 });
}

/** A soft warning tick (a hand about to fall, a head about to strike). */
export function playWarn() {
  const live = liveGraph();
  if (!live) return;
  const { audio, graph: g } = live;
  play(g, g.tick, audio.currentTime + 0.005, 0.35, g.sfx, { pan: 0.3 });
}

/** A rising lyre figure; `steps` notes long (rings, escapes, stars). */
export function playChime(steps = 1) {
  const live = liveGraph();
  if (!live) return;
  const { audio, graph: g } = live;
  const time = audio.currentTime + 0.01;
  const { root, scale } = harmonyAt(g, time);
  const tones: number[] = [];
  for (let midi = root + 24; tones.length < 8; midi += 1) {
    if (scale.includes(((midi % 12) + 12) % 12)) tones.push(midi);
  }
  for (let index = 0; index < Math.max(1, Math.min(steps, 8)); index += 1) {
    playPluck(g, tones[index], LYRE_VOICE, time + index * 0.09, 0.32, g.sfx, -0.3 + index * 0.1);
  }
}

/** Athena's aegis: the gong blooms. */
export function playAegis() {
  const live = liveGraph();
  if (!live) return;
  const { audio, graph: g } = live;
  const time = audio.currentTime + 0.01;
  play(g, g.gong, time, 0.5, g.sfx, { rate: 1.5 });
  play(g, g.gong, time + 0.05, 0.35, g.sfx, { rate: 2 });
}
