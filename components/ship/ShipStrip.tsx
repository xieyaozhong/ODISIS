"use client";

// Phones and tablets: a dock along the bottom edge with everyone aboard and
// everything in the hold. Tapping it opens the full ship panel as a sheet.

import type { CSSProperties } from "react";

import { CrewTondo } from "../crew/CrewTondo";
import { CARGO_CATALOG, CREW_CATALOG, type CargoHold, type CrewId, type CrewRoster, type ItemId } from "../fleet-engine";
import { Icon } from "../icons";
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
      className={styles.dock}
      aria-controls="ship-manifest"
      aria-expanded={open}
      aria-label={summary}
      onClick={onOpen}
    >
      <span
        className={styles.people}
        style={{ "--spread": aboard.length } as CSSProperties}
        aria-hidden="true"
      >
        <CrewTondo id="captain" size={38} />
        {aboard.map((crewId) => (
          <span key={crewId} className={styles.person} data-fresh={fresh.has(crewId) || undefined}>
            <CrewTondo id={crewId} size={38} />
          </span>
        ))}
      </span>
      <span className={styles.items} aria-hidden="true">
        {items.map((itemId) => (
          <i key={itemId} data-fresh={fresh.has(itemId) || undefined}>
            {CARGO_CATALOG[itemId].sigil}
          </i>
        ))}
        {items.length > 3 && <small className={styles.rest}>+{items.length - 3}</small>}
      </span>
      <span className={styles.open} aria-hidden="true">
        船況
        <Icon name="up" />
      </span>
    </button>
  );
}
