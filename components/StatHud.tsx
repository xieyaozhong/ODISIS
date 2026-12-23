"use client";

import styles from "./StatHud.module.css";

type StatKey = "wit" | "hearts" | "wrath";
type RiskLevel = "stable" | "warning" | "critical" | "protected";

type StatSnapshot = {
  started: boolean;
  stats: Record<StatKey, number>;
  triggered: StatKey[];
  heartsProtected: boolean;
};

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

export type StatHudVoyage = {
  started?: boolean;
  stats?: Partial<Record<StatKey, unknown>>;
  pendingConsequence?: {
    statBacklashes?: Array<{ stat?: unknown }>;
  } | null;
  flags?: Record<string, unknown>;
  crew?: Record<string, unknown>;
};

function snapshotFrom(voyage: StatHudVoyage): StatSnapshot {
  const stats = voyage.stats ?? {};
  const triggered = Array.isArray(voyage.pendingConsequence?.statBacklashes)
    ? voyage.pendingConsequence.statBacklashes
        .map((event) => event?.stat)
        .filter(
          (stat): stat is StatKey =>
            stat === "wit" || stat === "hearts" || stat === "wrath",
        )
    : [];

  const flags = voyage.flags ?? {};
  const crew = voyage.crew ?? {};
  const heartsProtected = ROMANCE_SHIELD_PAIRS.some(
    (pair) =>
      flags[pair.flag] === true &&
      pair.crew.every((crewId) => crew[crewId] === "aboard"),
  );

  return {
    started: voyage.started === true,
    stats: {
      wit: normalizeStat(stats.wit),
      hearts: normalizeStat(stats.hearts),
      wrath: normalizeStat(stats.wrath),
    },
    triggered: [...new Set(triggered)],
    heartsProtected,
  };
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

/** What to say beside the number; nothing at all while the stat is safely in the middle. */
function getRiskNote(key: StatKey, value: number, level: RiskLevel, wasTriggered: boolean) {
  const meta = STAT_META[key];
  if (level === "protected") return "熱戀守護";
  if (wasTriggered) return "已反噬";
  if (level === "critical") return value === 0 ? meta.lowEvent : meta.highEvent;
  if (level === "warning") {
    const low = value <= 2;
    return `再${low ? "降" : "升"} ${low ? value : 10 - value}：${low ? meta.lowEvent : meta.highEvent}`;
  }
  return "";
}

type Props = {
  voyage: StatHudVoyage;
  /** What the choice being revealed just did to each stat. */
  change?: Partial<Record<StatKey, number>> | null;
};

/** The three gauges between the picture and the text. */
export function StatHud({ voyage, change }: Props) {
  const snapshot = snapshotFrom(voyage);

  if (!snapshot.started) return null;

  return (
    <section className={styles.hud} aria-label="智謀、人心與神怒，碰到 0 或 10 會觸發反噬">
      {STAT_ORDER.map((key) => {
        const value = snapshot.stats[key];
        const wasTriggered = snapshot.triggered.includes(key);
        const level = getRiskLevel(value, wasTriggered, key === "hearts" && snapshot.heartsProtected);
        const note = getRiskNote(key, value, level, wasTriggered);
        // after a backlash the stat is back at 5, so the step it took says nothing
        const delta = wasTriggered ? 0 : (change?.[key] ?? 0);
        const before = Math.max(0, Math.min(10, value - delta));

        return (
          <div className={styles.gauge} data-stat={key} data-level={level} key={key}>
            <span className={styles.label}>{STAT_META[key].label}</span>
            <strong className={styles.value}>
              {value}
              <span className={styles.outOf}> / 10</span>
            </strong>
            {delta !== 0 ? (
              <em className={styles.delta} key={`${value}:${delta}`}>
                {delta > 0 ? "+" : "−"}
                {Math.abs(delta)}
              </em>
            ) : null}
            {note ? <span className={styles.note}>{note}</span> : null}
            <span className={styles.scale} aria-hidden="true">
              {delta !== 0 ? (
                <i
                  className={styles.trail}
                  key={`${before}:${value}`}
                  data-direction={delta > 0 ? "up" : "down"}
                  style={{ left: `${Math.min(before, value) * 10}%`, width: `${Math.abs(value - before) * 10}%` }}
                />
              ) : null}
              <i className={styles.marker} style={{ left: `${value * 10}%` }} />
            </span>
          </div>
        );
      })}
    </section>
  );
}
