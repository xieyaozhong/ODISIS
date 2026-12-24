import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

import { SCORE_FILE, SCORE_SAMPLES, SCORE_SECONDS } from "../components/score-samples.ts";
import {
  BARS_PER_CYCLE,
  barSeconds,
  chordForBar,
  composeBar,
  inScale,
  intensityForStats,
  releasePhrase,
  rootForBar,
  themeForScene,
  THEMES,
} from "../components/score.ts";

const root = new URL("../", import.meta.url);
const themes = Object.values(THEMES);
const DRUMS = new Set(["drum", "drumsoft", "tom", "dum", "tek"]);

test("ten pieces, each with its own pulse and a full sixteen-bar arch", () => {
  assert.equal(themes.length, 10);
  assert.equal(new Set(themes.map((theme) => `${theme.steps}:${theme.eighth}`)).size, 10, "no two share meter and tempo");
  for (const theme of themes) {
    assert.ok(barSeconds(theme) > 1 && barSeconds(theme) < 3.5, `${theme.id} bar length`);
    assert.equal(theme.arc.length, BARS_PER_CYCLE, `${theme.id} arc`);
    assert.equal(theme.chords.reduce((sum, chord) => sum + chord.bars, 0), BARS_PER_CYCLE, `${theme.id} chords`);
    const height = theme.arc.indexOf(Math.max(...theme.arc));
    assert.ok(theme.arc[0] < theme.arc[height], `${theme.id} starts below its height`);
    assert.ok(theme.arc[BARS_PER_CYCLE - 1] < theme.arc[height], `${theme.id} falls away again`);
  }
});

test("every written melody breathes in whole bars and stays in its mode", () => {
  for (const theme of themes) {
    theme.phrases.forEach((phrase, index) => {
      const steps = phrase.notes.reduce((sum, [, length]) => sum + length, 0);
      assert.equal(steps % theme.steps, 0, `${theme.id} phrase ${index} fills whole bars`);
      const next = theme.phrases[index + 1]?.bar ?? BARS_PER_CYCLE;
      assert.ok(phrase.bar + steps / theme.steps <= next, `${theme.id} phrase ${index} makes room for the next`);
      for (const [midi, length] of phrase.notes) {
        assert.ok(length > 0);
        assert.ok(midi === 0 || inScale(midi, theme.scale), `${theme.id} phrase ${index}: ${midi}`);
      }
    });
  }
});

test("everything the players are asked for is in the mode, in the bar and within reach", () => {
  for (const theme of themes) {
    for (let bar = 0; bar < BARS_PER_CYCLE * 6; bar += 1) {
      for (const intensity of [0, 1, 2]) {
        for (const event of composeBar(bar, intensity, theme)) {
          const where = `${theme.id} bar ${bar} ${event.voice} ${event.midi}`;
          assert.ok(event.step >= 0 && event.step < theme.steps, `${where}: step`);
          assert.ok(event.velocity > 0 && event.velocity <= 1, `${where}: velocity`);
          if (DRUMS.has(event.voice)) continue;
          assert.ok(inScale(event.midi, theme.scale), `${where}: mode`);
          if (event.length) {
            const nearest = Math.min(...SCORE_SAMPLES[event.voice].map(({ midi }) => Math.abs(midi - event.midi)));
            assert.ok(nearest <= 5, `${where}: ${nearest} semitones from the nearest note we have`);
          }
        }
      }
    }
  }
  assert.deepEqual(composeBar(5, 1), composeBar(5, 1), "the same bar always sounds the same");
  assert.equal(rootForBar(0), rootForBar(BARS_PER_CYCLE));
});

test("melodies slide from the note before and into the one after", () => {
  const theme = THEMES.ash;
  const [phrase] = theme.phrases;
  const sung = [];
  for (let bar = phrase.bar; bar < theme.phrases[1].bar; bar += 1) {
    sung.push(...composeBar(bar, 0, theme).filter((event) => event.voice === phrase.voices[0]));
  }
  assert.deepEqual(sung.map((event) => event.midi), phrase.notes.filter(([midi]) => midi > 0).map(([midi]) => midi));
  sung.forEach((event, index) => {
    if (event.from !== undefined) assert.equal(event.from, sung[index - 1].midi);
    if (event.to !== undefined) assert.equal(event.to, sung[index + 1].midi);
  });
});

test("danger thickens the music, and a long stay does not repeat the same tune", () => {
  for (const theme of themes) {
    const count = (intensity) =>
      Array.from({ length: BARS_PER_CYCLE }, (_, bar) => composeBar(bar, intensity, theme).length).reduce((a, b) => a + b, 0);
    assert.ok(count(0) < count(1), `${theme.id} answers to pressure`);
    assert.ok(count(1) <= count(2), `${theme.id} answers to more pressure`);
  }
  const melody = (cycle) =>
    Array.from({ length: BARS_PER_CYCLE }, (_, bar) => composeBar(cycle * BARS_PER_CYCLE + bar, 0, THEMES.requiem))
      .flat()
      .filter((event) => event.voice === "solo" || event.voice === "reed")
      .map((event) => `${event.voice}${event.midi}`)
      .join(" ");
  assert.notEqual(melody(0), melody(1));
  assert.notEqual(melody(1), melody(2));
  assert.equal(melody(3), "", "now and then the melody rests altogether");

  assert.equal(intensityForStats({ wit: 5, hearts: 4, wrath: 7 }), 0);
  assert.equal(intensityForStats({ wit: 8, hearts: 5, wrath: 5 }), 1);
  assert.equal(intensityForStats({ wit: 5, hearts: 5, wrath: 10 }), 2);
});

test("the lyre answers every loosed bowstring in the mode of the moment", () => {
  for (const theme of themes) {
    for (let bar = 0; bar < BARS_PER_CYCLE; bar += 1) {
      assert.equal(chordForBar(bar, theme).chord.low[0], rootForBar(bar, theme));
      for (let variant = 0; variant < 6; variant += 1) {
        const phrase = releasePhrase(rootForBar(bar, theme), variant, theme.scale);
        assert.equal(phrase.length, 2);
        phrase.forEach((midi) => assert.ok(inScale(midi, theme.scale)));
      }
    }
  }
});

test("each stretch of the voyage has its theme", () => {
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

test("the sheet of sounds matches its map and comes from our own instruments", async () => {
  const { size } = await stat(new URL(`public/${SCORE_FILE}`, root));
  assert.ok(size > 500_000 && size < 1_500_000, `${size} bytes`);
  const spans = Object.values(SCORE_SAMPLES).flat();
  let end = 0;
  for (const span of spans) {
    assert.ok(span.at >= end, "sounds do not overlap");
    end = span.at + span.length;
    if (span.loop) {
      const [from, to] = span.loop;
      assert.ok(from >= span.fade && to > from + 0.8 && to <= span.length + 1e-6, `loop ${span.loop} in ${span.length}`);
    }
  }
  assert.ok(end <= SCORE_SECONDS);
  const instruments = await readFile(new URL("scripts/instruments.c", root), "utf8");
  for (const name of Object.keys(SCORE_SAMPLES)) assert.ok(instruments.includes(`"${name}"`), `${name} is synthesised`);
});
