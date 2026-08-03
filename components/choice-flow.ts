import {
  applyFleetEffects,
  type CrewId,
  type CrewLossLedger,
  type CrewRoster,
  type CargoHold,
  type FleetEffect,
  type FleetEvent,
} from "./fleet-engine.ts";

export type VoyageStats = {
  wit: number;
  hearts: number;
  wrath: number;
};

export type PendingConsequence = {
  fromSceneId: string;
  nextSceneId: string;
  choiceLabel: string;
  result: string;
  fleetEvents: FleetEvent[];
  statChanges: VoyageStats;
  triggeredBy?: CrewId;
};

export type ChoiceFlowState = {
  sceneId: string;
  stats: VoyageStats;
  flags: Record<string, boolean>;
  crew: CrewRoster;
  cargo: CargoHold;
  crewLosses: CrewLossLedger;
  history: Array<{ scene: string; choice: string }>;
  pendingConsequence: PendingConsequence | null;
  choicesMade: number;
};

export type ResolvedVoyageChoice = {
  nextSceneId: string;
  choiceLabel: string;
  result: string;
  delta?: Partial<VoyageStats>;
  flags?: string[];
  effects?: FleetEffect[];
  triggeredBy?: CrewId;
};

function clampStat(value: number) {
  return Math.max(0, Math.min(6, value));
}

export function applyResolvedChoice<TState extends ChoiceFlowState>(
  current: TState,
  resolved: ResolvedVoyageChoice,
  sceneTitle: string,
): TState {
  if (current.pendingConsequence) return current;

  const delta = resolved.delta ?? {};
  const nextStats = {
    wit: clampStat(current.stats.wit + (delta.wit ?? 0)),
    hearts: clampStat(current.stats.hearts + (delta.hearts ?? 0)),
    wrath: clampStat(current.stats.wrath + (delta.wrath ?? 0)),
  };
  const nextFlags = { ...current.flags };
  resolved.flags?.forEach((flag) => {
    nextFlags[flag] = true;
  });
  const fleet = applyFleetEffects(current, resolved.effects, {
    scene: sceneTitle,
  });

  return {
    ...current,
    stats: nextStats,
    flags: nextFlags,
    crew: fleet.crew,
    cargo: fleet.cargo,
    crewLosses: fleet.crewLosses,
    history: [
      ...current.history,
      { scene: sceneTitle, choice: resolved.choiceLabel },
    ],
    pendingConsequence: {
      fromSceneId: current.sceneId,
      nextSceneId: resolved.nextSceneId,
      choiceLabel: resolved.choiceLabel,
      result: resolved.result,
      fleetEvents: fleet.events,
      statChanges: {
        wit: nextStats.wit - current.stats.wit,
        hearts: nextStats.hearts - current.stats.hearts,
        wrath: nextStats.wrath - current.stats.wrath,
      },
      ...(resolved.triggeredBy
        ? { triggeredBy: resolved.triggeredBy }
        : {}),
    },
    choicesMade: current.choicesMade + 1,
  };
}

export function continueFromConsequence<TState extends ChoiceFlowState>(
  current: TState,
): TState {
  if (!current.pendingConsequence) return current;
  return {
    ...current,
    sceneId: current.pendingConsequence.nextSceneId,
    pendingConsequence: null,
  };
}
