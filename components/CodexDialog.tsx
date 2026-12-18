"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import type { Codex } from "./codex";
import { CREW_CATALOG, type CrewId } from "./fleet-engine";
import type { InstallState } from "./pwa";
import { TRIALS, type TrialId } from "./trials/trial-core.ts";
import styles from "./CodexDialog.module.css";

type Tab = "endings" | "crew" | "trials" | "guide";

export type EndingEntry = {
  id: string;
  number: string;
  title: string;
  location: string;
  epithet: string;
  caption: string;
  focal: string;
  hidden: boolean;
};

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "endings", label: "結局圖鑑" },
  { id: "crew", label: "船員圖鑑" },
  { id: "trials", label: "試煉場" },
  { id: "guide", label: "玩法說明" },
];

// Vague enough to keep the surprise, specific enough to aim for.
const ENDING_HINTS: Record<string, string> = {
  e1: "回到家的人，也得記得怎麼放下弓。",
  e2: "如果每一場勝利，都用血來換。",
  e3: "有人願意給你永遠不老的日子。",
  e4: "對海神說了太多次「不」。",
  e5: "不只自己回來，而是帶著所有人。",
  e6: "讓神諭坐到凡人的桌邊，卻不讓它做主。",
  e7: "讓相愛的人一起立下規則。",
};

const KIND_LABEL: Record<string, string> = { mortal: "凡人", mythic: "神話" };

type Props = {
  tab: Tab;
  codex: Codex;
  endings: EndingEntry[];
  endingArt: { src: string; srcSet: string };
  install: InstallState;
  onTab: (tab: Tab) => void;
  onClose: () => void;
  onPractice: (id: TrialId) => void;
};

export function CodexDialog({ tab, codex, endings, endingArt, install, onTab, onClose, onPractice }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const crewIds = Object.keys(CREW_CATALOG) as CrewId[];
  const reached = endings.filter((ending) => codex.endings[ending.id]).length;

  return createPortal(
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="codex-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>
              航海誌・已出航 {codex.voyages} 次
            </p>
            <h2 className={styles.title} id="codex-title">
              {TABS.find((entry) => entry.id === tab)?.label}
            </h2>
          </div>
          <button ref={closeRef} className={styles.close} type="button" onClick={onClose} aria-label="關閉">
            ×
          </button>
        </header>

        <div className={styles.tabs} role="tablist" aria-label="圖鑑分頁">
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={tab === entry.id}
              className={styles.tab}
              onClick={() => onTab(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <div className={styles.body} role="tabpanel">
          {tab === "endings" ? (
            <>
              <p className={styles.summary}>
                已抵達 {reached} / {endings.length} 種結局。結局會在每次抵達時記錄，重新啟航也不會消失。
              </p>
              <ul className={styles.endingGrid}>
                {endings.map((ending) => {
                  const record = codex.endings[ending.id];
                  return (
                    <li key={ending.id} className={record ? styles.ending : `${styles.ending} ${styles.locked}`}>
                      <div className={styles.endingArt}>
                        {record ? (
                          <img
                            src={endingArt.src}
                            srcSet={endingArt.srcSet}
                            sizes="(max-width: 720px) 100vw, 360px"
                            alt=""
                            loading="lazy"
                            decoding="async"
                            style={{ objectPosition: ending.focal }}
                          />
                        ) : (
                          <span aria-hidden="true">？</span>
                        )}
                      </div>
                      <p className={styles.endingNumber}>
                        {ending.hidden ? "隱藏結局 " : "結局 "}
                        {ending.number}
                      </p>
                      <h3 className={styles.endingTitle}>{record ? ending.title : "尚未抵達"}</h3>
                      <p className={styles.endingText}>
                        {record ? ending.epithet : ENDING_HINTS[ending.id] ?? "繼續航行。"}
                      </p>
                      {record ? (
                        <p className={styles.meta}>
                          {ending.location}・首次 {record.first}・共 {record.count} 次
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {tab === "crew" ? (
            <>
              <p className={styles.summary}>
                已同行 {Object.keys(codex.crew).length} / {crewIds.length} 人。有人在航程中殞落，石碑會記得。
              </p>
              <ul className={styles.crewGrid}>
                {crewIds.map((id) => {
                  const crew = CREW_CATALOG[id];
                  const record = codex.crew[id];
                  return (
                    <li
                      key={id}
                      className={record ? styles.crew : `${styles.crew} ${styles.locked}`}
                      style={{ ["--accent" as string]: record ? crew.accent : "rgba(238,232,219,0.2)" }}
                    >
                      <span className={styles.sigil} aria-hidden="true">
                        {record ? crew.sigil : "？"}
                      </span>
                      <div>
                        <h3 className={styles.crewName}>
                          {record ? crew.name : "尚未同行"}
                          {record === "lost" ? <em className={styles.lost}>曾殞落</em> : null}
                        </h3>
                        <p className={styles.meta}>
                          {record
                            ? `${crew.role}・${crew.origin}・${KIND_LABEL[crew.kind] ?? crew.kind}`
                            : `${KIND_LABEL[crew.kind] ?? ""}船員・身分未明`}
                        </p>
                        {record ? <p className={styles.crewTrait}>{crew.trait}</p> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {tab === "trials" ? (
            <>
              <p className={styles.summary}>
                航程中遇過的試煉會在這裡開放練習。練習不影響任何航程，只會刷新最佳紀錄。
              </p>
              <ul className={styles.trialList}>
                {(Object.keys(TRIALS) as TrialId[]).map((id) => {
                  const trial = TRIALS[id];
                  const best = codex.trials[id];
                  const unlocked = best !== undefined;
                  return (
                    <li key={id} className={unlocked ? styles.trial : `${styles.trial} ${styles.locked}`}>
                      <div>
                        <p className={styles.endingNumber}>{trial.kicker}</p>
                        <h3 className={styles.endingTitle}>{trial.title}</h3>
                        <p className={styles.endingText}>{unlocked ? trial.teaser : "在航程中抵達這一歌後開放練習。"}</p>
                        <p className={styles.trialStars} aria-label={`最佳 ${best ?? 0} 星`}>
                          {[0, 1, 2].map((index) => (
                            <span key={index} data-on={unlocked && index < (best ?? 0)}>
                              ★
                            </span>
                          ))}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={styles.practice}
                        disabled={!unlocked}
                        onClick={() => onPractice(id)}
                      >
                        {trial.kind === "battle" ? "再戰" : "練習"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {tab === "guide" ? (
            <div className={styles.guide}>
              <section>
                <h3>三值與反噬</h3>
                <p>
                  智謀、人心、神怒都從 5 開始，範圍 0–10。每個選擇都會推動它們；任何一項落到 0 或衝到 10，就會觸發「極值反噬」——船員可能受傷、離船，甚至喪命。配樂也會隨局勢變得更急。
                </p>
              </section>
              <section>
                <h3>船位與貨艙</h3>
                <p>
                  船上有 9 個船位、8 格貨艙。招募新船員要先空出船位；貨艙裡的物品會解鎖特定選項，也可能在關鍵時刻被消耗。
                </p>
              </section>
              <section>
                <h3>船員事件與派遣</h3>
                <p>
                  17 名船員各有個人事件與彼此的牽絆。派遣與衝突選擇會決定由誰去面對危險，他們的去留會寫進結局的弔念石碑。
                </p>
              </section>
              <section>
                <h3>試煉與戰役</h3>
                <p>
                  獨眼巨人洞穴、斯庫拉海峽、十二斧與宮門之戰各有一場可選的小遊戲。兩星可讓最失衡的數值回穩 1，三星讓兩項各回穩 1；略過不影響劇情。
                </p>
              </section>
              <section>
                <h3>結局</h3>
                <p>共有五種結局與兩種隱藏結局。每次抵達都會記進結局圖鑑，重新啟航也不會消失。</p>
              </section>
              <section>
                <h3>聲音</h3>
                <p>
                  每一段航程都有自己的原創主題曲，試煉與戰役另有戰鬥配樂，結局則有安魂曲與歸來曲。每做一個選擇，都會響起一聲弓弦。右上角可以隨時關掉聲音。
                </p>
              </section>
              <section>
                <h3>安裝成 App</h3>
                <p>
                  {install.standalone
                    ? "你正在以 App 模式遊玩，離線時也能繼續航行。"
                    : install.ios
                      ? "在 Safari 點「分享」→「加入主畫面」，就能像 App 一樣全螢幕遊玩；第一次開啟後即可離線遊玩。"
                      : "在 Chrome 或 Edge 的網址列點「安裝」圖示（或下方按鈕），就能加到桌面與主畫面；第一次開啟後即可離線遊玩。"}
                </p>
                {install.canPrompt ? (
                  <button type="button" className={styles.practice} onClick={install.prompt}>
                    安裝成 App
                  </button>
                ) : null}
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
