// Cuts the game's own fonts down to the characters it uses.
//
//   node scripts/build-fonts.mjs <folder with the source fonts>
//
// Run it again whenever tests/fonts.test.mjs says a character is missing.
// Sources (all SIL Open Font License 1.1), and pyftsubset from
// `pip install fonttools brotli`:
//   GenWanMinTW-SemiBold.ttf  npm pack fontpkg-gen-wan-min-tw-ttf
//   GenRyuMinTW-Regular.ttf   npm pack fontpkg-gen-ryu-min-tw-ttf
//   gfs-didot-latin-400-normal.woff2, gfs-didot-greek-400-normal.woff2
//                             npm pack @fontsource/gfs-didot
//   NotoSerifCJK-Regular.ttc, NotoSerifCJK-SemiBold.ttc
//                             apt install fonts-noto-cjk
//
// iPhone and iPad ship no Chinese serif, so without these files every title
// and paragraph there falls back to the system sans.
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { fontCharacters } from "./font-chars.mjs";

const sources = process.argv[2];
if (!sources) {
  console.error("usage: node scripts/build-fonts.mjs <folder with the source fonts>");
  process.exit(1);
}
const out = path.resolve(import.meta.dirname, "../public/fonts");
const work = await mkdtemp(path.join(os.tmpdir(), "odisis-fonts-"));

async function find(name, dir = sources) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = await find(name, full);
      if (hit) return hit;
    } else if (entry.name === name) return full;
  }
  return null;
}

// The two Chinese fonts keep the printing forms of the letterpress age (啓 for
// 啟, 爲 for 為), which readers in Taiwan may take for typos. These characters
// are redrawn from Noto Serif, whose design both fonts descend from, in the
// forms taught in Taiwan today.
const STANDARD_FORMS = "啟真尚為眾填值直片偽才組即感聚既丈叫緩紋舉青祝絆縮網祕祖裝總紗祀遇教純終清奧緣繞練給樁偷統繃約級墜斥閱告肯綻綠擦縫編曾脊消比萊灰輪綁視繼禱納梟續細福徵寫迪資領通令骨紀冷擇聞禮經管望任神衷遺鞘牽煩模紙祈結諭參靜虛盾換查鈴蓮餌繩繳藥臂賓曠餅好尤攏纜哨搜複箭揭飲擊撰裡幕英獎紅言線隊置始隸贏";
const STANDARD = `
import sys
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTCollection, TTFont
target, donor, characters = sys.argv[1:4]
font = TTFont(target)
donors = [f for f in TTCollection(donor).fonts if "CJK TC" in f["name"].getDebugName(1)]
source = donors[0]
shapes, forms, cmap = source.getGlyphSet(), source.getBestCmap(), font.getBestCmap()
scale = font["head"].unitsPerEm / source["head"].unitsPerEm
for character in characters:
    name = cmap.get(ord(character))
    if name is None or ord(character) not in forms: continue
    pen = TTGlyphPen(None)
    shapes[forms[ord(character)]].draw(TransformPen(Cu2QuPen(pen, 0.9, reverse_direction=True), (scale, 0, 0, scale, 0, 0)))
    glyph = pen.glyph()
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (font["hmtx"][name][0], glyph.xMin)
font.save(target)
`;

// Renames the family (these are modified copies) and leaves the copyright and
// licence records as they are.
const RENAME = `
import sys
from fontTools.ttLib import TTFont
source, target, family = sys.argv[1:4]
font = TTFont(source)
names = font["name"]
for record in list(names.names):
    if record.nameID in (1, 4, 16): record.string = family
    elif record.nameID == 6: record.string = family.replace(" ", "")
    elif record.nameID == 3: record.string = family + " subset"
    elif record.nameID in (2, 17): record.string = "Regular"
    elif record.nameID in (0, 13, 14): pass
    else: names.names.remove(record)
font.flavor = "woff2"
font.save(target)
`;

async function cut(source, family, file, characters, { latin = "U+0020-007E", donor = "" } = {}) {
  const from = await find(source);
  if (!from) throw new Error(`${source} not found under ${sources}`);
  const textFile = path.join(work, file + ".txt");
  const subset = path.join(work, file);
  await writeFile(textFile, characters.join(""));
  execFileSync("pyftsubset", [from, `--text-file=${textFile}`, `--unicodes=${latin}`, "--layout-features=", "--name-IDs=*", "--notdef-outline", `--output-file=${subset}`], { stdio: ["ignore", "ignore", "ignore"] });
  if (donor) execFileSync("python3", ["-c", STANDARD, subset, donorPath(donor), STANDARD_FORMS]);
  execFileSync("python3", ["-c", RENAME, subset, path.join(out, file), family]);
  console.log(`${file}: ${characters.length} characters, ${Math.round((await stat(path.join(out, file))).size / 1024)} KB`);
}

const donors = {};
for (const weight of ["Regular", "SemiBold"]) {
  const name = `NotoSerifCJK-${weight}.ttc`;
  const system = path.join("/usr/share/fonts/opentype/noto", name);
  donors[weight] = (await find(name)) ?? ((await stat(system).catch(() => null)) ? system : null);
}
function donorPath(weight) {
  if (!donors[weight]) throw new Error(`NotoSerifCJK-${weight}.ttc not found`);
  return donors[weight];
}

await mkdir(out, { recursive: true });
const { text, display, opening } = await fontCharacters();
const later = (characters) => characters.filter((char) => !opening.includes(char));
const first = (characters) => characters.filter((char) => opening.includes(char));

// The opening page's characters come in small files of their own, so its
// first paint does not wait for the whole story's font.
await cut("GenWanMinTW-SemiBold.ttf", "Odysseus Display", "display-opening.woff2", first(display), { donor: "SemiBold" });
await cut("GenWanMinTW-SemiBold.ttf", "Odysseus Display", "display.woff2", later(display), { latin: "", donor: "SemiBold" });
await cut("GenRyuMinTW-Regular.ttf", "Odysseus Text", "text-opening.woff2", first(text), { donor: "Regular" });
await cut("GenRyuMinTW-Regular.ttf", "Odysseus Text", "text.woff2", later(text), { latin: "", donor: "Regular" });
await cut("gfs-didot-latin-400-normal.woff2", "Odysseus Greek", "greek-latin.woff2", ["–", "−", "’"]);
await cut("gfs-didot-greek-400-normal.woff2", "Odysseus Greek", "greek.woff2", [..."αβγδεζηθικλμνξοπρςστυφχψω"], { latin: "" });

const ranges = (characters) => {
  const codes = characters.map((char) => char.codePointAt(0)).sort((a, b) => a - b);
  const parts = [];
  for (let index = 0; index < codes.length; index += 1) {
    const start = codes[index];
    while (codes[index + 1] === codes[index] + 1) index += 1;
    const end = codes[index];
    parts.push(start === end ? `U+${start.toString(16)}` : `U+${start.toString(16)}-${end.toString(16)}`);
  }
  return parts.join(",");
};
await writeFile(
  path.resolve(import.meta.dirname, "../app/font-ranges.ts"),
  `// Generated by scripts/build-fonts.mjs. The characters whose font files load
// with the opening page; everything else waits for the story.
export const OPENING_DISPLAY = "U+20-7e,${ranges(first(display))}";
export const OPENING_TEXT = "U+20-7e,${ranges(first(text))}";
export const STORY_DISPLAY = "${ranges(later(display))}";
export const STORY_TEXT = "${ranges(later(text))}";
`,
);
await rm(work, { recursive: true, force: true });
