import assert from "node:assert/strict";
import test from "node:test";

import {
  aboardCrew,
  applyFleetEffects,
  CARGO_CAPACITY,
  CARGO_CATALOG,
  createInitialCargo,
  createInitialCrew,
  hasCrew,
  hasItem,
  normalizeFleetState,
  occupiedCargoSlots,
} from "../components/fleet-engine.ts";

test("starts with six named sailors and two occupied cargo slots", () => {
  const fleet = {
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
  };

  assert.equal(aboardCrew(fleet).length, 6);
  assert.equal(occupiedCargoSlots(fleet), 2);
  assert.equal(fleet.cargo.rations, 2);
});

test("resolves casualties deterministically and never exceeds the crew aboard", () => {
  const fleet = {
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
  };
  const result = applyFleetEffects(fleet, [
    { type: "casualties", count: 2 },
  ]);

  assert.equal(result.crew.antiphus, "dead");
  assert.equal(result.crew.eurybates, "dead");
  assert.equal(aboardCrew(result).length, 4);
  assert.deepEqual(
    result.events.map((event) => event.type),
    ["crew-lost", "crew-lost"],
  );

  const totalLoss = applyFleetEffects(result, [
    { type: "casualties", count: 99 },
  ]);
  assert.equal(aboardCrew(totalLoss).length, 0);
});

test("recruits an absent special character once and never revives the dead", () => {
  const fleet = {
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
  };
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
    { crew: deadCrew, cargo: duplicate.cargo },
    [{ type: "recruit", crewId: "circe" }],
  );
  assert.equal(noRevival.crew.circe, "dead");
});

test("caps the cargo hold at eight item types and never creates negative stock", () => {
  const fleet = { crew: createInitialCrew(), cargo: {} };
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

  const overflow = normalizeFleetState({
    cargo: Object.fromEntries(
      Object.keys(CARGO_CATALOG).map((itemId) => [itemId, 1]),
    ),
  });
  assert.equal(occupiedCargoSlots(overflow), CARGO_CAPACITY);
});
