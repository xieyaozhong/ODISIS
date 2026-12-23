"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import { type ReactNode, Suspense } from "react";

import { ConfirmButton } from "./ConfirmButton";
import styles from "./Landing.module.css";

type CodexTab = "endings" | "crew" | "trials" | "guide";

type Props = {
  art: { src: string; srcSet: string };
  /** The painting's moving layer, when animation is on. */
  living: ReactNode;
  tools: ReactNode;
  /** Where the saved voyage stopped, if there is one. */
  savedAt: string | null;
  found: Record<"endings" | "crew" | "trials", { have: number; of: number }>;
  onBegin: () => void;
  onContinue: () => void;
  onCodex: (tab: CodexTab) => void;
  /** Offered only where the browser can install the game. */
  onInstall: (() => void) | null;
};

/** Object-position of the opening painting; the living layer needs the same one. */
export const LANDING_FOCAL = "36% 50%";

export function Landing({ art, living, tools, savedAt, found, onBegin, onContinue, onCodex, onInstall }: Props) {
  return (
    <section className={styles.landing} aria-labelledby="landing-title" data-landing>
      <div className={styles.scene}>
        <img
          className={styles.painting}
          src={art.src}
          srcSet={art.srcSet}
          sizes="(max-width: 720px) 180vw, (max-width: 1040px) 140vw, max(100vw, 160vh)"
          width={1672}
          height={941}
          fetchPriority="high"
          alt="奧德修斯站在黑船船首，回望燃燒的特洛伊，十一艘船跟在後面"
          style={{ objectPosition: LANDING_FOCAL }}
        />
        <Suspense fallback={null}>{living}</Suspense>
      </div>

      <header className={styles.top}>
        <span className="wordmark">Odysseus</span>
        {tools}
      </header>

      <div className={styles.words}>
        <h1 id="landing-title">
          <span>戰爭結束了。</span>
          <span>回家，才是考驗。</span>
        </h1>
        <p className={styles.lede}>
          你是奧德修斯。海神記得你的傲慢，同伴記得你的每道命令，而伊薩卡已等了二十年。每一個選擇，都會改寫歸途。
        </p>
        <div className={styles.actions}>
          {savedAt ? (
            <>
              <button className="primary-cta" type="button" onClick={onContinue}>
                繼續航行
              </button>
              <p className={styles.saved}>
                停在{savedAt}
                <ConfirmButton
                  className={styles.again}
                  question="目前的航程會清空，圖鑑不受影響。"
                  confirmLabel="重新啟航"
                  onConfirm={onBegin}
                >
                  重新啟航
                </ConfirmButton>
              </p>
            </>
          ) : (
            <>
              <button className="primary-cta" type="button" onClick={onBegin}>
                啟航
              </button>
              <p className={styles.saved}>七種結局，進度會自動保存</p>
            </>
          )}
        </div>
      </div>

      <div className="frieze" aria-hidden="true" />
      <nav className={styles.shelf} aria-label="航海誌">
        <button type="button" onClick={() => onCodex("endings")}>
          結局
          <small>
            {found.endings.have}/{found.endings.of}
          </small>
        </button>
        <button type="button" onClick={() => onCodex("crew")}>
          船員
          <small>
            {found.crew.have}/{found.crew.of}
          </small>
        </button>
        <button type="button" onClick={() => onCodex("trials")}>
          試煉
          <small>
            {found.trials.have}/{found.trials.of}
          </small>
        </button>
        <button type="button" onClick={() => onCodex("guide")}>
          玩法
        </button>
        {onInstall ? (
          <button type="button" onClick={onInstall}>
            安裝成 App
          </button>
        ) : null}
        <p>取材自荷馬史詩《奧德賽》的原創互動冒險，非官方電影改編</p>
      </nav>
    </section>
  );
}
