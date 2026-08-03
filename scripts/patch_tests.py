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
    "tests/rendered-html.test.mjs",
    "assert.equal(sceneKeys.size, 64);",
    "assert.equal(sceneKeys.size, 68);",
)
replace_once(
    "tests/rendered-html.test.mjs",
    '''    ["e1", "e2", "e3", "e4", "e5"],''',
    '''    ["e1", "e2", "e3", "e4", "e5", "e6", "e7"],''',
)
replace_once(
    "tests/rendered-html.test.mjs",
    '''    ["ro01"],''',
    '''    ["ro01", "ro02"],''',
)
replace_once(
    "tests/rendered-html.test.mjs",
    '''test("assigns unique, readable event art metadata to all 64 scenes", async () => {''',
    '''test("assigns unique, readable event art metadata to all 68 scenes", async () => {''',
)
replace_once(
    "tests/rendered-html.test.mjs",
    "assert.equal(artByScene.size, 64);",
    "assert.equal(artByScene.size, 68);",
)

append_once(
    "tests/choice-flow.test.mjs",
    "protects a heart extreme while an established romance remains aboard",
    '''\n\ntest("protects a heart extreme while an established romance remains aboard", () => {\n  const crew = createInitialCrew();\n  const initial = createVoyageState({\n    stats: { wit: 5, hearts: 9, wrath: 5 },\n    flags: { romanceDissentInk: true },\n    crew,\n  });\n  const revealed = applyResolvedChoice(\n    initial,\n    {\n      nextSceneId: "s02",\n      choiceLabel: "讓相愛者彼此說出真話",\n      result: "人心抵達極值。",\n      delta: { hearts: 1 },\n    },\n    "四盞燈",\n  );\n\n  assert.equal(revealed.stats.hearts, 10);\n  assert.equal(revealed.stats.wrath, 5);\n  assert.equal(revealed.flags.romanceShieldTriggered, true);\n  assert.equal(\n    revealed.pendingConsequence.statBacklashes.some((event) => event.stat === "hearts"),\n    false,\n  );\n  assert.match(revealed.pendingConsequence.result, /熱戀/);\n});\n\ntest("heart backlash returns when the romance partner is no longer aboard", () => {\n  const crew = createInitialCrew();\n  crew.eurybates = "departed";\n  const initial = createVoyageState({\n    stats: { wit: 5, hearts: 9, wrath: 5 },\n    flags: { romanceDissentInk: true },\n    crew,\n  });\n  const revealed = applyResolvedChoice(\n    initial,\n    {\n      nextSceneId: "s02",\n      choiceLabel: "失去守護後推向極值",\n      result: "人心反噬。",\n      delta: { hearts: 1 },\n    },\n    "空杯",\n  );\n\n  assert.equal(revealed.stats.hearts, 5);\n  assert.equal(revealed.stats.wrath, 7);\n  assert.equal(\n    revealed.pendingConsequence.statBacklashes.some((event) => event.stat === "hearts"),\n    true,\n  );\n});\n''',
)

append_once(
    "tests/rendered-html.test.mjs",
    "摩伊賴三衡盤",
    '''\n\ntest("includes the oracle item, lovers charter, and two hidden endings", async () => {\n  const source = await readFile(new URL("../components/OdysseyGame.tsx", import.meta.url), "utf8");\n  const fleetSource = await readFile(new URL("../components/fleet-engine.ts", import.meta.url), "utf8");\n  assert.match(fleetSource, /摩伊賴三衡盤/);\n  assert.match(source, /四盞不肯熄滅的燈/);\n  assert.match(source, /凡人的星圖/);\n  assert.match(source, /第十三艘船/);\n  assert.match(source, /choice-delta-preview/);\n});\n''',
)

print("Patched regression tests.")
