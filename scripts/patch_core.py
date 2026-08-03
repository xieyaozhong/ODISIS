from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def replace_once(path: str, old: str, new: str) -> None:
    file_path = ROOT / path
    text = file_path.read_text(encoding="utf-8")
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one match, found {count}: {old[:80]!r}")
    file_path.write_text(text.replace(old, new, 1), encoding="utf-8")


replace_once(
    "components/fleet-engine.ts",
    '''  winnowingOar: {\n    name: "麥芒海槳",''',
    '''  moiraDial: {\n    name: "摩伊賴三衡盤",\n    kind: "神諭儀",\n    description: "卡珊德拉的紅線穿過雅典娜刻下的三道刻度。持有時，選項會顯示智謀、人心與神怒的直接增減。",\n    sigil: "衡",\n  },\n  winnowingOar: {\n    name: "麥芒海槳",''',
)

replace_once(
    "components/choice-flow.ts",
    '''const VOYAGE_STATS: VoyageStat[] = ["wit", "hearts", "wrath"];\n\nconst STAT_BACKLASH_PENALTIES:''',
    '''const VOYAGE_STATS: VoyageStat[] = ["wit", "hearts", "wrath"];\n\nconst ROMANCE_SHIELD_PAIRS: readonly {\n  flag: string;\n  crew: readonly [CrewId, CrewId];\n}[] = [\n  { flag: "romanceDissentInk", crew: ["eurylocus", "eurybates"] },\n  { flag: "romanceHealerProphet", crew: ["ianthe", "cassandra"] },\n  { flag: "romanceForbiddenHarmony", crew: ["circe", "ligeia"] },\n  { flag: "romanceTwoHelms", crew: ["perimedes", "nausithous"] },\n  { flag: "romanceYoungShores", crew: ["nausicaa", "telemachus"] },\n];\n\nexport function hasActiveRomanceShield(\n  state: Pick<ChoiceFlowState, "flags" | "crew">,\n  flags: Record<string, boolean> = state.flags,\n) {\n  return ROMANCE_SHIELD_PAIRS.some(\n    (pair) =>\n      flags[pair.flag] === true &&\n      pair.crew.every((crewId) => state.crew[crewId] === "aboard"),\n  );\n}\n\nconst STAT_BACKLASH_PENALTIES:''',
)

replace_once(
    "components/choice-flow.ts",
    '''  resolved.flags?.forEach((flag) => {\n    nextFlags[flag] = true;\n  });\n  const statBacklashes: StatBacklashEvent[] = [];\n  const handledBacklashes = new Set<VoyageStat>();''',
    '''  resolved.flags?.forEach((flag) => {\n    nextFlags[flag] = true;\n  });\n  const romanceShieldActive = hasActiveRomanceShield(current, nextFlags);\n  let romanceShieldedExtreme: StatExtreme | null = null;\n  const statBacklashes: StatBacklashEvent[] = [];\n  const handledBacklashes = new Set<VoyageStat>();''',
)

replace_once(
    "components/choice-flow.ts",
    '''    VOYAGE_STATS.forEach((stat) => {\n      if (handledBacklashes.has(stat)) return;\n      const currentValue = nextStats[stat];\n      if (currentValue !== VOYAGE_STAT_MIN && currentValue !== VOYAGE_STAT_MAX) {''',
    '''    VOYAGE_STATS.forEach((stat) => {\n      if (handledBacklashes.has(stat)) return;\n      const currentValue = nextStats[stat];\n      if (\n        stat === "hearts" &&\n        romanceShieldActive &&\n        (currentValue === VOYAGE_STAT_MIN || currentValue === VOYAGE_STAT_MAX)\n      ) {\n        romanceShieldedExtreme =\n          currentValue === VOYAGE_STAT_MIN ? "minimum" : "maximum";\n        handledBacklashes.add("hearts");\n        return;\n      }\n      if (currentValue !== VOYAGE_STAT_MIN && currentValue !== VOYAGE_STAT_MAX) {''',
)

replace_once(
    "components/choice-flow.ts",
    '''  const backlashCrisis = buildBacklashFleetCrisis(\n    current,\n    nextStats,\n    statBacklashes,\n  );''',
    '''  if (romanceShieldedExtreme) {\n    nextFlags.romanceShieldTriggered = true;\n  }\n  const romanceShieldNarrative = romanceShieldedExtreme\n    ? romanceShieldedExtreme === "maximum"\n      ? "人心抵達 10，盲從本應反噬；但船上仍在熱戀的兩個人先彼此說出真話。人心保留在極值，這次不重設，也不牽連神怒。"\n      : "人心跌至 0，眾叛本應反噬；但船上仍在熱戀的兩個人沒有鬆手。人心保留在極值，這次不重設，也不削弱智謀。"\n    : null;\n\n  const backlashCrisis = buildBacklashFleetCrisis(\n    current,\n    nextStats,\n    statBacklashes,\n  );''',
)

replace_once(
    "components/choice-flow.ts",
    '''      result: backlashCrisis.narrative\n        ? `${resolved.result}\\n\\n${backlashCrisis.narrative}`\n        : resolved.result,''',
    '''      result: [\n        resolved.result,\n        romanceShieldNarrative,\n        backlashCrisis.narrative,\n      ]\n        .filter((entry): entry is string => Boolean(entry))\n        .join("\\n\\n"),''',
)

print("Patched cargo and romance shield engine.")
