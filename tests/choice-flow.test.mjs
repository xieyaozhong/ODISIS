import assert from "node:assert/strict";
import test from "node:test";

import {
  applyResolvedChoice,
  continueFromConsequence,
  continueFromRecruitment,
  resolvePendingRecruitment,
  statBacklashFlag,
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
  assert.deepEqual(revealed.stats, { wit: 6, hearts: 6, wrath: 4 });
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
    statBacklashes: [],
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

test("keeps all voyage stats within the expanded 0-10 range", () => {
  const initial = createVoyageState({
    stats: { wit: 8, hearts: 2, wrath: 6 },
  });
  const revealed = applyResolvedChoice(
    initial,
    {
      nextSceneId: "s02",
      choiceLabel: "把命運推到邊界",
      result: "每項能力都停在旅程容許的界線。",
      delta: { wit: 1, hearts: -1, wrath: 3 },
    },
    "界線",
  );

  assert.deepEqual(revealed.stats, { wit: 9, hearts: 1, wrath: 9 });
  assert.deepEqual(revealed.pendingConsequence.statChanges, {
    wit: 1,
    hearts: -1,
    wrath: 3,
  });
  assert.deepEqual(revealed.pendingConsequence.statBacklashes, []);
});

test("fires a serializable backlash at either extreme, applies its penalty, and resets to baseline", () => {
  const initial = createVoyageState({
    stats: { wit: 9, hearts: 1, wrath: 4 },
  });
  const revealed = applyResolvedChoice(
    initial,
    {
      nextSceneId: "s02",
      choiceLabel: "push both limits",
      result: "the voyage recoils",
      delta: { wit: 8, hearts: -8, wrath: 1 },
    },
    "the narrow sea",
  );

  assert.deepEqual(revealed.stats, { wit: 3, hearts: 5, wrath: 7 });
  assert.deepEqual(revealed.pendingConsequence.statChanges, {
    wit: -6,
    hearts: 4,
    wrath: 3,
  });
  assert.deepEqual(revealed.pendingConsequence.statBacklashes, [
    {
      type: "stat-backlash",
      stat: "wit",
      extreme: "maximum",
      reachedValue: 10,
      resetValue: 5,
      penaltyStat: "wrath",
      penaltyAmount: 2,
      flag: statBacklashFlag("wit"),
    },
    {
      type: "stat-backlash",
      stat: "hearts",
      extreme: "minimum",
      reachedValue: 0,
      resetValue: 5,
      penaltyStat: "wit",
      penaltyAmount: -2,
      flag: statBacklashFlag("hearts"),
    },
  ]);
  assert.equal(revealed.flags[statBacklashFlag("wit")], true);
  assert.equal(revealed.flags[statBacklashFlag("hearts")], true);
  assert.equal(JSON.parse(JSON.stringify(revealed)).stats.wit, 3);
});

test("can trigger the same stat again on a later choice but only once per choice", () => {
  const first = applyResolvedChoice(
    createVoyageState({ stats: { wit: 9, hearts: 1, wrath: 5 } }),
    {
      nextSceneId: "s02",
      choiceLabel: "first limits",
      result: "two limits answer",
      delta: { wit: 1, hearts: -1 },
    },
    "first sea",
  );
  const ready = continueFromConsequence(first);
  const second = applyResolvedChoice(
    ready,
    {
      nextSceneId: "s03",
      choiceLabel: "test the limits again",
      result: "the same limits answer again",
      delta: { wit: 99, hearts: -99 },
    },
    "second sea",
  );

  assert.deepEqual(second.stats, { wit: 3, hearts: 5, wrath: 9 });
  assert.deepEqual(second.pendingConsequence.statBacklashes, [
    {
      type: "stat-backlash",
      stat: "wit",
      extreme: "maximum",
      reachedValue: 10,
      resetValue: 5,
      penaltyStat: "wrath",
      penaltyAmount: 2,
      flag: statBacklashFlag("wit"),
    },
    {
      type: "stat-backlash",
      stat: "hearts",
      extreme: "minimum",
      reachedValue: 0,
      resetValue: 5,
      penaltyStat: "wit",
      penaltyAmount: -2,
      flag: statBacklashFlag("hearts"),
    },
  ]);
  assert.deepEqual(second.pendingConsequence.statChanges, {
    wit: 0,
    hearts: 0,
    wrath: 2,
  });
});

test("chains a backlash caused by another stat while keeping every applied penalty", () => {
  const revealed = applyResolvedChoice(
    createVoyageState({ stats: { wit: 9, hearts: 5, wrath: 8 } }),
    {
      nextSceneId: "s02",
      choiceLabel: "force a chain",
      result: "one extreme drives another",
      delta: { wit: 1 },
    },
    "chain sea",
  );

  assert.deepEqual(revealed.stats, { wit: 5, hearts: 3, wrath: 5 });
  assert.deepEqual(
    revealed.pendingConsequence.statBacklashes.map(({ stat, extreme }) => ({ stat, extreme })),
    [
      { stat: "wit", extreme: "maximum" },
      { stat: "wrath", extreme: "maximum" },
    ],
  );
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
  assert.deepEqual(revealed.stats, { wit: 6, hearts: 6, wrath: 5 });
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


test("protects a heart extreme while an established romance remains aboard", () => {
  const crew = createInitialCrew();
  const initial = createVoyageState({
    stats: { wit: 5, hearts: 9, wrath: 5 },
    flags: { romanceDissentInk: true },
    crew,
  });
  const revealed = applyResolvedChoice(
    initial,
    {
      nextSceneId: "s02",
      choiceLabel: "讓相愛者彼此說出真話",
      result: "人心抵達極值。",
      delta: { hearts: 1 },
    },
    "四盞燈",
  );

  assert.equal(revealed.stats.hearts, 10);
  assert.equal(revealed.stats.wrath, 5);
  assert.equal(revealed.flags.romanceShieldTriggered, true);
  assert.equal(
    revealed.pendingConsequence.statBacklashes.some((event) => event.stat === "hearts"),
    false,
  );
  assert.match(revealed.pendingConsequence.result, /熱戀/);
});

test("heart backlash returns when the romance partner is no longer aboard", () => {
  const crew = createInitialCrew();
  crew.eurybates = "departed";
  const initial = createVoyageState({
    stats: { wit: 5, hearts: 9, wrath: 5 },
    flags: { romanceDissentInk: true },
    crew,
  });
  const revealed = applyResolvedChoice(
    initial,
    {
      nextSceneId: "s02",
      choiceLabel: "失去守護後推向極值",
      result: "人心反噬。",
      delta: { hearts: 1 },
    },
    "空杯",
  );

  assert.equal(revealed.stats.hearts, 5);
  assert.equal(revealed.stats.wrath, 7);
  assert.equal(
    revealed.pendingConsequence.statBacklashes.some((event) => event.stat === "hearts"),
    true,
  );
});
