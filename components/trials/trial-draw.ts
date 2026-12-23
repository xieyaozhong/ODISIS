// Draws a trial as it stands. The rules live in trial-core.ts, the scenery and
// puppets in the four draw-*.ts files.

import type { Ctx } from "../paper-draw.ts";
import { drawBow } from "./draw-bow.ts";
import { drawCyclops } from "./draw-cyclops.ts";
import { drawGate } from "./draw-gate.ts";
import { drawStrait } from "./draw-strait.ts";
import type { Stage } from "./stage-kit.ts";
import type { TrialGame } from "./trial-core.ts";

export function drawTrial(ctx: Ctx, game: TrialGame, stage: Stage, pointer: { x: number; y: number } | null) {
  switch (game.id) {
    case "bow":
      drawBow(ctx, game, stage);
      break;
    case "cyclops":
      drawCyclops(ctx, game, stage);
      break;
    case "strait":
      drawStrait(ctx, game, stage);
      break;
    case "gate":
      drawGate(ctx, game, stage, pointer);
      break;
  }
}
