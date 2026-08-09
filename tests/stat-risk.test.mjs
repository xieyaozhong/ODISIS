import assert from "node:assert/strict";
import test from "node:test";

import { getStatRiskCopy, getStatRiskLevel } from "../components/stat-risk.ts";

test("keeps the exact low extreme in HUD copy after the stat resets", () => {
  const copy = getStatRiskCopy(
    "wit",
    5,
    getStatRiskLevel(5, true),
    "minimum",
  );

  assert.equal(copy.state, "反噬觸發");
  assert.equal(copy.detail, "已觸發：迷失航向");
});

test("keeps the exact high extreme in HUD copy after the stat resets", () => {
  const copy = getStatRiskCopy(
    "wrath",
    5,
    getStatRiskLevel(5, true),
    "maximum",
  );

  assert.equal(copy.state, "反噬觸發");
  assert.equal(copy.detail, "已觸發：海神收債");
});
