import assert from "node:assert/strict";
import test from "node:test";

import {
  actorsAt,
  buildCutscene,
  buildEnding,
  ENDING_IDS,
  motifsFor,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  stagingFor,
} from "../components/theatre/theatre-core.ts";

const GROUPS = [
  "departure",
  "agamemnon",
  "crew-rivalry",
  "islands",
  "monsters",
  "giant-hunger",
  "proteus-egypt",
  "witch-underworld",
  "sirens-storm",
  "pylos-oar",
  "homecoming",
  "endings",
];

test("the choice's own words decide the action on stage", () => {
  assert.deepEqual(motifsFor("一箭穿過十二斧，公開身分"), ["arrow", "speech"]);
  assert.equal(motifsFor("讓船員塞耳，將自己綁上桅杆")[0], "bind");
  assert.equal(motifsFor("燒掉花田，把人拖回船上")[0], "fire");
  assert.equal(motifsFor("拔劍逼她解除法術")[0], "clash");
  assert.equal(motifsFor("解讀歌聲裡的潮汐")[0], "song");
  assert.deepEqual(motifsFor("……"), ["gather"]);
});

test("every staging keeps its cast on the stage", () => {
  for (const group of GROUPS) {
    for (const scene of ["x", "s01", "s04", "s05", "s11", "s12", "s13", "s14", "s15", "s16", "s17", "s21", "s22", "s23", "ro01"]) {
      const staging = stagingFor(scene, group);
      assert.ok(staging.cast.some((actor) => actor.id === staging.hero), `${scene}/${group} has its hero`);
      for (const actor of staging.cast) {
        assert.ok(actor.x > -60 && actor.x < STAGE_WIDTH + 60, `${scene} ${actor.id} x`);
        assert.ok(actor.y > 0 && actor.y <= STAGE_HEIGHT, `${scene} ${actor.id} y`);
      }
    }
  }
});

test("outcomes appear on stage: falls, arrivals, cargo, the angry sea", () => {
  const cut = buildCutscene({
    sceneId: "s04",
    artGroup: "monsters",
    choiceLabel: "灌醉他，自稱「無人」",
    statChanges: { wit: 2, wrath: 2, hearts: -1 },
    fleetEvents: [
      { type: "crew-lost", text: "x" },
      { type: "crew-joined", text: "x", crewId: "polyphemus" },
      { type: "item-out", text: "伊斯馬洛斯黑酒已消耗" },
    ],
    backlash: true,
  });
  const fx = new Set(cut.beats.map((beat) => beat.fx));
  for (const expected of ["sigil", "fall", "ghosts", "stars", "lightning", "trident", "swell", "shatter", "flash", "tint"]) {
    assert.ok(fx.has(expected), `has ${expected}`);
  }
  assert.ok(cut.beats.some((beat) => beat.fx === "shatter" && beat.text === "酒"), "the wine's own sigil breaks");
  assert.ok(cut.duration > 2 && cut.duration <= 5.2);
  const final = actorsAt(cut, cut.duration);
  assert.ok(final.some((actor) => actor.id === "joined-0" && actor.kind === "giant"), "Polyphemus walks on");
  assert.ok(final.some((actor) => actor.pose === "fallen"), "a crewman has fallen");
  for (const actor of final) {
    assert.ok(Number.isFinite(actor.x) && Number.isFinite(actor.y) && Number.isFinite(actor.alpha));
  }
});

test("boarding at sea happens on deck, not in the air", () => {
  const cut = buildCutscene({
    sceneId: "ag01",
    artGroup: "agamemnon",
    choiceLabel: "讓灰眼航士以門忒斯之名加入黑船",
    fleetEvents: [{ type: "crew-joined", text: "x", crewId: "mentes" }],
  });
  const ship = cut.staging.cast.find((actor) => actor.id === "ship");
  const newcomer = actorsAt(cut, cut.duration).find((actor) => actor.id === "joined-0");
  assert.ok(newcomer && ship);
  assert.ok(Math.abs(newcomer.y - (ship.y - 14)) < 1);
  assert.equal(newcomer.alpha, 1);
});

test("all seven endings have their own finale", () => {
  const keys = new Set();
  for (const id of ENDING_IDS) {
    const cut = buildEnding(id);
    assert.ok(cut, id);
    assert.ok(cut.duration >= 4 && cut.duration <= 9, `${id} length ${cut.duration}`);
    keys.add(cut.staging.setting + cut.beats.length);
  }
  assert.equal(keys.size, 7);
  assert.equal(buildEnding("nope"), null);
});

test("cutscenes are wired into the scene frame with a toggle and replay", async () => {
  const { readFile } = await import("node:fs/promises");
  const component = await readFile(new URL("../components/OdysseyGame.tsx", import.meta.url), "utf8");
  assert.match(component, /buildCutscene\(\{/);
  assert.match(component, /choiceLabel: pending\.choiceLabel/);
  assert.match(component, /buildEnding\(state\.sceneId\)/);
  assert.match(component, /odisis-theatre-v1/);
  assert.match(component, /演出：\{theatreOn \? "開" : "關"\}/);
  assert.match(component, /重播/);
  assert.match(component, /prefers-reduced-motion: reduce/);
});
