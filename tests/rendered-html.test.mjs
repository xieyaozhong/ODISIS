import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const EVENT_ART_FILES = [
  "departure.png",
  "agamemnon.png",
  "islands.png",
  "monsters.png",
  "witch-underworld.png",
  "sirens-storm.png",
  "homecoming.png",
  "endings.png",
];

test("exports a complete Odyssey game shell", async () => {
  const [html, component, layout, packageJson, styles, fleetEngine] = await Promise.all([
    readFile(new URL("dist/client/index.html", root), "utf8"),
    readFile(new URL("components/OdysseyGame.tsx", root), "utf8"),
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("package.json", root), "utf8"),
    readFile(new URL("app/globals.css", root), "utf8"),
    readFile(new URL("components/fleet-engine.ts", root), "utf8"),
  ]);

  assert.match(html, /<html lang="zh-Hant"/i);
  assert.match(html, /Odysseus/);
  assert.doesNotMatch(html, />ODISIS</);
  assert.match(component, /戰爭結束了/);
  assert.match(component, /取材自荷馬史詩《奧德賽》/);
  assert.match(component, /localStorage/);
  assert.match(component, /e1:/);
  assert.match(component, /e2:/);
  assert.match(component, /e3:/);
  assert.match(component, /e4:/);
  assert.match(component, /e5:/);
  assert.match(component, /船員區/);
  assert.match(component, /貨艙區/);
  assert.match(component, /特殊招募/);
  assert.match(component, /odisis-voyage-v3/);
  assert.match(component, /阿格門農支線/);
  assert.match(component, /倖存者尾聲/);
  assert.match(fleetEngine, /polyphemus/);
  assert.match(fleetEngine, /circe/);
  assert.match(fleetEngine, /cassandra/);
  assert.match(fleetEngine, /CREW_LOSS_CATALOG/);
  assert.match(fleetEngine, /buildSurvivorEpilogues/);
  assert.match(fleetEngine, /CARGO_CAPACITY = 8/);
  assert.doesNotMatch(component, /describeDelta|choice__deltas|aria-label="數值影響"/);
  assert.doesNotMatch(styles, /choice__deltas/);
  assert.doesNotMatch(component, /Christopher Nolan|Matt Damon|Universal|IMAX/);
  assert.doesNotMatch(layout, /codex-preview|Starter Project/);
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

  assert.equal(sceneKeys.size, 33);
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("s")).sort(),
    Array.from({ length: 23 }, (_, index) =>
      "s" + (index + 1).toString().padStart(2, "0"),
    ),
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("e")).sort(),
    ["e1", "e2", "e3", "e4", "e5"],
  );
  assert.deepEqual(
    [...sceneKeys].filter((key) => key.startsWith("ag")).sort(),
    ["ag01", "ag02", "ag03", "ag04", "ag05"],
  );
  assert.deepEqual(nextTargets.filter((target) => !sceneKeys.has(target)), []);

  for (const target of ["ag01", "ag02", "ag03", "ag04", "ag05", "s03"]) {
    assert.match(component, new RegExp(`next: "${target}"`));
  }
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

test("assigns unique, readable event art metadata to all 33 scenes", async () => {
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

  assert.equal(artByScene.size, 33);
  const art = [...artByScene.values()];
  assert.deepEqual(
    [...new Set(art.map((entry) => entry.file))].sort(),
    [...EVENT_ART_FILES].sort(),
  );
  assert.equal(new Set(art.map((entry) => entry.caption)).size, 33);
  assert.equal(new Set(art.map((entry) => entry.sigil)).size, 33);
  assert.equal(new Set(art.map((entry) => entry.focal)).size, 33);
  art.forEach((entry) => {
    assert.match(entry.caption, /[\u3400-\u9fff]/);
    assert.match(entry.sigil, /^[\u3400-\u9fff]{1,2}$/);
    assert.match(entry.focal, /^\d+% \d+%$/);
  });

  const assets = await Promise.all(
    EVENT_ART_FILES.map((file) =>
      stat(new URL(`public/images/events/${file}`, root)),
    ),
  );
  assets.forEach((asset) => {
    assert.equal(asset.isFile(), true);
    assert.ok(asset.size > 10_000);
  });

  assert.match(component, /className="event-art"/);
  assert.match(
    component,
    /assetBase \+ "\/images\/events\/" \+ scene\.art\.file/,
  );
  assert.match(component, /<img[\s\S]+?alt=""[\s\S]+?<figcaption>/);
});
