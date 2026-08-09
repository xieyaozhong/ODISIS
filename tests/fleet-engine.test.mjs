import assert from "node:assert/strict";
import test from "node:test";

import {
  aboardCrew,
  applyFleetEffects,
  buildSurvivorEpilogues,
  CARGO_CAPACITY,
  CARGO_CATALOG,
  completeRecruitmentTransfer,
  CREW_BERTH_COSTS,
  CREW_CAPACITY,
  CREW_CATALOG,
  CREW_LOSS_CATALOG,
  CREW_RELATIONSHIPS,
  createInitialCargo,
  createInitialCrew,
  createInitialCrewLosses,
  hasCrew,
  hasItem,
  MORTAL_CREW_IDS,
  normalizeFleetState,
  occupiedCargoSlots,
  occupiedCrewBerths,
  previewCrewDismissal,
  requiredCrewBerthsForRecruitment,
} from "../components/fleet-engine.ts";

function createFleet() {
  return {
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
    crewLosses: createInitialCrewLosses(),
  };
}

function createFleetWithAboard(crewIds) {
  const crew = createInitialCrew();
  Object.keys(crew).forEach((crewId) => {
    crew[crewId] = "absent";
  });
  crewIds.forEach((crewId) => {
    crew[crewId] = "aboard";
  });
  return {
    crew,
    cargo: createInitialCargo(),
    crewLosses: createInitialCrewLosses(),
  };
}

const INITIAL_CREW_IDS = [
  "eurylocus",
  "polites",
  "perimedes",
  "elpenor",
  "eurybates",
  "antiphus",
];

function createFullNormalFleet() {
  return createFleetWithAboard([
    ...INITIAL_CREW_IDS,
    "ianthe",
    "circe",
    "ligeia",
  ]);
}

test("starts with six named sailors and two occupied cargo slots", () => {
  const fleet = createFleet();

  assert.equal(aboardCrew(fleet).length, 6);
  assert.equal(CREW_CAPACITY, 9);
  assert.equal(occupiedCrewBerths(fleet), 6);
  assert.equal(CREW_BERTH_COSTS.polyphemus, 3);
  assert.equal(
    Object.entries(CREW_BERTH_COSTS)
      .filter(([crewId]) => crewId !== "polyphemus")
      .every(([, cost]) => cost === 1),
    true,
  );
  assert.equal(occupiedCargoSlots(fleet), 2);
  assert.equal(fleet.cargo.rations, 2);
  assert.equal(fleet.crew.eidothea, "absent");
  assert.equal(fleet.crew.mentes, "absent");
  assert.equal(fleet.crew.neoptolemus, "absent");
  assert.equal(fleet.crew.nausicaa, "absent");
  assert.equal(fleet.crew.telemachus, "absent");
});

test("caps recruitment at nine berths and charges the cyclops three", () => {
  const initial = createFleet();
  assert.equal(requiredCrewBerthsForRecruitment(initial, "polyphemus"), 0);

  const giantAboard = applyFleetEffects(initial, [
    { type: "recruit", crewId: "polyphemus" },
  ]);
  assert.equal(giantAboard.crew.polyphemus, "aboard");
  assert.equal(occupiedCrewBerths(giantAboard), CREW_CAPACITY);
  assert.deepEqual(giantAboard.events.map((event) => event.type), ["crew-joined"]);

  const eightBerths = createFleetWithAboard([
    ...INITIAL_CREW_IDS,
    "ianthe",
    "circe",
  ]);
  assert.equal(occupiedCrewBerths(eightBerths), 8);
  assert.equal(requiredCrewBerthsForRecruitment(eightBerths, "eidothea"), 0);
  assert.equal(requiredCrewBerthsForRecruitment(eightBerths, "polyphemus"), 2);

  const full = createFullNormalFleet();
  assert.equal(occupiedCrewBerths(full), CREW_CAPACITY);
  const waiting = applyFleetEffects(full, [
    { type: "recruit", crewId: "eidothea" },
  ]);
  assert.equal(waiting.crew.eidothea, "absent");
  assert.equal(occupiedCrewBerths(waiting), CREW_CAPACITY);
  assert.equal(requiredCrewBerthsForRecruitment(waiting, "eidothea"), 1);
  assert.deepEqual(waiting.events.map((event) => event.type), ["crew-waiting"]);
  assert.match(waiting.events[0].text, /釋出 1 個船位/);
});

test("resolves dismissal bonds in both directions without duplicate followers", () => {
  const fleet = createFullNormalFleet();

  const forward = previewCrewDismissal(fleet, ["polites"]);
  assert.deepEqual(forward.selectedCrewIds, ["polites"]);
  assert.deepEqual(forward.departingCrewIds, ["polites", "elpenor"]);
  assert.deepEqual(forward.followers, [
    {
      crewId: "elpenor",
      followsCrewId: "polites",
      relationshipId: "shore-brothers",
      relationshipLabel: "岸巡兄弟",
    },
  ]);
  assert.equal(forward.freedBerths, 2);

  const reverse = previewCrewDismissal(fleet, ["elpenor"]);
  assert.deepEqual(reverse.departingCrewIds, ["elpenor", "polites"]);
  assert.equal(reverse.followers[0].crewId, "polites");
  assert.equal(reverse.followers[0].followsCrewId, "elpenor");

  const selectedTogether = previewCrewDismissal(fleet, [
    "polites",
    "polites",
    "elpenor",
  ]);
  assert.deepEqual(selectedTogether.selectedCrewIds, ["polites", "elpenor"]);
  assert.deepEqual(selectedTogether.followers, []);
  assert.equal(selectedTogether.freedBerths, 2);

  const transfer = completeRecruitmentTransfer(
    fleet,
    "eidothea",
    ["polites"],
    { scene: "舷梯裁決" },
  );
  assert.equal(transfer.completed, true);
  assert.equal(transfer.crew.polites, "departed");
  assert.equal(transfer.crew.elpenor, "departed");
  assert.equal(transfer.crew.eidothea, "aboard");
  assert.deepEqual(transfer.dismissedCrewIds, ["polites"]);
  assert.deepEqual(transfer.chainCrewIds, ["elpenor"]);
  assert.deepEqual(
    transfer.events.map((event) => event.type),
    ["crew-departed", "bond-reaction", "crew-joined"],
  );
  assert.deepEqual(transfer.crewLosses.polites, {
    causeId: "dismissedForBerth",
    scene: "舷梯裁決",
  });
  assert.deepEqual(transfer.crewLosses.elpenor, {
    causeId: "bondDeparture",
    scene: "舷梯裁決",
  });
  assert.ok(occupiedCrewBerths(transfer) <= CREW_CAPACITY);

  const bothSelected = completeRecruitmentTransfer(
    fleet,
    "eidothea",
    ["polites", "elpenor"],
  );
  assert.deepEqual(
    bothSelected.events.map((event) => event.type),
    ["crew-departed", "crew-departed", "crew-joined"],
  );
  assert.deepEqual(bothSelected.chainCrewIds, []);
});

test("keeps tensions separate from bonds and never cascades an accidental loss", () => {
  const relationshipIds = CREW_RELATIONSHIPS.map((relationship) => relationship.id);
  assert.equal(new Set(relationshipIds).size, relationshipIds.length);
  assert.equal(
    CREW_RELATIONSHIPS.filter(
      (relationship) =>
        "followOnDismissal" in relationship && relationship.followOnDismissal,
    ).length,
    5,
  );
  assert.equal(
    CREW_RELATIONSHIPS.filter((relationship) => relationship.tone === "tension").length,
    6,
  );

  const death = applyFleetEffects(
    createFleet(),
    [{ type: "kill", crewIds: ["polites"], causeId: "winterWave" }],
    { scene: "冬浪" },
  );
  assert.equal(death.crew.polites, "dead");
  assert.equal(death.crew.elpenor, "aboard");
  assert.deepEqual(death.events.map((event) => event.type), ["crew-lost"]);

  const departedByStory = applyFleetEffects(
    createFleet(),
    [
      {
        type: "casualties",
        count: 1,
        candidates: ["polites"],
        causeId: "lotusStay",
      },
    ],
    { scene: "白色花粉" },
  );
  assert.equal(departedByStory.crew.polites, "departed");
  assert.equal(departedByStory.crew.elpenor, "aboard");
  assert.deepEqual(
    departedByStory.events.map((event) => event.type),
    ["crew-departed"],
  );
});

test("gives every crew profile a valid six-digit hex accent", () => {
  const profiles = Object.values(CREW_CATALOG);

  assert.equal(profiles.length, 17);
  assert.equal(
    profiles.every((profile) => /^#[0-9A-F]{6}$/i.test(profile.accent)),
    true,
  );
});

test("registers four new recruitable crew with berth, relationship, and ending data", () => {
  const addedCrewIds = [
    "mentes",
    "neoptolemus",
    "nausicaa",
    "telemachus",
  ];
  const fleet = createFleetWithAboard(addedCrewIds);

  for (const crewId of addedCrewIds) {
    const profile = CREW_CATALOG[crewId];
    assert.ok(profile.name.length >= 3);
    assert.ok(profile.role.length >= 3);
    assert.ok(profile.origin.length >= 3);
    assert.ok(profile.trait.length >= 20);
    assert.equal(CREW_BERTH_COSTS[crewId], 1);
    assert.equal(
      CREW_RELATIONSHIPS.some((relationship) =>
        relationship.crew.includes(crewId),
      ),
      true,
    );

    const endings = ["e1", "e2", "e3", "e4", "e5", "e6", "e7"].map((endingId) => {
      const epilogue = buildSurvivorEpilogues(fleet, endingId).find(
        (entry) => entry.crewId === crewId,
      );
      assert.ok(epilogue);
      assert.equal(epilogue.name, profile.name);
      assert.ok(epilogue.text.length > 30);
      return epilogue.text;
    });
    assert.equal(new Set(endings).size, 7);
  }

  assert.equal(MORTAL_CREW_IDS.includes("mentes"), false);
  assert.equal(MORTAL_CREW_IDS.includes("neoptolemus"), true);
  assert.equal(MORTAL_CREW_IDS.includes("nausicaa"), true);
  assert.equal(MORTAL_CREW_IDS.includes("telemachus"), true);
  assert.ok(
    CREW_RELATIONSHIPS.some(
      (relationship) =>
        relationship.id === "two-young-shores" &&
        relationship.tone === "bond",
    ),
  );
  assert.ok(
    CREW_RELATIONSHIPS.some(
      (relationship) =>
        relationship.id === "spear-and-boulder" &&
        relationship.tone === "tension",
    ),
  );
});

test("resolves casualties deterministically and never exceeds the crew aboard", () => {
  const fleet = createFleet();
  const result = applyFleetEffects(
    fleet,
    [{ type: "casualties", count: 2, causeId: "scylla" }],
    { scene: "幾條命，或一艘船" },
  );

  assert.equal(result.crew.antiphus, "dead");
  assert.equal(result.crew.eurybates, "dead");
  assert.equal(aboardCrew(result).length, 4);
  assert.deepEqual(result.crewLosses.antiphus, {
    causeId: "scylla",
    scene: "幾條命，或一艘船",
  });
  assert.deepEqual(result.crewLosses.eurybates, {
    causeId: "scylla",
    scene: "幾條命，或一艘船",
  });
  assert.match(result.events[0].text, /斯庫拉/);
  assert.deepEqual(
    result.events.map((event) => event.type),
    ["crew-lost", "crew-lost"],
  );

  const totalLoss = applyFleetEffects(result, [
    { type: "casualties", count: 99, causeId: "thunderWreck" },
  ]);
  assert.equal(aboardCrew(totalLoss).length, 0);

  const repeated = applyFleetEffects(totalLoss, [
    { type: "kill", crewIds: ["antiphus"], causeId: "palaceAssault" },
  ]);
  assert.equal(repeated.crewLosses.antiphus.causeId, "scylla");
  assert.equal(repeated.events.length, 0);
});

test("recruits an absent special character once and never revives the dead", () => {
  const fleet = createFleet();
  const joined = applyFleetEffects(fleet, [
    { type: "recruit", crewId: "circe" },
  ]);

  assert.equal(hasCrew(joined, "circe"), true);
  assert.equal(joined.events.length, 1);

  const duplicate = applyFleetEffects(joined, [
    { type: "recruit", crewId: "circe" },
  ]);
  assert.equal(aboardCrew(duplicate).filter((id) => id === "circe").length, 1);
  assert.equal(duplicate.events.length, 0);

  const deadCrew = { ...duplicate.crew, circe: "dead" };
  const noRevival = applyFleetEffects(
    {
      crew: deadCrew,
      cargo: duplicate.cargo,
      crewLosses: {
        ...duplicate.crewLosses,
        circe: { causeId: "legacyUnknown", scene: "舊航程" },
      },
    },
    [{ type: "recruit", crewId: "circe" }],
  );
  assert.equal(noRevival.crew.circe, "dead");
});

test("recruits Eidothea and gives her an individualized fate in every ending", () => {
  const joined = applyFleetEffects(createFleet(), [
    { type: "recruit", crewId: "eidothea" },
  ]);

  assert.equal(hasCrew(joined, "eidothea"), true);
  assert.match(joined.events[0].text, /伊多忒亞/);

  const texts = ["e1", "e2", "e3", "e4", "e5", "e6", "e7"].map((endingId) => {
    const epilogue = buildSurvivorEpilogues(joined, endingId).find(
      (entry) => entry.crewId === "eidothea",
    );
    assert.ok(epilogue);
    assert.equal(epilogue.role, "海潮嚮導");
    assert.ok(epilogue.text.length > 20);
    return epilogue.text;
  });

  assert.equal(new Set(texts).size, 7);
});

test("gives every living crew member an ending-specific e6 and e7 epilogue", () => {
  const fleet = createFleetWithAboard(Object.keys(CREW_CATALOG));

  for (const endingId of ["e6", "e7"]) {
    const epilogues = buildSurvivorEpilogues(fleet, endingId);
    assert.equal(epilogues.length, Object.keys(CREW_CATALOG).length);
    assert.equal(epilogues.every((epilogue) => epilogue.text.length > 30), true);
    assert.equal(new Set(epilogues.map((epilogue) => epilogue.text)).size, epilogues.length);
  }
});

test("records concrete hazard causes and exposes branch cargo", () => {
  const hazardIds = [
    "deckRivalry",
    "giantHunger",
    "witchPanic",
    "sirenRivalry",
    "shapeshifterPanic",
    "proteusTrial",
    "pharosStarvation",
    "pylosRite",
  ];

  for (const causeId of hazardIds) {
    assert.ok(CREW_LOSS_CATALOG[causeId]);
    assert.ok(CREW_LOSS_CATALOG[causeId].label.length > 12);
  }
  assert.match(CREW_LOSS_CATALOG.deckRivalry.label, /爭風吃醋.*甲板決鬥/);
  assert.match(CREW_LOSS_CATALOG.giantHunger.label, /波呂斐摩斯吞食/);
  assert.match(CREW_LOSS_CATALOG.pharosStarvation.label, /法羅斯島.*飢餓/);
  assert.match(CREW_LOSS_CATALOG.pylosRite.label, /皮洛斯海神祭.*祭牛/);
  assert.equal(CARGO_CATALOG.sealSkin.kind, "偽裝");
  assert.equal(CARGO_CATALOG.tideShell.kind, "航具");
  assert.equal(CARGO_CATALOG.winnowingOar.kind, "祭器");

  const loss = applyFleetEffects(
    createFleet(),
    [{ type: "kill", crewIds: ["polites"], causeId: "deckRivalry" }],
    { scene: "深夜甲板" },
  );
  assert.deepEqual(loss.crewLosses.polites, {
    causeId: "deckRivalry",
    scene: "深夜甲板",
  });
  assert.match(loss.events[0].text, /甲板決鬥/);
});

test("caps the cargo hold at eight item types and never creates negative stock", () => {
  const fleet = {
    crew: createInitialCrew(),
    cargo: {},
    crewLosses: createInitialCrewLosses(),
  };
  const itemIds = Object.keys(CARGO_CATALOG);
  const filled = applyFleetEffects(
    fleet,
    itemIds.slice(0, CARGO_CAPACITY + 1).map((itemId) => ({
      type: "item",
      itemId,
      amount: 1,
    })),
  );

  assert.equal(occupiedCargoSlots(filled), CARGO_CAPACITY);
  assert.equal(
    filled.events.filter((event) => event.type === "cargo-full").length,
    1,
  );

  const consumed = applyFleetEffects(filled, [
    { type: "item", itemId: itemIds[0], amount: -99 },
  ]);
  assert.equal(hasItem(consumed, itemIds[0]), false);
  assert.equal(occupiedCargoSlots(consumed), CARGO_CAPACITY - 1);
});

test("normalizes legacy fleet-less saves and rejects invalid stored values", () => {
  const legacy = normalizeFleetState({ sceneId: "s13", flags: { tideMap: true } });
  assert.equal(aboardCrew(legacy).length, 6);
  assert.equal(occupiedCargoSlots(legacy), 2);
  assert.equal(legacy.crew.mentes, "absent");
  assert.equal(legacy.crew.neoptolemus, "absent");
  assert.equal(legacy.crew.nausicaa, "absent");
  assert.equal(legacy.crew.telemachus, "absent");

  const normalized = normalizeFleetState({
    crew: { circe: "aboard", eurylocus: "missing" },
    cargo: { molyRoot: 2.8, windBag: -1, unknownRelic: 4 },
  });
  assert.equal(normalized.crew.circe, "aboard");
  assert.equal(normalized.crew.eurylocus, "aboard");
  assert.deepEqual(normalized.cargo, { molyRoot: 2 });
  assert.deepEqual(normalized.crewLosses, {});

  const migratedDead = normalizeFleetState({
    crew: { antiphus: "dead", circe: "aboard" },
    crewLosses: {
      antiphus: { causeId: "not-real", scene: "錯誤" },
      circe: { causeId: "scylla", scene: "不應保留" },
    },
  });
  assert.deepEqual(migratedDead.crewLosses, {
    antiphus: { causeId: "legacyUnknown", scene: "舊航程" },
  });

  const overflow = normalizeFleetState({
    cargo: Object.fromEntries(
      Object.keys(CARGO_CATALOG).map((itemId) => [itemId, 1]),
    ),
  });
  assert.equal(occupiedCargoSlots(overflow), CARGO_CAPACITY);
});

test("round-trips departed crew and grandfathers over-capacity legacy rosters", () => {
  const departedSave = JSON.parse(
    JSON.stringify({
      crew: {
        ...createInitialCrew(),
        eurylocus: "departed",
        polites: "dead",
      },
      crewLosses: {
        eurylocus: {
          causeId: "dismissedForBerth",
          scene: "舷梯裁決",
        },
        polites: {
          causeId: "winterWave",
          scene: "冬浪",
        },
      },
      cargo: createInitialCargo(),
    }),
  );
  const restored = normalizeFleetState(departedSave);
  assert.equal(restored.crew.eurylocus, "departed");
  assert.equal(restored.crew.polites, "dead");
  assert.deepEqual(restored.crewLosses.eurylocus, {
    causeId: "dismissedForBerth",
    scene: "舷梯裁決",
  });
  assert.equal(hasCrew(restored, "eurylocus"), false);
  assert.equal(
    buildSurvivorEpilogues(restored, "e5").some(
      (entry) => entry.crewId === "eurylocus",
    ),
    false,
  );

  const migratedDeparture = normalizeFleetState({
    crew: { polites: "dead" },
    crewLosses: {
      polites: { causeId: "lotusStay", scene: "舊版食蓮者之島" },
    },
  });
  assert.equal(migratedDeparture.crew.polites, "departed");

  const overCapacity = normalizeFleetState({
    crew: Object.fromEntries(
      Object.keys(CREW_CATALOG).map((crewId) => [crewId, "aboard"]),
    ),
    cargo: createInitialCargo(),
  });
  assert.equal(aboardCrew(overCapacity).length, Object.keys(CREW_CATALOG).length);
  assert.ok(occupiedCrewBerths(overCapacity) > CREW_CAPACITY);
});

test("builds one individualized epilogue for every actual survivor", () => {
  const fleet = createFleet();
  fleet.crew.cassandra = "aboard";
  fleet.crew.antiphus = "dead";
  fleet.crewLosses.antiphus = {
    causeId: "winterWave",
    scene: "最後一夜",
  };

  const epilogues = buildSurvivorEpilogues(fleet, "e5");
  assert.equal(epilogues.length, aboardCrew(fleet).length);
  assert.equal(new Set(epilogues.map((entry) => entry.crewId)).size, epilogues.length);
  assert.equal(epilogues.some((entry) => entry.crewId === "antiphus"), false);
  assert.match(
    epilogues.find((entry) => entry.crewId === "cassandra").text,
    /警告未被完整聽完/,
  );
  assert.equal(epilogues.every((entry) => entry.text.length > 20), true);
});
