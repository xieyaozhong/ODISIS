"use client";

// Phones and tablets: who is aboard and what is in the hold, at a glance,
// right under the stat bar. Tapping it opens the full ship panel.

import type { CSSProperties } from "react";

import { CARGO_CATALOG, CREW_CATALOG, type CargoHold, type CrewId, type CrewRoster, type ItemId } from "../fleet-engine";
import type { FleetChange } from "./ship-layout.ts";
import styles from "./ShipStrip.module.css";

type Props = {
  crew: CrewRoster;
  cargo: CargoHold;
  change: FleetChange;
  open: boolean;
  onOpen: () => void;
};

export function ShipStrip({ crew, cargo, change, open, onOpen }: Props) {
  const aboard = (Object.keys(CREW_CATALOG) as CrewId[]).filter((crewId) => crew[crewId] === "aboard");
  const items = (Object.keys(CARGO_CATALOG) as ItemId[]).filter((itemId) => (cargo[itemId] ?? 0) > 0);
  const fresh = new Set<string>([...change.joined, ...change.gained]);
  const summary =
    "船況：船上 " +
    (aboard.length + 1) +
    " 人（" +
    aboard.map((crewId) => CREW_CATALOG[crewId].name).join("、") +
    "），貨艙 " +
    items.length +
    " 件" +
    (fresh.size > 0 ? "，有新變化" : "");
  return (
    <button
      type="button"
      className={styles.strip}
      aria-controls="ship-manifest"
      aria-expanded={open}
      aria-label={summary}
      onClick={onOpen}
    >
      <span className={styles.label}>船上</span>
      <span className={styles.row} aria-hidden="true">
        <i className={styles.person} style={{ "--accent": "#E8BF7A" } as CSSProperties}>
          王
        </i>
        {aboard.map((crewId) => (
          <i
            key={crewId}
            className={styles.person}
            data-fresh={fresh.has(crewId) || undefined}
            style={{ "--accent": CREW_CATALOG[crewId].accent } as CSSProperties}
          >
            {CREW_CATALOG[crewId].sigil}
          </i>
        ))}
      </span>
      <span className={styles.divider} aria-hidden="true" />
      <span className={styles.row} aria-hidden="true">
        {items.length === 0 && <span className={styles.none}>空艙</span>}
        {items.map((itemId) => (
          <i key={itemId} className={styles.item} data-fresh={fresh.has(itemId) || undefined}>
            {CARGO_CATALOG[itemId].sigil}
          </i>
        ))}
      </span>
      <span className={styles.more} aria-hidden="true">
        船況 ›
      </span>
    </button>
  );
}
