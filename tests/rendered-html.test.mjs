import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const EVENT_ART_FILES = [
  "departure",
  "agamemnon",
  "islands",
  "monsters",
  "witch-underworld",
  "sirens-storm",
  "homecoming",
  "endings",
  "crew-rivalry",
  "giant-hunger",
  "proteus-egypt",
  "pylos-oar",
];

test("exports a complete Odyssey game shell", async () => {
  const [html, component, landing, shipPanel, layout, packageJson, styles, fleetEngine, socialCard] = await Promise.all([
    readFile(new URL("dist/client/index.html", root), "utf8"),
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("components/Landing.tsx", root), "utf8"),
    readFile(new URL("components/ship/ShipPanel.tsx", root), "utf8"),
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("package.json", root), "utf8"),
    readFile(new URL("app/globals.css", root), "utf8"),
    readFile(new URL("components/fleet-engine.ts", root), "utf8"),
    stat(new URL("public/og-v7.jpg", root)),
  ]);

  assert.match(html, /<html lang="zh-Hant"/i);
  assert.match(html, /Odysseus/);
  assert.doesNotMatch(html, />ODISIS</);
  assert.match(html, /戰爭結束了/);
  assert.match(landing, /取材自荷馬史詩《奧德賽》/);
  assert.match(component, /取材自荷馬史詩《奧德賽》/);
  assert.match(component, /localStorage/);
  assert.match(component, /e1:/);
  assert.match(component, /e2:/);
  assert.match(component, /e3:/);
  assert.match(component, /e4:/);
  assert.match(component, /e5:/);
  assert.match(shipPanel, /甲板/);
  assert.match(shipPanel, /貨艙/);
  assert.match(component, /特殊招募/);
  assert.match(component, /odisis-voyage-v6/);
  assert.match(component, /odisis-voyage-v5/);
  assert.match(component, /odisis-voyage-v4/);
  assert.match(component, /odisis-voyage-v3/);
  assert.match(component, /阿格門農支線/);
  assert.match(component, /普洛透斯支線/);
  assert.match(component, /皮洛斯支線/);
  assert.match(component, /弔念者石碑/);
  assert.match(component, /倖存者尾聲/);
  assert.match(fleetEngine, /polyphemus/);
  assert.match(fleetEngine, /circe/);
  assert.match(fleetEngine, /cassandra/);
  assert.match(fleetEngine, /eidothea/);
  assert.match(fleetEngine, /mentes/);
  assert.match(fleetEngine, /neoptolemus/);
  assert.match(fleetEngine, /nausicaa/);
  assert.match(fleetEngine, /telemachus/);
  assert.match(fleetEngine, /giantHunger/);
  assert.match(fleetEngine, /CREW_LOSS_CATALOG/);
  assert.match(fleetEngine, /buildSurvivorEpilogues/);
  assert.match(fleetEngine, /CREW_CAPACITY = 9/);
  assert.match(fleetEngine, /polyphemus: 3/);
  assert.match(fleetEngine, /CREW_RELATIONSHIPS/);
  assert.match(fleetEngine, /CARGO_CAPACITY = 8/);
  assert.doesNotMatch(component, /describeDelta|choice__deltas|aria-label="數值影響"/);
  assert.doesNotMatch(styles, /choice__deltas/);
  assert.doesNotMatch(component, /Christopher Nolan|Matt Damon|Universal|IMAX/);
  assert.doesNotMatch(layout, /codex-preview|Starter Project/);
  assert.match(layout, /og-v7\.jpg/);
  assert.match(layout, /width: 1536/);
  assert.match(layout, /height: 1024/);
  assert.ok(socialCard.size > 100_000);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});

test("uses a GitHub Pages-safe asset prefix", async () => {
  const [page, config, viteConfig, workflow] = await Promise.all([
    readFile(new URL("app/page.tsx", root), "utf8"),
    readFile(new URL("next.config.ts", root), "utf8"),
    readFile(new URL("vite.config.ts", root), "utf8"),
    readFile(new URL(".github/workflows/pages.yml", root), "utf8"),
  ]);

  assert.match(page, /NEXT_PUBLIC_BASE_PATH/);
  assert.match(config, /output: "export"/);
  assert.match(config, /NEXT_PUBLIC_BASE_PATH/);
  assert.match(config, /trailingSlash: true/);
  assert.match(viteConfig, /pagesBasePath/);
  assert.match(workflow, /PAGES_BASE_PATH/);
  assert.match(workflow, /dist\/client/);
});

test("keeps every branch connected to a real scene", async () => {
  const component = await readFile(
    new URL("components/OdysseyGame.tsx", root),
    "utf8",
  );
  const sceneKeys = new Set(
    [...component.matchAll(/^  ([a-z]+\d+): \{/gm)].map((match) => match[1]),
  );
  const nextTargets = [
    ...component.matchAll(/next: "([a-z]+\d+)"/g),
  ].map((match) => match[1]);

  assert.equal(sceneKeys.size, 68);
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("s")).sort(),
    Array.from({ length: 23 }, (_, index) =>
      "s" + (index + 1).toString().padStart(2, "0"),
    ),
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("e")).sort(),
    ["e1", "e2", "e3", "e4", "e5", "e6", "e7"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("ag")).sort(),
    ["ag01", "ag02", "ag03", "ag04", "ag05"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("pr")).sort(),
    ["pr01", "pr02", "pr03", "pr04", "pr05"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("ci")).sort(),
    ["ci01", "ci02", "ci03", "ci04", "ci05"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("py")).sort(),
    ["py01", "py02", "py03", "py04", "py05"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("ce")).sort(),
    Array.from({ length: 12 }, (_, index) =>
      "ce" + (index + 1).toString().padStart(2, "0"),
    ),
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("op")).sort(),
    ["op01", "op02", "op03"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("ro")).sort(),
    ["ro01", "ro02"],
  );
  assert.deepEqual(nextTargets.filter((target) => !sceneKeys.has(target)), []);

  for (const target of ["ag01", "ag02", "ag03", "ag04", "ag05", "s03"]) {
    assert.match(component, new RegExp(`next: "${target}"`));
  }
  for (const target of ["pr01", "pr02", "pr03", "pr04", "pr05", "ci02", "ci03", "ci04", "ci05"]) {
    assert.match(component, new RegExp(`next: "${target}"`));
  }
  for (const target of ["py01", "py02", "py03", "py04", "py05", "s18"]) {
    assert.match(component, new RegExp(`next: "${target}"`));
  }
  for (const target of [
    "ce01",
    "ce02",
    "ce03",
    "ce04",
    "ce05",
    "ce06",
    "ce07",
    "ce08",
    "ce09",
    "ce10",
    "ce11",
    "ce12",
    "op01",
    "op02",
    "op03",
    "ro01",
  ]) {
    assert.match(component, new RegExp(`event: "${target}"`));
  }
  assert.match(component, /return hasCrew\(state, "cassandra"\) \? "ci01" : "s03"/);
  assert.match(component, /const STORY_DETOURS: readonly StoryDetour\[\] = \[/);
  assert.match(component, /function routeThroughCrewEvent\(/);
  assert.match(component, /routeThroughCrewEvent\(\s*current,/s);

  const sceneMatches = [...component.matchAll(/^  ([a-z]+\d+): \{/gm)];
  const sceneBlocks = new Map();
  sceneMatches.forEach((sceneMatch, index) => {
    const start = sceneMatch.index;
    const end = sceneMatches[index + 1]?.index ?? component.indexOf("\n};", start);
    sceneBlocks.set(sceneMatch[1], component.slice(start, end));
  });
  const literalTargets = (sceneId) => [
    ...sceneBlocks.get(sceneId).matchAll(/next: "([a-z]+\d+)"/g),
  ].map((match) => match[1]);

  assert.ok(literalTargets("s17").includes("py01"));
  assert.deepEqual([...new Set(literalTargets("py01"))], ["py02"]);
  assert.deepEqual([...new Set(literalTargets("py02"))], ["py03"]);
  assert.deepEqual([...new Set(literalTargets("py03"))], ["py04"]);
  assert.deepEqual([...new Set(literalTargets("py04"))], ["py05"]);
  assert.deepEqual([...new Set(literalTargets("py05"))], ["s18"]);
});

test("requires a concrete cause for every crew loss effect", async () => {
  const component = await readFile(
    new URL("components/OdysseyGame.tsx", root),
    "utf8",
  );
  const lossEffects = [
    ...component.matchAll(/\{\s*type: "(?:kill|casualties)"[^}]+\}/g),
  ].map((match) => match[0]);

  assert.ok(lossEffects.length >= 20);
  assert.deepEqual(
    lossEffects.filter((effect) => !/causeId: "[A-Za-z]+"/.test(effect)),
    [],
  );
});

test("assigns unique, readable event art metadata to all 68 scenes", async () => {
  const component = await readFile(
    new URL("components/OdysseyGame.tsx", root),
    "utf8",
  );
  const sceneMatches = [
    ...component.matchAll(/^  ([a-z]+\d+): \{/gm),
  ];
  const artByScene = new Map();

  sceneMatches.forEach((sceneMatch, index) => {
    const start = sceneMatch.index;
    const end = sceneMatches[index + 1]?.index ?? component.indexOf("\n};", start);
    const block = component.slice(start, end);
    const art = block.match(
      /art:\s*\{\s*file:\s*"([^"]+)",\s*caption:\s*"([^"]+)",\s*sigil:\s*"([^"]+)",\s*focal:\s*"([^"]+)",?\s*\}/s,
    );

    assert.ok(art, `${sceneMatch[1]} must define complete art metadata`);
    artByScene.set(sceneMatch[1], {
      file: art[1],
      caption: art[2],
      sigil: art[3],
      focal: art[4],
    });
  });

  assert.equal(artByScene.size, 68);
  const art = [...artByScene.values()];
  assert.deepEqual(
    [...new Set(art.map((entry) => entry.file))].sort(),
    [...EVENT_ART_FILES].sort(),
  );
  assert.equal(new Set(art.map((entry) => entry.caption)).size, artByScene.size);
  assert.equal(new Set(art.map((entry) => entry.sigil)).size, artByScene.size);
  assert.equal(new Set(art.map((entry) => entry.focal)).size, artByScene.size);
  art.forEach((entry) => {
    assert.match(entry.caption, /[\u3400-\u9fff]/);
    assert.match(entry.sigil, /^[\u3400-\u9fff]{1,2}$/);
    assert.match(entry.focal, /^\d+% \d+%$/);
  });

  const assets = await Promise.all(
    EVENT_ART_FILES.flatMap((file) => [
      stat(new URL(`public/images/events/${file}.webp`, root)),
      stat(new URL(`public/images/events/${file}-960.webp`, root)),
    ]),
  );
  assets.forEach((asset) => {
    assert.equal(asset.isFile(), true);
    assert.ok(asset.size > 10_000);
    assert.ok(asset.size < 400_000, "event art should stay web-sized");
  });

  assert.match(component, /className=\{"event-art" \+ /);
  assert.match(component, /eventArtPaths\(assetBase, scene\.art\.file\)/);
  assert.match(component, /"\/images\/events\/" \+ file/);
  assert.match(component, /srcSet=\{eventArt\.srcSet\}/);
  assert.match(component, /<img[\s\S]+?alt=""[\s\S]+?<figcaption>/);
});

test("marks crew-triggered incidents and renders the ending memorial", async () => {
  const [component, styles] = await Promise.all([
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("app/globals.css", root), "utf8"),
  ]);

  assert.ok([...component.matchAll(/triggeredBy: "[a-z]+"/g)].length >= 15);
  assert.match(component, /story-card--crew-triggered/);
  assert.match(component, /choice--crew-triggered/);
  assert.match(component, /crew-trigger-banner/);
  assert.match(component, /memorial-stele/);
  assert.match(component, /CREW_LOSS_CATALOG\[loss\.causeId\]\.label/);
  assert.match(styles, /--crew-accent/);
  assert.match(styles, /\.story-card--crew-triggered/);
  assert.match(styles, /\.choice--crew-triggered/);
  assert.match(styles, /\.memorial-stele/);
});

test("migrates v5 saves and persists crew-transfer and backlash data in v6", async () => {
  const [component, fleetEngine, choiceFlow] = await Promise.all([
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("components/fleet-engine.ts", root), "utf8"),
    readFile(new URL("components/choice-flow.ts", root), "utf8"),
  ]);

  assert.match(component, /version: 6/);
  assert.match(component, /const STORAGE_KEY = "odisis-voyage-v6"/);
  assert.match(component, /const V5_STORAGE_KEY = "odisis-voyage-v5"/);
  assert.match(component, /const V4_STORAGE_KEY = "odisis-voyage-v4"/);
  assert.match(component, /\[\s*STORAGE_KEY,\s*V5_STORAGE_KEY,\s*V4_STORAGE_KEY,/s);
  assert.match(component, /removeItem\(V5_STORAGE_KEY\)/);
  assert.match(component, /removeItem\(V4_STORAGE_KEY\)/);
  assert.match(component, /sourceVersion >= 6/);
  assert.match(component, /Math\.round\(\(stored \/ 6\) \* 10\)/);
  assert.match(component, /VOYAGE_STAT_MIN \+ 1/);
  assert.match(component, /VOYAGE_STAT_MAX - 1/);
  assert.match(component, /pendingRecruitment: PendingRecruitment \| null/);
  assert.match(component, /pendingRecruitSource/);
  assert.match(component, /pendingRecruitPhase === "selection"/);
  assert.match(component, /pendingRecruitPhase === "resolved"/);

  const eventTypeBlock = component.match(
    /const eventTypes = new Set\(\[[\s\S]+?\]\);/,
  );
  assert.ok(eventTypeBlock);
  for (const eventType of [
    "crew-waiting",
    "crew-departed",
    "bond-reaction",
  ]) {
    assert.match(eventTypeBlock[0], new RegExp(`"${eventType}"`));
  }

  assert.match(fleetEngine, /CrewStatus = "absent" \| "aboard" \| "departed" \| "dead"/);
  assert.match(fleetEngine, /status === "departed"/);
  assert.match(fleetEngine, /dismissedForBerth/);
  assert.match(fleetEngine, /bondDeparture/);
  assert.match(choiceFlow, /statBacklashes: StatBacklashEvent\[\]/);
  assert.match(component, /const pendingStatBacklashes =/);
  assert.match(component, /\.filter\(isStatBacklashEvent\)/);
  assert.match(component, /statBacklashes: pendingStatBacklashes/);
});

test("renders three accessible fifty-fifty crew conflict choices", async () => {
  const [component, styles] = await Promise.all([
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("app/globals.css", root), "utf8"),
  ]);

  const conflictIds = [
    ...component.matchAll(/kind: "conflict",\s*id: "([^"]+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual(conflictIds, [
    "giant-versus-helmsman",
    "witch-versus-dissent",
    "song-versus-order",
  ]);

  assert.match(component, /<fieldset\s+className="conflict-choice"/);
  assert.match(component, /<legend>/);
  assert.match(component, /className="conflict-choice__sides"/);
  assert.match(component, /className="conflict-choice__side"/);
  assert.match(component, /data-side=\{sideIndex === 0 \? "left" : "right"\}/);
  assert.doesNotMatch(
    component,
    /aria-label=\{"支持" \+ source\.name \+ "：" \+ side\.label\}/,
  );
  assert.match(component, /--left-accent/);
  assert.match(component, /--right-accent/);
  assert.match(component, /const activeDecisionCards = eligibleChoices\.filter/);
  assert.match(
    component,
    /choice\.kind === "conflict" \|\| choice\.kind === "dispatch"/,
  );
  assert.match(
    component,
    /const visibleChoices = activeDecisionCards\.length > 0\s*\? activeDecisionCards\s*:\s*eligibleChoices/,
  );
  assert.match(component, /const RELATIONSHIP_AFTERMATH/);
  assert.match(
    component,
    /relationshipDisplayLabel\(relationship, state\.flags\)/,
  );
  for (const aftermathFlag of [
    "sidedWithCyclops",
    "helmsmanBalance",
    "circeDiscipline",
    "circeWitnesses",
    "sirenCommand",
    "ligeiaAccord",
  ]) {
    assert.match(component, new RegExp(`flag: "${aftermathFlag}"`));
  }
  assert.match(
    component,
    /triggeredBy: "ianthe",\s*visible: \(state\) => canRecruitCrew\(state, "ianthe"\)/,
  );

  for (const name of [
    "波呂斐摩斯",
    "佩里梅德斯",
    "瑟西",
    "歐律洛科斯",
    "利姬亞",
  ]) {
    assert.match(component, new RegExp(`支持${name}`));
  }

  assert.match(
    styles,
    /linear-gradient\(90deg,\s*var\(--left-accent\) 0 50%,\s*var\(--right-accent\) 50% 100%\)/s,
  );
  const splitColumns = [
    ...styles.matchAll(
      /grid-template-columns:\s*minmax\(0, 1fr\)\s+minmax\(0, 1fr\)/g,
    ),
  ];
  assert.ok(splitColumns.length >= 2, "desktop and mobile must both stay split 50:50");
  assert.match(styles, /\.conflict-choice__side:focus-visible/);
  assert.match(styles, /\.conflict-choice__versus[\s\S]+?pointer-events:\s*none/);

  const fallenCrewBlock = component.match(
    /const fallenCrew =[\s\S]+?(?=const departedCrew)/,
  );
  assert.ok(fallenCrewBlock);
  assert.match(fallenCrewBlock[0], /state\.crew\[crewId\] === "dead"/);
  assert.doesNotMatch(fallenCrewBlock[0], /departed/);
  assert.match(component, /fallenCrew\.map\(\(crewId\) =>/);
});

test("renders three crew dispatch operations with character-specific outcomes", async () => {
  const component = await readFile(
    new URL("components/OdysseyGame.tsx", root),
    "utf8",
  );

  const dispatchIds = [
    ...component.matchAll(/kind: "dispatch",\s*id: "([^"]+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual(dispatchIds, [
    "dispatch-forbidden-harmony",
    "dispatch-two-prophecies",
    "dispatch-laestrygonian-breakout",
  ]);

  assert.match(component, /type DispatchChoice = \{/);
  assert.match(
    component,
    /type Choice = StandardChoice \| ConflictChoice \| DispatchChoice/,
  );
  assert.match(component, /<fieldset className="dispatch-choice"/);
  assert.match(component, /派遣\{source\.name\}/);
  assert.match(component, /className="dispatch-choice__grid"/);
  assert.match(component, /className="dispatch-choice__option"/);
  assert.match(
    component,
    /const dispatchOptions = choice\.options\.filter\(\s*\(option\) => !option\.visible \|\| option\.visible\(state\)/s,
  );
  assert.match(component, /onClick=\{\(\) => choose\(option\)\}/);

  for (const sceneId of ["op01", "op02", "op03"]) {
    assert.match(component, new RegExp(`^  ${sceneId}: \\{`, "m"));
  }
  for (const crewId of [
    "circe",
    "ligeia",
    "eurylocus",
    "cassandra",
    "eidothea",
    "mentes",
    "polyphemus",
    "neoptolemus",
  ]) {
    assert.match(component, new RegExp(`triggeredBy: "${crewId}"`));
  }
  assert.match(component, /讓獨眼巨人迎戰食人巨魔之王/);
  assert.match(component, /state\.flags\.giantGuard \|\| state\.flags\.giantFed/);
  assert.match(component, /state\.flags\.spearUnderLaw/);
  assert.match(component, /cyclopsVsOgreVictory/);
  assert.match(component, /spearBoulderVictory/);

  const agamemnonDeparture = component.match(
    /^  ag05: \{([\s\S]+?)(?=^  ci01: \{)/m,
  );
  assert.ok(agamemnonDeparture);
  assert.ok(
    [...agamemnonDeparture[1].matchAll(/itemId: "lotusSalt"/g)].length >= 5,
    "every Agamemnon departure, including the Mentes recruit, must carry bitter salt",
  );
  assert.match(agamemnonDeparture[1], /crewId: "mentes"/);
  assert.match(agamemnonDeparture[1], /mentesFromLionFleet/);
  assert.match(component, /state\.stats\.wrath <= 4 &&\s*hasItem\(state, "blackWine"\)/);
});

test("tracks five optional crew romances and renders surviving couples at endings", async () => {
  const component = await readFile(
    new URL("components/OdysseyGame.tsx", root),
    "utf8",
  );
  const romanceBlock = component.match(
    /const ROMANCE_PAIRS = \[([\s\S]+?)\] as const satisfies readonly RomancePair\[\];/,
  );
  assert.ok(romanceBlock);

  const romanceIds = [
    ...romanceBlock[1].matchAll(/\n\s+id: "([^"]+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual(romanceIds, [
    "dissent-ink",
    "healer-prophet",
    "forbidden-harmony",
    "two-helms",
    "young-shores",
  ]);
  for (const flag of [
    "romanceDissentInk",
    "romanceHealerProphet",
    "romanceForbiddenHarmony",
    "romanceTwoHelms",
    "romanceYoungShores",
  ]) {
    assert.match(romanceBlock[1], new RegExp(`flag: "${flag}"`));
  }

  assert.match(component, /function romancePairForState\(state: GameState\)/);
  assert.match(component, /pair\.crew\.every\(\(crewId\) => hasCrew\(state, crewId\)\)/);
  assert.match(
    component,
    /pair\.sparkFlags\.some\(\(flag\) => state\.flags\[flag\]\)/,
  );
  assert.doesNotMatch(component, /eligible\[0\]/);
  assert.match(component, /function buildRomanceEpilogues\(/);
  assert.match(component, /^  ro01: \{/m);
  assert.match(component, /flags: \[pair\.flag, "romanceWitnessed"\]/);
  assert.match(component, /className="ending-section romance-epilogues"/);
  assert.match(component, /<h2 id="romance-title">甲板之後<\/h2>/);
  assert.match(component, /romanceEpilogues\.map\(\(romance\) =>/);
  assert.match(component, /phaeacianPairReunited/);
  assert.match(
    component,
    /hasCrew\(state, "nausicaa"\) && canRecruitCrew\(state, "nausithous"\)/,
  );
  assert.match(
    component,
    /hasCrew\(state, "nausithous"\) && canRecruitCrew\(state, "nausicaa"\)/,
  );
});

test("keeps solo survivor epilogues independent from absent romance partners", async () => {
  const fleetEngine = await readFile(
    new URL("components/fleet-engine.ts", root),
    "utf8",
  );
  const epilogues = fleetEngine.match(
    /const CREW_EPILOGUES:[\s\S]+?= \{([\s\S]+?)\r?\n\};\r?\n\r?\nexport type SurvivorEpilogue/,
  );
  assert.ok(epilogues);

  for (const staleCoupling of [
    "與瑙西托奧斯共同建立航海學校",
    "與佩里梅德斯共同建立航海學校",
    "與瑟西共同主持港口醫舍",
    "與伊安瑟建立港口醫舍",
    "波呂斐摩斯擲出的巨木",
    "接受先見者否決",
    "與自己選擇的同行者延續感情",
    "與旅途中相知的伴侶",
  ]) {
    assert.doesNotMatch(epilogues[1], new RegExp(staleCoupling));
  }
});

test("keeps stats within zero to ten and immediately reveals extreme backlash", async () => {
  const [component, choiceFlow] = await Promise.all([
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("components/choice-flow.ts", root), "utf8"),
  ]);

  assert.match(choiceFlow, /export const VOYAGE_STAT_MIN = 0/);
  assert.match(choiceFlow, /export const VOYAGE_STAT_MAX = 10/);
  assert.match(choiceFlow, /export const VOYAGE_STAT_BASELINE = 5/);
  assert.match(
    choiceFlow,
    /Math\.max\(VOYAGE_STAT_MIN, Math\.min\(VOYAGE_STAT_MAX, value\)\)/,
  );
  assert.match(choiceFlow, /type: "stat-backlash"/);
  assert.match(choiceFlow, /return `stat-backlash:\$\{stat\}`/);
  assert.match(choiceFlow, /nextStats\[stat\] = VOYAGE_STAT_BASELINE/);
  assert.match(choiceFlow, /statBacklashes\.push\(\{/);
  assert.match(choiceFlow, /pendingConsequence: \{[\s\S]+?statBacklashes,/);

  assert.match(component, /wit: VOYAGE_STAT_BASELINE/);
  assert.match(component, /hearts: VOYAGE_STAT_BASELINE/);
  assert.match(component, /wrath: VOYAGE_STAT_BASELINE/);
  assert.match(component, /const STAT_BACKLASH_COPY:/);
  for (const title of [
    "迷失航向",
    "算盡眾人",
    "眾叛親離",
    "盲從成災",
    "失去敬畏",
    "海神收債",
  ]) {
    assert.match(component, new RegExp(`title: "${title}"`));
  }
  assert.match(component, /className="stat-backlashes" aria-label="極值反噬"/);
  assert.match(component, /className="stat-backlash" data-stat=\{backlash\.stat\}/);
  assert.match(component, /backlash\.reachedValue\} → \{backlash\.resetValue/);
  assert.match(component, /backlash\.penaltyAmount/);
});

test("reveals each consequence in the current scene before advancing", async () => {
  const [component, choiceFlow] = await Promise.all([
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("components/choice-flow.ts", root), "utf8"),
  ]);

  assert.match(component, /applyResolvedChoice/);
  assert.match(component, /continueFromConsequence/);
  assert.match(component, /const pending = state\.pendingConsequence/);
  assert.match(component, /\{pending\.result\}/);
  assert.match(component, /pending\.fleetEvents\.map/);
  assert.match(component, /continueFromConsequence\(current\)/);
  assert.doesNotMatch(component, /\{state\.lastResult && \(/);
  assert.doesNotMatch(component, /sceneId:\s*outcome\.next/);
  assert.match(
    choiceFlow,
    /if \(current\.pendingConsequence \|\| current\.pendingRecruitment\) return current/,
  );
  assert.match(choiceFlow, /resolvePendingRecruitment/);
  assert.match(choiceFlow, /continueFromRecruitment/);
  assert.match(
    choiceFlow,
    /sceneId:\s*current\.pendingConsequence\.nextSceneId/,
  );
  assert.match(choiceFlow, /pendingConsequence:\s*null/);
});


test("includes the oracle item, lovers charter, and two hidden endings", async () => {
  const source = await readFile(new URL("../components/OdysseyGame.tsx", import.meta.url), "utf8");
  const fleetSource = await readFile(new URL("../components/fleet-engine.ts", import.meta.url), "utf8");
  assert.match(fleetSource, /摩伊賴三衡盤/);
  assert.match(source, /四盞不肯熄滅的燈/);
  assert.match(source, /凡人的星圖/);
  assert.match(source, /第十三艘船/);
  assert.match(source, /choice-delta-preview/);
});

test("plays the original score and a bowstring release on every choice", async () => {
  const [component, engine] = await Promise.all([
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("components/sound-engine.ts", root), "utf8"),
  ]);

  const chooseBody = component.slice(
    component.indexOf("function choose(choice: StandardChoice)"),
    component.indexOf("function continueVoyage()"),
  );
  assert.match(chooseBody, /playBowRelease\(\)/);
  assert.match(component, /setMusicActive\(sailing \|\| trialOpen\)/);
  assert.match(component, /setMusicTheme\(next\)/);
  assert.match(component, /odisis-sound-v1/);
  assert.match(component, /aria-pressed=\{on\}/);
  assert.match(engine, /export function playBowRelease/);
  assert.match(engine, /visibilitychange/);
  assert.match(component, /prepareSound\(assetBase\)/);
  assert.match(engine, /SCORE_FILE/, "instruments come from the sheet built by scripts/build-score.py");
});
