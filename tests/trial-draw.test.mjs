import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import test from "node:test";

import { createStage, roomBelow, TRIAL_IMAGES, viewFor } from "../components/trials/stage-kit.ts";
import { createTrial, emptyInput, stageHeight, TRIALS } from "../components/trials/trial-core.ts";
import { drawTrial } from "../components/trials/trial-draw.ts";

// A canvas that draws nothing but refuses what a real one would choke on.
const soundNumber = (value) => typeof value !== "number" || Number.isFinite(value);
const soundText = (value) => typeof value !== "string" || !/NaN|undefined|Infinity/.test(value);

class Pen {
  constructor() {
    this.depth = 0;
    this.pictures = 0;
    this.words = [];
    this.globalAlpha = 1;
    return new Proxy(this, {
      get: (pen, key) => {
        if (key in pen) return pen[key];
        return (...args) => {
          assert.ok(args.every(soundNumber), `${String(key)}(${args.join(", ")})`);
          if (key === "arc") assert.ok(args[2] >= 0, "arc radius");
          if (key === "ellipse") assert.ok(args[2] >= 0 && args[3] >= 0, "ellipse radius");
          if (key === "save") pen.depth += 1;
          if (key === "restore") pen.depth -= 1;
          if (key === "drawImage") pen.pictures += 1;
          if (key === "fillText") pen.words.push(args[0]);
          if (key === "measureText") return { width: args[0].length * 24 };
          if (key === "createPattern") return {};
          if (key === "createRadialGradient") assert.ok(args[2] >= 0 && args[5] >= 0, "gradient radius");
          if (key === "createLinearGradient" || key === "createRadialGradient") {
            return {
              addColorStop: (stop, color) => {
                assert.ok(stop >= 0 && stop <= 1, `stop ${stop}`);
                assert.ok(soundText(color), color);
              },
            };
          }
          return undefined;
        };
      },
      set: (pen, key, value) => {
        assert.ok(soundNumber(value) && soundText(value), `${String(key)} = ${value}`);
        pen[key] = value;
        return true;
      },
    });
  }
}
globalThis.Path2D = Pen;
globalThis.document = {
  createElement: () => {
    const pen = new Pen();
    return { width: 0, height: 0, getContext: () => pen };
  },
};

const SCREENS = {
  desktop: [1440, 900],
  "phone on its side": [844, 390],
  tablet: [820, 1076],
  phone: [390, 734],
  "small phone": [320, 458],
};

function play(id, width, height, images) {
  const game = createTrial(id, stageHeight(id, width, height), 2);
  const stage = createStage();
  if (images) for (const name of TRIAL_IMAGES[id]) stage.images[name] = { width: 700, height: 400 };
  stage.view = viewFor(id, game.height, width * 2, height * 2, 2);
  const pen = new Pen();
  let frames = 0;
  while (!game.done && frames < 60 * 60) {
    const input = emptyInput();
    if (id === "bow") input.pointerDown = game.time % 3.4 < 2.9;
    if (id === "gate") input.specialPressed = game.time > 9 && game.aegisReady;
    if (id === "strait") {
      input.left = frames % 240 < 90;
      input.right = frames % 240 > 150;
    }
    game.step(1 / 60, input);
    if (frames % 7 === 0) drawTrial(pen, game, stage, { x: (frames * 3) % 720, y: game.height * 0.6 });
    assert.equal(pen.depth, 0, "every save is restored");
    frames += 1;
  }
  return { game, pen, stage };
}

for (const id of Object.keys(TRIALS)) {
  test(`${id} is drawn from beginning to end on every screen`, () => {
    for (const [screen, [width, height]] of Object.entries(SCREENS)) {
      const { game, pen, stage } = play(id, width, height, true);
      assert.ok(game.time > 4, `${screen}: played for ${game.time}s`);
      assert.ok(pen.pictures > 100, `${screen}: uses the paintings`);
      assert.ok(pen.words.length > 0, `${screen}: says how it went`);
      const { view } = stage;
      assert.ok(view.left <= 0 && view.right >= 720 && view.top <= 0 && view.bottom >= game.height - 1e-6, `${screen}: the whole game is in view`);
    }
  });

  test(`${id} can still be played while its pictures load`, () => {
    play(id, 390, 734, false);
  });
}

test("upright screens leave room for the thumbs, wide ones fill the screen", () => {
  const room = (id, width, height) => {
    const tall = stageHeight(id, width, height);
    return roomBelow(viewFor(id, tall, width, height, 1), tall);
  };
  for (const id of ["bow", "gate", "cyclops"]) {
    assert.ok(room(id, 390, 734), `${id} on a phone`);
    assert.ok(room(id, 820, 1076), `${id} on a tablet`);
    assert.ok(!room(id, 1440, 900), `${id} on a desktop`);
    assert.ok(!room(id, 844, 390), `${id} on a phone on its side`);
  }
  assert.ok(!room("strait", 390, 734));
});

test("every picture the trials ask for is there", async () => {
  const files = new Set(await readdir(new URL("../public/images/trials/", import.meta.url)));
  const wanted = Object.values(TRIAL_IMAGES).flat();
  for (const name of wanted) assert.ok(files.has(`${name}.webp`), name);
  assert.equal(files.size, new Set(wanted).size, "and none is left over");
});
