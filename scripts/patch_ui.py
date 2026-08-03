from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def replace_once(path: str, old: str, new: str) -> None:
    file_path = ROOT / path
    text = file_path.read_text(encoding="utf-8")
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one match, found {count}: {old[:80]!r}")
    file_path.write_text(text.replace(old, new, 1), encoding="utf-8")


def append_once(path: str, marker: str, content: str) -> None:
    file_path = ROOT / path
    text = file_path.read_text(encoding="utf-8")
    if marker in text:
        return
    file_path.write_text(text + content, encoding="utf-8")


replace_once(
    "components/OdysseyGame.tsx",
    '''  const rootStyle = {\n    "--progress": progress + "%",\n  } as CSSProperties;\n\n  return (''',
    '''  const rootStyle = {\n    "--progress": progress + "%",\n  } as CSSProperties;\n  const revealsStatDeltas = hasItem(state, "moiraDial");\n\n  function renderChoiceDelta(choice: StandardChoice) {\n    if (!revealsStatDeltas) return null;\n    const delta = resolveOutcome(choice, state).delta ?? {};\n    const entries = (Object.keys(STAT_META) as StatKey[])\n      .map((stat) => ({ stat, amount: delta[stat] ?? 0 }))\n      .filter(({ amount }) => amount !== 0);\n    return (\n      <span className="choice-delta-preview" aria-label="三衡盤預示的直接數值變化">\n        <em>三衡盤</em>\n        {entries.length === 0 ? (\n          <i data-direction="flat">三值不變</i>\n        ) : (\n          entries.map(({ stat, amount }) => (\n            <i data-direction={amount > 0 ? "up" : "down"} key={stat}>\n              {STAT_META[stat].short}{amount > 0 ? "+" : ""}{amount}\n            </i>\n          ))\n        )}\n      </span>\n    );\n  }\n\n  return (''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''                                  <small>{locked ? side.requirement : side.detail}</small>\n                                </span>''',
    '''                                  <small>{locked ? side.requirement : side.detail}</small>\n                                  {!locked && renderChoiceDelta(side)}\n                                </span>''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''                                  <small>{locked ? option.requirement : option.detail}</small>\n                                </span>''',
    '''                                  <small>{locked ? option.requirement : option.detail}</small>\n                                  {!locked && renderChoiceDelta(option)}\n                                </span>''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''                        <small>{locked ? choice.requirement : choice.detail}</small>\n                      </span>''',
    '''                        <small>{locked ? choice.requirement : choice.detail}</small>\n                        {!locked && renderChoiceDelta(choice)}\n                      </span>''',
)

append_once(
    "app/globals.css",
    "/* MOIRA_DIAL_DELTA_PREVIEW */",
    '''\n\n/* MOIRA_DIAL_DELTA_PREVIEW */\n.choice-delta-preview {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 5px;\n  margin-top: 8px;\n}\n\n.choice-delta-preview em,\n.choice-delta-preview i {\n  display: inline-flex;\n  align-items: center;\n  min-height: 19px;\n  padding: 2px 6px;\n  border: 1px solid rgba(225, 182, 117, 0.24);\n  font-size: 0.52rem;\n  font-style: normal;\n  font-weight: 800;\n  letter-spacing: 0.08em;\n}\n\n.choice-delta-preview em {\n  color: #e1b675;\n  background: rgba(191, 140, 84, 0.1);\n}\n\n.choice-delta-preview i[data-direction="up"] {\n  color: #9ed6b2;\n  border-color: rgba(110, 190, 143, 0.3);\n  background: rgba(67, 134, 94, 0.12);\n}\n\n.choice-delta-preview i[data-direction="down"] {\n  color: #ef9b86;\n  border-color: rgba(213, 103, 82, 0.32);\n  background: rgba(151, 64, 51, 0.13);\n}\n\n.choice-delta-preview i[data-direction="flat"] {\n  color: rgba(238, 232, 219, 0.6);\n}\n''',
)

replace_once(
    "components/StatHud.tsx",
    '''type RiskLevel = "stable" | "warning" | "critical";''',
    '''type RiskLevel = "stable" | "warning" | "critical" | "protected";''',
)
replace_once(
    "components/StatHud.tsx",
    '''  triggered: StatKey[];\n};''',
    '''  triggered: StatKey[];\n  heartsProtected: boolean;\n};''',
)
replace_once(
    "components/StatHud.tsx",
    '''const STAT_ORDER: StatKey[] = ["wit", "hearts", "wrath"];''',
    '''const STAT_ORDER: StatKey[] = ["wit", "hearts", "wrath"];\n\nconst ROMANCE_SHIELD_PAIRS = [\n  { flag: "romanceDissentInk", crew: ["eurylocus", "eurybates"] },\n  { flag: "romanceHealerProphet", crew: ["ianthe", "cassandra"] },\n  { flag: "romanceForbiddenHarmony", crew: ["circe", "ligeia"] },\n  { flag: "romanceTwoHelms", crew: ["perimedes", "nausithous"] },\n  { flag: "romanceYoungShores", crew: ["nausicaa", "telemachus"] },\n] as const;''',
)
replace_once(
    "components/StatHud.tsx",
    '''        pendingConsequence?: {\n          statBacklashes?: Array<{ stat?: unknown }>;\n        } | null;\n      };''',
    '''        pendingConsequence?: {\n          statBacklashes?: Array<{ stat?: unknown }>;\n        } | null;\n        flags?: Record<string, unknown>;\n        crew?: Record<string, unknown>;\n      };''',
)
replace_once(
    "components/StatHud.tsx",
    '''      return {\n        started: parsed.started === true,\n        stats: {''',
    '''      const flags = parsed.flags ?? {};\n      const crew = parsed.crew ?? {};\n      const heartsProtected = ROMANCE_SHIELD_PAIRS.some(\n        (pair) =>\n          flags[pair.flag] === true &&\n          pair.crew.every((crewId) => crew[crewId] === "aboard"),\n      );\n\n      return {\n        started: parsed.started === true,\n        stats: {''',
)
replace_once(
    "components/StatHud.tsx",
    '''        triggered: [...new Set(triggered)],\n      };''',
    '''        triggered: [...new Set(triggered)],\n        heartsProtected,\n      };''',
)
replace_once(
    "components/StatHud.tsx",
    '''function getRiskLevel(\n  value: number,\n  wasTriggered: boolean,\n): RiskLevel {\n  if (wasTriggered || value === 0 || value === 10) return "critical";''',
    '''function getRiskLevel(\n  value: number,\n  wasTriggered: boolean,\n  protectedExtreme = false,\n): RiskLevel {\n  if (protectedExtreme && (value === 0 || value === 10)) return "protected";\n  if (wasTriggered || value === 0 || value === 10) return "critical";''',
)
replace_once(
    "components/StatHud.tsx",
    '''  const meta = STAT_META[key];\n  const eventName = value <= 2 ? meta.lowEvent : meta.highEvent;\n\n  if (level === "critical") {''',
    '''  const meta = STAT_META[key];\n  const eventName = value <= 2 ? meta.lowEvent : meta.highEvent;\n\n  if (level === "protected") {\n    return {\n      state: "熱戀守護",\n      detail: "人心極值不觸發反噬",\n    };\n  }\n\n  if (level === "critical") {''',
)
replace_once(
    "components/StatHud.tsx",
    '''        ? `${next.started}:${next.stats.wit}:${next.stats.hearts}:${next.stats.wrath}:${next.triggered.join(",")}`''',
    '''        ? `${next.started}:${next.stats.wit}:${next.stats.hearts}:${next.stats.wrath}:${next.triggered.join(",")}:${next.heartsProtected}`''',
)
replace_once(
    "components/StatHud.tsx",
    '''        const level = getRiskLevel(value, snapshot.triggered.includes(key));''',
    '''        const level = getRiskLevel(\n          value,\n          snapshot.triggered.includes(key),\n          key === "hearts" && snapshot.heartsProtected,\n        );''',
)

replace_once(
    "components/StatHud.module.css",
    '''.warning {\n  border-color: rgba(225, 154, 91, 0.66);''',
    '''.protected {\n  --stat-accent: #e3a4be;\n  --stat-glow: rgba(217, 119, 160, 0.32);\n  border-color: rgba(231, 151, 187, 0.72);\n  box-shadow:\n    0 12px 32px rgba(0, 0, 0, 0.36),\n    0 0 20px rgba(211, 105, 153, 0.2),\n    inset 0 1px 0 rgba(255, 255, 255, 0.05);\n}\n\n.protected .state,\n.protected .detail {\n  color: #efb6cf;\n}\n\n.protected .state i,\n.protected .meter > i {\n  background: #e58bb3;\n  box-shadow: 0 0 13px rgba(229, 105, 163, 0.72);\n}\n\n.warning {\n  border-color: rgba(225, 154, 91, 0.66);''',
)

print("Patched oracle previews and protected heart HUD.")
