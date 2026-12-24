// Sound made on the spot, in pure maths (no DOM) so Node can check it: the hall
// everything rings in, and a plain plucked string for the moment before the
// instruments of the score have arrived.

export function midiToHz(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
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

export function noiseBurst(sampleRate: number, seconds: number, seed = 3) {
  const random = mulberry32(seed);
  const length = Math.max(1, Math.round(sampleRate * seconds));
  const out = new Float32Array(length);
  for (let index = 0; index < length; index += 1) out[index] = random() * 2 - 1;
  return out;
}

/**
 * A stone hall, in stereo: a few early echoes off the walls, then a tail whose
 * brightness dies first. The low end is held back so that voices stay clear.
 */
export function impulseResponse(sampleRate: number, seconds = 3.6, seed = 21) {
  const length = Math.round(sampleRate * seconds);
  const low = 1 - Math.exp((-2 * Math.PI * 380) / sampleRate);
  const high = 1 - Math.exp((-2 * Math.PI * 2600) / sampleRate);
  const rumble = 1 - Math.exp((-2 * Math.PI * 70) / sampleRate);
  // Per-sample decay of each band: 60 dB over its own reverberation time.
  const fade = (t60: number) => Math.exp(-Math.log(1000) / (t60 * sampleRate));
  const decay = [fade(seconds * 0.9), fade(seconds * 0.96), fade(seconds * 0.58)];
  const start = Math.round(sampleRate * 0.018);
  const swell = sampleRate * 0.05;
  const channels = [0, 1].map((side) => {
    const out = new Float32Array(length);
    const random = mulberry32(seed + side * 101);
    let a = 0;
    let b = 0;
    let c = 0;
    const level = [1, 1, 1];
    for (let index = start; index < length; index += 1) {
      const white = random() * 2 - 1;
      a += low * (white - a);
      b += high * (white - b);
      c += rumble * (a - c);
      const age = index - start;
      const open = age < swell ? 0.25 + (0.75 * age) / swell : 1;
      out[index] = open * ((a - c) * 0.6 * level[0] + (b - a) * level[1] + (white - b) * 0.6 * level[2]);
      level[0] *= decay[0];
      level[1] *= decay[1];
      level[2] *= decay[2];
    }
    for (let echo = 0; echo < 9; echo += 1) {
      const at = Math.round(sampleRate * (0.011 + 0.009 * echo + random() * 0.007));
      out[at] += (random() < 0.5 ? -1 : 1) * 2.6 * 0.8 ** echo;
    }
    return out;
  });
  let energy = 0;
  for (const channel of channels) for (const value of channel) energy += value * value;
  const gain = 1 / Math.sqrt(energy / 2);
  const last = Math.round(sampleRate * 0.05);
  for (const channel of channels) {
    for (let index = 0; index < length; index += 1) {
      channel[index] *= gain * Math.min(1, (length - 1 - index) / last);
    }
  }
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
