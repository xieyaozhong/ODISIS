"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./StatHud.module.css";

type StatKey = "wit" | "hearts" | "wrath";
type RiskLevel = "stable" | "warning" | "critical" | "protected";

type StatSnapshot = {
  started: boolean;
  stats: Record<StatKey, number>;
  triggered: StatKey[];
  heartsProtected: boolean;
};

const STORAGE_KEYS = [
  "odisis-voyage-v6",
  "odisis-voyage-v5",
  "odisis-voyage-v4",
  "odisis-voyage-v3",
  "odisis-voyage-v2",
  "odisis-voyage-v1",
];

const STAT_ORDER: StatKey[] = ["wit", "hearts", "wrath"];

const ROMANCE_SHIELD_PAIRS = [
  { flag: "romanceDissentInk", crew: ["eurylocus", "eurybates"] },
  { flag: "romanceHealerProphet", crew: ["ianthe", "cassandra"] },
  { flag: "romanceForbiddenHarmony", crew: ["circe", "ligeia"] },
  { flag: "romanceTwoHelms", crew: ["perimedes", "nausithous"] },
  { flag: "romanceYoungShores", crew: ["nausicaa", "telemachus"] },
] as const;

const STAT_META: Record<
  StatKey,
  { label: string; lowEvent: string; highEvent: string }
> = {
  wit: {
    label: "智謀",
    lowEvent: "迷失航向",
    highEvent: "算盡眾人",
  },
  hearts: {
    label: "人心",
    lowEvent: "眾叛親離",
    highEvent: "盲從成災",
  },
  wrath: {
    label: "神怒",
    lowEvent: "失去敬畏",
    highEvent: "海神收債",
  },
};

function normalizeStat(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 5;
  return Math.max(0, Math.min(10, Math.round(value)));
}

function readSnapshot(): StatSnapshot | null {
  for (const key of STORAGE_KEYS) {
    const stored = window.localStorage.getItem(key);
    if (!stored) continue;

    try {
      const parsed = JSON.parse(stored) as {
        started?: unknown;
        stats?: Partial<Record<StatKey, unknown>>;
        pendingConsequence?: {
          statBacklashes?: Array<{ stat?: unknown }>;
        } | null;
        flags?: Record<string, unknown>;
        crew?: Record<string, unknown>;
      };
      const stats = parsed.stats ?? {};
      const triggered = Array.isArray(
        parsed.pendingConsequence?.statBacklashes,
      )
        ? parsed.pendingConsequence.statBacklashes
            .map((event) => event?.stat)
            .filter(
              (stat): stat is StatKey =>
                stat === "wit" || stat === "hearts" || stat === "wrath",
            )
        : [];

      const flags = parsed.flags ?? {};
      const crew = parsed.crew ?? {};
      const heartsProtected = ROMANCE_SHIELD_PAIRS.some(
        (pair) =>
          flags[pair.flag] === true &&
          pair.crew.every((crewId) => crew[crewId] === "aboard"),
      );

      return {
        started: parsed.started === true,
        stats: {
          wit: normalizeStat(stats.wit),
          hearts: normalizeStat(stats.hearts),
          wrath: normalizeStat(stats.wrath),
        },
        triggered: [...new Set(triggered)],
        heartsProtected,
      };
    } catch {
      continue;
    }
  }

  return null;
}

function getRiskLevel(
  value: number,
  wasTriggered: boolean,
  protectedExtreme = false,
): RiskLevel {
  if (protectedExtreme && (value === 0 || value === 10)) return "protected";
  if (wasTriggered || value === 0 || value === 10) return "critical";
  if (value <= 2 || value >= 8) return "warning";
  return "stable";
}

function getRiskCopy(
  key: StatKey,
  value: number,
  level: RiskLevel,
) {
  const meta = STAT_META[key];
  const eventName = value <= 2 ? meta.lowEvent : meta.highEvent;

  if (level === "protected") {
    return {
      state: "熱戀守護",
      detail: "人心極值不觸發反噬",
    };
  }

  if (level === "critical") {
    return {
      state: "反噬觸發",
      detail: `已觸發：${eventName}`,
    };
  }

  if (level === "warning") {
    const boundary = value <= 2 ? 0 : 10;
    return {
      state: `距極值 ${Math.abs(boundary - value)}`,
      detail: `接近：${eventName}`,
    };
  }

  return {
    state: "穩定",
    detail: "極值 0 / 10 觸發反噬",
  };
}

function StatIcon({ stat }: { stat: StatKey }) {
  if (stat === "wit") {
    return (
      <svg viewBox="0 0 48 48" role="img" aria-label="智謀圖示">
        <circle cx="24" cy="24" r="18" />
        <path d="M8 24h5M35 24h5M24 8v5M24 35v5" />
        <path d="M12 20c4-6 20-6 24 0-3 9-8 14-12 14S15 29 12 20Z" />
        <circle cx="24" cy="22" r="4" className={styles.iconFill} />
        <path d="m18 13 6-7 6 7M18 34l6 8 6-8" />
      </svg>
    );
  }

  if (stat === "hearts") {
    return (
      <svg viewBox="0 0 48 48" role="img" aria-label="人心圖示">
        <path d="M24 40S8 31 8 18c0-6 4-10 10-10 3 0 5 2 6 4 1-2 3-4 6-4 6 0 10 4 10 10 0 13-16 22-16 22Z" />
        <path d="M14 17c7 1 13 7 20 15M34 17c-7 1-13 7-20 15" />
        <path d="M18 11c0 8 12 17 12 26M30 11c0 8-12 17-12 26" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="神怒圖示">
      <path d="M24 6v30M15 8v10c0 5 4 8 9 8s9-3 9-8V8" />
      <path d="m10 12 5-6 5 6M28 12l5-6 5 6M19 38l5 5 5-5" />
      <path d="M6 34c4-4 8-4 12 0s8 4 12 0 8-4 12 0" />
      <path d="m37 18-5 6h5l-5 7" />
    </svg>
  );
}

export function StatHud() {
  const [snapshot, setSnapshot] = useState<StatSnapshot | null>(null);
  const signatureRef = useRef("");

  useEffect(() => {
    const sync = () => {
      const next = readSnapshot();
      const signature = next
        ? `${next.started}:${next.stats.wit}:${next.stats.hearts}:${next.stats.wrath}:${next.triggered.join(",")}:${next.heartsProtected}`
        : "empty";
      if (signature === signatureRef.current) return;
      signatureRef.current = signature;
      setSnapshot(next);
    };

    sync();
    const interval = window.setInterval(sync, 250);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  if (!snapshot?.started) return null;

  return (
    <section className={styles.hud} aria-label="極值反噬風險">
      {STAT_ORDER.map((key) => {
        const value = snapshot.stats[key];
        const level = getRiskLevel(
          value,
          snapshot.triggered.includes(key),
          key === "hearts" && snapshot.heartsProtected,
        );
        const copy = getRiskCopy(key, value, level);

        return (
          <article
            className={`${styles.card} ${styles[level]}`}
            data-stat={key}
            key={key}
            aria-label={`${STAT_META[key].label} ${value}，${copy.state}，${copy.detail}`}
          >
            <span className={styles.icon} aria-hidden="true">
              <StatIcon stat={key} />
            </span>
            <span className={styles.valueBlock}>
              <small>{STAT_META[key].label}</small>
              <strong>{value}</strong>
            </span>
            <span className={styles.state}>
              <i aria-hidden="true" />
              {copy.state}
            </span>
            <span className={styles.meter} aria-hidden="true">
              <span className={styles.lowZone} />
              <span className={styles.safeZone} />
              <span className={styles.highZone} />
              <i style={{ left: `${value * 10}%` }} />
            </span>
            <small className={styles.detail}>{copy.detail}</small>
          </article>
        );
      })}
    </section>
  );
}
