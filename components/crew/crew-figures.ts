// How each of the crew looks as a small standing figure: on the ship's deck,
// and when they walk into a cutscene.

import type { CrewId } from "../fleet-engine.ts";
import type { FigureStyle, Pose } from "../theatre/silhouettes.ts";

export const CREW_STYLE: Record<CrewId, FigureStyle> = {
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
export const CREW_POSE: Partial<Record<CrewId, Pose>> = {
  perimedes: "row",
  polites: "point",
  elpenor: "pull",
  nausithous: "point",
  mentes: "stand",
  cassandra: "pointUp",
};
