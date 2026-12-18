// Original procedural score and sound design for Odysseus.
// Everything here is pure math (no DOM) so it can be unit-tested in Node:
// sample generators for a plucked lyre/bowstring, frame drum, bronze gong
// and reverb tail, plus a small 7/8 composer in D Phrygian.

export const STEPS_PER_BAR = 7; // 7/8, grouped 2 + 2 + 3
export const EIGHTH_SECONDS = 0.27;
export const BAR_SECONDS = STEPS_PER_BAR * EIGHTH_SECONDS;
export const BARS_PER_CYCLE = 8;

// D Phrygian: D Eb F G A Bb C — the dark mode of Greek modal music.
export const SCALE_PITCH_CLASSES = [2, 3, 5, 7, 9, 10, 0] as const;

// Bass roots for an 8-bar cycle, ending on the Phrygian cadence Eb → D.
// MIDI 38 = D2.
export const CYCLE_ROOTS = [38, 38, 39, 38, 36, 34, 39, 38] as const;

export type Intensity = 0 | 1 | 2;

export type ScoreVoice = "bass" | "lyre" | "drum" | "gong" | "tick";

export type ScoreEvent = {
  step: number;
  voice: ScoreVoice;
  midi: number;
  velocity: number;
  pan?: number;
};

export function midiToHz(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function inScale(midi: number) {
  const pitchClass = ((midi % 12) + 12) % 12;
  return (SCALE_PITCH_CLASSES as readonly number[]).includes(pitchClass);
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

export function rootForBar(barIndex: number) {
  const index = ((barIndex % BARS_PER_CYCLE) + BARS_PER_CYCLE) % BARS_PER_CYCLE;
  return CYCLE_ROOTS[index];
}

/** Scale tones of D Phrygian between two MIDI notes, inclusive. */
export function scaleTonesBetween(low: number, high: number) {
  const tones: number[] = [];
  for (let midi = low; midi <= high; midi += 1) {
    if (inScale(midi)) tones.push(midi);
  }
  return tones;
}

/** The notes for one bar of the underscore. */
export function composeBar(barIndex: number, intensity: Intensity): ScoreEvent[] {
  const root = rootForBar(barIndex);
  const fifth = root + 7;
  const events: ScoreEvent[] = [];
  const random = mulberry32(0x0d155 + barIndex * 7919);

  // Plucked bass ostinato: the taut "bowstring" pulse of the voyage.
  events.push(
    { step: 0, voice: "bass", midi: root, velocity: 1 },
    { step: 2, voice: "bass", midi: fifth, velocity: 0.55 },
    { step: 4, voice: "bass", midi: root + 12, velocity: 0.72 },
    { step: 5, voice: "bass", midi: fifth, velocity: 0.42 },
    { step: 6, voice: "bass", midi: root, velocity: 0.5 },
  );
  if (intensity >= 1) {
    events.push(
      { step: 1, voice: "bass", midi: root, velocity: 0.28 },
      { step: 3, voice: "bass", midi: root, velocity: 0.3 },
    );
  }

  // Lyre answers on alternate bars, always inside the mode.
  const lyreChance = intensity === 2 ? 0.9 : 0.62;
  if (barIndex % 2 === 1 && random() < lyreChance) {
    const tones = scaleTonesBetween(62, 74).filter(
      (midi) => (midi - root) % 12 !== 1 && (midi - root) % 12 !== 6,
    );
    const slots = [0, 2, 4, 5];
    const noteCount = 2 + Math.floor(random() * 3);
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

  // Frame drum grows with the danger on deck.
  events.push({ step: 0, voice: "drum", midi: 0, velocity: intensity === 0 ? 0.42 : 0.62 });
  if (intensity >= 1) events.push({ step: 4, voice: "drum", midi: 0, velocity: 0.48 });
  if (intensity === 2) {
    events.push(
      { step: 2, voice: "drum", midi: 0, velocity: 0.32 },
      { step: 5, voice: "drum", midi: 0, velocity: 0.3 },
    );
    for (let step = 0; step < STEPS_PER_BAR; step += 1) {
      events.push({ step, voice: "tick", midi: 0, velocity: step % 2 === 0 ? 0.5 : 0.3 });
    }
  }

  // A bronze gong marks each cycle (and every half-cycle under pressure).
  const cycleBar = ((barIndex % BARS_PER_CYCLE) + BARS_PER_CYCLE) % BARS_PER_CYCLE;
  if (cycleBar === 0 || (intensity === 2 && cycleBar === 4)) {
    events.push({ step: 0, voice: "gong", midi: root - 12, velocity: intensity === 2 ? 0.55 : 0.38 });
  }

  return events;
}

/** A short lyre answer that follows each bowstring release. */
export function releasePhrase(root: number, variant: number) {
  const fifth = root + 7 + 12;
  const octave = root + 24;
  const phrases = [
    [fifth, octave],
    [octave, fifth],
    [fifth, octave - 2, octave],
    [octave + 3, octave],
  ];
  return phrases[((variant % phrases.length) + phrases.length) % phrases.length]
    .map((midi) => (inScale(midi) ? midi : midi - 1));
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
