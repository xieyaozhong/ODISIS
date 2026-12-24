import assert from "node:assert/strict";
import test from "node:test";

import { impulseResponse, midiToHz, pluckString } from "../components/sound-synth.ts";

const SAMPLE_RATE = 48_000;

function peak(samples) {
  return samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
}

test("plucked strings are clean and land on pitch", () => {
  for (const midi of [38, 50, 62, 74]) {
    const frequency = midiToHz(midi);
    const { samples, rate } = pluckString(SAMPLE_RATE, frequency, 1.2, { t60: 1.4 });
    assert.ok(samples.every(Number.isFinite), `pluck ${midi} is finite`);
    assert.ok(peak(samples) <= 0.9, `pluck ${midi} stays under 0 dBFS`);
    assert.ok(peak(samples) > 0.5, `pluck ${midi} is audible`);
    assert.ok(Math.abs(samples[samples.length - 1]) < 1e-3, `pluck ${midi} ends silently`);
    const period = Math.round(SAMPLE_RATE / frequency);
    assert.ok(Math.abs(rate * (SAMPLE_RATE / period) - frequency) < 1e-6);
    assert.ok(Math.abs(rate - 1) < 0.02, "integer delay is within 2% of pitch");
  }
});

test("the hall is stereo, dies away evenly and never gets louder than what goes in", () => {
  const seconds = 2;
  const [left, right] = impulseResponse(SAMPLE_RATE, seconds);
  assert.equal(left.length, right.length);
  assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
  assert.notDeepEqual(left.slice(4000, 4010), right.slice(4000, 4010));

  const energy = (from, to) => {
    let sum = 0;
    for (let index = Math.round(from * SAMPLE_RATE); index < to * SAMPLE_RATE; index += 1) sum += left[index] ** 2;
    return sum;
  };
  const steps = [0.1, 0.4, 0.8, 1.2, 1.6].map((at) => energy(at, at + 0.2));
  steps.slice(1).forEach((value, index) => assert.ok(value < steps[index] / 3, "each stretch is quieter than the last"));
  const total = (energy(0, seconds) + right.reduce((sum, value) => sum + value * value, 0)) / 2;
  assert.ok(Math.abs(total - 1) < 0.02, "unit energy, so the hall level is set in one place");
});
