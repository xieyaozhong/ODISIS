import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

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
  assert.match(html, /奧德賽：歸途/);
  assert.match(html, /ODISIS/);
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
  assert.match(component, /odisis-voyage-v2/);
  assert.match(fleetEngine, /polyphemus/);
  assert.match(fleetEngine, /circe/);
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
    [...component.matchAll(/^  ([se]\d+): \{/gm)].map((match) => match[1]),
  );
  const nextTargets = [
    ...component.matchAll(/next: "([se]\d+)"/g),
  ].map((match) => match[1]);

  assert.equal(sceneKeys.size, 28);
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
  assert.deepEqual(nextTargets.filter((target) => !sceneKeys.has(target)), []);
});
