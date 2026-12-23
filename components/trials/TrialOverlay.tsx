"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  playAegis,
  playArrow,
  playBowRelease,
  playChime,
  playDanger,
  playImpact,
  playWarn,
} from "../sound-engine";
import { Icon } from "../icons";
import { createStage, type ImageName, roomBelow, type Stage, TRIAL_IMAGES, viewFor } from "./stage-kit.ts";
import {
  createTrial,
  emptyInput,
  type HudItem,
  STAT_LABELS,
  stageHeight,
  type Stars,
  TRIAL_WIDTH,
  type TrialEvent,
  type TrialGame,
  type TrialId,
  trialReward,
  TRIALS,
  type TrialStats,
} from "./trial-core.ts";
import { pictureFoot } from "./draw-cyclops.ts";
import { drawTrial } from "./trial-draw.ts";
import styles from "./TrialOverlay.module.css";

type Phase = "intro" | "play" | "result";

type Props = {
  trialId: TrialId;
  /** "reward" applies a stat reward on accept; "practice" never does. */
  mode: "reward" | "practice";
  stats?: TrialStats;
  bestStars?: number;
  assetBase: string;
  /** The painting this trial takes place in. */
  art: { src: string; srcSet: string; focal: string };
  onFinish: (stars: Stars) => void;
  onClose: () => void;
};

const pictures = new Map<string, HTMLImageElement>();

/** Fetches a trial's scenery and puppets; `onReady` runs for each one, at once if it is already here. */
function loadPictures(assetBase: string, names: ImageName[], onReady: (name: ImageName, image: HTMLImageElement) => void) {
  for (const name of names) {
    const src = `${assetBase}/images/trials/${name}.webp`;
    let image = pictures.get(src);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.src = src;
      pictures.set(src, image);
    }
    const ready = image;
    if (ready.complete && ready.naturalWidth > 0) onReady(name, ready);
    else ready.addEventListener("load", () => onReady(name, ready), { once: true });
  }
}

function StarRow({ count, label }: { count: number; label: string }) {
  return (
    <span className={styles.stars} role="img" aria-label={label}>
      {[0, 1, 2].map((index) => (
        <span key={index} className={index < count ? styles.starOn : styles.starOff} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

function soundFor(event: TrialEvent, game: TrialGame) {
  switch (event) {
    case "release":
      playBowRelease();
      break;
    case "arrow":
      playArrow();
      break;
    case "ring":
      if (game.id === "bow") playChime(1);
      break;
    case "perfect":
    case "victory":
      playChime(6);
      break;
    case "escape":
      playChime(3);
      break;
    case "wave":
      playChime(2);
      break;
    case "warn":
      playWarn();
      break;
    case "thunk":
    case "pat":
    case "hit":
    case "shield":
    case "lineHit":
      playImpact(event === "hit" ? 0.7 : 1);
      break;
    case "caught":
    case "bite":
    case "sunk":
    case "defeat":
      playDanger();
      break;
    case "aegis":
      playAegis();
      break;
    case "draw":
      break;
  }
}

export function TrialOverlay({ trialId, mode, stats, bestStars = 0, assetBase, art, onFinish, onClose }: Props) {
  const trial = TRIALS[trialId];
  const [phase, setPhase] = useState<Phase>("intro");
  const [hud, setHud] = useState<HudItem[]>([]);
  const [stars, setStars] = useState<Stars>(0);
  const [score, setScore] = useState("");
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [aegisReady, setAegisReady] = useState(true);
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLButtonElement>(null);
  const pendingSpecial = useRef(false);
  const pausedRef = useRef(false);
  const gameRef = useRef<TrialGame | null>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // while the rules are being read
  useEffect(() => loadPictures(assetBase, TRIAL_IMAGES[trialId], () => {}), [assetBase, trialId]);

  useEffect(() => {
    if (phase === "intro") startRef.current?.focus();
    if (phase === "result") resultRef.current?.focus();
  }, [phase]);

  const setPausedBoth = useCallback((value: boolean) => {
    pausedRef.current = value;
    setPaused(value);
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const rect = stage.getBoundingClientRect();
    const game = createTrial(trialId, stageHeight(trialId, rect.width, rect.height), attempt + 1);
    gameRef.current = game;
    const set: Stage = createStage();
    loadPictures(assetBase, TRIAL_IMAGES[trialId], (name, image) => {
      set.images[name] = image;
      set.layers.clear();
    });
    setAegisReady(true);
    const input = emptyInput();
    const held = { left: false, right: false, action: false };
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let last = performance.now();
    let pace = 1 / 60;
    let lastHud = "";
    let hudClock = 0;
    let finished = false;

    const resize = () => {
      const box = stage.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      set.view = viewFor(game.id, game.height, canvas.width, canvas.height, ratio);
      set.layers.clear();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);

    const toVirtual = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / Math.max(1, box.width);
      return {
        x: ((event.clientX - box.left) * ratio) / set.view.scale + set.view.left,
        y: ((event.clientY - box.top) * ratio) / set.view.scale + set.view.top,
      };
    };
    const onPointerDown = (event: PointerEvent) => {
      if (pausedRef.current) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      pointer = toVirtual(event);
      input.pointerDown = true;
      input.pointerX = pointer.x;
      input.pointerY = pointer.y;
      if (game.id === "cyclops" && roomBelow(set.view, game.height) && pointer.y > pictureFoot(game)) {
        // the two pads under the picture
        if (pointer.x < TRIAL_WIDTH / 2) input.upPressed = true;
        else input.downPressed = true;
      } else input.taps.push(pointer);
    };
    const onPointerMove = (event: PointerEvent) => {
      pointer = toVirtual(event);
      input.pointerX = pointer.x;
      input.pointerY = pointer.y;
    };
    const onPointerUp = () => {
      input.pointerDown = false;
    };
    const keyMap: Record<string, "left" | "right" | "up" | "down" | "action" | "special"> = {
      ArrowLeft: "left",
      KeyA: "left",
      ArrowRight: "right",
      KeyD: "right",
      ArrowUp: "up",
      KeyW: "up",
      ArrowDown: "down",
      KeyS: "down",
      Space: "action",
      Enter: "action",
      KeyE: "special",
      KeyQ: "special",
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        setPausedBoth(!pausedRef.current);
        return;
      }
      const key = keyMap[event.code];
      if (!key || pausedRef.current) return;
      event.preventDefault();
      if (event.repeat) return;
      if (key === "left" || key === "right") held[key] = true;
      if (key === "up") input.upPressed = true;
      if (key === "down") input.downPressed = true;
      if (key === "action") {
        held.action = true;
        input.actionPressed = true;
      }
      if (key === "special") input.specialPressed = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = keyMap[event.code];
      if (key === "left" || key === "right") held[key] = false;
      if (key === "action") held.action = false;
    };
    const onVisibility = () => {
      if (document.hidden) setPausedBoth(true);
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("visibilitychange", onVisibility);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      let elapsed = Math.min(0.1, (now - last) / 1000);
      last = now;
      pace += (elapsed - pace) * 0.02;
      if (pace > 0.027) set.calm = true;
      if (pausedRef.current || finished) elapsed = 0;
      if (pendingSpecial.current) {
        input.specialPressed = true;
        pendingSpecial.current = false;
      }
      input.left = held.left;
      input.right = held.right;
      input.action = held.action;
      while (elapsed > 0) {
        const step = Math.min(1 / 60, elapsed);
        elapsed -= step;
        for (const event of game.step(step, input)) soundFor(event, game);
        input.taps = [];
        input.upPressed = false;
        input.downPressed = false;
        input.actionPressed = false;
        input.specialPressed = false;
      }

      const { left, top, scale } = set.view;
      context.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
      drawTrial(context, game, set, pointer);

      hudClock += 1;
      if (hudClock % 6 === 0) {
        const next = game.hud();
        const serialized = JSON.stringify(next);
        if (serialized !== lastHud) {
          lastHud = serialized;
          setHud(next);
        }
        if (game.id === "gate") setAegisReady(game.aegisReady);
      }

      if (game.done && !finished) {
        finished = true;
        setStars(game.stars());
        setHud(game.hud());
        setScore(game.hud().map((item) => `${item.label} ${item.value}`).join("，"));
        window.setTimeout(() => setPhase("result"), 250);
      }
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibility);
      gameRef.current = null;
    };
  }, [assetBase, attempt, phase, setPausedBoth, trialId]);

  useEffect(() => {
    if (phase === "play") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, phase]);

  function start() {
    setPausedBoth(false);
    setStars(0);
    setPhase("play");
  }

  function retry() {
    setAttempt((value) => value + 1);
    start();
  }

  function abandon() {
    const game = gameRef.current;
    setStars(0);
    setScore(game ? "你放棄了這次試煉" : "");
    setPausedBoth(false);
    setPhase("result");
  }

  const reward = mode === "reward" && stats ? trialReward(stats, stars) : null;
  const controls = coarse ? trial.controls.pointer : `${trial.controls.pointer}；鍵盤：${trial.controls.keys}`;

  return createPortal(
    <div className={styles.overlay} data-phase={phase} role="dialog" aria-modal="true" aria-labelledby="trial-title">
      {phase === "play" ? null : (
        <img
          className={styles.painting}
          src={art.src}
          srcSet={art.srcSet}
          sizes="(max-width: 720px) 180vw, 100vw"
          alt=""
          decoding="async"
          style={{ objectPosition: art.focal }}
        />
      )}
      <header className={styles.header}>
        <h2 id="trial-title" className={styles.title}>
          {trial.title}
        </h2>
        {phase === "play" ? (
          <div className={styles.headerTools}>
            <button type="button" className="secondary-cta" onClick={() => setPausedBoth(!paused)}>
              {paused ? "繼續" : "暫停"}
            </button>
            <button type="button" className="secondary-cta" onClick={abandon}>
              放棄
            </button>
          </div>
        ) : (
          <button type="button" className={styles.close} onClick={onClose} aria-label="關閉試煉">
            <Icon name="close" />
          </button>
        )}
      </header>

      {phase === "play" ? (
        <div className={styles.hud}>
          {hud.map((item) => (
            <span key={item.label} className={styles.hudItem} data-tone={item.tone} aria-hidden="true">
              <small>{item.label}</small>
              {item.value}
            </span>
          ))}
          {trialId === "gate" ? (
            <button
              type="button"
              className={`primary-cta ${styles.aegis}`}
              disabled={!aegisReady}
              onClick={() => {
                pendingSpecial.current = true;
              }}
            >
              {aegisReady ? "雅典娜之盾" : "盾已用過"}
            </button>
          ) : null}
        </div>
      ) : null}

      <div ref={stageRef} className={styles.stage}>
        {phase === "play" ? (
          <canvas ref={canvasRef} className={styles.canvas} aria-label={`${trial.title}：${trial.goal}`} />
        ) : null}

        {phase === "play" && paused ? (
          <div className={styles.paused}>
            <p className={styles.panelTitle}>已暫停</p>
            <div className={styles.actions}>
              <button type="button" className="primary-cta" onClick={() => setPausedBoth(false)}>
                繼續
              </button>
              <button type="button" className="secondary-cta" onClick={abandon}>
                放棄試煉
              </button>
            </div>
          </div>
        ) : null}

        {phase === "intro" ? (
          <div className={styles.panel}>
            <p className={styles.panelTitle} aria-hidden="true">
              {trial.title}
            </p>
            <p className={styles.goal}>{trial.goal}</p>
            <p className={styles.controls}>
              <strong>操作</strong>
              {controls}
            </p>
            <ol className={styles.criteria}>
              {trial.stars.map((label, index) => (
                <li key={label}>
                  <StarRow count={index + 1} label={`${index + 1} 星`} />
                  {label}
                </li>
              ))}
            </ol>
            <p className={styles.note}>
              {mode === "reward"
                ? "兩星讓最失衡的數值往中間回 1，三星讓兩項各回 1。略過也不影響劇情。"
                : bestStars > 0
                  ? `練習不影響航程。最佳紀錄 ${"★".repeat(bestStars)}`
                  : "練習不影響航程。"}
            </p>
            <div className={styles.actions}>
              <button ref={startRef} type="button" className="primary-cta" onClick={start}>
                {trial.kind === "battle" ? "開戰" : "開始試煉"}
              </button>
              <button type="button" className="secondary-cta" onClick={onClose}>
                {mode === "reward" ? "略過" : "返回"}
              </button>
            </div>
          </div>
        ) : null}

        {phase === "result" ? (
          <div className={styles.panel} aria-live="polite">
            <StarRow count={stars} label={`${stars} 星`} />
            <p className={styles.panelTitle}>
              {stars === 3 ? "完美" : stars === 2 ? "漂亮" : stars === 1 ? "勉強過關" : "這次沒有成功"}
            </p>
            {score ? <p className={styles.score}>{score}</p> : null}
            {reward ? (
              reward.changes.length > 0 ? (
                <ul className={styles.rewards}>
                  {reward.changes.map((change) => (
                    <li key={change.stat}>
                      {STAT_LABELS[change.stat]} {change.from} → {change.to}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.note}>
                  {stars >= 2 ? "三值都在中線，局勢已經很穩。" : "兩星以上才能讓數值回穩。"}
                </p>
              )
            ) : null}
            <div className={styles.actions}>
              <button ref={resultRef} type="button" className="primary-cta" onClick={() => onFinish(stars)}>
                {reward && reward.changes.length > 0 ? "收下並返回" : mode === "practice" ? "完成" : "返回航程"}
              </button>
              <button type="button" className="secondary-cta" onClick={retry}>
                再挑戰一次
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
