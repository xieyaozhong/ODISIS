import assert from "node:assert/strict";
import test from "node:test";

import {
  BAR_SECONDS,
  BARS_PER_CYCLE,
  bronzeGong,
  composeBar,
  frameDrum,
  impulseResponse,
  inScale,
  intensityForStats,
  midiToHz,
  pluckString,
  releasePhrase,
  rootForBar,
  STEPS_PER_BAR,
  tick,
} from "../components/sound-synth.ts";

const SAMPLE_RATE = 48_000;

function peak(samples) {
  return samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
}

function assertCleanBuffer(samples, label) {
  assert.ok(samples.length > 0, `${label} has samples`);
  assert.ok(samples.every(Number.isFinite), `${label} is finite`);
  assert.ok(peak(samples) <= 0.9, `${label} stays under 0 dBFS`);
  assert.ok(peak(samples) > 0.5, `${label} is audible`);
  assert.ok(Math.abs(samples[samples.length - 1]) < 1e-3, `${label} ends silently`);
}

test("plucked strings are clean and land on pitch", () => {
  for (const midi of [38, 50, 62, 74]) {
    const frequency = midiToHz(midi);
    const { samples, rate } = pluckString(SAMPLE_RATE, frequency, 1.2, { t60: 1.4 });
    assertCleanBuffer(samples, `pluck ${midi}`);
    const period = Math.round(SAMPLE_RATE / frequency);
    assert.ok(Math.abs(rate * (SAMPLE_RATE / period) - frequency) < 1e-6);
    assert.ok(Math.abs(rate - 1) < 0.02, "integer delay is within 2% of pitch");
  }
});

test("percussion, gong and reverb buffers are well formed", () => {
  assertCleanBuffer(frameDrum(SAMPLE_RATE), "frame drum");
  assertCleanBuffer(bronzeGong(SAMPLE_RATE, midiToHz(26), 3), "gong");
  assertCleanBuffer(tick(SAMPLE_RATE), "tick");
  const [left, right] = impulseResponse(SAMPLE_RATE, 1.5);
  assert.equal(left.length, right.length);
  assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
  assert.notDeepEqual(left.slice(1000, 1010), right.slice(1000, 1010));
});

test("the score stays in D Phrygian and on the 7/8 grid", () => {
  assert.equal(STEPS_PER_BAR, 7);
  assert.ok(BAR_SECONDS > 1.5 && BAR_SECONDS < 2.5);
  for (let bar = 0; bar < BARS_PER_CYCLE * 3; bar += 1) {
    for (const intensity of [0, 1, 2]) {
      for (const event of composeBar(bar, intensity)) {
        assert.ok(event.step >= 0 && event.step < STEPS_PER_BAR);
        assert.ok(event.velocity > 0 && event.velocity <= 1);
        if (event.voice === "bass" || event.voice === "lyre" || event.voice === "gong") {
          assert.ok(inScale(event.midi), `bar ${bar} ${event.voice} ${event.midi} is modal`);
        }
      }
    }
  }
  assert.deepEqual(composeBar(5, 1), composeBar(5, 1), "deterministic");
  assert.equal(rootForBar(0), rootForBar(BARS_PER_CYCLE));
});

test("danger thickens the music and release phrases resolve in mode", () => {
  const count = (intensity) =>
    Array.from({ length: BARS_PER_CYCLE }, (_, bar) => composeBar(bar, intensity).length)
      .reduce((sum, value) => sum + value, 0);
  assert.ok(count(0) < count(1));
  assert.ok(count(1) < count(2));

  assert.equal(intensityForStats({ wit: 5, hearts: 4, wrath: 7 }), 0);
  assert.equal(intensityForStats({ wit: 8, hearts: 5, wrath: 5 }), 1);
  assert.equal(intensityForStats({ wit: 5, hearts: 5, wrath: 10 }), 2);

  for (let bar = 0; bar < BARS_PER_CYCLE; bar += 1) {
    for (let variant = 0; variant < 6; variant += 1) {
      const phrase = releasePhrase(rootForBar(bar), variant);
      assert.ok(phrase.length >= 2);
      phrase.forEach((midi) => assert.ok(inScale(midi)));
    }
  }
});

test("every chapter theme stays in its own mode and has its own pulse", async () => {
  const { THEMES, barSeconds, composeBar, inScale, themeForScene, chordTones } = await import(
    "../components/sound-synth.ts"
  );
  const pulses = new Set();
  for (const theme of Object.values(THEMES)) {
    pulses.add(`${theme.steps}:${theme.eighth}`);
    assert.ok(barSeconds(theme) > 1 && barSeconds(theme) < 3, `${theme.id} bar length`);
    for (let bar = 0; bar < 16; bar += 1) {
      for (const intensity of [0, 1, 2]) {
        for (const event of composeBar(bar, intensity, theme)) {
          assert.ok(event.step >= 0 && event.step < theme.steps, `${theme.id} step`);
          if (["bass", "lyre", "gong", "pad"].includes(event.voice)) {
            assert.ok(inScale(event.midi, theme.scale), `${theme.id} ${event.voice} ${event.midi}`);
          }
        }
      }
    }
    chordTones(theme.roots[0] + 12, theme.scale).forEach((midi) =>
      assert.ok(inScale(midi, theme.scale)),
    );
  }
  assert.ok(pulses.size >= 8, "themes do not share one tempo and meter");

  assert.equal(themeForScene("s01"), "ash");
  assert.equal(themeForScene("s04"), "monster");
  assert.equal(themeForScene("s11"), "underworld");
  assert.equal(themeForScene("s12"), "storm");
  assert.equal(themeForScene("pr03"), "proteus");
  assert.equal(themeForScene("s21"), "homecoming");
  assert.equal(themeForScene("s22"), "battle");
  assert.equal(themeForScene("e1"), "triumph");
  assert.equal(themeForScene("e4"), "requiem");
  assert.equal(themeForScene("ci01", "storm"), "storm", "crew interludes keep the current theme");
});
