import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import test from "node:test";

import { OPENING_DISPLAY, OPENING_TEXT, STORY_DISPLAY, STORY_TEXT } from "../app/font-ranges.ts";
import { fontCharacters } from "../scripts/font-chars.mjs";

const fonts = new URL("../public/fonts/", import.meta.url);

/** Reads which characters a WOFF2 file can draw, straight from its cmap table. */
async function coverage(file) {
  const data = await readFile(new URL(file, fonts));
  assert.equal(data.toString("latin1", 0, 4), "wOF2", file);
  const count = data.readUInt16BE(12);
  const compressed = data.readUInt32BE(20);
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (;;) {
      const byte = data[at++];
      value = value * 128 + (byte & 127);
      if (byte < 128) return value;
    }
  };
  let offset = 0;
  let cmapAt = -1;
  for (let index = 0; index < count; index += 1) {
    const flags = data[at++];
    const known = flags & 63;
    if (known === 63) at += 4;
    const length = base128();
    // glyf (10) and loca (11) are stored transformed unless the version says 3
    const transformed = known === 10 || known === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0;
    const stored = transformed ? base128() : length;
    if (known === 0) cmapAt = offset;
    offset += stored;
  }
  const tables = brotliDecompressSync(data.subarray(at, at + compressed));
  const covered = new Set();
  for (let record = 0; record < tables.readUInt16BE(cmapAt + 2); record += 1) {
    const table = cmapAt + tables.readUInt32BE(cmapAt + 4 + record * 8 + 4);
    const format = tables.readUInt16BE(table);
    if (format === 12) {
      for (let group = 0; group < tables.readUInt32BE(table + 12); group += 1) {
        const from = tables.readUInt32BE(table + 16 + group * 12);
        const to = tables.readUInt32BE(table + 20 + group * 12);
        for (let code = from; code <= to; code += 1) covered.add(code);
      }
    } else if (format === 4) {
      const segments = tables.readUInt16BE(table + 6) / 2;
      for (let segment = 0; segment < segments; segment += 1) {
        const to = tables.readUInt16BE(table + 14 + segment * 2);
        const from = tables.readUInt16BE(table + 16 + segments * 2 + segment * 2);
        if (from !== 0xffff) for (let code = from; code <= to; code += 1) covered.add(code);
      }
    }
  }
  return covered;
}

const inRange = (range) => {
  const spans = range.split(",").map((part) => part.replace("U+", "").split("-").map((code) => Number.parseInt(code, 16)));
  return (code) => spans.some(([from, to = from]) => code >= from && code <= to);
};

test("the game's own fonts can draw every character in the game", async () => {
  const wanted = await fontCharacters();
  for (const [characters, opening, story, openingRange, storyRange] of [
    [wanted.text, "text-opening.woff2", "text.woff2", OPENING_TEXT, STORY_TEXT],
    [wanted.display, "display-opening.woff2", "display.woff2", OPENING_DISPLAY, STORY_DISPLAY],
  ]) {
    const [first, rest] = await Promise.all([coverage(opening), coverage(story)]);
    const [firstRange, restRange] = [inRange(openingRange), inRange(storyRange)];
    const missing = characters.filter((char) => {
      const code = char.codePointAt(0);
      return !(first.has(code) && firstRange(code)) && !(rest.has(code) && restRange(code));
    });
    assert.equal(missing.join(""), "", `run "node scripts/build-fonts.mjs" to add these to ${story}`);
  }
  const greek = await coverage("greek.woff2");
  for (const letter of "αβγδεζηθ") assert.ok(greek.has(letter.codePointAt(0)), letter);
});

test("the fonts stay light, load early where it matters, and carry their licence", async () => {
  let total = 0;
  for (const file of await readdir(fonts)) if (file.endsWith(".woff2")) total += (await stat(new URL(file, fonts))).size;
  assert.ok(total < 700_000, `${Math.round(total / 1024)} KB of fonts`);
  const early = await Promise.all(["text-opening.woff2", "display-opening.woff2", "greek-latin.woff2"].map((file) => stat(new URL(file, fonts))));
  assert.ok(early.reduce((sum, file) => sum + file.size, 0) < 110_000, "the opening page's fonts");
  const html = await readFile(new URL("../dist/client/index.html", import.meta.url), "utf8");
  assert.match(html, /rel="preload"[^>]*display-opening\.woff2|display-opening\.woff2[^>]*rel="preload"/);
  assert.match(html, /font-display:\s*swap/);
  assert.match(await readFile(new URL("OFL.txt", fonts), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
});
