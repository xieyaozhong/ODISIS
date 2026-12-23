// Which characters each of the game's own fonts must contain. Shared by
// scripts/build-fonts.mjs (which cuts the font files) and tests/fonts.test.mjs
// (which fails when new story text needs a character the files don't have yet).
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

async function sourceFiles(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await sourceFiles(full)));
    else if (/\.tsx?$/.test(entry.name)) files.push(full);
  }
  return files;
}

/** Drawn as icons or symbols, never set in a Chinese text font. */
const SYMBOLS = new Set([..."↻↺→←★☆✕"]);

function han(text) {
  return [...text].filter((char) => char.codePointAt(0) > 0x7f && !SYMBOLS.has(char) && !isGreek(char));
}

function isGreek(char) {
  const code = char.codePointAt(0);
  return code >= 0x370 && code <= 0x3ff;
}

const sorted = (chars) => [...new Set(chars)].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));

/** @returns {Promise<{ text: string[], display: string[], opening: string[] }>} */
export async function fontCharacters() {
  const files = [...(await sourceFiles(path.join(root, "components"))), ...(await sourceFiles(path.join(root, "app")))];
  const text = [];
  const display = [];
  let opening = [];
  for (const file of files) {
    const source = (await readFile(file, "utf8")).replace(/^\s*\/\/.*$/gm, "");
    text.push(...han(source));
    // Headings: titles and names in the data, and everything inside h1–h3.
    for (const match of source.matchAll(/\b(?:title|name|heading):\s*(["`])(.*?)\1/g)) display.push(...han(match[2]));
    for (const match of source.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/g)) display.push(...han(match[2]));
    for (const match of source.matchAll(/\bdisplayText\s*=\s*"([^"]*)"/g)) display.push(...han(match[1]));
    // what the trials announce across the picture
    if (path.basename(file) === "trial-core.ts") display.push(...han(source.slice(source.indexOf("export class BowTrial"))));
    if (path.basename(file) === "Landing.tsx") opening = han(source);
  }
  return { text: sorted(text), display: sorted(display), opening: sorted(opening) };
}
