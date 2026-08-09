export type StatRiskKey = "wit" | "hearts" | "wrath";
export type StatExtreme = "minimum" | "maximum";
export type RiskLevel = "stable" | "warning" | "critical" | "protected";

export const STAT_RISK_META: Record<
  StatRiskKey,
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

export function getStatRiskLevel(
  value: number,
  wasTriggered: boolean,
  protectedExtreme = false,
): RiskLevel {
  if (protectedExtreme && (value === 0 || value === 10)) return "protected";
  if (wasTriggered || value === 0 || value === 10) return "critical";
  if (value <= 2 || value >= 8) return "warning";
  return "stable";
}

export function getStatRiskCopy(
  key: StatRiskKey,
  value: number,
  level: RiskLevel,
  triggeredExtreme?: StatExtreme,
) {
  const meta = STAT_RISK_META[key];
  const eventName =
    triggeredExtreme === "minimum" ||
    (!triggeredExtreme && value <= 2)
      ? meta.lowEvent
      : meta.highEvent;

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
