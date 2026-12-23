import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CARGO_CAPACITY,
  CREW_CAPACITY,
  createInitialCargo,
  createInitialCrew,
  occupiedCrewBerths,
} from "../components/fleet-engine.ts";
import { BERTH_X, deckLayout, fleetChange, HOLD, holdLayout, SHIP_WIDTH } from "../components/ship/ship-layout.ts";

test("everyone aboard has a place on deck, and free berths stay visible", () => {
  const crew = { ...createInitialCrew(), polyphemus: "aboard", eurybates: "dead" };
  const deck = deckLayout(crew);
  assert.equal(deck.figures[0].id, "captain");
  const people = deck.figures.filter((figure) => figure.id !== "captain");
  assert.equal(people.length, Object.values(crew).filter((status) => status === "aboard").length);
  assert.equal(deck.used, occupiedCrewBerths({ crew }));
  assert.equal(deck.empty.length, CREW_CAPACITY - deck.used);
  const giant = people.find((figure) => figure.id === "polyphemus");
  assert.equal(giant.berths.length, 3, "the Cyclops fills three berths");
  assert.ok(giant.height > people.find((figure) => figure.id === "polites").height);
  for (const figure of deck.figures) assert.ok(figure.x > 60 && figure.x < SHIP_WIDTH - 40, figure.id);
  const taken = people.flatMap((figure) => figure.berths);
  assert.equal(new Set([...taken, ...deck.empty]).size, CREW_CAPACITY, "no berth is used twice");
  assert.equal(BERTH_X.length, CREW_CAPACITY);
});

test("each item in the hold gets its own crate on the shelves", () => {
  const hold = holdLayout({ ...createInitialCargo(), blackWine: 1, windBag: 2 });
  assert.equal(hold.crates.length, 4);
  assert.equal(hold.empty.length, CARGO_CAPACITY - 4);
  assert.equal(hold.crates.find((crate) => crate.itemId === "windBag").amount, 2);
  for (const slot of [...hold.crates, ...hold.empty]) {
    assert.ok(slot.x >= HOLD.x && slot.x + slot.width <= HOLD.x + HOLD.width + 0.01);
    assert.ok(slot.y >= HOLD.y && slot.y + slot.height <= HOLD.y + HOLD.height + 0.01);
  }
});

test("the last choice's changes are what get marked as new", () => {
  const before = { crew: createInitialCrew(), cargo: createInitialCargo() };
  const now = {
    crew: { ...before.crew, mentes: "aboard", elpenor: "dead" },
    cargo: { ...before.cargo, blackWine: 1, rations: 1 },
  };
  assert.deepEqual(fleetChange(before, now), { joined: ["mentes"], lost: ["elpenor"], gained: ["blackWine"], spent: ["rations"] });
  assert.deepEqual(fleetChange(null, now), { joined: [], lost: [], gained: [], spent: [] });
});

test("the ship panel is in the game, with a dock for phones and tablets", async () => {
  const component = await readFile(new URL("../components/OdysseyGame.tsx", import.meta.url), "utf8");
  assert.match(component, /<ShipPanel/);
  assert.match(component, /<ShipStrip/);
  assert.match(component, /setFleetBefore\(\{ crew: state\.crew, cargo: state\.cargo \}\)/);
  const panel = await readFile(new URL("../components/ship/ShipPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /aria-pressed/);
  assert.match(panel, /上一個抉擇/);
});
