import {
  applyFleetEffects,
  completeRecruitmentTransfer,
  CREW_LOSS_CATALOG,
  MORTAL_CREW_IDS,
  requiredCrewBerthsForRecruitment,
  type CrewId,
  type CrewLossCauseId,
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

export type VoyageStat = keyof VoyageStats;
export type StatExtreme = "minimum" | "maximum";

export const VOYAGE_STAT_MIN = 0;
export const VOYAGE_STAT_MAX = 10;
export const VOYAGE_STAT_BASELINE = 5;

const DIVINE_WRATH_CAUSE_ID = "divineWrath" as CrewLossCauseId;

// Keep the dedicated backlash cause available to the existing fleet and memorial
// pipeline without coupling all ordinary fleet losses to the stat system.
Object.assign(CREW_LOSS_CATALOG, {
  [DIVINE_WRATH_CAUSE_ID]: {
    kind: "death",
    label: "神怒抵達極限後，遭海神掀起的浪牆與雷火吞沒",
  },
});

export type StatBacklashEvent = {
  type: "stat-backlash";
  stat: VoyageStat;
  extreme: StatExtreme;
  reachedValue: typeof VOYAGE_STAT_MIN | typeof VOYAGE_STAT_MAX;
  resetValue: typeof VOYAGE_STAT_BASELINE;
  penaltyStat: VoyageStat;
  penaltyAmount: -2 | 2;
  flag: string;
};

export type PendingConsequence = {
  fromSceneId: string;
  nextSceneId: string;
  choiceLabel: string;
  result: string;
  fleetEvents: FleetEvent[];
  statChanges: VoyageStats;
  statBacklashes: StatBacklashEvent[];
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

const VOYAGE_STATS: VoyageStat[] = ["wit", "hearts", "wrath"];

const ROMANCE_SHIELD_PAIRS: readonly {
  flag: string;
  crew: readonly [CrewId, CrewId];
}[] = [
  { flag: "romanceDissentInk", crew: ["eurylocus", "eurybates"] },
  { flag: "romanceHealerProphet", crew: ["ianthe", "cassandra"] },
  { flag: "romanceForbiddenHarmony", crew: ["circe", "ligeia"] },
  { flag: "romanceTwoHelms", crew: ["perimedes", "nausithous"] },
  { flag: "romanceYoungShores", crew: ["nausicaa", "telemachus"] },
];

export function hasActiveRomanceShield(
  state: Pick<ChoiceFlowState, "flags" | "crew">,
  flags: Record<string, boolean> = state.flags,
) {
  return ROMANCE_SHIELD_PAIRS.some(
    (pair) =>
      flags[pair.flag] === true &&
      pair.crew.every((crewId) => state.crew[crewId] === "aboard"),
  );
}

const STAT_BACKLASH_PENALTIES: Record<
  VoyageStat,
  Record<StatExtreme, { stat: VoyageStat; amount: -2 | 2 }>
> = {
  wit: {
    minimum: { stat: "hearts", amount: -2 },
    maximum: { stat: "wrath", amount: 2 },
  },
  hearts: {
    minimum: { stat: "wit", amount: -2 },
    maximum: { stat: "wrath", amount: 2 },
  },
  wrath: {
    minimum: { stat: "wit", amount: -2 },
    maximum: { stat: "hearts", amount: -2 },
  },
};

export function statBacklashFlag(stat: VoyageStat) {
  return `stat-backlash:${stat}`;
}

export function isStatBacklashEvent(value: unknown): value is StatBacklashEvent {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const event = value as Record<string, unknown>;
  if (
    event.type !== "stat-backlash" ||
    (event.stat !== "wit" && event.stat !== "hearts" && event.stat !== "wrath") ||
    (event.extreme !== "minimum" && event.extreme !== "maximum")
  ) {
    return false;
  }
  const stat = event.stat as VoyageStat;
  const extreme = event.extreme as StatExtreme;
  const expectedPenalty = STAT_BACKLASH_PENALTIES[stat][extreme];
  const expectedReachedValue =
    extreme === "minimum" ? VOYAGE_STAT_MIN : VOYAGE_STAT_MAX;
  return (
    event.reachedValue === expectedReachedValue &&
    event.resetValue === VOYAGE_STAT_BASELINE &&
    event.penaltyStat === expectedPenalty.stat &&
    event.penaltyAmount === expectedPenalty.amount &&
    event.flag === statBacklashFlag(stat)
  );
}

function clampStat(value: number) {
  return Math.max(VOYAGE_STAT_MIN, Math.min(VOYAGE_STAT_MAX, value));
}

type BacklashFleetCrisis = {
  effects: FleetEffect[];
  narrative: string | null;
};

function buildBacklashFleetCrisis(
  current: ChoiceFlowState,
  nextStats: VoyageStats,
  statBacklashes: StatBacklashEvent[],
): BacklashFleetCrisis {
  const wrathReachedMaximum = statBacklashes.some(
    (event) => event.stat === "wrath" && event.extreme === "maximum",
  );
  if (!wrathReachedMaximum) return { effects: [], narrative: null };

  const mortalCandidates = MORTAL_CREW_IDS.filter(
    (crewId) => current.crew[crewId] === "aboard",
  );
  if (mortalCandidates.length === 0) {
    return {
      effects: [],
      narrative:
        "神怒越過極限。浪牆與雷火掃過空甲板，海沒有找到仍可奪走的凡人，只留下燒焦的纜繩。",
    };
  }

  // 低人心代表船員無法協同避難；即使人心本身在連鎖反噬中
  // 被重設，危機仍記得反噬前已經存在的崩潰。
  const cohesionCollapsed =
    current.stats.hearts <= 2 || nextStats.hearts <= 2;
  let casualtyCount = cohesionCollapsed ? 2 : 1;

  // 已完成海神贖罪，或已把特殊能力納入公開規則，都能替船隊擋下一層災難。
  const mitigations = [
    Boolean(current.flags.poseidonAppeased),
    Boolean(current.flags.giantGuard) && current.crew.polyphemus === "aboard",
    Boolean(current.flags.eidotheaTrust) && current.crew.eidothea === "aboard",
  ].filter(Boolean).length;

  casualtyCount = Math.max(0, casualtyCount - mitigations);
  casualtyCount = Math.min(casualtyCount, mortalCandidates.length);

  if (casualtyCount === 0) {
    return {
      effects: [],
      narrative:
        "神怒越過極限，浪牆與雷火同時壓向船隊；但你先前完成的贖罪與船上規則逐層接住災難，這一次沒有人被海奪走。",
    };
  }

  return {
    effects: [
      {
        type: "casualties",
        count: casualtyCount,
        candidates: mortalCandidates,
        causeId: DIVINE_WRATH_CAUSE_ID,
      },
    ],
    narrative:
      casualtyCount === 1
        ? "神怒越過極限。海神掀起沒有風向的浪牆，一道雷火擊斷索具；當甲板重新浮出水面，一個名字已經沒有回答。"
        : "神怒越過極限，而崩潰的人心讓避難口令彼此衝突。浪牆與雷火從兩側合攏，兩個名字被同一聲巨響從航海簿上撕走。",
  };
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
  const romanceShieldActive = hasActiveRomanceShield(current, nextFlags);
  let romanceShieldedExtreme: StatExtreme | null = null;
  const statBacklashes: StatBacklashEvent[] = [];
  const handledBacklashes = new Set<VoyageStat>();
  while (true) {
    const reachedExtremes: Array<{
      stat: VoyageStat;
      reachedValue: StatBacklashEvent["reachedValue"];
      extreme: StatExtreme;
    }> = [];
    VOYAGE_STATS.forEach((stat) => {
      if (handledBacklashes.has(stat)) return;
      const currentValue = nextStats[stat];
      if (
        stat === "hearts" &&
        romanceShieldActive &&
        (currentValue === VOYAGE_STAT_MIN || currentValue === VOYAGE_STAT_MAX)
      ) {
        romanceShieldedExtreme =
          currentValue === VOYAGE_STAT_MIN ? "minimum" : "maximum";
        handledBacklashes.add("hearts");
        return;
      }
      if (currentValue !== VOYAGE_STAT_MIN && currentValue !== VOYAGE_STAT_MAX) {
        return;
      }
      const reachedValue =
        currentValue === VOYAGE_STAT_MIN ? VOYAGE_STAT_MIN : VOYAGE_STAT_MAX;
      const extreme: StatExtreme =
        reachedValue === VOYAGE_STAT_MIN ? "minimum" : "maximum";
      reachedExtremes.push({ stat, reachedValue, extreme });
    });
    if (reachedExtremes.length === 0) break;

    reachedExtremes.forEach(({ stat, reachedValue, extreme }) => {
      handledBacklashes.add(stat);
      const penalty = STAT_BACKLASH_PENALTIES[stat][extreme];
      const flag = statBacklashFlag(stat);
      nextStats[stat] = VOYAGE_STAT_BASELINE;
      nextFlags[flag] = true;
      statBacklashes.push({
        type: "stat-backlash",
        stat,
        extreme,
        reachedValue,
        resetValue: VOYAGE_STAT_BASELINE,
        penaltyStat: penalty.stat,
        penaltyAmount: penalty.amount,
        flag,
      });
    });
    reachedExtremes.forEach(({ stat, extreme }) => {
      const penalty = STAT_BACKLASH_PENALTIES[stat][extreme];
      nextStats[penalty.stat] = clampStat(
        nextStats[penalty.stat] + penalty.amount,
      );
    });
  }

  if (romanceShieldedExtreme) {
    nextFlags.romanceShieldTriggered = true;
  }
  const romanceShieldNarrative = romanceShieldedExtreme
    ? romanceShieldedExtreme === "maximum"
      ? "人心抵達 10，盲從本應反噬；但船上仍在熱戀的兩個人先彼此說出真話。人心保留在極值，這次不重設，也不牽連神怒。"
      : "人心跌至 0，眾叛本應反噬；但船上仍在熱戀的兩個人沒有鬆手。人心保留在極值，這次不重設，也不削弱智謀。"
    : null;

  const backlashCrisis = buildBacklashFleetCrisis(
    current,
    nextStats,
    statBacklashes,
  );
  const fleet = applyFleetEffects(
    current,
    [...(resolved.effects ?? []), ...backlashCrisis.effects],
    {
      scene: sceneTitle,
    },
  );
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
      result: [
        resolved.result,
        romanceShieldNarrative,
        backlashCrisis.narrative,
      ]
        .filter((entry): entry is string => Boolean(entry))
        .join("\n\n"),
      fleetEvents: fleet.events,
      statBacklashes,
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
