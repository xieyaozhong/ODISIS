import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

import { emptyCodex, parseCodex, withCrew, withEnding, withTrial } from "../components/codex.ts";

const root = new URL("../", import.meta.url);

test("the codex survives bad data and only grows", () => {
  assert.deepEqual(parseCodex("{not json"), emptyCodex());
  assert.deepEqual(parseCodex(JSON.stringify({ endings: { e1: { first: 1 } }, crew: { a: "ghost" } })), emptyCodex());

  const codex = emptyCodex();
  codex.voyages = 1;
  assert.equal(withEnding(codex, "e1", "2026-12-18"), true);
  assert.equal(withEnding(codex, "e1", "2026-12-19"), false, "a reload of the same voyage is not a new arrival");
  codex.voyages = 2;
  assert.equal(withEnding(codex, "e1", "2026-12-20"), true);
  assert.deepEqual(codex.endings.e1, { first: "2026-12-18", count: 2 });

  assert.equal(withCrew(codex, { polites: "aboard", circe: "absent", elpenor: "dead" }), true);
  assert.deepEqual(codex.crew, { polites: "met", elpenor: "lost" });
  assert.equal(withCrew(codex, { polites: "aboard", elpenor: "aboard" }), false, "the fallen stay remembered");

  assert.equal(withTrial(codex, "bow", 2), true);
  assert.equal(withTrial(codex, "bow", 1), false);
  assert.equal(withTrial(codex, "bow", 3), true);
  assert.equal(codex.trials.bow, 3);

  assert.deepEqual(parseCodex(JSON.stringify(codex)), codex);
});

test("the site is installable and the build writes an offline worker", async () => {
  const manifest = JSON.parse(await readFile(new URL("public/manifest.webmanifest", root), "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  for (const icon of manifest.icons) {
    const file = await stat(new URL(`public/${icon.src}`, root));
    assert.ok(file.size > 1000, icon.src);
  }
  assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));

  const [layout, pkg, generator] = await Promise.all([
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("package.json", root), "utf8"),
    readFile(new URL("scripts/build-sw.mjs", root), "utf8"),
  ]);
  assert.match(layout, /manifest: basePath \+ "\/manifest\.webmanifest"/);
  assert.match(pkg, /vinext build && node scripts\/build-sw\.mjs/);
  assert.match(generator, /cache\.addAll\(PRECACHE\)/);
});
