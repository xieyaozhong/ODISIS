import {
  applyFleetEffects,
  completeRecruitmentTransfer,
  requiredCrewBerthsForRecruitment,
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

export type PendingRecruitment = {
  fromSceneId: string;
  nextSceneId: string;
  crewId: CrewId;
  requiredBerths: number;
  phase: "selection" | "resolved";
  events: FleetEvent[];
  dismissedCrewIds: CrewId[];
  chainCrewIds: CrewId[];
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
  pendingRecruitment: PendingRecruitment | null;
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
  if (current.pendingConsequence || current.pendingRecruitment) return current;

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
  const waitingRecruit = fleet.events.find(
    (event) => event.type === "crew-waiting" && event.crewId,
  );
  const pendingRecruitment = waitingRecruit?.crewId
    ? {
        fromSceneId: current.sceneId,
        nextSceneId: resolved.nextSceneId,
        crewId: waitingRecruit.crewId,
        requiredBerths: requiredCrewBerthsForRecruitment(
          fleet,
          waitingRecruit.crewId,
        ),
        phase: "selection" as const,
        events: [],
        dismissedCrewIds: [],
        chainCrewIds: [],
      }
    : null;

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
    pendingRecruitment,
    choicesMade: current.choicesMade + 1,
  };
}

export function continueFromConsequence<TState extends ChoiceFlowState>(
  current: TState,
): TState {
  if (!current.pendingConsequence) return current;
  if (current.pendingRecruitment) {
    return {
      ...current,
      pendingConsequence: null,
    };
  }
  return {
    ...current,
    sceneId: current.pendingConsequence.nextSceneId,
    pendingConsequence: null,
  };
}

export function resolvePendingRecruitment<TState extends ChoiceFlowState>(
  current: TState,
  selectedCrewIds: CrewId[],
  sceneTitle: string,
): TState {
  const pending = current.pendingRecruitment;
  if (!pending || pending.phase !== "selection") return current;

  const transfer = completeRecruitmentTransfer(
    current,
    pending.crewId,
    selectedCrewIds,
    { scene: sceneTitle },
  );
  if (!transfer.completed) return current;

  return {
    ...current,
    crew: transfer.crew,
    cargo: transfer.cargo,
    crewLosses: transfer.crewLosses,
    pendingRecruitment: {
      ...pending,
      phase: "resolved",
      events: transfer.events,
      dismissedCrewIds: transfer.dismissedCrewIds,
      chainCrewIds: transfer.chainCrewIds,
    },
  };
}

export function continueFromRecruitment<TState extends ChoiceFlowState>(
  current: TState,
): TState {
  if (current.pendingRecruitment?.phase !== "resolved") return current;
  return {
    ...current,
    sceneId: current.pendingRecruitment.nextSceneId,
    pendingRecruitment: null,
  };
}
