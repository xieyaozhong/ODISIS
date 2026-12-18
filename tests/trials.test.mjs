import assert from "node:assert/strict";
import test from "node:test";

import {
  BowTrial,
  createTrial,
  CyclopsTrial,
  emptyInput,
  GateBattle,
  StraitTrial,
  TRIAL_BY_SCENE,
  trialHeight,
  trialReward,
  TRIALS,
} from "../components/trials/trial-core.ts";

const DT = 1 / 60;

function run(game, policy, limit = 240) {
  let frames = 0;
  while (!game.done && frames < limit / DT) {
    const input = emptyInput();
    policy(game, input, frames);
    game.step(DT, input);
    frames += 1;
  }
  return game;
}

test("trials are attached to the right scenes", () => {
  assert.deepEqual(TRIAL_BY_SCENE, { s04: "cyclops", s13: "strait", s21: "bow", s22: "gate" });
  for (const trial of Object.values(TRIALS)) {
    assert.equal(trial.stars.length, 3);
    assert.ok(trial.goal.length > 20);
  }
  assert.equal(trialHeight(1440, 900), 450);
  assert.equal(trialHeight(390, 700), 1180);
  assert.equal(trialHeight(1920, 400), 405);
});

test("rewards only ever pull the most extreme stats back toward 5", () => {
  const stats = { wit: 9, hearts: 2, wrath: 6 };
  assert.deepEqual(trialReward(stats, 0).changes, []);
  assert.deepEqual(trialReward(stats, 1).changes, []);
  assert.deepEqual(trialReward(stats, 2).stats, { wit: 8, hearts: 2, wrath: 6 });
  assert.deepEqual(trialReward(stats, 3).stats, { wit: 8, hearts: 3, wrath: 6 });
  assert.deepEqual(trialReward({ wit: 5, hearts: 5, wrath: 5 }, 3).changes, []);
});

test("bow: a steady archer threads all twelve axes, a hasty one none", () => {
  const steady = run(new BowTrial(450), (game, input) => {
    if (game.arrow || game.pause > 0) return;
    const ready = game.drawing && game.drawTime >= 1;
    const centred = Math.abs(game.sway() + 1.2) < 1.2;
    input.action = !(ready && centred);
  });
  assert.equal(steady.done, true);
  assert.equal(steady.best, 12);
  assert.equal(steady.stars(), 3);

  const hasty = run(new BowTrial(450), (game, input, frame) => {
    input.action = frame % 30 < 4;
  });
  assert.equal(hasty.done, true);
  assert.equal(hasty.stars(), 0);
});

test("cyclops: reading the hand saves all six, sitting still does not", () => {
  const reader = run(new CyclopsTrial(600, 7), (game, input) => {
    const danger = new Set(game.threatened().flatMap((pat) => pat.lanes));
    if (!danger.has(game.lane)) return;
    const safe = [0, 1, 2].filter((lane) => !danger.has(lane)).sort((a, b) => Math.abs(a - game.lane) - Math.abs(b - game.lane))[0];
    if (safe < game.lane) input.upPressed = true;
    else if (safe > game.lane) input.downPressed = true;
  });
  assert.equal(reader.done, true);
  assert.equal(reader.escaped, 6);
  assert.equal(reader.stars(), 3);

  const frozen = run(new CyclopsTrial(600, 7), () => {});
  assert.equal(frozen.done, true);
  assert.ok(frozen.stars() < 3);
});

test("strait: a careful helmsman keeps most rowers, a drifting ship does not", () => {
  const helm = run(new StraitTrial(900, 11), (game, input) => {
    let bestX = game.shipX;
    let bestRisk = Infinity;
    for (let x = game.leftWall + 30; x <= game.rightWall - 30; x += 8) {
      let risk = Math.abs(x - game.shipX) * 0.02;
      for (const rock of game.rocks) {
        const ahead = rock.d - game.traveled;
        if (!rock.hit && ahead > -40 && ahead < 260 && Math.abs(rock.x - x) < rock.r + 24) risk += 60 - ahead / 10;
      }
      for (const head of game.heads) {
        const ahead = head.d - game.traveled;
        if (!head.struck && ahead > -60 && ahead < 220 && x + 24 > game.rightWall - head.reach) risk += 80;
      }
      for (const whirl of game.whirls) {
        const ahead = whirl.d - game.traveled;
        if (Math.abs(ahead) < 240) risk += Math.max(0, 150 - Math.abs(whirl.x - x)) * 0.8;
      }
      if (risk < bestRisk) {
        bestRisk = risk;
        bestX = x;
      }
    }
    input.pointerDown = true;
    input.pointerX = bestX;
  });
  assert.equal(helm.done, true);
  assert.equal(helm.sunk, false);
  assert.ok(helm.stars() >= 2, `helm kept ${helm.rowers} rowers`);

  const drift = run(new StraitTrial(900, 11), () => {});
  assert.equal(drift.done, true);
  assert.ok(drift.stars() < helm.stars());
});

test("gate: focused archery holds the line; doing nothing loses it", () => {
  const archer = run(new GateBattle(450), (game, input, frame) => {
    if (frame % 8 === 0) input.actionPressed = true;
    if (game.line <= 7 && game.aegisReady) input.specialPressed = true;
  });
  assert.equal(archer.done, true);
  assert.equal(archer.victory, true);
  assert.ok(archer.stars() >= 2, `line left ${archer.line}`);

  const idle = run(new GateBattle(450), () => {});
  assert.equal(idle.done, true);
  assert.equal(idle.stars(), 0);

  const tapper = new GateBattle(450);
  run(tapper, (game, input, frame) => {
    const target = game.priorityTarget();
    if (target && frame % 9 === 0) input.taps.push({ x: target.x, y: game.groundY - 30 });
  });
  assert.equal(tapper.victory, true, "tapping on enemies fires at them");
});

test("every trial can be created at portrait and landscape sizes", () => {
  for (const id of Object.keys(TRIALS)) {
    for (const height of [405, 720, 1180]) {
      const game = createTrial(id, height);
      game.step(DT, emptyInput());
      assert.equal(game.height, height);
      assert.ok(game.hud().length >= 2);
    }
  }
});
