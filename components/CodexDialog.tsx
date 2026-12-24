"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import type { Codex } from "./codex";
import { CrewTondo } from "./crew/CrewTondo";
import { CREW_CATALOG, type CrewId } from "./fleet-engine";
import { Icon } from "./icons";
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
  { id: "endings", label: "結局" },
  { id: "crew", label: "船員" },
  { id: "trials", label: "試煉" },
  { id: "guide", label: "玩法" },
];

// Where each ending happens on the endings painting: centre and reach, in
// percent of its width and height. The painting lights up there once reached.
const ENDING_PLACES: Record<string, { x: number; y: number; r: number }> = {
  e1: { x: 15, y: 54, r: 17 },
  e2: { x: 31, y: 68, r: 12 },
  e3: { x: 48, y: 47, r: 13 },
  e4: { x: 65, y: 72, r: 13 },
  e5: { x: 77, y: 36, r: 13 },
  e6: { x: 86, y: 71, r: 13 },
  e7: { x: 93, y: 33, r: 11 },
};

const litMask = (ids: string[]) =>
  ids
    .map((id) => {
      const { x, y, r } = ENDING_PLACES[id];
      // the painting is 1.78 times as wide as it is tall
      return `radial-gradient(${r}% ${r * 1.78}% at ${x}% ${y}%, #000 35%, transparent)`;
    })
    .join(",") || "linear-gradient(transparent, transparent)";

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

type Props = {
  tab: Tab;
  codex: Codex;
  endings: EndingEntry[];
  endingArt: { src: string; srcSet: string };
  trialArt: (id: TrialId) => { src: string; srcSet: string; focal: string };
  install: InstallState;
  onTab: (tab: Tab) => void;
  onClose: () => void;
  onPractice: (id: TrialId) => void;
};

export function CodexDialog({ tab, codex, endings, endingArt, trialArt, install, onTab, onClose, onPractice }: Props) {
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
  const reached = endings.filter((ending) => codex.endings[ending.id]).map((ending) => ending.id);
  const lit = litMask(reached);

  return createPortal(
    <div className={styles.page} role="dialog" aria-modal="true" aria-labelledby="codex-title">
      <header className={styles.header}>
        <h2 className={styles.title} id="codex-title">
          航海誌
        </h2>
        <div className={styles.tabs} role="tablist" aria-label="航海誌分頁">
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
        <button ref={closeRef} className={styles.close} type="button" onClick={onClose} aria-label="關閉航海誌">
          <Icon name="close" />
        </button>
      </header>

      <div className={styles.scroll} key={tab}>
        <div className={styles.body} role="tabpanel">
          {tab === "endings" ? (
            <>
              <div className={styles.panorama}>
                <div className={styles.painting}>
                  <img
                    className={styles.unlit}
                    src={endingArt.src}
                    srcSet={endingArt.srcSet}
                    sizes="(max-width: 720px) 700px, 1180px"
                    alt={`結局全景，已點亮 ${reached.length} 處，共 ${endings.length} 處`}
                    decoding="async"
                  />
                  <img
                    className={styles.lit}
                    src={endingArt.src}
                    srcSet={endingArt.srcSet}
                    sizes="(max-width: 720px) 700px, 1180px"
                    alt=""
                    decoding="async"
                    style={{ WebkitMaskImage: lit, maskImage: lit }}
                  />
                  {endings.map((ending) => (
                    <span
                      key={ending.id}
                      className={styles.pin}
                      data-lit={reached.includes(ending.id) || undefined}
                      style={{ left: ENDING_PLACES[ending.id].x + "%", top: ENDING_PLACES[ending.id].y + "%" }}
                      aria-hidden="true"
                    >
                      {ending.number}
                    </span>
                  ))}
                </div>
              </div>
              <p className={styles.summary}>
                {reached.length === 0
                  ? "每走到一種結局，這幅畫就會亮起一角。"
                  : `已走到 ${endings.length} 種結局裡的 ${reached.length} 種，出航 ${codex.voyages} 次。`}
              </p>
              <ul className={styles.endings}>
                {endings.map((ending) => {
                  const record = codex.endings[ending.id];
                  return (
                    <li key={ending.id} data-locked={!record || undefined}>
                      <span className={styles.numeral} aria-hidden="true">
                        {ending.number}
                      </span>
                      <div>
                        <h3>{record ? ending.title : ending.hidden ? "隱藏的結局" : "還沒走到"}</h3>
                        <p>{record ? ending.epithet : ENDING_HINTS[ending.id] ?? "繼續航行。"}</p>
                        {record ? (
                          <small>
                            {ending.location}，{record.first} 首次抵達，共 {record.count} 次
                          </small>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {tab === "crew" ? (
            <>
              <p className={styles.summary}>
                {crewIds.length} 人裡，你和 {Object.keys(codex.crew).length} 人同行過。碎掉的陶盤，是曾經殞落的人。
              </p>
              <ul className={styles.crew}>
                {crewIds.map((id) => {
                  const crew = CREW_CATALOG[id];
                  const record = codex.crew[id];
                  return (
                    <li key={id} data-locked={!record || undefined}>
                      <CrewTondo id={id} size={148} state={record ?? "unknown"} />
                      <h3>{record ? crew.name : "還沒同行"}</h3>
                      <small>
                        {record ? `${crew.origin}的${crew.role}` : crew.kind === "mythic" ? "神話中的人物" : "凡人船員"}
                      </small>
                      {record ? <p>{crew.trait}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {tab === "trials" ? (
            <>
              <p className={styles.summary}>航程中遇過的試煉會開放在這裡練習，不影響任何航程，只會刷新最佳紀錄。</p>
              <ul className={styles.trials}>
                {(Object.keys(TRIALS) as TrialId[]).map((id) => {
                  const trial = TRIALS[id];
                  const best = codex.trials[id];
                  const unlocked = best !== undefined;
                  const art = trialArt(id);
                  return (
                    <li key={id} data-locked={!unlocked || undefined}>
                      <img
                        src={art.src}
                        srcSet={art.srcSet}
                        sizes="(max-width: 720px) 140vw, 760px"
                        alt=""
                        loading="lazy"
                        decoding="async"
                        style={{ objectPosition: art.focal }}
                        data-trial={id}
                      />
                      <div>
                        <h3>{trial.title}</h3>
                        <p>{unlocked ? trial.teaser : "在航程中抵達這一歌後開放。"}</p>
                        {unlocked ? (
                          <span className={styles.stars} role="img" aria-label={`最佳 ${best} 星`}>
                            {[0, 1, 2].map((index) => (
                              <span key={index} data-on={index < best || undefined} aria-hidden="true">
                                ★
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </div>
                      {unlocked ? (
                        <button type="button" className="primary-cta" onClick={() => onPractice(id)}>
                          {trial.kind === "battle" ? "再戰" : "練習"}
                        </button>
                      ) : null}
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
                  智謀、人心、神怒都從 5 開始，在 0 到 10 之間移動。任何一項碰到 0 或 10，就會觸發反噬：船員可能受傷、離船，甚至喪命。配樂也會隨局勢加進更多鼓聲與人聲。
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
                  獨眼巨人洞穴、斯庫拉海峽、十二斧與宮門之戰各有一場可以略過的小遊戲。兩星讓最失衡的數值往中間回 1，三星讓兩項各回 1。
                </p>
              </section>
              <section>
                <h3>結局</h3>
                <p>共有五種結局與兩種隱藏結局。每次抵達都會記進結局圖鑑，重新啟航也不會消失。</p>
              </section>
              <section>
                <h3>聲音</h3>
                <p>
                  每一段航程都有自己的原創主題曲，試煉與戰役另有戰鬥配樂，結局有安魂曲與歸來曲。每做一個選擇，都會響起一聲弓弦。右上角可以隨時關掉。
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
                  <button type="button" className="secondary-cta" onClick={install.prompt}>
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
