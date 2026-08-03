import assert from "node:assert/strict";
import test from "node:test";

import {
  applyResolvedChoice,
  continueFromConsequence,
  continueFromRecruitment,
  resolvePendingRecruitment,
} from "../components/choice-flow.ts";
import {
  CREW_CAPACITY,
  createInitialCargo,
  createInitialCrew,
  createInitialCrewLosses,
  occupiedCrewBerths,
} from "../components/fleet-engine.ts";

function createVoyageState(overrides = {}) {
  return {
    sceneId: "s01",
    stats: { wit: 3, hearts: 3, wrath: 1 },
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

function createFullVoyageState(overrides = {}) {
  const crew = createInitialCrew();
  crew.ianthe = "aboard";
  crew.circe = "aboard";
  crew.ligeia = "aboard";
  const state = createVoyageState({ crew, ...overrides });
  assert.equal(occupiedCrewBerths(state), CREW_CAPACITY);
  return state;
}

test("applies a choice immediately but stays in the current scene until continued", () => {
  const initial = createVoyageState();
  const resolved = {
    nextSceneId: "s02",
    choiceLabel: "讓傷者先登船",
    result: "船仍停在原岸，傷者與代價都已被清點。",
    delta: { wit: 1, hearts: 1, wrath: -1 },
    flags: ["rescuedWounded"],
    effects: [
      { type: "item", itemId: "rations", amount: -1 },
      { type: "casualties", count: 1, causeId: "winterWave" },
    ],
    triggeredBy: "ianthe",
  };

  const revealed = applyResolvedChoice(initial, resolved, "灰燼之岸");

  assert.equal(revealed.sceneId, "s01");
  assert.deepEqual(revealed.stats, { wit: 4, hearts: 4, wrath: 0 });
  assert.equal(revealed.flags.rescuedWounded, true);
  assert.equal(revealed.cargo.rations, 1);
  assert.equal(revealed.crew.antiphus, "dead");
  assert.deepEqual(revealed.crewLosses.antiphus, {
    causeId: "winterWave",
    scene: "灰燼之岸",
  });
  assert.deepEqual(revealed.history, [
    { scene: "灰燼之岸", choice: "讓傷者先登船" },
  ]);
  assert.equal(revealed.choicesMade, 1);
  assert.deepEqual(revealed.pendingConsequence, {
    fromSceneId: "s01",
    nextSceneId: "s02",
    choiceLabel: "讓傷者先登船",
    result: "船仍停在原岸，傷者與代價都已被清點。",
    fleetEvents: revealed.pendingConsequence.fleetEvents,
    statChanges: { wit: 1, hearts: 1, wrath: -1 },
    triggeredBy: "ianthe",
  });
  assert.deepEqual(
    revealed.pendingConsequence.fleetEvents.map((event) => event.type),
    ["item-out", "crew-lost"],
  );

  const continued = continueFromConsequence(revealed);
  assert.equal(continued.sceneId, "s02");
  assert.equal(continued.pendingConsequence, null);
  assert.equal(continued.crew.antiphus, "dead");
  assert.equal(continued.cargo.rations, 1);
  assert.equal(continued.choicesMade, 1);
});

test("ignores repeated choices while a consequence is pending", () => {
  const initial = createVoyageState();
  const resolved = {
    nextSceneId: "s02",
    choiceLabel: "支付一份軍糧",
    result: "軍糧已經交出。",
    effects: [
      { type: "item", itemId: "rations", amount: -1 },
      { type: "casualties", count: 1, causeId: "winterWave" },
    ],
  };

  const once = applyResolvedChoice(initial, resolved, "冬浪");
  const twice = applyResolvedChoice(once, resolved, "冬浪");

  assert.strictEqual(twice, once);
  assert.equal(twice.cargo.rations, 1);
  assert.equal(
    Object.values(twice.crew).filter((status) => status === "dead").length,
    1,
  );
  assert.equal(twice.history.length, 1);
  assert.equal(twice.choicesMade, 1);
  assert.equal(twice.pendingConsequence.fleetEvents.length, 2);
});

test("continues to an ending scene and is a no-op without a pending consequence", () => {
  const initial = createVoyageState({ sceneId: "s23" });
  const revealed = applyResolvedChoice(
    initial,
    {
      nextSceneId: "e5",
      choiceLabel: "讓倖存者共同作證",
      result: "宮門在眾人的證詞中打開。",
    },
    "最後一支箭",
  );

  assert.equal(revealed.sceneId, "s23");
  assert.equal(revealed.pendingConsequence.nextSceneId, "e5");

  const ending = continueFromConsequence(revealed);
  assert.equal(ending.sceneId, "e5");
  assert.equal(ending.pendingConsequence, null);
  assert.strictEqual(continueFromConsequence(ending), ending);
});

test("records actual clamped stat changes instead of the raw requested delta", () => {
  const initial = createVoyageState({
    stats: { wit: 5, hearts: 1, wrath: 6 },
  });
  const revealed = applyResolvedChoice(
    initial,
    {
      nextSceneId: "s02",
      choiceLabel: "把命運推到邊界",
      result: "每項能力都停在旅程容許的界線。",
      delta: { wit: 9, hearts: -9, wrath: 3 },
    },
    "界線",
  );

  assert.deepEqual(revealed.stats, { wit: 6, hearts: 0, wrath: 6 });
  assert.deepEqual(revealed.pendingConsequence.statChanges, {
    wit: 1,
    hearts: -1,
    wrath: 0,
  });
});

test("holds a full-roster recruit through selection, resolution, and the next scene", () => {
  const initial = createFullVoyageState();
  const recruitChoice = {
    nextSceneId: "s02",
    choiceLabel: "邀伊多忒亞加入返鄉船",
    result: "海潮嚮導站在舷梯上，等待船長騰出有限船位。",
    delta: { wit: 1, hearts: 1 },
    flags: ["eidotheaCrew"],
    effects: [
      { type: "item", itemId: "rations", amount: -1 },
      { type: "recruit", crewId: "eidothea" },
      { type: "item", itemId: "tideShell", amount: 1 },
    ],
    triggeredBy: "eidothea",
  };

  const revealed = applyResolvedChoice(initial, recruitChoice, "海神之女的條件");
  assert.equal(revealed.sceneId, "s01");
  assert.equal(revealed.crew.eidothea, "absent");
  assert.deepEqual(revealed.stats, { wit: 4, hearts: 4, wrath: 1 });
  assert.equal(revealed.flags.eidotheaCrew, true);
  assert.equal(revealed.cargo.rations, 1);
  assert.equal(revealed.cargo.tideShell, 1);
  assert.equal(revealed.history.length, 1);
  assert.equal(revealed.choicesMade, 1);
  assert.deepEqual(
    revealed.pendingConsequence.fleetEvents.map((event) => event.type),
    ["item-out", "crew-waiting", "item-in"],
  );
  assert.deepEqual(revealed.pendingRecruitment, {
    fromSceneId: "s01",
    nextSceneId: "s02",
    crewId: "eidothea",
    requiredBerths: 1,
    phase: "selection",
    events: [],
    dismissedCrewIds: [],
    chainCrewIds: [],
  });

  assert.strictEqual(
    applyResolvedChoice(revealed, recruitChoice, "海神之女的條件"),
    revealed,
  );

  const selecting = continueFromConsequence(revealed);
  assert.equal(selecting.sceneId, "s01");
  assert.equal(selecting.pendingConsequence, null);
  assert.equal(selecting.pendingRecruitment.phase, "selection");
  assert.strictEqual(continueFromRecruitment(selecting), selecting);
  assert.strictEqual(
    resolvePendingRecruitment(selecting, [], "海神之女的條件"),
    selecting,
  );
  assert.strictEqual(
    applyResolvedChoice(selecting, recruitChoice, "海神之女的條件"),
    selecting,
  );

  const resolved = resolvePendingRecruitment(
    selecting,
    ["polites"],
    "海神之女的條件",
  );
  assert.equal(resolved.sceneId, "s01");
  assert.equal(resolved.crew.polites, "departed");
  assert.equal(resolved.crew.elpenor, "departed");
  assert.equal(resolved.crew.eidothea, "aboard");
  assert.equal(resolved.pendingRecruitment.phase, "resolved");
  assert.deepEqual(resolved.pendingRecruitment.dismissedCrewIds, ["polites"]);
  assert.deepEqual(resolved.pendingRecruitment.chainCrewIds, ["elpenor"]);
  assert.deepEqual(
    resolved.pendingRecruitment.events.map((event) => event.type),
    ["crew-departed", "bond-reaction", "crew-joined"],
  );
  assert.equal(resolved.cargo.rations, 1);
  assert.equal(resolved.cargo.tideShell, 1);
  assert.equal(resolved.history.length, 1);
  assert.equal(resolved.choicesMade, 1);
  assert.ok(occupiedCrewBerths(resolved) <= CREW_CAPACITY);
  assert.strictEqual(
    resolvePendingRecruitment(resolved, ["eurylocus"], "海神之女的條件"),
    resolved,
  );

  const nextScene = continueFromRecruitment(resolved);
  assert.equal(nextScene.sceneId, "s02");
  assert.equal(nextScene.pendingRecruitment, null);
  assert.equal(nextScene.pendingConsequence, null);
  assert.equal(nextScene.cargo.rations, 1);
  assert.equal(nextScene.cargo.tideShell, 1);
  assert.equal(nextScene.history.length, 1);
  assert.equal(nextScene.choicesMade, 1);
  assert.strictEqual(continueFromRecruitment(nextScene), nextScene);
});
