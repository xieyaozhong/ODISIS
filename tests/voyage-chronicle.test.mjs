import assert from "node:assert/strict";
import test from "node:test";

import {
  createInitialCargo,
  createInitialCrew,
} from "../components/fleet-engine.ts";
import { buildVoyageChronicle } from "../components/voyage-chronicle.ts";

function createState(overrides = {}) {
  return {
    stats: { wit: 5, hearts: 5, wrath: 5 },
    flags: {},
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
    choicesMade: 0,
    ...overrides,
  };
}

test("chronicle recounts travelled routes, milestones, crew outcomes, and relics", () => {
  const state = createState({
    stats: { wit: 8, hearts: 6, wrath: 3 },
    flags: {
      agamemnonRoute: true,
      pylosRoute: true,
      namesOnMast: true,
      cyclopsVsOgreVictory: true,
      poseidonAppeased: true,
    },
    crew: {
      ...createInitialCrew(),
      circe: "aboard",
      polyphemus: "dead",
      elpenor: "departed",
    },
    cargo: {
      ...createInitialCargo(),
      namesMast: 1,
      atreusSeal: 1,
    },
    choicesMade: 29,
  });

  const chronicle = buildVoyageChronicle(state);

  assert.equal(chronicle.choicesMade, 29);
  assert.equal(chronicle.crewAboard, 6);
  assert.equal(chronicle.fallenCrew, 1);
  assert.equal(chronicle.departedCrew, 1);
  assert.deepEqual(chronicle.specialCrew, ["波呂斐摩斯", "瑟西"]);
  assert.deepEqual(chronicle.stats.map((stat) => stat.value), [8, 6, 3]);
  assert.deepEqual(chronicle.routes.map((route) => route.title), ["阿格門農的獅旗", "皮洛斯的海槳"]);
  assert.deepEqual(
    chronicle.milestones.map((milestone) => milestone.title),
    ["名字沒有沉沒", "怪物對怪物", "海神的債"],
  );
  assert.deepEqual(
    chronicle.relics.map((relic) => relic.name),
    ["特洛伊火種", "銘名桅木", "阿特柔斯獅印"],
  );
  assert.equal(chronicle.replayHint?.title, "未走航線：普洛透斯的變形");
});

test("chronicle omits untouched sections and never suggests a completed route", () => {
  const chronicle = buildVoyageChronicle(createState());

  assert.deepEqual(chronicle.routes, []);
  assert.deepEqual(chronicle.milestones, []);
  assert.deepEqual(chronicle.specialCrew, []);
  assert.deepEqual(chronicle.relics.map((relic) => relic.name), ["特洛伊火種"]);
  assert.equal(chronicle.replayHint?.title, "未走航線：阿格門農的獅旗");
});

test("chronicle records the key promises behind both hidden endings", () => {
  const chronicle = buildVoyageChronicle(createState({
    flags: {
      publicOdyssey: true,
      moiraDialAttuned: true,
      greyCouncil: true,
      loversCharter: true,
      romanceShieldTriggered: true,
    },
  }));

  assert.deepEqual(
    chronicle.milestones.map((milestone) => milestone.title),
    ["把帳說給眾人聽", "預言交還凡人", "四盞燈的公約"],
  );
});

test("chronicle preserves the distinct special-crew cargo covenants", () => {
  const chronicle = buildVoyageChronicle(createState({
    flags: {
      circeGiantPact: true,
      giantHearth: true,
      giantBound: true,
      identityCovenant: true,
    },
  }));

  assert.deepEqual(
    chronicle.milestones.map((milestone) => milestone.title),
    ["航圖焚成禁食規約", "真名交給全船"],
  );
});
