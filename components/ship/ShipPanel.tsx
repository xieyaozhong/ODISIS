"use client";

// 船況: the black ship drawn with everyone aboard and everything in the hold.
// Tap a person or an item (on the ship or in the lists) to read about them.

import { type CSSProperties, useEffect, useMemo, useRef } from "react";

import {
  CARGO_CAPACITY,
  CARGO_CATALOG,
  CREW_BERTH_COSTS,
  CREW_CAPACITY,
  CREW_CATALOG,
  type CargoHold,
  type CrewId,
  type CrewRoster,
  type ItemId,
} from "../fleet-engine";
import { drawShip } from "./ship-draw.ts";
import { deckLayout, type FleetChange, holdLayout, SHIP_HEIGHT, SHIP_WIDTH } from "./ship-layout.ts";
import styles from "./ShipPanel.module.css";

export type ShipSelection = CrewId | ItemId | "captain" | null;

type Props = {
  crew: CrewRoster;
  cargo: CargoHold;
  /** What the last choice changed aboard. */
  change: FleetChange;
  /** Bond labels per crew member, already worded for the current voyage. */
  bonds: Partial<Record<CrewId, string[]>>;
  selected: ShipSelection;
  onSelect: (selection: ShipSelection) => void;
  animate: boolean;
};

const isCrew = (id: string): id is CrewId => id in CREW_CATALOG;
const isItem = (id: string): id is ItemId => id in CARGO_CATALOG;

const SIGILS: Record<string, string> = Object.fromEntries(
  (Object.keys(CARGO_CATALOG) as ItemId[]).map((itemId) => [itemId, CARGO_CATALOG[itemId].sigil]),
);

const REST_AFTER_MS = 20000;

function pct(value: number, of: number) {
  return (value / of) * 100 + "%";
}

export function ShipPanel({ crew, cargo, change, bonds, selected, onSelect, animate }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const deck = useMemo(() => deckLayout(crew), [crew]);
  const hold = useMemo(() => holdLayout(cargo), [cargo]);
  const fresh = useMemo(() => new Set<string>([...change.joined, ...change.gained]), [change]);
  const aboard = deck.figures.filter((figure) => figure.id !== "captain").map((figure) => figure.id as CrewId);

  // the drawing reads the latest selection without restarting its loop
  const sceneRef = useRef({ deck, hold, fresh, selected });
  // the ship moves for a while after anything changes, then rests (the
  // desktop sidebar is always on screen)
  const wakeRef = useRef<() => void>(() => {});
  useEffect(() => {
    sceneRef.current = { deck, hold, fresh, selected };
    wakeRef.current();
  }, [deck, hold, fresh, selected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
    };
    const paint = (time: number) => {
      const current = sceneRef.current;
      context.setTransform(canvas.width / SHIP_WIDTH, 0, 0, canvas.height / SHIP_HEIGHT, 0, 0);
      drawShip(context, {
        deck: current.deck,
        crates: current.hold.crates,
        emptySlots: current.hold.empty,
        sigils: SIGILS,
        selected: current.selected,
        fresh: current.fresh,
        time,
      });
    };
    resize();
    let visible = true;
    let frame = 0;
    let last = 0;
    let wokeAt = performance.now();
    const start = performance.now();
    const tick = (now: number) => {
      if (now - wokeAt > REST_AFTER_MS) {
        frame = 0;
        paint((now - start) / 1000);
        return;
      }
      frame = requestAnimationFrame(tick);
      if (!visible || now - last < 40) return;
      last = now;
      paint((now - start) / 1000);
    };
    wakeRef.current = () => {
      wokeAt = performance.now();
      if (animate && frame === 0) frame = requestAnimationFrame(tick);
      else if (!animate) paint(0);
    };
    const observer = new ResizeObserver(() => {
      resize();
      paint((performance.now() - start) / 1000);
    });
    observer.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    sight.observe(canvas);
    paint(0);
    if (animate) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      wakeRef.current = () => {};
      observer.disconnect();
      sight.disconnect();
    };
  }, [animate]);

  const toggle = (id: Exclude<ShipSelection, null>) => onSelect(selected === id ? null : id);
  const changed = change.joined.length + change.lost.length + change.gained.length + change.spent.length > 0;

  return (
    <div className={styles.panel}>
      <div className={styles.stage}>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {deck.figures.map((figure) => {
          const name = figure.id === "captain" ? "奧德修斯" : CREW_CATALOG[figure.id].name;
          return (
            <button
              key={figure.id}
              type="button"
              className={styles.hit}
              data-active={selected === figure.id || undefined}
              style={{
                left: pct(figure.x - figure.height * 0.3, SHIP_WIDTH),
                top: pct(figure.ground - figure.height * 1.15, SHIP_HEIGHT),
                width: pct(figure.height * 0.6, SHIP_WIDTH),
                height: pct(figure.height * 1.15, SHIP_HEIGHT),
              }}
              aria-label={name}
              aria-pressed={selected === figure.id}
              onClick={() => toggle(figure.id)}
            />
          );
        })}
        {hold.crates.map((crate) => (
          <button
            key={crate.itemId}
            type="button"
            className={styles.hit}
            data-active={selected === crate.itemId || undefined}
            style={{
              left: pct(crate.x, SHIP_WIDTH),
              top: pct(crate.y, SHIP_HEIGHT),
              width: pct(crate.width, SHIP_WIDTH),
              height: pct(crate.height, SHIP_HEIGHT),
            }}
            aria-label={CARGO_CATALOG[crate.itemId].name}
            aria-pressed={selected === crate.itemId}
            onClick={() => toggle(crate.itemId)}
          />
        ))}
        <span className={styles.gauge} data-side="deck">
          甲板 <b>{deck.used}</b>/{CREW_CAPACITY}
        </span>
        <span className={styles.gauge} data-side="hold">
          貨艙 <b>{hold.crates.length}</b>/{CARGO_CAPACITY}
        </span>
      </div>

      {changed && (
        <p className={styles.change} aria-label="上一個抉擇帶來的變化">
          <span>上一個抉擇</span>
          {change.joined.map((crewId) => (
            <em key={crewId} data-tone="in">＋{CREW_CATALOG[crewId].name} 登船</em>
          ))}
          {change.gained.map((itemId) => (
            <em key={itemId} data-tone="in">＋{CARGO_CATALOG[itemId].name}</em>
          ))}
          {change.lost.map((crewId) => (
            <em key={crewId} data-tone="out">－{CREW_CATALOG[crewId].name}</em>
          ))}
          {change.spent.map((itemId) => (
            <em key={itemId} data-tone="out">－{CARGO_CATALOG[itemId].name}</em>
          ))}
        </p>
      )}

      <div className={styles.legend} role="group" aria-label="船上的人">
        <button
          type="button"
          className={styles.chip}
          data-active={selected === "captain" || undefined}
          style={{ "--accent": "#E8BF7A" } as CSSProperties}
          onClick={() => toggle("captain")}
        >
          <i>王</i>
          奧德修斯
        </button>
        {aboard.map((crewId) => (
          <button
            key={crewId}
            type="button"
            className={styles.chip}
            data-active={selected === crewId || undefined}
            data-fresh={fresh.has(crewId) || undefined}
            style={{ "--accent": CREW_CATALOG[crewId].accent } as CSSProperties}
            onClick={() => toggle(crewId)}
          >
            <i>{CREW_CATALOG[crewId].sigil}</i>
            {CREW_CATALOG[crewId].name}
          </button>
        ))}
      </div>
      <div className={styles.legend} role="group" aria-label="貨艙裡的物品">
        {hold.crates.length === 0 && <span className={styles.empty}>貨艙空空如也</span>}
        {hold.crates.map((crate) => (
          <button
            key={crate.itemId}
            type="button"
            className={styles.chip}
            data-kind="item"
            data-active={selected === crate.itemId || undefined}
            data-fresh={fresh.has(crate.itemId) || undefined}
            onClick={() => toggle(crate.itemId)}
          >
            <i>{CARGO_CATALOG[crate.itemId].sigil}</i>
            {CARGO_CATALOG[crate.itemId].name}
            {crate.amount > 1 && <small>×{crate.amount}</small>}
          </button>
        ))}
      </div>

      <Detail selected={selected} cargo={cargo} bonds={bonds} fresh={fresh} />
    </div>
  );
}

function Detail({
  selected,
  cargo,
  bonds,
  fresh,
}: {
  selected: ShipSelection;
  cargo: CargoHold;
  bonds: Partial<Record<CrewId, string[]>>;
  fresh: Set<string>;
}) {
  if (!selected) {
    return <p className={styles.hint}>點船上的人、貨艙裡的物品，或下方名牌，看看他們是誰。</p>;
  }
  if (selected === "captain") {
    return (
      <article className={styles.detail} style={{ "--accent": "#E8BF7A" } as CSSProperties}>
        <i>王</i>
        <div>
          <h4>奧德修斯</h4>
          <p className={styles.meta}>船長 · 伊薩卡之王</p>
          <p>每一個選擇都由你替他做出。</p>
        </div>
      </article>
    );
  }
  if (isCrew(selected)) {
    const person = CREW_CATALOG[selected];
    const ties = bonds[selected] ?? [];
    return (
      <article className={styles.detail} style={{ "--accent": person.accent } as CSSProperties}>
        <i>{person.sigil}</i>
        <div>
          <h4>
            {person.name}
            {fresh.has(selected) && <span className={styles.newTag}>新登船</span>}
          </h4>
          <p className={styles.meta}>
            {person.role} · {person.origin} · {person.kind === "mythic" ? "神話" : "凡人"} · 佔 {CREW_BERTH_COSTS[selected]} 席
          </p>
          <p>「{person.trait}」</p>
          {ties.length > 0 && <p className={styles.bonds}>羈絆：{ties.join("、")}</p>}
        </div>
      </article>
    );
  }
  if (isItem(selected)) {
    const item = CARGO_CATALOG[selected];
    const amount = cargo[selected] ?? 0;
    return (
      <article className={styles.detail} data-kind="item">
        <i>{item.sigil}</i>
        <div>
          <h4>
            {item.name}
            {amount > 1 && <small> ×{amount}</small>}
            {fresh.has(selected) && <span className={styles.newTag}>新獲得</span>}
          </h4>
          <p className={styles.meta}>{item.kind}</p>
          <p>{item.description}</p>
        </div>
      </article>
    );
  }
  return null;
}
