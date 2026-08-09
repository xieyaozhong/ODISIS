"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./OnboardingGuide.module.css";

type StatKey = "wit" | "hearts" | "wrath";

type GameSnapshot = {
  started: boolean;
  stats: Record<StatKey, number>;
};

type ContextToast = {
  eyebrow: string;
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

const GUIDE_KEY = "odisis-onboarding-v1";
const WARNING_KEY = "odisis-onboarding-warning-v1";
const MANIFEST_KEY = "odisis-onboarding-manifest-v1";

const STAT_META: Record<
  StatKey,
  {
    label: string;
    short: string;
    summary: string;
    lowEvent: string;
    highEvent: string;
  }
> = {
  wit: {
    label: "智謀",
    short: "智",
    summary: "解鎖計策與低傷亡路線，也可能讓你把所有人看成棋子。",
    lowEvent: "迷失航向",
    highEvent: "算盡眾人",
  },
  hearts: {
    label: "人心",
    short: "心",
    summary: "決定船員是否願意信任、合作與共同返航。",
    lowEvent: "眾叛親離",
    highEvent: "盲從成災",
  },
  wrath: {
    label: "神怒",
    short: "怒",
    summary: "代表眾神與海洋累積的敵意；高極值可能造成具名船員傷亡。",
    lowEvent: "失去敬畏",
    highEvent: "海神收債",
  },
};

const STEPS = [
  {
    eyebrow: "FIRST VOYAGE · 第一次啟航",
    title: "你的船由三股力量推動",
    body: "智謀、人心與神怒都不是單純越高越好。它們會改變選項、人物關係、傷亡與最後能抵達的伊薩卡。",
  },
  {
    eyebrow: "BALANCE · 平衡",
    title: "安全不在滿值，而在中間",
    body: "三值範圍是 0–10。3–7 為穩定，1–2 與 8–9 進入警戒；碰到 0 或 10，就會觸發極值反噬。",
  },
  {
    eyebrow: "CHOICE · 選擇",
    title: "你會看見變化，不會看見全部代價",
    body: "選項會說明你正在承擔的理由，數值、隱藏旗標、人物反應與後續支線則會在選擇後由故事揭曉。沒有唯一正解，只有你願意承擔的結果。",
  },
  {
    eyebrow: "SHIP · 船況",
    title: "招募不是獎勵，而是治理",
    body: "船位與貨艙都有限。新同伴會帶來能力，也會帶來食量、恐懼、衝突與規則成本；具名船員一旦死亡，會被記入未歸者石碑。",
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

function StatGlyph({ stat }: { stat: StatKey }) {
  if (stat === "wit") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="18" />
        <path d="M8 24h5M35 24h5M24 8v5M24 35v5" />
        <path d="M12 20c4-6 20-6 24 0-3 9-8 14-12 14S15 29 12 20Z" />
        <circle cx="24" cy="22" r="4" className={styles.glyphFill} />
        <path d="m18 13 6-7 6 7M18 34l6 8 6-8" />
      </svg>
    );
  }

  if (stat === "hearts") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 40S8 31 8 18c0-6 4-10 10-10 3 0 5 2 6 4 1-2 3-4 6-4 6 0 10 4 10 10 0 13-16 22-16 22Z" />
        <path d="M14 17c7 1 13 7 20 15M34 17c-7 1-13 7-20 15" />
        <path d="M18 11c0 8 12 17 12 26M30 11c0 8-12 17-12 26" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M24 6v30M15 8v10c0 5 4 8 9 8s9-3 9-8V8" />
      <path d="m10 12 5-6 5 6M28 12l5-6 5 6M19 38l5 5 5-5" />
      <path d="M6 34c4-4 8-4 12 0s8 4 12 0 8-4 12 0" />
      <path d="m37 18-5 6h5l-5 7" />
    </svg>
  );
}

function StatPrimer() {
  return (
    <div className={styles.statPrimer} aria-label="三項旅程數值">
      {(Object.keys(STAT_META) as StatKey[]).map((stat) => (
        <article className={styles.statPrimerCard} data-stat={stat} key={stat}>
          <span className={styles.statPrimerIcon}>
            <StatGlyph stat={stat} />
          </span>
          <strong>{STAT_META[stat].label}</strong>
          <p>{STAT_META[stat].summary}</p>
        </article>
      ))}
    </div>
  );
}

function RiskPrimer() {
  return (
    <div className={styles.riskPrimer}>
      <div className={styles.riskScale} aria-label="極值風險範圍">
        <span className={styles.dangerZone}>0</span>
        <span className={styles.warningZone}>1–2</span>
        <span className={styles.safeZone}>3–7</span>
        <span className={styles.warningZone}>8–9</span>
        <span className={styles.dangerZone}>10</span>
      </div>
      <div className={styles.riskLegend}>
        <span><i data-tone="danger" />反噬</span>
        <span><i data-tone="warning" />警戒</span>
        <span><i data-tone="safe" />穩定</span>
      </div>
      <p className={styles.wrathWarning}>
        <b>神怒特別危險：</b>抵達 10 時，海神可能直接奪走一至兩名具名船員；贖罪與受規則約束的特殊能力可以降低傷亡。
      </p>
    </div>
  );
}

function ChoicePrimer() {
  return (
    <div className={styles.choicePrimer}>
      <article>
        <span>下令之前</span>
        <strong>沿岸航行，約束最後的掠奪</strong>
        <div>
          <em data-stat="hearts">以船員安全為先</em>
          <em data-stat="wrath">拒絕褻瀆海神</em>
        </div>
      </article>
      <span className={styles.choiceArrow} aria-hidden="true">→</span>
      <article className={styles.hiddenCost}>
        <span>選擇之後</span>
        <strong>數值、人物、道具與支線</strong>
        <p>結果會立刻在當前場景揭露；你能判斷理由，但不能在下令前知道全部代價。</p>
      </article>
    </div>
  );
}

function ShipPrimer() {
  return (
    <div className={styles.shipPrimer}>
      <article>
        <span>9</span>
        <div>
          <strong>船員席位</strong>
          <p>部分人物占用一席以上；換員可能引發同伴跟隨離船。</p>
        </div>
      </article>
      <article>
        <span>8</span>
        <div>
          <strong>貨艙格數</strong>
          <p>道具會開啟特殊路線，也可能在危機中被消耗或沉入海中。</p>
        </div>
      </article>
      <article className={styles.memorialPrimer}>
        <span>†</span>
        <div>
          <strong>未歸者石碑</strong>
          <p>具名船員的死亡原因與發生場景會一直留到結局。</p>
        </div>
      </article>
    </div>
  );
}

function StepVisual({ step }: { step: number }) {
  if (step === 0) return <StatPrimer />;
  if (step === 1) return <RiskPrimer />;
  if (step === 2) return <ChoicePrimer />;
  return <ShipPrimer />;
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
    eyebrow: "FIRST WARNING · 首次警戒",
    title: `${meta.label}已進入警戒區`,
    body: `目前為 ${value}。再靠近極值將觸發「${event}」；留意主畫面的圖示、紅光與距極值提示。`,
    stat,
  };
}

export function OnboardingGuide() {
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [toast, setToast] = useState<ContextToast | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const guideOpenerRef = useRef<HTMLElement | null>(null);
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
    const interval = window.setInterval(sync, 300);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [guideOpen]);

  useEffect(() => {
    const showManifestTip = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.closest(".manifest-toggle")) return;
      if (!window.localStorage.getItem(GUIDE_KEY)) return;
      if (window.localStorage.getItem(MANIFEST_KEY)) return;

      window.localStorage.setItem(MANIFEST_KEY, "seen");
      setToast({
        eyebrow: "SHIP MANIFEST · 船況",
        title: "這裡不只是物品清單",
        body: "船況會記錄船位、貨艙、人物關係、死亡與離船。招募前先查看空位與可能被犧牲的同伴。",
      });
    };

    document.addEventListener("click", showManifestTip, true);
    return () => document.removeEventListener("click", showManifestTip, true);
  }, []);

  useEffect(() => {
    if (!guideOpen) return;
    const originalOverflow = document.body.style.overflow;
    const voyage = document.querySelector("main.odyssey");
    const fallbackFocusTarget = helpButtonRef.current;
    if (document.activeElement instanceof HTMLElement) {
      guideOpenerRef.current = document.activeElement;
    }
    document.body.style.overflow = "hidden";
    voyage?.setAttribute("inert", "");
    window.setTimeout(() => dialogRef.current?.focus(), 0);

    const keepFocusInDialog = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        window.localStorage.setItem(GUIDE_KEY, "skipped");
        setGuideOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("inert"));
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", keepFocusInDialog);

    return () => {
      document.body.style.overflow = originalOverflow;
      voyage?.removeAttribute("inert");
      window.removeEventListener("keydown", keepFocusInDialog);
      const returnFocus = guideOpenerRef.current?.isConnected
        ? guideOpenerRef.current
        : fallbackFocusTarget;
      window.setTimeout(() => returnFocus?.focus({ preventScroll: true }), 0);
    };
  }, [guideOpen]);

  function finishGuide(status: "completed" | "skipped") {
    window.localStorage.setItem(GUIDE_KEY, status);
    setGuideOpen(false);
  }

  function replayGuide() {
    if (document.activeElement instanceof HTMLElement) {
      guideOpenerRef.current = document.activeElement;
    }
    setToast(null);
    setStep(0);
    setGuideOpen(true);
  }

  if (!snapshot?.started) return null;

  const current = STEPS[step];

  return (
    <>
      <button
        className={styles.helpButton}
        type="button"
        onClick={replayGuide}
        aria-label="重新觀看航海教學"
        title="重新觀看航海教學"
        ref={helpButtonRef}
      >
        <span aria-hidden="true">?</span>
        <small>航海教學</small>
      </button>

      {toast && !guideOpen && (
        <aside
          className={styles.contextToast}
          data-stat={toast.stat}
          role="status"
          aria-live="polite"
        >
          <button type="button" onClick={() => setToast(null)} aria-label="關閉提示">×</button>
          <small>{toast.eyebrow}</small>
          <strong>{toast.title}</strong>
          <p>{toast.body}</p>
        </aside>
      )}

      {guideOpen && (
        <div className={styles.overlay} role="presentation">
          <div className={styles.ambient} aria-hidden="true" />
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="onboarding-title"
            aria-describedby="onboarding-body"
            ref={dialogRef}
            tabIndex={-1}
          >
            <header className={styles.header}>
              <div>
                <small>{current.eyebrow}</small>
                <span>{step + 1} / {STEPS.length}</span>
              </div>
              <button type="button" onClick={() => finishGuide("skipped")}>
                跳過教學
              </button>
            </header>

            <div className={styles.progress} aria-hidden="true">
              {STEPS.map((_, index) => (
                <i className={index <= step ? styles.progressActive : ""} key={index} />
              ))}
            </div>

            <div className={styles.copy}>
              <h2 id="onboarding-title">{current.title}</h2>
              <p id="onboarding-body">{current.body}</p>
            </div>

            <StepVisual step={step} />

            <footer className={styles.footer}>
              <button
                className={styles.backButton}
                type="button"
                disabled={step === 0}
                onClick={() => setStep((currentStep) => Math.max(0, currentStep - 1))}
              >
                上一步
              </button>
              <p>教學不會替你選擇，只會讓你看懂代價。</p>
              {step < STEPS.length - 1 ? (
                <button
                  className={styles.nextButton}
                  type="button"
                  onClick={() => setStep((currentStep) => currentStep + 1)}
                >
                  下一步 <span aria-hidden="true">→</span>
                </button>
              ) : (
                <button
                  className={styles.nextButton}
                  type="button"
                  onClick={() => finishGuide("completed")}
                >
                  我已明白，繼續航行 <span aria-hidden="true">→</span>
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
