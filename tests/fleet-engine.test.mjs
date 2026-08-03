import assert from "node:assert/strict";
import test from "node:test";

import {
  aboardCrew,
  applyFleetEffects,
  buildSurvivorEpilogues,
  CARGO_CAPACITY,
  CARGO_CATALOG,
  CREW_CATALOG,
  CREW_LOSS_CATALOG,
  createInitialCargo,
  createInitialCrew,
  createInitialCrewLosses,
  hasCrew,
  hasItem,
  normalizeFleetState,
  occupiedCargoSlots,
} from "../components/fleet-engine.ts";

function createFleet() {
  return {
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
    crewLosses: createInitialCrewLosses(),
  };
}

test("starts with six named sailors and two occupied cargo slots", () => {
  const fleet = createFleet();

  assert.equal(aboardCrew(fleet).length, 6);
  assert.equal(occupiedCargoSlots(fleet), 2);
  assert.equal(fleet.cargo.rations, 2);
  assert.equal(fleet.crew.eidothea, "absent");
});

test("gives every crew profile a valid six-digit hex accent", () => {
  const profiles = Object.values(CREW_CATALOG);

  assert.equal(profiles.length, 13);
  assert.equal(
    profiles.every((profile) => /^#[0-9A-F]{6}$/i.test(profile.accent)),
    true,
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

  const texts = ["e1", "e2", "e3", "e4", "e5"].map((endingId) => {
    const epilogue = buildSurvivorEpilogues(joined, endingId).find(
      (entry) => entry.crewId === "eidothea",
    );
    assert.ok(epilogue);
    assert.equal(epilogue.role, "海潮嚮導");
    assert.ok(epilogue.text.length > 20);
    return epilogue.text;
  });

  assert.equal(new Set(texts).size, 5);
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
