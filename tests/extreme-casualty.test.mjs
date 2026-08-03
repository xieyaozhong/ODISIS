import assert from "node:assert/strict";
import test from "node:test";

import { applyResolvedChoice } from "../components/choice-flow.ts";
import {
  CREW_LOSS_CATALOG,
  createInitialCargo,
  createInitialCrew,
  createInitialCrewLosses,
} from "../components/fleet-engine.ts";

function createVoyageState(overrides = {}) {
  return {
    sceneId: "s01",
    stats: { wit: 5, hearts: 5, wrath: 5 },
    flags: {},
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
    crewLosses: createInitialCrewLosses(),
    history: [],
    pendingConsequence: null,
    pendingRecruitment: null,
    choicesMade: 0,
    ...overrides,
  };
}

test("maximum wrath creates a named divine-wrath casualty and narrative", () => {
  const revealed = applyResolvedChoice(
    createVoyageState({ stats: { wit: 5, hearts: 5, wrath: 9 } }),
    {
      nextSceneId: "s02",
      choiceLabel: "向海神抬高長矛",
      result: "甲板上的人等待海的回答。",
      delta: { wrath: 1 },
    },
    "神怒試煉",
  );

  assert.equal(revealed.stats.wrath, 5);
  assert.equal(revealed.stats.hearts, 3);
  assert.equal(revealed.crew.eurylocus, "dead");
  assert.deepEqual(revealed.crewLosses.eurylocus, {
    causeId: "divineWrath",
    scene: "神怒試煉",
  });
  assert.match(CREW_LOSS_CATALOG.divineWrath.label, /神怒|海神/);
  assert.match(revealed.pendingConsequence.result, /浪牆|雷火/);
  assert.equal(
    revealed.pendingConsequence.fleetEvents.find(
      (event) => event.type === "crew-lost",
    )?.causeId,
    "divineWrath",
  );
});

test("atonement and governed mythic defenses can fully prevent wrath casualties", () => {
  const crew = createInitialCrew();
  crew.polyphemus = "aboard";
  crew.eidothea = "aboard";

  const revealed = applyResolvedChoice(
    createVoyageState({
      stats: { wit: 5, hearts: 2, wrath: 9 },
      flags: {
        poseidonAppeased: true,
        giantGuard: true,
        eidotheaTrust: true,
      },
      crew,
    }),
    {
      nextSceneId: "s02",
      choiceLabel: "再次試探海的界線",
      result: "浪頭在船首立起。",
      delta: { wrath: 1 },
    },
    "和解之後",
  );

  assert.equal(
    Object.values(revealed.crew).filter((status) => status === "dead").length,
    0,
  );
  assert.match(revealed.pendingConsequence.result, /沒有人被海奪走/);
  assert.equal(
    revealed.pendingConsequence.fleetEvents.some(
      (event) => event.type === "crew-lost",
    ),
    false,
  );
});
