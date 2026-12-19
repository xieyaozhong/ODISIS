// Where everyone and everything sits on the black ship. Pure data: the same
// layout drives the canvas drawing, the tap targets over it and the tests.

import {
  CARGO_CAPACITY,
  CARGO_CATALOG,
  CREW_BERTH_COSTS,
  CREW_CAPACITY,
  CREW_CATALOG,
  type CargoHold,
  type CrewId,
  type CrewRoster,
  type ItemId,
} from "../fleet-engine.ts";
import type { FigureStyle, Pose } from "../theatre/silhouettes.ts";

/** The ship is drawn on a 640 × 420 stage, prow to the right. */
export const SHIP_WIDTH = 640;
export const SHIP_HEIGHT = 420;
export const DECK_Y = 202;
export const WATER_Y = 268;
export const MAST_X = 330;

/** Berth centres along the deck, stern (left) to bow (right). */
export const BERTH_X = Array.from({ length: CREW_CAPACITY }, (_, index) => 116 + index * 48);
export const CAPTAIN_X = 572;

/** The hold window cut into the hull, two shelves of four. */
export const HOLD = { x: 132, y: 222, width: 376, height: 96, columns: 4, rows: 2 };

const STYLE: Record<CrewId, FigureStyle> = {
  eurylocus: "warrior",
  polites: "sailor",
  perimedes: "sailor",
  elpenor: "sailor",
  eurybates: "sailor",
  antiphus: "warrior",
  ianthe: "woman",
  polyphemus: "giant",
  circe: "woman",
  ligeia: "woman",
  nausithous: "sailor",
  cassandra: "woman",
  eidothea: "woman",
  mentes: "elder",
  neoptolemus: "warrior",
  nausicaa: "woman",
  telemachus: "sailor",
};

/** A little of each person's work shows in how they stand. */
const POSE: Partial<Record<CrewId, Pose>> = {
  perimedes: "row",
  polites: "point",
  elpenor: "pull",
  nausithous: "point",
  mentes: "stand",
  cassandra: "pointUp",
};

export type DeckFigure = {
  id: CrewId | "captain";
  x: number;
  ground: number;
  height: number;
  style: FigureStyle;
  pose: Pose;
  dir: 1 | -1;
  accent: string;
  /** Berth indexes this person fills (the Cyclops needs three). */
  berths: number[];
};

export type DeckLayout = {
  figures: DeckFigure[];
  /** Berth indexes still free. */
  empty: number[];
  used: number;
};

export function deckLayout(crew: CrewRoster): DeckLayout {
  const figures: DeckFigure[] = [
    {
      id: "captain",
      x: CAPTAIN_X,
      ground: DECK_Y - 8,
      height: 80,
      style: "warrior",
      pose: "stand",
      dir: 1,
      accent: "#E8BF7A",
      berths: [],
    },
  ];
  let next = 0;
  for (const crewId of Object.keys(CREW_CATALOG) as CrewId[]) {
    if (crew[crewId] !== "aboard") continue;
    const cost = CREW_BERTH_COSTS[crewId];
    const berths = Array.from({ length: cost }, (_, index) => next + index).filter((index) => index < CREW_CAPACITY);
    if (berths.length === 0) break;
    next += cost;
    const x = berths.reduce((sum, index) => sum + BERTH_X[index], 0) / berths.length;
    const style = STYLE[crewId];
    figures.push({
      id: crewId,
      x,
      ground: DECK_Y,
      height: style === "giant" ? 96 : 70,
      style,
      pose: POSE[crewId] ?? "stand",
      // everyone faces the bow except those working the stern
      dir: crewId === "perimedes" ? -1 : 1,
      accent: CREW_CATALOG[crewId].accent,
      berths,
    });
  }
  const used = Math.min(next, CREW_CAPACITY);
  const empty = Array.from({ length: CREW_CAPACITY - used }, (_, index) => used + index);
  return { figures, empty, used };
}

export type ItemShape = "sack" | "jar" | "chest" | "roll" | "crate" | "relic";

const SHAPE: Record<ItemId, ItemShape> = {
  rations: "sack",
  trojanEmber: "relic",
  blackWine: "jar",
  lotusSalt: "jar",
  windBag: "sack",
  hermesCoin: "chest",
  molyRoot: "sack",
  underworldChart: "roll",
  sirenScore: "roll",
  goldenNet: "crate",
  namesMast: "relic",
  phaeacianSeal: "chest",
  oliveRing: "chest",
  atreusSeal: "chest",
  cassandraThread: "relic",
  sealSkin: "sack",
  tideShell: "relic",
  moiraDial: "relic",
  winnowingOar: "relic",
};

export type HoldSlot = { x: number; y: number; width: number; height: number };
export type HoldCrate = HoldSlot & { itemId: ItemId; amount: number; shape: ItemShape };

export function holdSlots(): HoldSlot[] {
  const width = HOLD.width / HOLD.columns;
  const height = HOLD.height / HOLD.rows;
  return Array.from({ length: CARGO_CAPACITY }, (_, index) => ({
    x: HOLD.x + (index % HOLD.columns) * width,
    y: HOLD.y + Math.floor(index / HOLD.columns) * height,
    width,
    height,
  }));
}

export function holdLayout(cargo: CargoHold): { crates: HoldCrate[]; empty: HoldSlot[] } {
  const slots = holdSlots();
  const items = (Object.keys(CARGO_CATALOG) as ItemId[]).filter((itemId) => (cargo[itemId] ?? 0) > 0);
  const crates = items.slice(0, slots.length).map((itemId, index) => ({
    ...slots[index],
    itemId,
    amount: cargo[itemId] ?? 0,
    shape: SHAPE[itemId],
  }));
  return { crates, empty: slots.slice(crates.length) };
}

/** What the last choice changed aboard. */
export type FleetChange = {
  joined: CrewId[];
  lost: CrewId[];
  gained: ItemId[];
  spent: ItemId[];
};

export function fleetChange(
  before: { crew: CrewRoster; cargo: CargoHold } | null,
  now: { crew: CrewRoster; cargo: CargoHold },
): FleetChange {
  const change: FleetChange = { joined: [], lost: [], gained: [], spent: [] };
  if (!before) return change;
  for (const crewId of Object.keys(CREW_CATALOG) as CrewId[]) {
    const was = before.crew[crewId] === "aboard";
    const is = now.crew[crewId] === "aboard";
    if (!was && is) change.joined.push(crewId);
    if (was && !is) change.lost.push(crewId);
  }
  for (const itemId of Object.keys(CARGO_CATALOG) as ItemId[]) {
    const was = before.cargo[itemId] ?? 0;
    const is = now.cargo[itemId] ?? 0;
    if (is > was) change.gained.push(itemId);
    if (is < was) change.spent.push(itemId);
  }
  return change;
}
