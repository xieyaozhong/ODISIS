"use client";

import { useEffect, useRef, useState } from "react";

import { CrewTondo } from "./crew/CrewTondo";
import { Icon } from "./icons";
import styles from "./OnboardingGuide.module.css";

type StatKey = "wit" | "hearts" | "wrath";

type GameSnapshot = {
  started: boolean;
  stats: Record<StatKey, number>;
};

type ContextToast = {
  title: string;
  body: string;
  stat?: StatKey;
};

const GAME_STORAGE_KEYS = [
  "odisis-voyage-v6",
  "odisis-voyage-v5",
  "odisis-voyage-v4",
  "odisis-voyage-v3",
  "odisis-voyage-v2",
  "odisis-voyage-v1",
];

const VOYAGE_SAVED_EVENT = "odisis:voyage-saved";
const GUIDE_KEY = "odisis-onboarding-v1";
const WARNING_KEY = "odisis-onboarding-warning-v1";

/** Opens the tutorial again from the voyage's menu. */
export const OPEN_GUIDE_EVENT = "odisis:open-guide";

const STAT_META: Record<
  StatKey,
  {
    label: string;
    summary: string;
    lowEvent: string;
    highEvent: string;
  }
> = {
  wit: {
    label: "智謀",
    summary: "解鎖計策和傷亡較低的路，也可能讓你把所有人看成棋子。",
    lowEvent: "迷失航向",
    highEvent: "算盡眾人",
  },
  hearts: {
    label: "人心",
    summary: "決定船員願不願意信任你、彼此合作、一起回家。",
    lowEvent: "眾叛親離",
    highEvent: "盲從成災",
  },
  wrath: {
    label: "神怒",
    summary: "眾神與海洋累積的敵意。太高時，有名字的船員會因此喪命。",
    lowEvent: "失去敬畏",
    highEvent: "海神收債",
  },
};

const STEPS = [
  {
    title: "三股力量推動你的船",
    body: "智謀、人心、神怒都不是越高越好。它們會改變選項、傷亡，還有你最後抵達的是哪一個伊薩卡。",
  },
  {
    title: "安全在中間，不在滿值",
    body: "三值都在 0 到 10 之間。快碰到兩端時，尺規會發熱；真的碰到 0 或 10，就會觸發反噬，再回到 5。",
  },
  {
    title: "每個選擇都是一次放弦",
    body: "選項只會透露方向，人物的反應和後來的岔路要等故事揭曉。沒有標準答案，只有你願意承擔的結果。",
  },
  {
    title: "船上的位子有限",
    body: "黑帆號有 9 個船位、8 格貨艙。新同伴帶來能力，也帶來恐懼和衝突；死去的人，名字會刻在結局的石碑上。",
  },
] as const;

function normalizeStat(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 5;
  return Math.max(0, Math.min(10, Math.round(value)));
}

function readGameSnapshot(): GameSnapshot | null {
  for (const key of GAME_STORAGE_KEYS) {
    const saved = window.localStorage.getItem(key);
    if (!saved) continue;

    try {
      const parsed = JSON.parse(saved) as {
        started?: unknown;
        stats?: Partial<Record<StatKey, unknown>>;
      };
      const stats = parsed.stats ?? {};
      return {
        started: parsed.started === true,
        stats: {
          wit: normalizeStat(stats.wit),
          hearts: normalizeStat(stats.hearts),
          wrath: normalizeStat(stats.wrath),
        },
      };
    } catch {
      continue;
    }
  }

  return null;
}

function StepVisual({ step }: { step: number }) {
  if (step === 0) {
    return (
      <dl className={styles.stats}>
        {(Object.keys(STAT_META) as StatKey[]).map((stat) => (
          <div key={stat}>
            <dt>{STAT_META[stat].label}</dt>
            <dd>{STAT_META[stat].summary}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (step === 1) {
    return (
      <div className={styles.ruler} role="img" aria-label="0 與 10 會反噬，1 到 2 和 8 到 9 要小心，3 到 7 平安">
        <div className={styles.scale} aria-hidden="true">
          <i />
        </div>
        <ol aria-hidden="true">
          {Array.from({ length: 11 }, (_, value) => (
            <li key={value}>{value}</li>
          ))}
        </ol>
        <p aria-hidden="true">
          <span>反噬</span>
          <span>平安</span>
          <span>反噬</span>
        </p>
      </div>
    );
  }
  if (step === 2) {
    return (
      <div className={styles.sample}>
        <b aria-hidden="true">α</b>
        <div>
          <strong>沿岸航行，約束最後的掠奪</strong>
          <span>慢一點回家，也不讓勝利變成新的詛咒。</span>
        </div>
        <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 14 Q 62 30 100 14" />
        </svg>
      </div>
    );
  }
  return (
    <ul className={styles.crew}>
      {(["captain", "eurylocus", "antiphus", "perimedes", "polites"] as const).map((id) => (
        <li key={id}>
          <CrewTondo id={id} size={76} />
        </li>
      ))}
    </ul>
  );
}

function warningToastFor(snapshot: GameSnapshot): ContextToast | null {
  const orderedStats: StatKey[] = ["wrath", "hearts", "wit"];
  const stat = orderedStats.find((key) => {
    const value = snapshot.stats[key];
    return value <= 2 || value >= 8;
  });
  if (!stat) return null;

  const value = snapshot.stats[stat];
  const meta = STAT_META[stat];
  const event = value <= 2 ? meta.lowEvent : meta.highEvent;
  return {
    title: `${meta.label}快到盡頭了`,
    body: `現在是 ${value}。再往同一邊走，就會觸發「${event}」。畫下方的尺規會一直提醒你。`,
    stat,
  };
}

export function OnboardingGuide() {
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [toast, setToast] = useState<ContextToast | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const guideOpenedRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      const next = readGameSnapshot();
      setSnapshot(next);

      if (
        next?.started &&
        !guideOpenedRef.current &&
        !window.localStorage.getItem(GUIDE_KEY)
      ) {
        guideOpenedRef.current = true;
        setStep(0);
        setGuideOpen(true);
        return;
      }

      if (
        next?.started &&
        !guideOpen &&
        window.localStorage.getItem(GUIDE_KEY) &&
        !window.localStorage.getItem(WARNING_KEY)
      ) {
        const warning = warningToastFor(next);
        if (warning) {
          window.localStorage.setItem(WARNING_KEY, "seen");
          setToast(warning);
        }
      }
    };

    sync();
    // The game announces each save; other tabs are covered by "storage".
    window.addEventListener(VOYAGE_SAVED_EVENT, sync);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);

    return () => {
      window.removeEventListener(VOYAGE_SAVED_EVENT, sync);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [guideOpen]);

  useEffect(() => {
    const open = () => {
      setToast(null);
      setStep(0);
      setGuideOpen(true);
    };
    window.addEventListener(OPEN_GUIDE_EVENT, open);
    return () => window.removeEventListener(OPEN_GUIDE_EVENT, open);
  }, []);

  useEffect(() => {
    if (!guideOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => dialogRef.current?.focus(), 0);

    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      window.localStorage.setItem(GUIDE_KEY, "skipped");
      setGuideOpen(false);
    };
    window.addEventListener("keydown", closeWithEscape);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", closeWithEscape);
    };
  }, [guideOpen]);

  function finishGuide(status: "completed" | "skipped") {
    window.localStorage.setItem(GUIDE_KEY, status);
    setGuideOpen(false);
  }

  if (!snapshot?.started) return null;

  const current = STEPS[step];

  return (
    <>
      {toast && !guideOpen && (
        <aside className={styles.toast} role="status" aria-live="polite">
          <div>
            <strong>{toast.title}</strong>
            <p>{toast.body}</p>
          </div>
          <button type="button" onClick={() => setToast(null)} aria-label="關閉提示">
            <Icon name="close" />
          </button>
        </aside>
      )}

      {guideOpen && (
        <div className={styles.overlay} role="presentation">
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="onboarding-title"
            aria-describedby="onboarding-body"
            ref={dialogRef}
            tabIndex={-1}
          >
            <div className={styles.copy} key={step}>
              <h2 id="onboarding-title">{current.title}</h2>
              <p id="onboarding-body">{current.body}</p>
              <StepVisual step={step} />
            </div>

            <div className={styles.progress} role="img" aria-label={`第 ${step + 1} 步，共 ${STEPS.length} 步`}>
              {STEPS.map((_, index) => (
                <i data-done={index <= step || undefined} key={index} />
              ))}
            </div>

            <footer className={styles.footer}>
              {step === 0 ? (
                <button className="secondary-cta" type="button" onClick={() => finishGuide("skipped")}>
                  跳過教學
                </button>
              ) : (
                <button className="secondary-cta" type="button" onClick={() => setStep(step - 1)}>
                  上一步
                </button>
              )}
              {step < STEPS.length - 1 ? (
                <button className="primary-cta" type="button" onClick={() => setStep(step + 1)}>
                  下一步
                </button>
              ) : (
                <button className="primary-cta" type="button" onClick={() => finishGuide("completed")}>
                  開始航行
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
