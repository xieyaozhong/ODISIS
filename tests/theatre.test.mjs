import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { ART_HEIGHT, ART_MAPS, ART_WIDTH, coverCrop, parseFocal, spotFor } from "../components/theatre/art-maps.ts";
import { actorsAt, buildCutscene, buildEnding, ENDING_IDS, motifsFor, stillOf } from "../components/theatre/theatre-core.ts";

const component = await readFile(new URL("../components/OdysseyGame.tsx", import.meta.url), "utf8");
const menu = await readFile(new URL("../components/VoyageMenu.tsx", import.meta.url), "utf8");
// Every scene's painting and focal point, straight from the scene data.
const SCENE_ART = [...component.matchAll(/\n {2}([a-z]+\d+): \{[\s\S]*?art: \{\s*file: "([a-z-]+)",[\s\S]*?focal: "([^"]+)"/g)].map(
  ([, id, art, focal]) => ({ id, art, focal }),
);

const inside = (point, rect, margin = 0) =>
  point.x >= rect.x - margin && point.x <= rect.x + rect.width + margin && point.y >= rect.y - margin && point.y <= rect.y + rect.height + margin;

test("the choice's own words decide the action", () => {
  assert.deepEqual(motifsFor("一箭穿過十二斧，公開身分"), ["arrow", "speech"]);
  assert.equal(motifsFor("讓船員塞耳，將自己綁上桅杆")[0], "bind");
  assert.equal(motifsFor("燒掉花田，把人拖回船上")[0], "fire");
  assert.equal(motifsFor("拔劍逼她解除法術")[0], "clash");
  assert.equal(motifsFor("解讀歌聲裡的潮汐")[0], "song");
  assert.deepEqual(motifsFor("……"), ["gather"]);
});

test("the stage is the page's own crop of the painting", () => {
  // object-fit: cover with object-position 50% 44% on a wide frame
  assert.deepEqual(coverCrop(800, 300, parseFocal("50% 44%")), { x: 0, y: 132, width: 1600, height: 600 });
  // a phone frame crops the sides, following the focal x
  const phone = coverCrop(360, 250, parseFocal("90% 54%"));
  assert.equal(Math.round(phone.width), 1296);
  assert.equal(Math.round(phone.x), Math.round((1600 - 1296) * 0.9));
  assert.equal(phone.height, 900);
});

test("every painting's anchors sit inside the painting", () => {
  const within = (x, y) => x >= 0 && x <= ART_WIDTH && y >= 0 && y <= ART_HEIGHT;
  for (const [art, map] of Object.entries(ART_MAPS)) {
    assert.ok(map.spots.length > 0, art);
    for (const spot of map.spots) {
      assert.ok(within(spot.hero.x, spot.hero.y), `${art} hero`);
      assert.ok(within(spot.other.x, spot.other.y), `${art} other`);
      assert.ok(spot.ground > 0 && spot.ground <= ART_HEIGHT, `${art} ground`);
      assert.ok(spot.figureH >= 40 && spot.figureH <= 520, `${art} figure height`);
      for (const x of spot.stand) assert.ok(within(x, spot.ground), `${art} stand ${x}`);
    }
    for (const [x, y] of map.fires) assert.ok(within(x, y), `${art} fire`);
    for (const [x0, y0, x1, y1] of [map.sky, ...map.sea]) assert.ok(within(x0, y0) && within(x1, y1) && x1 > x0 && y1 > y0, art);
  }
});

test("every scene's action happens where the page is looking, on desktop and phone", () => {
  assert.ok(SCENE_ART.length >= 60, `found ${SCENE_ART.length} scenes`);
  for (const { id, art, focal } of SCENE_ART) {
    assert.ok(ART_MAPS[art], `${id} has an anchor map for ${art}`);
    const spot = spotFor(art, parseFocal(focal).x);
    for (const [width, height] of [
      [1100, 504],
      [820, 506],
      [390, 287],
    ]) {
      const crop = coverCrop(width, height, parseFocal(focal));
      assert.ok(inside(spot.hero, crop, 40), `${id} hero visible at ${width}×${height}`);
    }
  }
});

test("outcomes play on the painting: arrivals, the fallen, cargo, the angry sea", () => {
  const cut = buildCutscene({
    sceneId: "s04",
    artGroup: "monsters",
    focal: "50% 44%",
    choiceLabel: "灌醉他，自稱「無人」",
    statChanges: { wit: 2, wrath: 2, hearts: -1 },
    fleetEvents: [
      { type: "crew-lost", text: "x", crewId: "polites" },
      { type: "crew-joined", text: "x", crewId: "polyphemus" },
      { type: "item-out", text: "伊斯馬洛斯黑酒已消耗" },
    ],
    backlash: true,
  });
  const fx = new Set(cut.beats.map((beat) => beat.fx));
  for (const expected of ["stars", "lightning", "trident", "swell", "shatter", "flash", "tint", "burst"]) {
    assert.ok(fx.has(expected), `has ${expected}`);
  }
  // the stake lands in the painted Cyclops's eye
  assert.ok(cut.beats.some((beat) => beat.fx === "burst" && beat.x === 607 && beat.y === 157));
  assert.ok(cut.beats.some((beat) => beat.fx === "shatter" && beat.text === "酒"), "the wine's own sigil breaks");
  assert.ok(cut.duration > 2 && cut.duration <= 5.2);
  for (const beat of cut.beats) {
    for (const value of [beat.x, beat.x2]) if (value !== undefined) assert.ok(value > -300 && value < ART_WIDTH + 300, `${beat.fx} x`);
    for (const value of [beat.y, beat.y2]) if (value !== undefined) assert.ok(value > -300 && value < ART_HEIGHT + 300, `${beat.fx} y`);
  }
  const final = actorsAt(cut, cut.duration);
  const giant = final.find((actor) => actor.id === "joined-0");
  assert.ok(giant && giant.kind === "giant" && giant.alpha === 1, "Polyphemus walks on");
  assert.equal(giant.y, cut.spot.ground, "and stands on the painted ground");
  const soul = final.find((actor) => actor.kind === "soul");
  assert.ok(soul && soul.alpha === 0 && soul.y < cut.spot.ground, "the fallen rise and fade");
});

test("newcomers board on the painted deck at the painted scale", () => {
  const cut = buildCutscene({
    sceneId: "s01",
    artGroup: "departure",
    focal: "50% 48%",
    choiceLabel: "讓灰眼航士以門忒斯之名加入黑船",
    fleetEvents: [{ type: "crew-joined", text: "x", crewId: "mentes" }],
  });
  const newcomer = actorsAt(cut, cut.duration).find((actor) => actor.id === "joined-0");
  assert.ok(newcomer);
  assert.equal(newcomer.y, cut.spot.ground);
  assert.equal(newcomer.x, cut.spot.stand[0]);
  assert.equal(newcomer.alpha, 1);
  assert.ok(Math.abs((newcomer.scale ?? 1) * 84 - cut.spot.figureH) < 1);
});

test("all seven endings have their own finale on the endings panorama", () => {
  const signatures = new Set();
  for (const id of ENDING_IDS) {
    const cut = buildEnding(id);
    assert.ok(cut, id);
    assert.equal(cut.art, "endings");
    assert.ok(cut.duration >= 4 && cut.duration <= 9, `${id} length ${cut.duration}`);
    signatures.add(cut.beats.map((beat) => beat.fx).join());
  }
  assert.equal(signatures.size, 7);
  assert.equal(buildEnding("nope"), null);
});

test("cutscenes play on the scene's own image, with a toggle and replay", () => {
  assert.match(component, /buildCutscene\(\{/);
  assert.match(component, /focal: from\?\.art\.focal/);
  assert.match(component, /choiceLabel: pending\.choiceLabel/);
  assert.match(component, /buildEnding\(state\.sceneId, current\.art\.focal\)/);
  assert.match(component, /ref=\{artImageRef\}/);
  assert.match(component, /imageRef=\{artImageRef\}/);
  assert.match(component, /odisis-theatre-v1/);
  assert.match(menu, /演出：\{theatreOn \? "開" : "關"\}/);
  assert.match(component, /onTheatre=\{toggleTheatre\}/);
  assert.match(component, /重播/);
  assert.match(component, /prefers-reduced-motion: reduce/);
});

test("the sea's answer rises where the page is looking", () => {
  for (const { id, art, focal } of SCENE_ART) {
    if (art === "endings" || ART_MAPS[art].sea.length === 0) continue;
    const cut = buildCutscene({ sceneId: id, artGroup: art, focal, choiceLabel: "……", statChanges: { wrath: 2 } });
    const trident = cut.beats.find((beat) => beat.fx === "trident");
    assert.ok(trident, id);
    const crop = coverCrop(1100, 504, parseFocal(focal));
    assert.ok(trident.x >= crop.x - 60 && trident.x <= crop.x + crop.width + 60, `${id} trident in view`);
    assert.ok(trident.y + trident.r * 0.2 - trident.r * 1.7 - trident.r * 0.24 > 0, `${id} prongs inside the painting`);
  }
});

test("the page and the cutscene show the same painting, untouched", async () => {
  // The tone is baked into the files (scripts/build-art.py): a filter on the
  // <img> alone would make the picture jump when the cutscene takes over.
  const styles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const art = styles.slice(styles.indexOf(".event-art > img {"), styles.indexOf(".living-canvas"));
  assert.ok(art.length > 50);
  assert.doesNotMatch(art, /filter/);
  // and both start from the same slight enlargement
  const draw = await readFile(new URL("../components/theatre/theatre-draw.ts", import.meta.url), "utf8");
  assert.match(art, /scale\(1\.012\)/);
  assert.match(draw, /const zoom = 1\.012 \+/);
});

test("a painting can simply live, with nothing happening on it", () => {
  for (const [art, map] of Object.entries(ART_MAPS)) {
    const still = stillOf(art, "50% 40%");
    assert.equal(still.map, map);
    assert.deepEqual(still.focal, { x: 0.5, y: 0.4 });
    assert.equal(still.beats.length + still.cast.length, 0);
  }
});

test("newcomers walk in looking like themselves", () => {
  const arrival = (crewId) => {
    const cut = buildCutscene({ sceneId: "s01", artGroup: "departure", focal: "50% 48%", choiceLabel: "……", fleetEvents: [{ type: "crew-joined", text: "x", crewId }] });
    return actorsAt(cut, cut.duration).find((actor) => actor.id === "joined-0").kind;
  };
  assert.equal(arrival("mentes"), "elder");
  assert.equal(arrival("circe"), "woman");
  assert.equal(arrival("polyphemus"), "giant");
  assert.equal(arrival("neoptolemus"), "crew");
  assert.equal(arrival("polites"), "sailor");
});

test("each painting's own life lives inside it", () => {
  for (const [art, map] of Object.entries(ART_MAPS)) {
    assert.ok((map.life ?? []).length > 0, `${art} has background life`);
    for (const item of map.life ?? []) {
      assert.ok(item.x >= 0 && item.x <= ART_WIDTH && item.y >= 0 && item.y <= ART_HEIGHT, `${art} ${item.kind}`);
      if (item.y2 !== undefined) assert.ok(item.x2 >= 0 && item.x2 <= ART_WIDTH && item.y2 >= 0 && item.y2 <= ART_HEIGHT, `${art} ${item.kind} path`);
    }
  }
});

test("the crew act the choice out, each on their own free spot", () => {
  const cut = buildCutscene({
    sceneId: "s12",
    artGroup: "sirens-storm",
    focal: "24% 45%",
    choiceLabel: "讓船員塞耳，將自己綁上桅杆",
    fleetEvents: [{ type: "crew-joined", text: "x", crewId: "ligeia" }],
  });
  const final = actorsAt(cut, cut.duration);
  const crew = final.filter((actor) => actor.id.startsWith("cast-"));
  assert.ok(crew.length >= 1, "someone hauls the ropes");
  assert.ok(crew.every((actor) => actor.pose === "pull" && Math.abs(actor.y - cut.spot.ground) <= cut.spot.figureH * 0.05 && actor.alpha === 1));
  const xs = final.filter((actor) => actor.kind !== "soul").map((actor) => actor.x);
  assert.equal(new Set(xs).size, xs.length, "no two figures stand on the same spot");
  for (const x of xs) assert.ok(cut.spot.stand.includes(x));
});

test("crowded paintings stay uncluttered and herds never cross open water", () => {
  const brawl = buildCutscene({ sceneId: "ci01", artGroup: "crew-rivalry", focal: "22% 50%", choiceLabel: "拔劍逼他退後" });
  assert.equal(brawl.beats.filter((beat) => beat.actor?.id.startsWith("cast-")).length, 0);
  const atSea = buildCutscene({ sceneId: "ag02", artGroup: "agamemnon", focal: "50% 42%", choiceLabel: "依古禮獻上牛群" });
  assert.equal(atSea.beats.filter((beat) => beat.actor?.kind === "sheep" || beat.actor?.kind === "cow").length, 0);
  const island = buildCutscene({ sceneId: "s08", artGroup: "islands", focal: "71% 52%", choiceLabel: "把牛群趕回草地" });
  assert.ok(island.beats.some((beat) => beat.actor?.kind === "cow"), "Helios's cattle cross the island");
});

test("the endings have people in them", () => {
  for (const id of ["e1", "e2", "e3", "e5", "e6"]) {
    const cut = buildEnding(id);
    const people = actorsAt(cut, cut.duration).filter((actor) => !["ship", "bird"].includes(actor.kind));
    assert.ok(people.length > 0 && people.every((actor) => actor.alpha === 1), id);
  }
});
