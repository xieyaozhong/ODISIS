"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import {
  type ComponentType,
  type CSSProperties,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  activeRelationshipsForCrew,
  applyFleetEffects,
  aboardCrew,
  buildSurvivorEpilogues,
  canRecruitCrew,
  CARGO_CAPACITY,
  CARGO_CATALOG,
  CREW_BERTH_COSTS,
  CREW_CAPACITY,
  CREW_CATALOG,
  CREW_LOSS_CATALOG,
  createInitialCargo,
  createInitialCrew,
  createInitialCrewLosses,
  hasCrew,
  hasItem,
  isCrewId,
  MORTAL_CREW_IDS,
  normalizeFleetState,
  occupiedCargoSlots,
  occupiedCrewBerths,
  previewCrewDismissal,
  requiredCrewBerthsForRecruitment,
  type CargoHold,
  type CrewId,
  type CrewLossLedger,
  type CrewRoster,
  type EndingId,
  type FleetEffect,
  type FleetEvent,
  type ItemId,
} from "./fleet-engine";
import {
  applyResolvedChoice,
  continueFromConsequence,
  continueFromRecruitment,
  isStatBacklashEvent,
  resolvePendingRecruitment,
  VOYAGE_STAT_BASELINE,
  VOYAGE_STAT_MAX,
  VOYAGE_STAT_MIN,
  type PendingConsequence,
  type PendingRecruitment,
  type StatBacklashEvent,
  type VoyageStats,
} from "./choice-flow";
import { StatHud } from "./StatHud";
import {
  playBowRelease,
  playChime,
  playDanger,
  playImpact,
  setMusicActive,
  setMusicIntensity,
  setMusicTheme,
  setSoundEnabled,
  unlockSound,
} from "./sound-engine";
import { intensityForStats, themeForScene, type ThemeId } from "./sound-synth.ts";
import {
  type Stars,
  TRIAL_BY_SCENE,
  trialFlag,
  type TrialId,
  trialReward,
  TRIALS,
} from "./trials/trial-core.ts";
import {
  type Codex,
  CODEX_EVENT,
  CODEX_KEY,
  parseCodex,
  updateCodex,
  withCrew,
  withEnding,
  withTrial,
} from "./codex";
import { registerServiceWorker, useInstallPrompt } from "./pwa";
import { type Beat, buildCutscene, buildEnding, type Cutscene } from "./theatre/theatre-core.ts";

function cutsceneCue(beat: Beat) {
  switch (beat.fx) {
    case "lightning":
      playDanger();
      break;
    case "fall":
      playImpact(0.55);
      break;
    case "shake":
      playImpact(1);
      break;
    case "sigil":
      playChime(2);
      break;
    case "shatter":
      playImpact(0.35);
      break;
  }
}

/**
 * A code-split component that can be fetched ahead of time. Once preloaded,
 * React.lazy gets an already-settled thenable and renders on the spot —
 * otherwise each first reveal behind <Suspense> is held back by ~300 ms,
 * which made the cutscene and the dialogs feel late.
 */
function preloadable<P extends object>(load: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const preload = () =>
    (pending ??= load().then((component) => {
      ready = component;
      return component;
    }));
  const Component = lazy(() => {
    if (ready) {
      const loaded = { default: ready };
      const settled = { then: (resolve: (value: typeof loaded) => void) => resolve(loaded) };
      return settled as unknown as Promise<typeof loaded>;
    }
    return preload().then((component) => ({ default: component }));
  });
  return { Component, preload };
}

const theatreView = preloadable(() => import("./theatre/Theatre").then((module) => module.Theatre));
const trialView = preloadable(() => import("./trials/TrialOverlay").then((module) => module.TrialOverlay));
const codexView = preloadable(() => import("./CodexDialog").then((module) => module.CodexDialog));
const Theatre = theatreView.Component;
const TrialOverlay = trialView.Component;
const CodexDialog = codexView.Component;

function whenIdle(run: () => void, timeout: number) {
  if (typeof window.requestIdleCallback === "function") {
    const idle = window.requestIdleCallback(run, { timeout });
    return () => window.cancelIdleCallback(idle);
  }
  const timer = globalThis.setTimeout(run, Math.min(timeout, 1200));
  return () => globalThis.clearTimeout(timer);
}

type CodexTab = "endings" | "crew" | "trials" | "guide";

// The codex outlives every voyage: endings reached, crew met, trial records.
function subscribeCodex(onChange: () => void) {
  window.addEventListener(CODEX_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CODEX_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readCodexRaw() {
  try {
    return window.localStorage.getItem(CODEX_KEY);
  } catch {
    return null;
  }
}

type StatKey = "wit" | "hearts" | "wrath";

type Stats = VoyageStats;

type Outcome = {
  next: string;
  delta?: Partial<Stats>;
  flags?: string[];
  effects?: FleetEffect[];
  result: string;
};

type GameState = {
  version: 6;
  started: boolean;
  sceneId: string;
  stats: Stats;
  flags: Record<string, boolean>;
  crew: CrewRoster;
  cargo: CargoHold;
  crewLosses: CrewLossLedger;
  history: Array<{ scene: string; choice: string }>;
  pendingConsequence: PendingConsequence | null;
  pendingRecruitment: PendingRecruitment | null;
  choicesMade: number;
};

type StandardChoice = {
  kind?: "standard";
  label: string;
  detail: string;
  outcome: Outcome | ((state: GameState) => Outcome);
  requires?: (state: GameState) => boolean;
  requirement?: string;
  visible?: (state: GameState) => boolean;
  tag?: string;
  triggeredBy?: CrewId;
};

type ConflictChoice = {
  kind: "conflict";
  id: string;
  prompt: string;
  detail: string;
  left: StandardChoice & { triggeredBy: CrewId };
  right: StandardChoice & { triggeredBy: CrewId };
  visible?: (state: GameState) => boolean;
};

type DispatchChoice = {
  kind: "dispatch";
  id: string;
  prompt: string;
  detail: string;
  options: Array<StandardChoice & { triggeredBy: CrewId }>;
  visible?: (state: GameState) => boolean;
};

type Choice = StandardChoice | ConflictChoice | DispatchChoice;

type EventArtFile =
  | "departure"
  | "agamemnon"
  | "islands"
  | "monsters"
  | "witch-underworld"
  | "sirens-storm"
  | "homecoming"
  | "endings"
  | "crew-rivalry"
  | "giant-hunger"
  | "proteus-egypt"
  | "pylos-oar";

// Event art ships as WebP in two widths; the browser picks one from `sizes`.
const EVENT_ART_SIZES =
  "(max-width: 720px) 100vw, (max-width: 1040px) min(680px, 100vw), 560px";

function eventArtPaths(assetBase: string, file: EventArtFile) {
  const stem = assetBase + "/images/events/" + file;
  return {
    src: stem + ".webp",
    srcSet: stem + "-960.webp 960w, " + stem + ".webp 1600w",
  };
}

const prefetchedArt = new Set<EventArtFile>();

function prefetchEventArt(assetBase: string, files: Iterable<EventArtFile>) {
  for (const file of files) {
    if (prefetchedArt.has(file)) continue;
    prefetchedArt.add(file);
    const { src, srcSet } = eventArtPaths(assetBase, file);
    const image = new Image();
    image.decoding = "async";
    image.sizes = EVENT_ART_SIZES;
    image.srcset = srcSet;
    image.src = src;
  }
}

type SceneArt = {
  file: EventArtFile;
  caption: string;
  sigil: string;
  focal: string;
};

type Scene = {
  index: number;
  chapter: string;
  location: string;
  title: string;
  art: SceneArt;
  body: string[] | ((state: GameState) => string[]);
  choices: Choice[];
  triggeredBy?: CrewId;
  ending?: {
    number: string;
    epithet: string;
  };
};

const STORAGE_KEY = "odisis-voyage-v6";
const VOYAGE_SAVED_EVENT = "odisis:voyage-saved";
const SOUND_KEY = "odisis-sound-v1";
const THEATRE_KEY = "odisis-theatre-v1";
const SOUND_UNLOCK_EVENTS = ["pointerup", "touchend", "click", "keydown"] as const;

function SoundToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      className="sound-toggle"
      type="button"
      aria-pressed={on}
      aria-label={on ? "關閉配樂與弦響" : "開啟配樂與弦響"}
      title={on ? "關閉配樂與弦響" : "開啟配樂與弦響"}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 3c5.5 4 5.5 14 0 18" />
        <path d="M6 3v18" className="sound-toggle__string" />
        {on ? (
          <>
            <path d="M14.5 9.2c1.1 1.6 1.1 4 0 5.6" />
            <path d="M17.6 6.8c2.3 3 2.3 7.4 0 10.4" />
          </>
        ) : (
          <path d="m14 9 6 6m0-6-6 6" />
        )}
      </svg>
      <span>{on ? "聲音 開" : "聲音 關"}</span>
    </button>
  );
}
const V5_STORAGE_KEY = "odisis-voyage-v5";
const V4_STORAGE_KEY = "odisis-voyage-v4";
const V3_STORAGE_KEY = "odisis-voyage-v3";
const V2_STORAGE_KEY = "odisis-voyage-v2";
const V1_STORAGE_KEY = "odisis-voyage-v1";

function createInitialState(): GameState {
  return {
    version: 6,
    started: false,
    sceneId: "s01",
    stats: {
      wit: VOYAGE_STAT_BASELINE,
      hearts: VOYAGE_STAT_BASELINE,
      wrath: VOYAGE_STAT_BASELINE,
    },
    flags: {},
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
    crewLosses: createInitialCrewLosses(),
    history: [],
    pendingConsequence: null,
    pendingRecruitment: null,
    choicesMade: 0,
  };
}

function afterAgamemnon(state: GameState) {
  return hasCrew(state, "cassandra") ? "ci01" : "s03";
}

function giveTideShell(state: GameState): FleetEffect[] {
  return hasItem(state, "tideShell")
    ? []
    : [{ type: "item", itemId: "tideShell", amount: 1 }];
}

function afterPhaeacianCrewEvent(state: GameState) {
  return state.flags.phaeacianPairReunited ? "s19" : "s18";
}

type RomancePair = {
  id: string;
  crew: readonly [CrewId, CrewId];
  flag: string;
  sparkFlags: readonly string[];
  title: string;
  endings: Record<EndingId, string>;
};

const ROMANCE_PAIRS = [
  {
    id: "dissent-ink",
    crew: ["eurylocus", "eurybates"],
    flag: "romanceDissentInk",
    sparkFlags: ["eurylocusVeto", "ordersShared"],
    title: "異議與墨跡",
    endings: {
      e1: "他們共同主持伊薩卡的船員議會，也把彼此未說完的反對寫在同一本航海簿。",
      e2: "兩人在血色王座落成前攜手離港；從此替每艘拒絕戰爭的船保存航海誌。",
      e3: "沒有船長的返航由他們輪流主持：一人提出異議，一人確保異議不被歷史刪去。",
      e4: "兩只綁在一起的油布書箱漂到同一片岸；獲救後，他們再沒有分開保管真相。",
      e5: "新議會替他們留下相鄰兩席，後來人分不清哪些法條是辯論，哪些其實是情書。",
    },
  },
  {
    id: "healer-prophet",
    crew: ["ianthe", "cassandra"],
    flag: "romanceHealerProphet",
    sparkFlags: ["healerTrustedProphet", "iantheCrewRemedy"],
    title: "醫者與先見",
    endings: {
      e1: "她們在港邊開設診療所；一人治療傷口，一人終於被允許提前阻止傷口。",
      e2: "兩人替敵我包紮至黎明，隨後帶著藥箱與預言離開不肯停止流血的王宮。",
      e3: "卡珊德拉看見每一場風暴，伊安瑟則讓她不必獨自承受；她們一起帶造筏隊離島。",
      e4: "預言與白蓮苦鹽把她們帶到同一塊浮木，之後每一間沉船者醫舍都有兩張床。",
      e5: "她們把預兆列入公共醫療：先見者可以被相信，病人也不再因身分決定誰先獲救。",
    },
  },
  {
    id: "forbidden-harmony",
    crew: ["circe", "ligeia"],
    flag: "romanceForbiddenHarmony",
    sparkFlags: ["forbiddenDuet", "sirenLeadsDuet"],
    title: "禁誓和聲",
    endings: {
      e1: "她們在潮汐塔合寫一首不獵食旅人的歌，女巫的咒語第一次只負責讓船平安靠岸。",
      e2: "血洗開始前，她們一同化入海霧；此後伊薩卡戰船出航時，海面永遠拒絕歌唱。",
      e3: "一段咒誓和聲撕開卡呂普索的霧，她們替凡人指出離島航線後回到自己的潮塔。",
      e4: "瑟西化鳥、利姬亞化浪，在同一塊銘名桅木旁重逢，替未歸者唱到風暴止息。",
      e5: "兩人共同主持公共潮歌塔，魔法與歌聲都必須服務靠岸者，而不再服務孤獨。",
    },
  },
  {
    id: "two-helms",
    crew: ["perimedes", "nausithous"],
    flag: "romanceTwoHelms",
    sparkFlags: ["sharedNightHelm", "nausithousReefMap"],
    title: "雙舵夜航",
    endings: {
      e1: "他們開闢伊薩卡—斯刻里亞固定航線，往後每次夜航都由兩人共同接舵。",
      e2: "兩人駛走最後一艘不願效忠血色王座的船，將彼此的家定在沒有王旗的航線上。",
      e3: "一人讀星、一人讀浪，沒有船長的黑船仍在多年後回到伊薩卡，也把他們一起帶回。",
      e4: "兩人抱住同一截斷舵漂過浪牆；獲救後，他們再也不准任何夜哨只留一名舵手。",
      e5: "雙舵成為新航海法：重要航線必須由兩人共同決定，而他們自願承包了每一趟遠航。",
    },
  },
  {
    id: "young-shores",
    crew: ["nausicaa", "telemachus"],
    flag: "romanceYoungShores",
    sparkFlags: ["nausicaaVoice", "sonOwnChoice"],
    title: "兩岸初盟",
    endings: {
      e1: "他們拒絕把感情寫成王室婚盟，自行決定在伊薩卡與斯刻里亞之間往返，也保留各自的船。",
      e2: "兩名年輕人沒有繼承血色王座；他們帶走願意離開的人，在另一座海灣建立不靠屠殺的家。",
      e3: "他們把父輩留下的名字刻在不同船首，並肩尋找一條不必等待英雄回來的人生。",
      e4: "兩面年輕的帆在風暴後先後被找到；他們用餘生證明兩座島的故事不必由父親代寫。",
      e5: "兩人建立兩島青年航線，不接受安排好的盟約；每一次靠岸或離開，都由彼此重新選擇。",
    },
  },
] as const satisfies readonly RomancePair[];

function romancePairForState(state: GameState) {
  return ROMANCE_PAIRS.find(
    (pair) =>
      pair.crew.every((crewId) => hasCrew(state, crewId)) &&
      !state.flags[pair.flag] &&
      pair.sparkFlags.some((flag) => state.flags[flag]),
  );
}

function activeRomancePairs(state: GameState) {
  return ROMANCE_PAIRS.filter(
    (pair) =>
      state.flags[pair.flag] &&
      pair.crew.every((crewId) => hasCrew(state, crewId)),
  );
}

function activeRomanceCount(state: GameState) {
  return activeRomancePairs(state).length;
}

function buildRomanceEpilogues(state: GameState, endingId: EndingId) {
  return activeRomancePairs(state).map((pair) => ({
    id: pair.id,
    title: pair.title,
    names: pair.crew.map((crewId) => CREW_CATALOG[crewId].name).join(" × "),
    sigils: pair.crew.map((crewId) => CREW_CATALOG[crewId].sigil).join(" · "),
    text: pair.endings[endingId],
  }));
}

const SCENES: Record<string, Scene> = {
  s01: {
    art: {
      file: "departure",
      caption: "灰燼退到船尾，十二艘黑船把歸途交給第一道槳。",
      sigil: "灰",
      focal: "50% 48%",
    },
    index: 1,
    chapter: "第一歌｜灰燼",
    location: "特洛伊外海",
    title: "最後一夜",
    body: [
      "十年戰火終於熄滅。城牆在身後坍塌，十二艘黑船在暗潮上等你下令。",
      "海面沒有家的方向。只有你知道：打贏一場戰爭，不等於找得到歸途。",
    ],
    choices: [
      {
        label: "沿岸航行，約束最後的掠奪",
        detail: "慢一點回家，也不讓勝利變成新的詛咒。",
        outcome: {
          next: "s02",
          delta: { hearts: 1, wrath: -1 },
          effects: [{ type: "item", itemId: "blackWine", amount: 1 }],
          result: "你收起染血的旗。船員第一次相信，這趟航程不是另一場戰爭。",
        },
      },
      {
        label: "橫越外海，搶在冬季前回家",
        detail: "把風暴當成捷徑，將遲疑留給岸上的人。",
        outcome: {
          next: "s03",
          delta: { wit: 1, wrath: 1 },
          effects: [{ type: "casualties", count: 1, causeId: "winterWave" }],
          result: "你讀對了風，卻沒能救回被第一道冬浪捲走的人；海神也看見一個仍把命運當敵人的王。",
        },
      },
      {
        label: "循阿格門農王旗，在忒涅多斯掉頭",
        detail: "先回答一位盟王，再回答回家的風。",
        tag: "阿格門農支線",
        outcome: {
          next: "ag01",
          flags: ["agamemnonRoute"],
          result: "你命黑船逆著返鄉船潮轉向。阿格門農的獅旗沒有等待，卻為你留著一盞艉燈。",
        },
      },
      {
        label: "讓青銅眼的陌生航士以門忒斯之名登船",
        detail: "她不交代故鄉，只說能替你看見每個計策沒有照到的角落。",
        tag: "特殊招募",
        triggeredBy: "mentes",
        visible: (state) => canRecruitCrew(state, "mentes"),
        outcome: {
          next: "s02",
          delta: { wit: 1, wrath: 1 },
          flags: ["mentesAboard"],
          effects: [{ type: "recruit", crewId: "mentes" }],
          result: "陌生人把灰橄欖枝插進桅繩，自稱門忒斯。她看海的神情，像海也必須先向她解釋自己。",
        },
      },
    ],
  },
  ag01: {
    art: {
      file: "agamemnon",
      caption: "獅旗在分航線上翻飛，一支回頭槳改寫聯軍最後的夜。",
      sigil: "槳",
      focal: "42% 46%",
    },
    index: 2,
    chapter: "阿特柔斯岔歌 I",
    location: "忒涅多斯外海",
    title: "回頭槳",
    body: [
      "阿格門農要留下祭祀雅典娜，墨涅拉俄斯主張立刻返航。才離開特洛伊，聯軍便再次分裂。",
      "獅旗在兩支艦隊之間獵獵作響。阿格門農問你：一位王該先向神贖罪，還是先把活人帶回家？",
    ],
    choices: [
      {
        label: "站到阿格門農一側，完成贖罪祭",
        detail: "讓急著回家的船先走，陪盟王把最後一場戰爭熄滅。",
        outcome: {
          next: "ag02",
          delta: { wrath: -1 },
          flags: ["stoodWithAgamemnon"],
          result: "你把槳靠上祭岸。神沒有回答，但阿格門農第一次在你面前承認他也害怕歸途。",
        },
      },
      {
        label: "讓歐律巴忒斯替兩王寫下分航誓約",
        detail: "把爭吵變成一份每艘船都能作證的承諾。",
        requires: (state) => hasCrew(state, "eurybates") || state.stats.wit >= 6,
        requirement: "需要歐律巴忒斯在船上，或智謀 6",
        outcome: {
          next: "ag02",
          delta: { wit: 1, hearts: 1 },
          flags: ["kingsCompact"],
          effects: [{ type: "item", itemId: "atreusSeal", amount: 1 }],
          result: "兩位王把獅印壓上濕泥。歐律巴忒斯特意留下空白，讓普通水手也能署名。",
        },
      },
      {
        label: "承認木馬不是神意，而是你的計策",
        detail: "讓勝利回到人的責任，也讓曾預言城破的人終於被聽見。",
        outcome: {
          next: "ag02",
          delta: { hearts: 1 },
          flags: ["admittedHorse"],
          result: "阿格門農沉默。俘虜隊伍裡，卡珊德拉第一次抬頭直視一位願意承認代價的希臘王。",
        },
      },
      {
        label: "請涅俄普托勒摩斯收起阿基里斯的槍，改守返鄉船",
        detail: "讓最年輕的攻城者學會一種不以城門為終點的勇武。",
        tag: "特殊招募",
        triggeredBy: "neoptolemus",
        visible: (state) => canRecruitCrew(state, "neoptolemus"),
        outcome: {
          next: "ag02",
          delta: { hearts: 1, wrath: 1 },
          flags: ["neoptolemusAboard"],
          effects: [{ type: "recruit", crewId: "neoptolemus" }],
          result: "阿基里斯之子把長槍橫放在槳架上。第一次，他的武器不是指向一座等待被攻破的家。",
        },
      },
    ],
  },
  ag02: {
    art: {
      file: "agamemnon",
      caption: "祭火被海風壓低，勝利者必須親自支付戰爭留下的債。",
      sigil: "祭",
      focal: "48% 44%",
    },
    index: 2,
    chapter: "阿特柔斯岔歌 II",
    location: "雅典娜祭岸",
    title: "未熄的祭火",
    body: [
      "祭壇前堆著牛群、攻城兵器與特洛伊俘虜。火焰被海風壓低，像一場仍不肯結束的圍城。",
      "阿格門農只問一件事：哪一種火，才有資格替艦隊照亮回家？",
    ],
    choices: [
      {
        label: "依古禮獻上牛群，不拿俘虜抵債",
        detail: "讓贖罪由勝利者自己支付。",
        outcome: (state) => ({
          next: "ag03",
          delta: { wrath: -1 },
          flags: ["properSacrifice"],
          effects: hasItem(state, "atreusSeal")
            ? []
            : [{ type: "item", itemId: "atreusSeal", amount: 1 }],
          result: "祭火只吞下牲禮。阿格門農把一枚獅印交給你，說這是盟王之間仍未折斷的路。",
        }),
      },
      {
        label: "燒掉攻城兵器，讓特洛伊火種結束戰爭",
        detail: "把能攻破城門的木頭留在岸上，不帶回任何人的家。",
        requires: (state) => hasItem(state, "trojanEmber"),
        requirement: "需要特洛伊火種",
        outcome: {
          next: "ag03",
          delta: { hearts: 1, wrath: -1 },
          flags: ["cleanOffering"],
          effects: [{ type: "item", itemId: "trojanEmber", amount: -1 }],
          result: "攻城槌與盾塔化成同一堆灰。卡珊德拉望著火，說這是她十年來第一個沒有死人的預兆。",
        },
      },
      {
        label: "拒絕再等神諭，命艦隊黎明前出航",
        detail: "神已看過十年戰爭，不需要再看一夜祭火。",
        outcome: {
          next: "ag03",
          delta: { wit: 1, wrath: 1 },
          flags: ["defiedRite"],
          effects: [
            {
              type: "casualties",
              count: 1,
              candidates: ["eurybates", "antiphus", "elpenor"],
              causeId: "defiedRite",
            },
          ],
          result: "纜繩在黑暗裡突然繃斷。艦隊準時離岸，卻有一個名字留在祭壇與浪之間。",
        },
      },
    ],
  },
  ag03: {
    art: {
      file: "agamemnon",
      caption: "假星排列成港口，礁壁在每一道歡迎的火光後等待。",
      sigil: "星",
      focal: "56% 42%",
    },
    index: 2,
    chapter: "阿特柔斯岔歌 III",
    location: "卡菲里斯岬",
    title: "假星",
    body: [
      "沒有月亮的夜裡，岸上忽然亮起港口般整齊的火。阿格門農的前船開始轉舵，礁壁則藏在光後。",
      "卡珊德拉說那不是迎接王的燈，是有人替返鄉者點起的墳場。沒有人停槳。",
    ],
    choices: [
      {
        label: "相信岸火，跟隨王船轉舵",
        detail: "編隊若在黑夜分散，海會逐艘收走。",
        outcome: {
          next: "ag04",
          delta: { wrath: 1 },
          flags: ["falseBeaconScar"],
          effects: [
            {
              type: "casualties",
              count: 2,
              candidates: ["perimedes", "elpenor", "eurybates", "antiphus"],
              causeId: "falseBeacon",
            },
            { type: "item", itemId: "rations", amount: -1 },
          ],
          result: "第一艘船撞碎時，你才看見礁壁。黑暗裡少了兩道回應點名的聲音。",
        },
      },
      {
        label: "相信佩里梅德斯讀出的逆浪",
        detail: "岸火可以偽造，撞過岩壁才折返的浪不會。",
        requires: (state) => hasCrew(state, "perimedes") || state.stats.wit >= 6,
        requirement: "需要佩里梅德斯在船上，或智謀 6",
        outcome: {
          next: "ag04",
          delta: { wit: 1 },
          flags: ["readFalseBeacon"],
          result: "你讓舵手的判斷壓過王船旗語。黑船擦著礁尖轉身，也替後方三艘船留出活路。",
        },
      },
      {
        label: "點燃特洛伊火種，照出火光後方的礁壁",
        detail: "用戰爭留下的最後一點火，揭穿另一場殺戮。",
        requires: (state) => hasItem(state, "trojanEmber"),
        requirement: "需要特洛伊火種",
        outcome: {
          next: "ag04",
          delta: { wit: 1 },
          flags: ["readFalseBeacon"],
          effects: [{ type: "item", itemId: "trojanEmber", amount: -1 }],
          result: "青銅盒裡的餘燼照出整面白礁。阿格門農的號角終於命全隊反轉。",
        },
      },
      {
        label: "問那位十年來沒有人相信的特洛伊女子",
        detail: "把全船的方向交給一個曾被勝利者稱作瘋子的聲音。",
        tag: "卡珊德拉預兆",
        visible: (state) =>
          Boolean(state.flags.admittedHorse || state.flags.cleanOffering),
        outcome: {
          next: "ag04",
          delta: { hearts: 1 },
          flags: ["heardCassandra"],
          result: "卡珊德拉沒有指向安全的火，只指向完全沒有光的海。你跟上去，礁石從船側無聲退開。",
        },
      },
    ],
  },
  ag04: {
    art: {
      file: "agamemnon",
      caption: "紅線打成浴池、獵網與斧，預言比王船更早抵達故鄉。",
      sigil: "線",
      focal: "62% 45%",
    },
    index: 2,
    chapter: "阿特柔斯岔歌 IV",
    location: "阿格門農王船",
    title: "浴池、獵網與斧",
    body: [
      "卡珊德拉用一條紅線打出三個結：浴池、獵網、雙刃斧。她說阿格門農不會死在海上，而會死在自己的宮中。",
      "亡國者的預言與戰勝者的歸心同在一艘船上。你不能讓悲劇消失，但可以決定誰曾試著相信。",
    ],
    choices: [
      {
        label: "把預言直接告訴阿格門農",
        detail: "讓盟王親口拒絕或接受自己的命運。",
        outcome: {
          next: "ag05",
          delta: { hearts: 1 },
          flags: ["warnedAgamemnon"],
          effects: [{ type: "item", itemId: "cassandraThread", amount: 1 }],
          result: "阿格門農聽完每個細節，仍說故鄉不會背叛勝利者。他收下警告，沒有收起王冠。",
        },
      },
      {
        label: "以獅印派快船先回邁錫尼示警",
        detail: "讓證據比王船更早抵達獅門。",
        requires: (state) => hasItem(state, "atreusSeal") && state.stats.wit >= 6,
        requirement: "需要阿特柔斯獅印與智謀 6",
        outcome: {
          next: "ag05",
          delta: { wit: 1 },
          flags: ["sentMycenaeWarning"],
          effects: [{ type: "item", itemId: "rations", amount: -1 }],
          result: "最快的小艇帶著王印消失在東方。多年後你才知道，警告抵達過，卻沒有穿過獅門。",
        },
      },
      {
        label: "承認你曾不信她，給她一個沒有王徽的床位",
        detail: "救走預言者，而不是把她交給另一位拒絕預言的王。",
        tag: "特殊招募",
        visible: (state) =>
          Boolean(state.flags.admittedHorse) &&
          Boolean(state.flags.cleanOffering || state.flags.heardCassandra) &&
          state.stats.hearts >= 6 &&
          canRecruitCrew(state, "cassandra"),
        outcome: {
          next: "ag05",
          delta: { hearts: 1, wrath: 1 },
          flags: ["cassandraAboard"],
          effects: [
            { type: "recruit", crewId: "cassandra" },
            { type: "item", itemId: "cassandraThread", amount: 1 },
          ],
          result: "卡珊德拉割斷俘虜繩，踏上你的船。眾神沒有原諒你改寫命線，船員卻替她空出真正的床位。",
        },
      },
      {
        label: "用她的警告換取阿格門農的補給",
        detail: "讓王船留下預言者，讓你的船帶走能活命的糧食。",
        outcome: {
          next: "ag05",
          delta: { hearts: -1 },
          flags: ["tradedCassandraWarning"],
          effects: [{ type: "item", itemId: "rations", amount: 2 }],
          result: "糧袋跨過舷板，卡珊德拉留在獅旗下。她沒有咒罵你，只說你會記得這次交換。",
        },
      },
    ],
  },
  ag05: {
    art: {
      file: "agamemnon",
      caption: "獅門向東，伊薩卡向西，兩位王在浪脊上切斷編隊。",
      sigil: "獅",
      focal: "68% 48%",
    },
    index: 2,
    chapter: "阿特柔斯岔歌 V",
    location: "愛琴海分航線",
    title: "獅門向東，伊薩卡向西",
    body: [
      "阿格門農的船首指向邁錫尼，伊薩卡卻在另一片海後。兩位王最後一次並肩，現在必須切斷編隊。",
      "獅旗升到最高處。阿格門農送來一甕黑酒與祭岸苦鹽，說下一次飲用應該是在彼此仍活著的宮中。",
    ],
    choices: [
      {
        label: "接受王印護航，再從暗流折返",
        detail: "讓獅旗替你擋住追擊者，直到家鄉方向只剩自己的風。",
        requires: (state) => hasItem(state, "atreusSeal"),
        requirement: "需要阿特柔斯獅印",
        outcome: (state) => ({
          next: afterAgamemnon(state),
          delta: { wit: 1 },
          flags: ["partedInHonor"],
          effects: [
            { type: "item", itemId: "blackWine", amount: 1 },
            { type: "item", itemId: "lotusSalt", amount: 1 },
          ],
          result: "王印讓護航船沒有追問你的突然轉向。破曉前，東方只剩一點獅旗。",
        }),
      },
      {
        label: "聽從紅線的預兆，夜裡安靜離開",
        detail: "不再與一支注定走向獵網的艦隊共享風向。",
        requires: (state) =>
          hasCrew(state, "cassandra") || hasItem(state, "cassandraThread"),
        requirement: "需要卡珊德拉或她留下的紅線",
        outcome: (state) => ({
          next: afterAgamemnon(state),
          delta: { hearts: 1, wrath: -1 },
          flags: ["avoidedAtreusWake"],
          effects: [
            { type: "item", itemId: "blackWine", amount: 1 },
            { type: "item", itemId: "lotusSalt", amount: 1 },
          ],
          result: "你沒有吹分航號。黑船像從夢裡退出，卡珊德拉則在天亮前剪斷最後一個結。",
        }),
      },
      {
        label: "與阿格門農競帆，直到暴風拆散船隊",
        detail: "讓兩位攻下特洛伊的王，最後仍以速度決定誰先轉身。",
        outcome: (state) => ({
          next: afterAgamemnon(state),
          delta: { wit: 1, wrath: 1 },
          flags: ["stormParting"],
          effects: [
            { type: "casualties", count: 1, causeId: "stormParting" },
            { type: "item", itemId: "blackWine", amount: 1 },
            { type: "item", itemId: "lotusSalt", amount: 1 },
          ],
          result: "兩支艦隊把帆推到極限。暴風替勝負落幕，也從你的甲板帶走一個名字。",
        }),
      },
      {
        label: "拖走一艘受創的邁錫尼船，再獨自轉西",
        detail: "先替盟王救回落後者，再承擔偏離歸途的代價。",
        requires: (state) => aboardCrew(state).length >= 3,
        requirement: "需要至少 3 名船員",
        outcome: (state) => ({
          next: afterAgamemnon(state),
          delta: { hearts: 1 },
          flags: ["savedArgives"],
          effects: [
            { type: "casualties", count: 1, causeId: "argiveRescue" },
            ...(hasItem(state, "atreusSeal")
              ? []
              : ([{ type: "item", itemId: "atreusSeal", amount: 1 }] satisfies FleetEffect[])),
            { type: "item", itemId: "blackWine", amount: 1 },
            { type: "item", itemId: "lotusSalt", amount: 1 },
          ],
          result: "受創王船重新升帆，你的斷纜卻帶走一名救援者。阿格門農送來獅印，兩支船隊從此分航。",
        }),
      },
      {
        label: "讓灰眼航士離開獅旗，以門忒斯之名加入黑船",
        detail: "她說盟王需要讚同，返鄉者更需要一個會拆解神諭的反對席。",
        tag: "特殊招募",
        triggeredBy: "mentes",
        visible: (state) => canRecruitCrew(state, "mentes"),
        outcome: (state) => ({
          next: afterAgamemnon(state),
          delta: { wit: 1, hearts: 1 },
          flags: ["mentesAboard", "mentesFromLionFleet"],
          effects: [
            { type: "recruit", crewId: "mentes" },
            { type: "item", itemId: "blackWine", amount: 1 },
            { type: "item", itemId: "lotusSalt", amount: 1 },
          ],
          result: "門忒斯把獅旗留在另一艘船，帶著補給跨過舷板。她先問卡珊德拉看見什麼，再問全船誰敢指出女神也可能犯錯。",
        }),
      },
    ],
  },
  ci01: {
    art: {
      file: "crew-rivalry",
      caption: "兩把短劍因錯置的佔有欲出鞘，預言者站在爭端之外，拒絕成為任何人的戰利品。",
      sigil: "爭",
      focal: "20% 47%",
    },
    index: 2,
    chapter: "船員事件｜紅線",
    location: "深夜甲板",
    title: "她不是任何人的戰利品",
    triggeredBy: "cassandra",
    body: [
      "兩名水手為了爭取替卡珊德拉值夜護衛而拔刀，把她的注意當成另一份戰功。卡珊德拉沒有違反船規；失序的是把同伴當成獎賞的人。",
      "若你不替這艘船定下界線，預言尚未殺人，嫉妒就會先動手。",
    ],
    choices: [
      {
        label: "授予卡珊德拉航向發言權，處分拔刀者",
        detail: "讓她不只被聽見，也有權改變命令。",
        triggeredBy: "cassandra",
        outcome: {
          next: "s03",
          delta: { hearts: 1, wrath: -1 },
          flags: ["cassandraAuthority"],
          result: "卡珊德拉親自排定更次。拔刀者被分到相反船舷，第一次明白她不是可爭奪的獎賞。",
        },
      },
      {
        label: "重排床位與班次，命兩人向全船道歉",
        detail: "把私人敵意變成公開承擔。",
        outcome: {
          next: "s03",
          delta: { wit: 1, hearts: 1 },
          flags: ["deckAccord"],
          result: "兩人交出短劍，在眾人面前承認錯的是自己的佔有欲。甲板重新有了規矩。",
        },
      },
      {
        label: "把它當成水手間的私事",
        detail: "不插手，也等於允許最鋒利的人定規則。",
        outcome: {
          next: "s03",
          delta: { hearts: -2, wrath: 1 },
          flags: ["ignoredDeckRivalry"],
          effects: [
            {
              type: "casualties",
              count: 1,
              candidates: MORTAL_CREW_IDS.filter((crewId) => crewId !== "cassandra"),
              causeId: "deckRivalry",
            },
          ],
          result: "短劍在換更鐘響前見血。一名水手倒下，卡珊德拉則把這個本可阻止的名字刻進紅線。",
        },
      },
    ],
  },
  s02: {
    art: {
      file: "islands",
      caption: "白蓮花粉覆住腳印，遺忘在岸上長成最溫柔的牢籠。",
      sigil: "蓮",
      focal: "28% 48%",
    },
    index: 2,
    chapter: "第二歌｜遺忘",
    location: "食蓮者之島",
    title: "白色花粉",
    body: [
      "斥候笑著拒絕上船，嘴角沾著白色花粉。他們已經不記得特洛伊，也不記得為何要回家。",
      "島上沒有牢籠。只有一種溫柔的遺忘。",
    ],
    choices: [
      {
        label: "用鹽與苦橄欖喚醒他們",
        detail: "讓舌頭先記起海，再讓心記起家。",
        outcome: {
          next: "s03",
          delta: { wit: 1, hearts: 1 },
          effects: [{ type: "item", itemId: "lotusSalt", amount: 1 }],
          result: "苦味割開迷霧。被救回的人把你的名字當成繩索抓緊。",
        },
      },
      {
        label: "燒掉花田，把人拖回船上",
        detail: "不和遺忘談判。",
        outcome: {
          next: "s03",
          delta: { hearts: -1, wrath: 1 },
          effects: [{ type: "kill", crewIds: ["polites"], causeId: "lotusFire" }],
          result: "花香變成焦煙。你救回大多數人的身體，卻沒能把最先衝進火裡的斥候帶回來。",
        },
      },
      {
        label: "讓自願者留下",
        detail: "回家若不是選擇，就只是另一種囚禁。",
        outcome: {
          next: "s03",
          delta: { hearts: -2, wrath: -1 },
          effects: [
            { type: "casualties", count: 2, causeId: "lotusStay" },
            { type: "recruit", crewId: "ianthe" },
            { type: "item", itemId: "lotusSalt", amount: 1 },
          ],
          result: "兩個人走進白花深處；一名以苦鹽救人的島上醫者，選擇登上你的船。",
        },
      },
    ],
  },
  s03: {
    art: {
      file: "monsters",
      caption: "乳酪與青銅杯留在洞中，巨大的影子正從日光裡走近。",
      sigil: "杯",
      focal: "34% 46%",
    },
    index: 3,
    chapter: "第三歌｜賓客",
    location: "獨眼巨人的島",
    title: "洞穴裡的羊",
    body: (state) => [
      state.flags.agamemnonRoute
        ? "與阿格門農王船分別後，補給與睡眠都已見底。洞裡堆滿乳酪，像一場過分及時的恩賜。"
        : "洞裡堆滿乳酪，巨石門還開著。羊群沉默，船員催你拿了就走。",
      "古老的法律說，陌生人該得到主人的麵包。戰後的你，還相信古老的法律嗎？",
    ],
    choices: [
      {
        label: "留下青銅杯，只取一袋乳酪",
        detail: "把交換留在沒有人看見的地方。",
        outcome: {
          next: "s04",
          delta: { hearts: 1 },
          flags: ["guestMercy"],
          result: "你的克制讓船員不安，卻也讓他們記得你仍是一位王。",
        },
      },
      {
        label: "等主人回來，要求賓主之禮",
        detail: "在怪物的島上，仍用人的規矩說話。",
        outcome: {
          next: "s04",
          delta: { wit: -1, wrath: 1 },
          flags: ["demandedGuestRight"],
          result: "巨石封住洞口。你的禮法，換來一聲震耳的笑。",
        },
      },
      {
        label: "搬空洞穴，立刻撤回海岸",
        detail: "戰利品不需要主人的同意。",
        outcome: {
          next: "s04",
          delta: { hearts: -1, wrath: 1 },
          flags: ["plunderedCave"],
          result: "你們還沒走到洞口，日光已被一個巨大的影子遮住。",
        },
      },
    ],
  },
  s04: {
    art: {
      file: "monsters",
      caption: "一隻眼守住唯一出口，語言、酒與羊群成為另一種武器。",
      sigil: "眼",
      focal: "50% 44%",
    },
    index: 4,
    chapter: "第四歌｜無人",
    location: "封閉的洞穴",
    title: "一隻眼，一道門",
    body: (state) =>
      state.flags.guestMercy && hasItem(state, "blackWine") && hasItem(state, "lotusSalt")
        ? [
            "巨石封門。獨眼巨人抓住兩名船員，卻在你留下的青銅杯前停了一瞬。",
            "酒、苦鹽、羊群與燒紅的木樁都在眼前；也許出口不只一種。",
          ]
        : [
            "巨石封門。獨眼巨人抓住兩名船員；酒、羊群與燒紅的木樁都在眼前。",
            "蠻力不會替你開門。恐懼也不會。",
          ],
    choices: [
      {
        label: "灌醉他，自稱「無人」",
        detail: "讓語言先刺瞎怪物，再讓木樁完成其餘的事。",
        outcome: {
          next: "s05",
          delta: { wit: 2, wrath: 1 },
          effects: [
            { type: "item", itemId: "blackWine", amount: -1 },
            { type: "casualties", count: 2, causeId: "cyclopsCave" },
          ],
          result: "巨人咆哮是「無人」傷了他。洞外的同族轉身離去。",
        },
      },
      {
        label: "用公羊與船索拖開巨石",
        detail: "不碰他的眼睛，只把羊群的力量變成你們的力量。",
        requires: (state) => state.stats.wit >= 6 && state.stats.hearts >= 7,
        requirement: "需要智謀 6、人心 7",
        outcome: {
          next: "s06",
          delta: { wit: 1, hearts: -1, wrath: -1 },
          flags: ["nameless"],
          effects: [{ type: "item", itemId: "windBag", amount: 1 }],
          result: "繩索繃緊，巨石移開一掌寬。你們從怪物的怒火旁無聲滑過。",
        },
      },
      {
        label: "假意獻寶，趁他俯身時動手",
        detail: "用傲慢作餌，拿速度賭全船人的命。",
        outcome: {
          next: "s05",
          delta: { hearts: 1, wrath: 2 },
          effects: [{ type: "casualties", count: 2, causeId: "cyclopsCave" }],
          result: "巨人倒下時，大地也跟著震動。你贏得出口，也驚醒了海。",
        },
      },
      {
        label: "以苦鹽醒酒，邀波呂斐摩斯看見島外的海",
        detail: "把怪物當成能作出選擇的人，賭一位敵人也能成為同伴。",
        tag: "特殊招募",
        triggeredBy: "polyphemus",
        visible: (state) =>
          Boolean(state.flags.guestMercy) &&
          !state.flags.plunderedCave &&
          state.stats.hearts >= 6 &&
          state.stats.wrath <= 4 &&
          hasItem(state, "blackWine") &&
          hasItem(state, "lotusSalt") &&
          canRecruitCrew(state, "polyphemus"),
        outcome: {
          next: "ci02",
          delta: { wit: 1, hearts: 1, wrath: -1 },
          flags: ["cyclopsCrew", "nameless"],
          effects: [
            { type: "item", itemId: "blackWine", amount: -1 },
            { type: "item", itemId: "lotusSalt", amount: -1 },
            { type: "recruit", crewId: "polyphemus" },
            { type: "item", itemId: "windBag", amount: 1 },
          ],
          result: "苦鹽讓巨人從酒與怒火中醒來。他推開石門，也第一次主動踏上比洞穴更大的世界。",
        },
      },
    ],
  },
  ci02: {
    art: {
      file: "giant-hunger",
      caption: "獨眼巨人擋住崖石，也壓住三排槳位；空甕提醒眾人，保護從來不是沒有代價。",
      sigil: "飢",
      focal: "36% 43%",
    },
    index: 5,
    chapter: "船員事件｜巨人",
    location: "離開獨眼島的甲板",
    title: "三排槳位，一張嘴",
    triggeredBy: "polyphemus",
    body: [
      "波呂斐摩斯一坐下便佔去三排槳位，一餐也等於數名水手。船身更沉，貨艙的乾餅以肉眼可見的速度消失。",
      "他能接住落下的巨石；斷糧時，也可能把落單的人重新看成獵物。你必須先決定，怪物如何成為同伴。",
    ],
    choices: [
      {
        kind: "conflict",
        id: "giant-versus-helmsman",
        prompt: "三排槳位應服從巨人的力量，還是舵手的配重？",
        detail: "波呂斐摩斯與佩里梅德斯拒絕接受折衷；你必須公開支持其中一方。",
        visible: (state) =>
          hasCrew(state, "polyphemus") && hasCrew(state, "perimedes"),
        left: {
          label: "支持波呂斐摩斯｜拆除貨架，給巨人完整席位",
          detail: "用三排槳座與雙份口糧，換一面活著的城牆。",
          triggeredBy: "polyphemus",
          outcome: (state) =>
            (state.cargo.rations ?? 0) >= 2
              ? {
                  next: "s06",
                  delta: { hearts: 1 },
                  flags: ["giantFed", "giantGuard", "sidedWithCyclops"],
                  effects: [{ type: "item", itemId: "rations", amount: -2 }],
                  result: "你命人拆下三排槳座。巨人接過雙份口糧，佩里梅德斯則在新的吃水線旁刻下一道不滿的記號。",
                }
              : {
                  next: "s06",
                  delta: { hearts: -2, wrath: 1 },
                  flags: ["giantUnfed", "sidedWithCyclops"],
                  effects: [
                    { type: "item", itemId: "rations", amount: -2 },
                    {
                      type: "casualties",
                      count: 1,
                      candidates: MORTAL_CREW_IDS,
                      causeId: "giantHunger",
                    },
                  ],
                  result: "你許給巨人一塊完整甲板，貨艙卻湊不出承諾的雙份口糧。深夜少了一名守艙者，佩里梅德斯只在吃水線旁刻下那個名字。",
                },
        },
        right: {
          label: "支持佩里梅德斯｜維持配重，只劃一區給巨人",
          detail: "讓舵手決定船身，而不是讓力量決定空間。",
          triggeredBy: "perimedes",
          outcome: (state) =>
            (state.cargo.rations ?? 0) >= 1
              ? {
                  next: "s06",
                  delta: { wit: 1, hearts: -1 },
                  flags: ["helmsmanBalance", "giantQuarter"],
                  effects: [{ type: "item", itemId: "rations", amount: -1 }],
                  result: "佩里梅德斯重排壓艙物，巨人只能蜷在標線內。船恢復速度，波呂斐摩斯卻整夜沒有替任何人擋風。",
                }
              : {
                  next: "s06",
                  delta: { wit: 1, hearts: -2, wrath: 1 },
                  flags: ["helmsmanBalance", "giantUnfed"],
                  effects: [
                    {
                      type: "casualties",
                      count: 1,
                      candidates: MORTAL_CREW_IDS,
                      causeId: "giantHunger",
                    },
                  ],
                  result: "佩里梅德斯保住了船的吃水線，卻變不出餵飽巨人的糧食。波呂斐摩斯服從標線直到夜深，隨後吞掉一名落單的守艙者。",
                },
        },
      },
      {
        label: "拆除貨架，劃定巨人席位並給雙份口糧",
        detail: "用空間與補給，換一面活著的城牆。",
        triggeredBy: "polyphemus",
        requires: (state) => (state.cargo.rations ?? 0) >= 2,
        requirement: "需要 2 份最後軍糧",
        outcome: {
          next: "s06",
          delta: { hearts: 1 },
          flags: ["giantFed", "giantGuard"],
          effects: [{ type: "item", itemId: "rations", amount: -2 }],
          result: "三排槳座被綁成巨人的平台。波呂斐摩斯吃完雙份乾糧，承諾第一塊飛石由他接住。",
        },
      },
      {
        label: "訂下先守夜、後加餐的同桌契約",
        detail: "讓力量先為全船工作，再由全船供養力量。",
        triggeredBy: "polyphemus",
        requires: (state) => (state.cargo.rations ?? 0) >= 1 && state.stats.wit >= 6,
        requirement: "需要 1 份最後軍糧與智謀 6",
        outcome: {
          next: "s06",
          delta: { wit: 1, hearts: 1 },
          flags: ["giantQuarter", "giantGuard"],
          effects: [{ type: "item", itemId: "rations", amount: -1 }],
          result: "巨人把守夜刻進船舷，每完成一更才領一餐。水手仍害怕他，卻知道規則也約束怪物。",
        },
      },
      {
        label: "拒絕額外配給，讓他自己在夜裡找吃的",
        detail: "把糧食留給凡人，也把落單者留給飢餓。",
        triggeredBy: "polyphemus",
        outcome: (state) =>
          (state.cargo.rations ?? 0) > 0
            ? {
                next: "s06",
                delta: { hearts: -1, wrath: 1 },
                flags: ["giantUnfed"],
                effects: [{ type: "item", itemId: "rations", amount: -1 }],
                result: "波呂斐摩斯在黑暗裡撕開最後一袋乾糧。沒有人死亡，但貨艙從此要上鎖。",
              }
            : {
                next: "s06",
                delta: { hearts: -2, wrath: 1 },
                flags: ["giantUnfed"],
                effects: [
                  {
                    type: "casualties",
                    count: 1,
                    candidates: MORTAL_CREW_IDS,
                    causeId: "giantHunger",
                  },
                ],
                result: "斷糧夜裡少了一名守艙者。波呂斐摩斯沒有否認，甲板也再沒有人敢背對他睡。",
              },
      },
    ],
  },
  s05: {
    art: {
      file: "monsters",
      caption: "礁岸正在遠去，一個名字卻能比船槳更快抵達海神耳中。",
      sigil: "名",
      focal: "66% 46%",
    },
    index: 5,
    chapter: "第五歌｜真名",
    location: "礁岸",
    title: "讓誰記得你",
    body: [
      "失明的巨人向海伸手，請他的父親詛咒傷害他的人。船已離岸，黑色峭壁正在遠去。",
      "你可以安全離開。除非榮耀比安全更大聲。",
    ],
    choices: [
      {
        label: "保持沉默，讓「無人」消失在海霧中",
        detail: "沒有歌會記得這份克制。",
        outcome: {
          next: "s06",
          delta: { wit: 1, wrath: -1 },
          flags: ["nameless"],
          effects: [{ type: "item", itemId: "windBag", amount: 1 }],
          result: "海只聽見槳聲。這一次，勝利不需要觀眾。",
        },
      },
      {
        label: "喊出奧德修斯之名",
        detail: "讓怪物知道，是哪一位王擊敗了他。",
        outcome: {
          next: "s06",
          delta: { hearts: 1, wrath: 2 },
          flags: ["namedCurse"],
          effects: [{ type: "item", itemId: "windBag", amount: 1 }],
          result: "你的名字越過浪頭。海神也聽見了。",
        },
      },
    ],
  },
  s06: {
    art: {
      file: "islands",
      caption: "家鄉燈火近得像能伸手觸碰，風袋卻在猜疑中緩緩鼓動。",
      sigil: "風",
      focal: "31% 54%",
    },
    index: 6,
    chapter: "第六歌｜風",
    location: "伊薩卡外海",
    title: "袋口與燈火",
    body: [
      "風神把所有逆風封進皮袋。第九夜，伊薩卡的燈火已在地平線上。",
      "疲憊使你的眼皮下沉。猜疑使船員盯著那只鼓動的袋。",
    ],
    choices: [
      {
        label: "公開風袋真相，讓眾人輪流守夜",
        detail: "把秘密變成共同的責任。",
        outcome: (state) =>
          state.stats.hearts >= 6
            ? {
                next: "s09",
                delta: { wit: 1, hearts: 1 },
                flags: ["trustedCrew"],
                effects: [{ type: "item", itemId: "windBag", amount: -1 }],
                result: "每雙手都守住袋口。晨光裡，船卻被未知的潮帶向另一座島。",
              }
            : {
                next: "s07",
                delta: { hearts: -1 },
                effects: [{ type: "item", itemId: "windBag", amount: -1 }],
                result: "真相來得太晚。船員把你的解釋聽成另一個命令。",
              },
      },
      {
        label: "隱瞞風袋，獨自守到天亮",
        detail: "領袖承擔一切，也控制一切。",
        outcome: {
          next: "s07",
          delta: { wit: -1, hearts: -1 },
          flags: ["hidWind"],
          effects: [{ type: "item", itemId: "windBag", amount: -1 }],
          result: "你睡著的那一刻，有人割開袋繩。家鄉的燈火開始後退。",
        },
      },
      {
        label: "循紅帆南下法羅斯，尋找墨涅拉俄斯",
        detail: "追上一位同樣迷航的王，向善變的海老人索取歸途。",
        tag: "普洛透斯支線",
        requires: (state) => hasItem(state, "windBag"),
        requirement: "需要風神皮袋",
        outcome: {
          next: "pr01",
          delta: { wit: 1 },
          flags: ["proteusRoute"],
          effects: [{ type: "item", itemId: "windBag", amount: -1 }],
          result: "你放出一股南風追逐斯巴達紅帆。伊薩卡再次退到身後，埃及的砂岸從霧裡升起。",
        },
      },
    ],
  },
  pr01: {
    art: {
      file: "proteus-egypt",
      caption: "紅帆與黑帆一同困在法羅斯的無風海面，海豹群守著比淡水更難取得的答案。",
      sigil: "砂",
      focal: "17% 53%",
    },
    index: 7,
    chapter: "法羅斯岔歌 I",
    location: "埃及外海・法羅斯島",
    title: "沒有風的王",
    body: [
      "南星把你帶到法羅斯。墨涅拉俄斯的紅船已被逆風釘在島邊二十日；海豹滿灘，淡水與軍糧卻快見底。",
      "一位王可以把另一位王當盟友、鏡子，或獵物。岸邊每一道腳印都在問你選哪一種。",
    ],
    choices: [
      {
        label: "出示阿特柔斯王印，與墨涅拉俄斯合營",
        detail: "用兄長的印記打開弟弟的補給與信任。",
        requires: (state) => hasItem(state, "atreusSeal"),
        requirement: "需要阿特柔斯獅印",
        outcome: {
          next: "pr02",
          delta: { hearts: 1, wrath: -1 },
          flags: ["menelausTrust"],
          result: "墨涅拉俄斯認出王印，也看出你沒能帶阿格門農回家。兩艘船第一次把糧袋放在同一塊帆布上。",
        },
      },
      {
        label: "把一份口糧分給兩艘船",
        detail: "在斷糧前，先讓斯巴達人知道你願意共同挨餓。",
        requires: (state) => (state.cargo.rations ?? 0) >= 1,
        requirement: "需要 1 份最後軍糧",
        outcome: {
          next: "pr02",
          delta: { hearts: 1 },
          flags: ["pharosSharedBread"],
          effects: [{ type: "item", itemId: "rations", amount: -1 }],
          result: "一袋乾餅分成兩個王國的份量。沒有人吃飽，卻有人開始相信能一起離開。",
        },
      },
      {
        label: "與斯巴達人一起把船拖上高灘",
        detail: "先讓兩支船隊流同樣的汗，再談誰指揮誰。",
        outcome: {
          next: "pr02",
          delta: { wit: 1, hearts: 1 },
          flags: ["sharedPharosLabor"],
          result: "黑船與紅船並排躺上高灘。黃昏時，一名海神之女從海豹群間走向你們。",
        },
      },
      {
        label: "繼續等待北風，把糧食留給自己的船",
        detail: "守住補給，賭海會比飢餓先改變心意。",
        outcome: {
          next: "pr02",
          delta: { hearts: -2, wrath: 1 },
          effects: [{ type: "casualties", count: 1, causeId: "pharosStarvation" }],
          result: "風沒有來。一名水手在第三個無火的清晨停止呼吸，海豹仍在岸上安穩睡著。",
        },
      },
    ],
  },
  pr02: {
    art: {
      file: "proteus-egypt",
      caption: "伊多忒亞把海豹皮放在礁石上，要求尋路者先回答自己為何需要答案。",
      sigil: "豹",
      focal: "37% 57%",
    },
    index: 7,
    chapter: "法羅斯岔歌 II",
    location: "法羅斯海豹灘",
    title: "海神之女的條件",
    body: [
      "海豹群間走出伊多忒亞。她說父親普洛透斯知道離島方法，但你必須在他變成獅、蛇、野豬與巨浪時仍緊扣不放。",
      "她把濕重的海豹皮交到你手裡，先問：你要答案，是為船員回家，還是讓海再次服從國王？",
    ],
    choices: [
      {
        label: "發誓不傷普洛透斯，並妥善保存海豹皮",
        detail: "先替捕捉定下界線，才披上偽裝。",
        triggeredBy: "eidothea",
        outcome: {
          next: "pr03",
          delta: { hearts: 1, wrath: -1 },
          flags: ["eidotheaOath"],
          effects: [{ type: "item", itemId: "sealSkin", amount: 1 }],
          result: "伊多忒亞把最完整的皮交給你。鹽腥氣令人作嘔，誓言卻讓她沒有移開視線。",
        },
      },
      {
        label: "承認自己害怕再失去任何名字",
        detail: "不用王的理由回答，只說一名倖存者的恐懼。",
        triggeredBy: "eidothea",
        outcome: {
          next: "pr03",
          delta: { hearts: 1 },
          flags: ["truthBeforeProteus"],
          effects: [{ type: "item", itemId: "sealSkin", amount: 1 }],
          result: "海神之女沒有安慰你，只教眾人用四種繩結抓住四種恐懼。",
        },
      },
      {
        label: "以特洛伊勝者身分命她帶路",
        detail: "把神祕當成另一座必須攻下的城。",
        triggeredBy: "eidothea",
        outcome: {
          next: "pr03",
          delta: { wit: 1, hearts: -1, wrath: 1 },
          flags: ["pressedEidothea"],
          effects: [{ type: "item", itemId: "sealSkin", amount: 1 }],
          result: "伊多忒亞照做，卻只告訴你最必要的口令。被強迫的嚮導不會替國王補上盲點。",
        },
      },
      {
        label: "讓卡珊德拉驗證她的預言",
        detail: "讓兩位從未被國王好好相信的預言者先彼此確認。",
        triggeredBy: "cassandra",
        visible: (state) => hasCrew(state, "cassandra"),
        outcome: {
          next: "pr03",
          delta: { wit: 1, hearts: 1 },
          flags: ["prophetsRecognize"],
          effects: [{ type: "item", itemId: "sealSkin", amount: 1 }],
          result: "卡珊德拉與伊多忒亞各說出對方下一句。兩人沒有驚訝，只把最安全的海豹皮留給水手。",
        },
      },
    ],
  },
  pr03: {
    art: {
      file: "proteus-egypt",
      caption: "獅爪、蛇身與巨浪疊在同一個老人身上，每次變形都試圖讓抓住他的人懷疑自己的手。",
      sigil: "變",
      focal: "54% 43%",
    },
    index: 8,
    chapter: "法羅斯岔歌 III",
    location: "普洛透斯午睡的礁灘",
    title: "抓住會變形的海",
    body: [
      "腐腥海豹皮蓋住眾人。普洛透斯醒來後依次變成獅、毒蛇、野豬與巨浪。",
      "每一次變形，都有人以為手中抓著的已不是同一個對手。海老人等待的，正是第一雙鬆開的手。",
    ],
    choices: [
      {
        label: "依伊多忒亞的口令分配四組繩結",
        detail: "讓每雙手只對一種變形負責。",
        triggeredBy: "eidothea",
        requires: (state) => hasItem(state, "sealSkin"),
        requirement: "需要普洛透斯海豹皮",
        outcome: {
          next: "pr04",
          delta: { wit: 1, hearts: 1 },
          flags: ["proteusDiscipline"],
          result: "獅吼沒有打亂口令，浪形也沒有沖散繩結。老人終於恢復原貌，要求你只問真正想知道的事。",
        },
      },
      {
        label: "讓波呂斐摩斯一人壓住所有形體",
        detail: "用怪物的重量，對抗海的每一張臉。",
        triggeredBy: "polyphemus",
        visible: (state) => hasCrew(state, "polyphemus"),
        outcome: {
          next: "pr04",
          delta: { hearts: 1, wrath: 1 },
          flags: ["giantHeldProteus"],
          result: "普洛透斯變成巨浪，波呂斐摩斯便像礁石一樣抱緊他。兩位怪物第一次承認彼此的力量。",
        },
      },
      {
        label: "用蠻力逼所有人同時撲上去",
        detail: "抓得越多，失手時被拖走的人也越多。",
        outcome: {
          next: "pr04",
          delta: { hearts: -1, wrath: 2 },
          effects: [{ type: "casualties", count: 1, causeId: "proteusTrial" }],
          result: "海蛇與獅爪在同一瞬間反擊。一名水手沒有撐過變形，剩下的人以他的死亡換來答案。",
        },
      },
      {
        label: "鬆手救出被浪形捲走的水手",
        detail: "先保住名字，再接受普洛透斯可能逃走。",
        outcome: {
          next: "pr04",
          delta: { hearts: 1, wrath: -1 },
          flags: ["proteusMercy"],
          result: "你放開海老人，抓住水手。普洛透斯本可逃走，卻在伊多忒亞的注視下重新走回黑礁。",
        },
      },
    ],
  },
  pr04: {
    art: {
      file: "proteus-egypt",
      caption: "退潮黑礁上，海老人只肯交出一個完整答案；諸王的命運與全船的歸途不能同時被問完。",
      sigil: "言",
      focal: "69% 54%",
    },
    index: 8,
    chapter: "法羅斯岔歌 IV",
    location: "退潮後的黑礁",
    title: "海老人只回答一次",
    body: (state) => [
      "普洛透斯恢復老人形貌。他說墨涅拉俄斯必須補足祭禮，而你的歸途要靠安撫海，不是戰勝海。",
      state.flags.agamemnonRoute
        ? "他也看見阿格門農的浴池與獵網。你追過那面獅旗，現在只能決定要不要再追問它的終點。"
        : "他也看見特洛伊諸王散落在不同海岸。你只能再帶走一個完整答案。",
    ],
    choices: [
      {
        label: "問全船活著回家的潮序",
        detail: "把唯一的答案留給仍在呼吸的人。",
        outcome: {
          next: "pr05",
          delta: { wit: 1, hearts: 1 },
          flags: ["proteusCrewFirst"],
          effects: [{ type: "item", itemId: "tideShell", amount: 1 }],
          result: "普洛透斯把潮序吹進一枚青綠貝殼。只要有人願意傾聽，貝內就會說出下一道安全浪脊。",
        },
      },
      {
        label: "追問阿格門農與特洛伊諸王的命運",
        detail: "讓另一位王的失敗，成為你回家後不重犯的警告。",
        outcome: {
          next: "pr05",
          delta: { wit: 1, hearts: -1 },
          flags: ["proteusKings"],
          result: "海老人說阿格門農會死在熟悉的門內，因為他把聽見警告誤當成相信警告。墨涅拉俄斯低頭記住每個字。",
        },
      },
      {
        label: "逼問擊敗波塞頓的方法",
        detail: "把歸途仍當成一場必須贏下的戰爭。",
        outcome: {
          next: "pr05",
          delta: { wrath: 2 },
          flags: ["challengedSeaAtPharos"],
          result: "普洛透斯只笑：你仍在問如何讓海跪下，而不是如何讓船浮著。遠處浪聲開始變重。",
        },
      },
    ],
  },
  pr05: {
    art: {
      file: "proteus-egypt",
      caption: "祭煙終於牽來北風，紅帆與黑帆在法羅斯外海分開，潮汐之女站在兩條歸途之間。",
      sigil: "潮",
      focal: "86% 51%",
    },
    index: 9,
    chapter: "法羅斯岔歌 V",
    location: "法羅斯北岸",
    title: "墨涅拉俄斯的兩條海路",
    body: [
      "祭煙升起後，北風第一次碰到帆。墨涅拉俄斯願與你同行到航線分流處；一條路快，一條路讓兩艘船互相看得見。",
      "伊多忒亞則站在舷梯旁。她能讀潮、借用他人形貌，也知道這些能力若沒有規則，會把一艘船變成互相猜疑的牢籠。",
    ],
    choices: [
      {
        label: "邀伊多忒亞成為海潮與變形航士",
        detail: "把危險的能力帶上船，也承諾為它建立界線。",
        tag: "特殊招募",
        triggeredBy: "eidothea",
        visible: (state) =>
          Boolean(
            state.flags.eidotheaOath ||
              state.flags.truthBeforeProteus ||
              state.flags.prophetsRecognize,
          ) &&
          state.stats.hearts >= 6 &&
          state.stats.wrath <= 4 &&
          canRecruitCrew(state, "eidothea"),
        outcome: (state) => ({
          next: "ci05",
          delta: { wit: 1, hearts: 1 },
          flags: ["eidotheaCrew", "spartanAlliance"],
          effects: [
            { type: "recruit", crewId: "eidothea" },
            ...giveTideShell(state),
          ],
          result: "伊多忒亞踏過舷板，先把自己的真名交給全船。墨涅拉俄斯升起紅帆，兩位王終於各自向家。",
        }),
      },
      {
        label: "共同補足祭禮，再與紅帆同行到分流處",
        detail: "讓兩艘船彼此看得見，直到海老人說的潮線出現。",
        outcome: {
          next: "s09",
          delta: { hearts: 1, wrath: -1 },
          flags: ["pharosSacrifice", "spartanAlliance"],
          result: "紅帆在左，黑帆在右。分流時，墨涅拉俄斯以槳擊盾，替你送出沒有王號的告別。",
        },
      },
      {
        label: "只帶走潮貝，搶第一陣北風先走",
        detail: "拿走答案，不再為另一位王延誤。",
        outcome: (state) => ({
          next: "s09",
          delta: { wit: 1, hearts: -1 },
          flags: ["stoleProteusBearing"],
          effects: giveTideShell(state),
          result: "黑船先吃滿北風。紅帆仍在後方縮小，潮貝則把你帶向一座冒著女巫煙霧的島。",
        }),
      },
      {
        label: "把阿特柔斯家族的預言全告訴墨涅拉俄斯",
        detail: "至少讓最後一位兄弟，不再把警告留在門外。",
        requires: (state) => Boolean(state.flags.proteusKings),
        requirement: "需要海老人揭露諸王命運",
        outcome: {
          next: "s09",
          delta: { hearts: 1, wrath: -1 },
          flags: ["warnedMenelaus"],
          result: "墨涅拉俄斯沒有要求證明。他當著全船重複預言，直到每名舵手都能在他遺忘時替他記住。",
        },
      },
    ],
  },
  ci05: {
    art: {
      file: "proteus-egypt",
      caption: "同一張水手的臉在霧裡出現兩次，海潮嚮導的天賦開始侵蝕每個人對熟悉面孔的信任。",
      sigil: "幻",
      focal: "82% 45%",
    },
    index: 9,
    chapter: "船員事件｜變形",
    location: "離開法羅斯的霧帶",
    title: "你如何證明自己仍是自己",
    triggeredBy: "eidothea",
    body: [
      "伊多忒亞化成一名受傷水手的模樣測試風向。恢復原形後，槳艙開始懷疑每一張臉。",
      "她的能力能救船；沒有驗證規則時，也能讓恐慌把真正的同伴當成怪物。",
    ],
    choices: [
      {
        label: "每日更換口令，變形前後必須有兩名見證",
        detail: "不禁止能力，先讓每次使用都可被驗證。",
        triggeredBy: "eidothea",
        outcome: {
          next: "s09",
          delta: { wit: 1, hearts: 1 },
          flags: ["eidotheaTrust"],
          result: "第一道口令是『我不獨自證明自己』。猜疑沒有消失，卻有了不必拔刀的出口。",
        },
      },
      {
        label: "禁止她在船上變形",
        detail: "用清楚的限制保住秩序，也放棄一部分救命能力。",
        triggeredBy: "eidothea",
        outcome: {
          next: "s09",
          delta: { hearts: -1, wrath: 1 },
          flags: ["eidotheaBound"],
          result: "伊多忒亞接受禁令，從此只用自己的臉說話。船員安心了，她也不再主動指出所有暗流。",
        },
      },
      {
        label: "秘密命她假扮水手，測試誰會背叛",
        detail: "把變形變成陷阱，直到任何臉都不再值得相信。",
        triggeredBy: "eidothea",
        outcome: {
          next: "s09",
          delta: { wit: 1, hearts: -2 },
          flags: ["shapeshifterTest"],
          effects: [
            {
              type: "casualties",
              count: 1,
              candidates: MORTAL_CREW_IDS,
              causeId: "shapeshifterPanic",
            },
          ],
          result: "測試在霧裡失控。有人為逃離一張熟悉又陌生的臉墜海，忠誠沒有被證明，只留下新的恐懼。",
        },
      },
    ],
  },
  s07: {
    art: {
      file: "islands",
      caption: "所有逆風同時逃出袋口，伊薩卡縮成浪後的一粒火。",
      sigil: "逆",
      focal: "46% 55%",
    },
    index: 7,
    chapter: "第七歌｜回頭風",
    location: "失控的甲板",
    title: "家鄉縮成一粒火",
    body: [
      "袋口鬆開。所有逆風同時衝出，伊薩卡在地平線上縮成一粒火星。",
      "船員開始互相指責，沒有人再看海。",
    ],
    choices: [
      {
        label: "承認隱瞞，把船舵交給眾人",
        detail: "先救信任，再救船。",
        outcome: {
          next: "s08",
          delta: { hearts: 1 },
          effects: [{ type: "item", itemId: "hermesCoin", amount: 1 }],
          result: "六雙手一起壓住船舵。怒罵沒有停止，船身先穩了下來。",
        },
      },
      {
        label: "鞭打打開袋子的人",
        detail: "用恐懼恢復秩序。",
        outcome: {
          next: "s08",
          delta: { hearts: -2, wrath: 1 },
          effects: [{ type: "casualties", count: 1, causeId: "flogging" }],
          result: "受刑的人倒在纜繩旁。甲板安靜了，那不是服從的安靜。",
        },
      },
      {
        label: "一個人接管船舵",
        detail: "把爭吵留在身後，靠判斷穿過亂風。",
        outcome: {
          next: "s08",
          delta: { wit: 1, hearts: -1 },
          effects: [{ type: "casualties", count: 1, causeId: "sweptOverboard" }],
          result: "你讀出風的縫隙，卻無暇抓住被船身甩出舷外的手。沒有人感謝你。",
        },
      },
    ],
  },
  s08: {
    art: {
      file: "islands",
      caption: "港灣像石碗合攏，落下的山把艦隊與呼救聲一同擊碎。",
      sigil: "石",
      focal: "71% 52%",
    },
    index: 8,
    chapter: "第八歌｜港灣",
    location: "食人巨人的海灣",
    title: "從崖上落下的山",
    body: [
      "港灣安靜得像一只石碗。下一刻，巨石從崖上落下，船一艘艘碎裂。",
      "岸上的巨人把落水者當成獵物。出口只剩下一條船寬。",
    ],
    choices: [
      {
        label: "立刻割斷旗艦纜繩",
        detail: "救得了旗艦，救不了所有呼救聲。",
        outcome: {
          next: "s09",
          delta: { wit: 1, hearts: -1 },
          effects: [
            { type: "casualties", count: 2, causeId: "laestrygonianHarbor" },
          ],
          result: "斷繩像一次乾脆的背叛。你的船衝出港口，身後的聲音沒有追上。",
        },
      },
      {
        label: "回頭接最後一艘小艇",
        detail: "把出口再賭一次。",
        tag: "特殊招募",
        triggeredBy: "ianthe",
        visible: (state) => canRecruitCrew(state, "ianthe"),
        outcome: {
          next: "s09",
          delta: { hearts: 1, wrath: 1 },
          effects: [{ type: "recruit", crewId: "ianthe" }],
          result: "你讓船側撞出裂縫，也把最後一艘小艇帶出石影；其中一名醫者自此留在你的船上。",
        },
      },
      {
        label: "焚燒貨物，製造煙幕",
        detail: "失去補給，換回看不清目標的敵人。",
        outcome: {
          next: "s09",
          delta: { wit: 1, wrath: 1 },
          effects: [
            { type: "item", itemId: "trojanEmber", amount: -1 },
            { type: "item", itemId: "rations", amount: -1 },
          ],
          result: "葡萄酒與油燃起黑煙。你們在嗆咳與碎石間逃出生天。",
        },
      },
      {
        label: "讓波呂斐摩斯接住崖石，撞開港口",
        detail: "已付出的空間與雙份口糧，現在成為全船的盾。",
        tag: "船員能力",
        triggeredBy: "polyphemus",
        visible: (state) =>
          hasCrew(state, "polyphemus") && Boolean(state.flags.giantGuard),
        outcome: {
          next: "s09",
          delta: { hearts: 1, wrath: 1 },
          flags: ["giantHarborShield"],
          result: "波呂斐摩斯用肩背接下第一塊崖石，再以斷桅撞開出口。這一次，巨人吞掉的是敵人的距離，不是船員。",
        },
      },
    ],
  },
  s09: {
    art: {
      file: "witch-underworld",
      caption: "女巫的杯映出野獸與人，黑根白花在劍影旁悄然綻放。",
      sigil: "藥",
      focal: "30% 48%",
    },
    index: 9,
    chapter: "第九歌｜變形",
    location: "喀耳刻之島",
    title: "女巫的杯",
    body: (state) => [
      state.flags.proteusRoute
        ? "普洛透斯的潮序把北風送到埃埃亞島。酒一落喉，船員仍變成豬；海老人能指出島，不能替你回答女巫。"
        : "酒一落喉，船員變成豬。女巫問你：是來求同伴，還是來求回家的路？",
      "她笑得像早已知道答案。",
    ],
    choices: [
      {
        label: "以誓約換取同伴與指引",
        detail: "讓敵意坐上同一張桌。",
        requires: (state) => state.stats.wit >= 6,
        requirement: "需要智謀 6",
        outcome: {
          next: "s10",
          delta: { wit: 1, hearts: 1, wrath: -1 },
          flags: ["circePact"],
          effects: [{ type: "item", itemId: "molyRoot", amount: 1 }],
          result: "她飲下同一杯酒，解除法術。誓言比劍更快打開一條路。",
        },
      },
      {
        label: "拔劍逼她解除法術",
        detail: "談判要有一條明亮的刀刃。",
        outcome: {
          next: "s10",
          delta: { hearts: 1, wrath: 1 },
          effects: [{ type: "casualties", count: 1, causeId: "circeClash" }],
          result: "多數同伴恢復人形；一個人倒在劍與咒語相撞的地方。瑟西沒有退後，只把你的名字記得更深。",
        },
      },
      {
        label: "只取解藥，拋下被變形的人",
        detail: "保住還能走的人，不為不能走的人停船。",
        outcome: {
          next: "s10",
          delta: { hearts: -2, wrath: -1 },
          effects: [
            { type: "casualties", count: 1, causeId: "abandonedAsSwine" },
            { type: "item", itemId: "molyRoot", amount: 1 },
          ],
          result: "你拿到一小瓶解藥。豬欄裡，有一雙眼睛仍認得你。",
        },
      },
    ],
  },
  s10: {
    art: {
      file: "witch-underworld",
      caption: "安全的島偷走四季，停泊越久，家的輪廓便越像傳說。",
      sigil: "島",
      focal: "52% 50%",
    },
    index: 10,
    chapter: "第十歌｜停泊",
    location: "安全的島",
    title: "被偷走的一年",
    body: [
      "春天變成冬天，又變成春天。島很安全，安全得像另一種沉船。",
      "在沒有風浪的地方，回家的理由也會慢慢腐爛。",
    ],
    choices: [
      {
        label: "聽從船員，今夜離開",
        detail: "安全不是目的地。",
        outcome: (state) => ({
          next: "s11",
          delta: { hearts: 1 },
          effects: state.flags.elpenorSecured
            ? []
            : [{ type: "kill", crewIds: ["elpenor"], causeId: "elpenorFall" }],
          result: state.flags.elpenorSecured
            ? "安全索在屋頂邊緣繃緊。埃爾佩諾驚醒後活著爬回甲板，你們在月落前把船推回黑海。"
            : "沒有號角，沒有宴會。你們在月落前把船推回黑海；屋頂下只留下沒有被扣上的安全索。",
        }),
      },
      {
        label: "再留三日，學會死亡之海的路",
        detail: "用一點信任，換下一段航程的地圖。",
        outcome: (state) => ({
          next: "s11",
          delta: { wit: 1, hearts: -1 },
          effects: [
            ...(state.flags.elpenorSecured
              ? []
              : [{ type: "kill" as const, crewIds: ["elpenor" as const], causeId: "elpenorFall" as const }]),
            { type: "item", itemId: "underworldChart", amount: 1 },
          ],
          result: state.flags.elpenorSecured
            ? "喀耳刻在灰上畫圖時，安全索救回了從屋頂滑落的埃爾佩諾。第四日，你帶著地圖與活人離開。"
            : "喀耳刻在灰上畫出冥府入口。第四日，你帶走地圖，卻在屋頂下少點了一個名字。",
        }),
      },
      {
        label: "邀瑟西以女巫航士的身分同行",
        detail: "把和平誓約從島上帶到船上，讓曾經的敵人成為歸途的一部分。",
        tag: "特殊招募",
        triggeredBy: "circe",
        visible: (state) =>
          Boolean(state.flags.circePact) &&
          hasItem(state, "molyRoot") &&
          state.stats.hearts >= 6 &&
          state.stats.wrath <= 4 &&
          canRecruitCrew(state, "circe"),
        outcome: {
          next: "ci03",
          delta: { wit: 1, hearts: 1, wrath: -1 },
          flags: ["circeCrew"],
          effects: [
            { type: "item", itemId: "molyRoot", amount: -1 },
            { type: "recruit", crewId: "circe" },
            { type: "item", itemId: "underworldChart", amount: 1 },
          ],
          result: "瑟西把酒杯留在岸上，帶著冥海航圖踏過舷板。船員讓出位置，也讓出一點成見。",
        },
      },
    ],
  },
  ci03: {
    art: {
      file: "crew-rivalry",
      caption: "曾被變成豬的水手握刀守夜，女巫安睡在主桅下；真正先醒來的是沒有規則的恐懼。",
      sigil: "咒",
      focal: "47% 51%",
    },
    index: 11,
    chapter: "船員事件｜女巫",
    location: "離開埃埃亞島的第一夜",
    title: "女巫在船上睡覺",
    triggeredBy: "circe",
    body: [
      "瑟西睡在主桅下；曾被變成豬的人握刀守到天亮。恐懼有理由，但若沒有規則，它會比咒語先殺人。",
      "她帶來解藥、冥海航圖與難以驗證的力量。你必須讓警戒不變成獵巫，也讓信任不等於盲目。",
    ],
    choices: [
      {
        kind: "conflict",
        id: "witch-versus-dissent",
        prompt: "女巫的法器應公開使用，還是由凡人封存制衡？",
        detail: "瑟西要求保留施術權；歐律洛科斯認為曾被變成豬的人有權鎖住她的攻擊性法器。",
        visible: (state) =>
          hasCrew(state, "circe") && hasCrew(state, "eurylocus"),
        left: {
          label: "支持瑟西｜公開清單，但由女巫保管法器",
          detail: "讓所有人看見力量，同時承認只有她知道何時該使用。",
          triggeredBy: "circe",
          outcome: {
            next: "s11",
            delta: { hearts: 1, wrath: -1 },
            flags: ["circeDiscipline", "sidedWithCirce"],
            result: "瑟西逐件展示法器，卻把鑰匙留在自己頸上。歐律洛科斯收起短劍，沒有收起懷疑。",
          },
        },
        right: {
          label: "支持歐律洛科斯｜封存攻擊法器，雙人見證開艙",
          detail: "咒術仍可救命，但不能只由施術者決定界線。",
          triggeredBy: "eurylocus",
          outcome: {
            next: "s11",
            delta: { wit: 1 },
            flags: ["circeWitnesses", "sidedWithEurylocus"],
            result: "兩把鑰匙分別交給女巫與副手。船員終於敢睡，瑟西則第一次把服從誤認成囚禁。",
          },
        },
      },
      {
        label: "公開誓約、解藥與法器清單",
        detail: "讓每個人知道女巫能做什麼，也知道她承諾不做什麼。",
        triggeredBy: "circe",
        outcome: {
          next: "s11",
          delta: { hearts: 1, wrath: -1 },
          flags: ["circeDiscipline"],
          result: "瑟西把解藥放在公共箱中，也允許兩名水手核對每一件法器。恐懼第一次能提出具體問題。",
        },
      },
      {
        label: "讓她住進有雙人見證的隔艙",
        detail: "保留距離，但不把同伴囚成敵人。",
        outcome: {
          next: "s11",
          delta: { wit: 1 },
          flags: ["circeWitnesses"],
          result: "每次開艙都有兩名見證。瑟西稱它麻煩，卻也承認規則比暗中監視更誠實。",
        },
      },
      {
        label: "默許恐慌者夜間搜艙",
        detail: "讓猜疑自行證明它想相信的事。",
        outcome: {
          next: "s11",
          delta: { hearts: -2, wrath: 1 },
          flags: ["witchHunt"],
          effects: [
            {
              type: "casualties",
              count: 1,
              candidates: MORTAL_CREW_IDS,
              causeId: "witchPanic",
            },
          ],
          result: "黑暗裡有人高喊咒語，甲板立刻推擠。一名水手墜海，瑟西甚至還沒拿起魔杖。",
        },
      },
    ],
  },
  s11: {
    art: {
      file: "witch-underworld",
      caption: "黑水托起死者的聲音，每個答案都要求活人帶走一份重量。",
      sigil: "冥",
      focal: "72% 52%",
    },
    index: 11,
    chapter: "第十一歌｜死者",
    location: "冥府海岸",
    title: "潮聲之下",
    body: (state) => {
      const lines = [
        "死者泰瑞西阿斯從黑水升起：不可碰太陽神的牛；你的家已被占據；回家不代表戰爭結束。",
      ];
      if (state.flags.agamemnonRoute) {
        if (hasCrew(state, "cassandra")) {
          lines.push(
            "阿格門農的影子說，獵網仍在浴池落下，但卡珊德拉沒有死在他身旁。你改寫了一條命，沒有救下一位拒絕警告的王。",
          );
        } else if (state.flags.sentMycenaeWarning) {
          lines.push(
            "阿格門農的影子說，你的信使確實抵達邁錫尼；警告被埃癸斯托斯扣在獅門外，卡珊德拉仍與他一同遇害。",
          );
        } else {
          lines.push(
            "阿格門農的影子帶著獵網傷痕。他說卡珊德拉與自己一同遇害，而最深的傷不是斧刃，是他曾完整聽見警告。",
          );
        }
      }
      lines.push("你只能再問一件事。");
      return lines;
    },
    choices: [
      {
        label: "問如何讓同伴活著回家",
        detail: "把預言留給仍在呼吸的人。",
        outcome: {
          next: "s12",
          delta: { hearts: 1, wrath: -1 },
          result: "死者說：領袖最後學會的，不是命令，而是分擔。",
        },
      },
      {
        label: "問如何殺死宮中的求婚者",
        detail: "先準備回家後的戰爭。",
        outcome: {
          next: "s12",
          delta: { wit: 1, wrath: 1 },
          flags: ["vengeanceQuestion"],
          result: "死者教你藏起名字、弓與怒火。最後一樣最難。",
        },
      },
      {
        label: "問佩涅洛佩是否仍在等待",
        detail: "讓王暫時只是丈夫。",
        outcome: {
          next: "s12",
          delta: { hearts: 1 },
          flags: ["askedOfHome"],
          result: "母親的影子沒有回答，只說：她每天都在重新作出選擇。",
        },
      },
      {
        label: "問阿格門農：一位王怎麼學會相信警告",
        detail: "把獅門下的失敗帶回伊薩卡，不讓同一張獵網落下兩次。",
        tag: "岔歌回聲",
        visible: (state) => Boolean(state.flags.agamemnonRoute),
        outcome: (state) => ({
          next: "s12",
          delta: { hearts: 1, wrath: -1 },
          flags: ["agamemnonLesson"],
          result: hasCrew(state, "cassandra")
            ? "卡珊德拉替亡王回答：相信不是點頭，而是讓警告有權改變命令。黑水第一次沒有反駁她。"
            : "亡王說：不要問預言者能否證明自己，先問一位王為何只相信讓自己安心的版本。",
        }),
      },
    ],
  },
  s12: {
    art: {
      file: "sirens-storm",
      caption: "羽翼掠過桅頂，最危險的歌聲唱著你最想相信的自己。",
      sigil: "歌",
      focal: "24% 45%",
    },
    index: 12,
    chapter: "第十二歌｜歌聲",
    location: "賽蓮海峽",
    title: "最想相信的版本",
    body: [
      "歌聲不唱財寶，只唱你最想相信的版本：所有死者都已原諒你，所有錯誤都有理由。",
      "海面平得像一面等你俯身的鏡。",
    ],
    choices: [
      {
        label: "讓船員塞耳，將自己綁上桅杆",
        detail: "聽見一切，但把決定權交給同伴。",
        outcome: (state) =>
          state.stats.hearts >= 5
            ? {
                next: "s13",
                delta: { wit: 1, hearts: 1 },
                result: "繩結沒有鬆。你聽完了誘惑，也看見同伴選擇不服從你的哀求。",
              }
            : {
                next: "s13",
                delta: { hearts: -1, wrath: 1 },
                effects: [
                  { type: "casualties", count: 1, causeId: "sirenShore" },
                ],
                result: "有人割開一半繩索。船擦過白骨岸，你第一次害怕自己的聲音。",
              },
      },
      {
        label: "所有人塞耳，以手勢掌舵",
        detail: "有些知識，不值得拿整艘船交換。",
        outcome: {
          next: "s13",
          delta: { hearts: 1, wrath: -1 },
          result: "歌聲成了無聲的風景。你們靠彼此的眼睛穿過海峽。",
        },
      },
      {
        label: "解讀歌聲裡的潮汐",
        detail: "把誘惑拆成節拍，把節拍讀成地圖。",
        requires: (state) => state.stats.wit >= 7,
        requirement: "需要智謀 7",
        outcome: {
          next: "s13",
          delta: { wit: 1, wrath: 1 },
          flags: ["tideMap"],
          effects: [{ type: "item", itemId: "sirenScore", amount: 1 }],
          result: "歌聲的高低藏著暗礁與回流。你在瘋狂邊緣記下一條不存在於地圖的路。",
        },
      },
      {
        label: "讓瑟西與歌者立下不獵食船員的禁誓",
        detail: "把最危險的聲音留在甲板上，也讓她第一次聽見別人的故事。",
        tag: "特殊招募",
        triggeredBy: "circe",
        visible: (state) =>
          hasCrew(state, "circe") &&
          hasItem(state, "underworldChart") &&
          state.stats.wit >= 7 &&
          state.stats.hearts >= 6 &&
          canRecruitCrew(state, "ligeia"),
        outcome: {
          next: "ci04",
          delta: { wit: 1, hearts: 1 },
          flags: ["sirenCrew"],
          effects: [
            { type: "recruit", crewId: "ligeia" },
            { type: "item", itemId: "sirenScore", amount: 1 },
          ],
          result: "利姬亞收起致命的高音，把潮汐唱給舵手聽。白骨海峽第一次送走一位活著的賽蓮。",
        },
      },
    ],
  },
  ci04: {
    art: {
      file: "crew-rivalry",
      caption: "有人為搶奪歌者附近的值更位置荒廢索具，致命的不是她的歌，而是把注意誤認成階級。",
      sigil: "妒",
      focal: "64% 49%",
    },
    index: 13,
    chapter: "船員事件｜歌者",
    location: "離開白骨海峽的甲板",
    title: "歌聲不該決定值夜者",
    triggeredBy: "ligeia",
    body: [
      "利姬亞只在報潮時歌唱，仍有水手為搶她附近的值更位置荒廢索具。危險不在她登船，而在有人把她的注意誤認成船上階級。",
      "一條鬆掉的帆索已打傷舵手。下一次失職，海不會在意它起因是嫉妒還是迷戀。",
    ],
    choices: [
      {
        kind: "conflict",
        id: "song-versus-order",
        prompt: "值更應跟著潮歌調動，還是以無聲抽籤維持秩序？",
        detail: "利姬亞說潮水不等抽籤；歐律洛科斯說船員不能再把命令聽成誘惑。",
        visible: (state) =>
          hasCrew(state, "ligeia") && hasCrew(state, "eurylocus"),
        left: {
          label: "支持利姬亞｜讓潮歌直接調動值更位置",
          detail: "把她聽見的暗流立刻變成甲板上的動作。",
          triggeredBy: "ligeia",
          outcome: {
            next: "s13",
            delta: { wit: 1, hearts: -1 },
            flags: ["sirenCommand", "sidedWithLigeia"],
            result: "歌聲一轉，全船便跟著換位。你們避開一道暗流，歐律洛科斯卻警告：沒有人再先問那是不是命令。",
          },
        },
        right: {
          label: "支持歐律洛科斯｜維持抽籤，只把歌聲當潮汐報告",
          detail: "讓情報屬於歌者，調度仍屬於共同規則。",
          triggeredBy: "eurylocus",
          outcome: {
            next: "s13",
            delta: { hearts: 1, wrath: -1 },
            flags: ["ligeiaAccord", "sidedWithEurylocus"],
            result: "利姬亞唱出浪高，副手依公開籤序換班。歌聲不再是命令，也沒有人能把她當成獎品。",
          },
        },
      },
      {
        label: "以抽籤排班，騷擾者取消值更資格",
        detail: "把靠近誰的特權，改回全船共同的工作。",
        triggeredBy: "ligeia",
        outcome: {
          next: "s13",
          delta: { hearts: 1, wrath: -1 },
          flags: ["ligeiaAccord"],
          result: "值更籤在所有人面前抽出。利姬亞不再是獎品，帆索也重新有人照看。",
        },
      },
      {
        label: "讓歌聲只負責報潮，不評判任何人",
        detail: "把天賦放回航海，而不是船員的虛榮。",
        triggeredBy: "ligeia",
        outcome: {
          next: "s13",
          delta: { wit: 1, hearts: 1 },
          flags: ["sirenWatch"],
          result: "利姬亞把每段旋律對應到風向與浪高。當歌聲有了共同用途，爭奪它的人顯得格外可笑。",
        },
      },
      {
        label: "讓挑戰者在桅索上自行決勝",
        detail: "把紀律交給最敢冒險的人，直到甲板少一個名字。",
        outcome: {
          next: "s13",
          delta: { hearts: -2, wrath: 1 },
          flags: ["ignoredSirenRivalry"],
          effects: [
            {
              type: "casualties",
              count: 1,
              candidates: MORTAL_CREW_IDS,
              causeId: "sirenRivalry",
            },
          ],
          result: "械鬥從甲板爬上桅索。一名水手墜入黑海，利姬亞從此只在必要時開口。",
        },
      },
    ],
  },
  s13: {
    art: {
      file: "sirens-storm",
      caption: "多首海怪與深海漩渦分立兩側，第三道潮流細如刀鋒。",
      sigil: "峽",
      focal: "58% 48%",
    },
    index: 13,
    chapter: "第十三歌｜海峽",
    location: "斯庫拉與卡律布狄斯之間",
    title: "幾條命，或一艘船",
    body: [
      "左方是吞船漩渦，右方是六首海怪。這個選擇不會乾淨。",
      "所有人都在等你指向一種死法。",
    ],
    choices: [
      {
        label: "靠近斯庫拉，接受同伴的犧牲",
        detail: "用確定的損失，避開全軍覆沒。",
        outcome: {
          next: "s14",
          delta: { hearts: -2, wrath: 1 },
          flags: ["choseScylla"],
          effects: [{ type: "casualties", count: 2, causeId: "scylla" }],
          result: "呼喊從高處消失。船通過了，沒有人為活著歡呼。",
        },
      },
      {
        label: "賭船能穿越卡律布狄斯",
        detail: "把所有人的命押在你的判斷上。",
        outcome: (state) =>
          state.stats.wit >= 7
            ? {
                next: "s14",
                delta: { hearts: 1, wrath: 1 },
                result: "你抓住漩渦吐息間的一瞬。船底擦過深淵，全員仍在。",
              }
            : {
                next: "s14",
                delta: { hearts: -2, wrath: 2 },
                effects: [
                  { type: "casualties", count: 2, causeId: "charybdis" },
                ],
                result: "船尾被黑水咬去一角。失蹤的人數，沒有人敢立刻清點。",
              },
      },
      {
        label: "沿歌聲揭露的第三道潮流航行",
        detail: "走一條連怪物也沒有看守的窄路。",
        requires: (state) => hasItem(state, "sirenScore") && state.stats.wit >= 7,
        requirement: "需要潮圖與智謀 7",
        outcome: {
          next: "s14",
          delta: { wit: 1, wrath: -1 },
          flags: ["secretCurrent"],
          result: "浪在兩側立起高牆。船從牆縫滑過，像一支不敢出聲的箭。",
        },
      },
      {
        label: "讓波呂斐摩斯拉住主桅，從浪牆上方越過",
        detail: "獨眼巨人把整艘船扛向一道連海怪都沒料到的航線。",
        tag: "船員能力",
        triggeredBy: "polyphemus",
        visible: (state) => hasCrew(state, "polyphemus"),
        outcome: {
          next: "s14",
          delta: { hearts: 1, wrath: 1 },
          flags: ["cyclopsPassage"],
          result: "波呂斐摩斯以肩膀抵住斷裂的桅座。船越過浪峰時，怪物第一次救下人類。",
        },
      },
      {
        label: "聽伊多忒亞潮貝在兩個怪物之間的停頓",
        detail: "沿普洛透斯留下的潮序，切過兩場災難都沒有呼吸的瞬間。",
        triggeredBy: "eidothea",
        requires: (state) => hasItem(state, "tideShell"),
        requirement: "需要伊多忒亞潮貝",
        outcome: {
          next: "s14",
          delta: { wit: 1, wrath: -1 },
          flags: ["proteusCurrent"],
          result: "潮貝的低鳴突然停止。你就在那一瞬轉舵，從海怪的視線與漩渦的吐息間滑過。",
        },
      },
    ],
  },
  s14: {
    art: {
      file: "sirens-storm",
      caption: "金角牛群在雷雲下低頭吃草，飢餓則替禁令尋找裂縫。",
      sigil: "牛",
      focal: "76% 46%",
    },
    index: 14,
    chapter: "第十四歌｜禁令",
    location: "太陽神之島",
    title: "金角牛群",
    body: [
      "暴雨困住船隊，糧食發霉。金角牛群在草地上安靜吃草，像從未聽過死者的警告。",
      "飢餓不是怪物。它不咆哮，只一天比一天更有道理。",
    ],
    choices: [
      {
        label: "執行禁令，平分最後口糧",
        detail: "讓每個人一起挨餓，也一起負責。",
        outcome: (state) =>
          state.stats.hearts >= 6
            ? {
                next: "s17",
                delta: { hearts: 1, wrath: -1 },
                flags: ["fleetHome"],
                effects: [{ type: "item", itemId: "rations", amount: -1 }],
                result: "雨停時，牛群仍完整。更不可思議的是，你的船團也仍完整。",
              }
            : {
                next: "s15",
                delta: { hearts: -1, wrath: 2 },
                effects: [
                  { type: "item", itemId: "rations", amount: -1 },
                  { type: "casualties", count: 1, causeId: "starvation" },
                ],
                result: "禁令在夜裡被打破。你醒來時，一名飢餓過度的水手已不再呼吸，祭火也已點燃。",
              },
      },
      {
        label: "默許船員宰殺一頭牛",
        detail: "先讓活人活過今晚，明天再付神的帳。",
        outcome: {
          next: "s15",
          delta: { hearts: 1, wrath: 3 },
          flags: ["sunCattle"],
          result: "肉香蓋過雷聲。牛皮在火邊抽動，像大地正在記住罪名。",
        },
      },
      {
        label: "拆帆收雨，在潮池困魚",
        detail: "不碰神的牛，向風暴討一頓飯。",
        requires: (state) => state.stats.wit >= 7,
        requirement: "需要智謀 7",
        outcome: {
          next: "s17",
          delta: { wit: 1, wrath: -1 },
          flags: ["fleetHome"],
          effects: [{ type: "item", itemId: "goldenNet", amount: 1 }],
          result: "帆布接住淡水，退潮留下銀魚。你用耐心從神話裡找到一條人的路。",
        },
      },
    ],
  },
  s15: {
    art: {
      file: "sirens-storm",
      caption: "雷光先把船槳照白，下一瞬便只剩木片與伸向浪外的手。",
      sigil: "雷",
      focal: "50% 58%",
    },
    index: 15,
    chapter: "第十五歌｜雷霆",
    location: "破碎的海",
    title: "雷光先變白",
    body: [
      "牛皮在甲板上蠕動。雷光落下，每一支船槳都先變白，再碎裂。",
      "浪把船隊拆成木片，也把命令拆成呼救。",
    ],
    choices: [
      {
        label: "丟棄貨物，逐一救起同伴",
        detail: "讓船更輕，讓責任更重。",
        outcome: (state) =>
          state.stats.hearts >= 7 && state.stats.wrath <= 5
            ? {
                next: "s17",
                delta: { hearts: 1 },
                flags: ["fleetHome"],
                effects: [{ type: "clearCargo" }],
                result: "最後一只寶箱沉入海底。最後一名水手被拉上木筏。",
              }
            : {
                next: "s16",
                delta: { hearts: 1 },
                effects: [
                  { type: "clearCargo" },
                  {
                    type: "casualties",
                    count: Math.max(0, aboardCrew(state).length - 2),
                    causeId: "thunderWreck",
                  },
                ],
                result: "你抓住許多手，仍有更多手滑進黑水。醒來時，你看不見其餘木筏，也不知道還有誰被潮送上岸。",
              },
      },
      {
        label: "割下斷桅，獨自漂流",
        detail: "先保住能做出下一個選擇的人。",
        outcome: {
          next: "s16",
          delta: { wit: 1, hearts: -2 },
          effects: [
            { type: "clearCargo" },
            {
              type: "casualties",
              count: 99,
              candidates: MORTAL_CREW_IDS,
              causeId: "thunderWreck",
            },
          ],
          result: "你把自己綁在斷桅上。海在四周合攏，沒有第二道呼吸聲。",
        },
      },
      {
        label: "對著暴風挑戰海神",
        detail: "如果浪要你的命，至少讓它知道你沒有低頭。",
        outcome: (state) =>
          state.stats.wrath >= 7
            ? {
                next: "e4",
                delta: { wrath: 1 },
                effects: [
                  { type: "clearCargo" },
                  {
                    type: "casualties",
                    count: 99,
                    candidates: MORTAL_CREW_IDS,
                    causeId: "thunderWreck",
                  },
                ],
                result: "海接受了你的挑戰。",
              }
            : {
                next: "s16",
                delta: { wrath: 1 },
                effects: [
                  { type: "clearCargo" },
                  {
                    type: "casualties",
                    count: 99,
                    candidates: MORTAL_CREW_IDS,
                    causeId: "thunderWreck",
                  },
                ],
                result: "雷霆擦過你落下。海神暫時把債留到下一次浪頭。",
              },
      },
      {
        label: "讓伊多忒亞化作海豹，帶救生索穿過浪牆",
        detail: "信任她受約束的變形能力，把每條散開的木筏重新連起來。",
        tag: "船員能力",
        triggeredBy: "eidothea",
        visible: (state) =>
          hasCrew(state, "eidothea") && Boolean(state.flags.eidotheaTrust),
        outcome: {
          next: "s17",
          delta: { wit: 1, hearts: 1, wrath: -1 },
          flags: ["fleetHome", "eidotheaRescue"],
          effects: [{ type: "clearCargo" }],
          result: "伊多忒亞先以自己的臉說出口令，再化作海豹躍入浪牆。救生索逐一繫回木筏，全船都看見危險能力如何在規則下救人。",
        },
      },
    ],
  },
  s16: {
    art: {
      file: "islands",
      caption: "沒有季節的海岸許諾永生，也把伊薩卡磨成夢裡的細線。",
      sigil: "永",
      focal: "60% 52%",
    },
    index: 16,
    chapter: "第十六歌｜永生",
    location: "卡呂普索之岸",
    title: "沒有季節的七年",
    body: (state) => [
      "七年沒有季節。女神許你不老的身體，以及一張永遠不會空下來的床。",
      aboardCrew(state).length > 0
        ? "你以為自己是唯一倖存者；直到遠岸升起同伴的炊煙。伊薩卡只剩夢裡的一小塊海岸，他們卻仍在修船。"
        : "伊薩卡只剩夢裡的一小塊海岸。夢不會變老，人會。",
    ],
    choices: [
      {
        label: "接受永生",
        detail: "停止衰老，也停止抵達。",
        outcome: {
          next: "e3",
          result: "你把歸途交還給海。島上的明天，和今天一模一樣。",
        },
      },
      {
        label: "造一艘木筏，選擇會衰老的家",
        detail: "要能死去的生命，也要能抵達的明天。",
        outcome: {
          next: "s17",
          delta: { wit: 1, wrath: -1 },
          result: "木筏很小，海仍很大。這一次，有限不是弱點，而是方向。",
        },
      },
      {
        label: "把死者姓名刻上桅杆，要求眾神放行",
        detail: "不是以王的身分，而是以倖存者的身分。",
        outcome: {
          next: "s17",
          delta: { hearts: 1, wrath: 1 },
          flags: ["namesOnMast"],
          effects: [{ type: "item", itemId: "namesMast", amount: 1 }],
          result: "刻痕排滿木頭。風終於升起，像有人在遠處讀出那些名字。",
        },
      },
    ],
  },
  s17: {
    art: {
      file: "homecoming",
      caption: "陌生火堆等待一個版本，而死者姓名在每次省略裡重新沉沒。",
      sigil: "憶",
      focal: "26% 46%",
    },
    index: 17,
    chapter: "第十七歌｜故事",
    location: "費埃克斯人的火堆",
    title: "你要怎麼被記住",
    body: (state) =>
      state.flags.fleetHome || aboardCrew(state).length > 0
        ? [
            "陌生海岸的火堆旁，同伴第一次不等命令，只等你說實話。",
            "他們知道每一場勝利的代價，也知道哪些代價原可避免。",
          ]
        : [
            "陌生海岸的火堆旁，人們願意用一艘船交換你的故事。",
            "你失去了見證者，現在每一個版本都可能成為真相。",
          ],
    choices: [
      {
        label: "說出全部真相，包括自己的錯",
        detail: "讓歸途不是一首無瑕的歌。",
        outcome: {
          next: "s18",
          delta: { hearts: 1, wrath: -1 },
          flags: ["truthful"],
          effects: [{ type: "item", itemId: "phaeacianSeal", amount: 1 }],
          result: "火堆旁沒有人歡呼。天亮時，他們仍把最快的船交給你。",
        },
      },
      {
        label: "把旅程講成無瑕的英雄傳說",
        detail: "故事若夠好，也能載一個人渡海。",
        outcome: {
          next: "s18",
          delta: { wit: 1, hearts: -1 },
          flags: ["perfectLegend"],
          effects: [{ type: "casualties", count: 1, causeId: "untreatedWound" }],
          result: "孩子們睜大眼睛，大人們點頭；一名傷重的水手在你講到勝利時停止呼吸。只有火焰知道你省略了誰。",
        },
      },
      {
        label: "不談自己，只念出死者姓名",
        detail: "把舞台留給沒有回來的人。",
        outcome: {
          next: "s18",
          delta: { hearts: 1 },
          flags: ["namedDead"],
          effects: [{ type: "item", itemId: "namesMast", amount: 1 }],
          result: "名字一個接一個落進夜裡。最後一個讀完時，船主站起身去備帆。",
        },
      },
      {
        label: "請返鄉船先靠皮洛斯，追尋兒子留下的槳痕",
        detail: "在奪回王座之前，先問一位老王：忒勒馬科斯已成為怎樣的人。",
        tag: "皮洛斯支線",
        outcome: {
          next: "py01",
          delta: { hearts: 1 },
          flags: ["pylosRoute", "truthful"],
          effects: [{ type: "item", itemId: "phaeacianSeal", amount: 1 }],
          result: "費埃克斯船槳轉向南方。這一次，歸途先指向兒子的航跡，而不是你的王座。",
        },
      },
      {
        label: "把返鄉船舵交給遞來船槳的領航員",
        detail: "讓一位陌生人把你的故事變成共同的航線。",
        tag: "特殊招募",
        visible: (state) =>
          (Boolean(state.flags.fleetHome) || hasItem(state, "namesMast")) &&
          state.stats.hearts >= 7 &&
          canRecruitCrew(state, "nausithous"),
        outcome: {
          next: "s18",
          delta: { wit: 1, hearts: 1 },
          flags: ["phaeacianCrew"],
          effects: [
            { type: "recruit", crewId: "nausithous" },
            { type: "item", itemId: "phaeacianSeal", amount: 1 },
          ],
          result: "瑙西托奧斯沒有要求你交出船長的位置，只要求分擔下一次夜航。返鄉船多了一雙讀風的眼睛。",
        },
      },
      {
        label: "邀納烏西卡以費埃克斯使者身分同行",
        detail: "她救過一個無名漂流者；現在要親眼確認那個人如何回到自己的名字。",
        tag: "特殊招募",
        triggeredBy: "nausicaa",
        visible: (state) =>
          state.stats.hearts >= 7 && canRecruitCrew(state, "nausicaa"),
        outcome: {
          next: "s18",
          delta: { hearts: 2 },
          flags: ["nausicaaAboard"],
          effects: [{ type: "recruit", crewId: "nausicaa" }],
          result: "納烏西卡沒有帶侍從，只帶一卷白帆與自己的名字。她說，使者也應看見英雄故事抵岸後留下什麼。",
        },
      },
    ],
  },
  py01: {
    art: {
      file: "pylos-oar",
      caption: "九座火壇沿紅沙燃燒，海神的煙把陌生船影量成一筆未清的舊債。",
      sigil: "祀",
      focal: "12% 54%",
    },
    index: 17,
    chapter: "皮洛斯岔歌 I｜祭火",
    location: "皮洛斯紅沙岸",
    title: "九座火壇",
    body: (state) => [
      "涅斯托耳正帶全城向波塞頓獻祭。祭酒落進火中時，沒有人知道站在岸邊的是奧德修斯。",
      aboardCrew(state).length > 0
        ? "你的船員帶著死者的空位下船；每一雙腳都可能被海神算進祭品。"
        : "你獨自踩過紅沙，身後只有一排很快就會被潮水抹去的腳印。",
    ],
    choices: [
      {
        label: "把未歸者的姓名放在祭火之前",
        detail: "先讓火記住普通人的名字，再請老王聽你的。",
        outcome: {
          next: "py02",
          delta: { hearts: 1, wrath: -1 },
          flags: ["pylosNamedDead"],
          result: "祭司逐一重念那些名字。浪聲第一次沒有蓋過船員的回答。",
        },
      },
      {
        label: "出示費埃克斯王印，依客禮求見涅斯托耳",
        detail: "讓另一座港口的承諾替你跨過祭壇。",
        outcome: {
          next: "py02",
          delta: { wit: 1 },
          flags: ["guestAtPylos"],
          result: "王印在火光中發亮。涅斯托耳命人留出座位，卻仍不問你的頭銜。",
        },
      },
      {
        label: "趁祭儀未完，強行把船拖上灘",
        detail: "讓皮洛斯先看見你的力量，再聽你的理由。",
        outcome: {
          next: "py02",
          delta: { hearts: -1, wrath: 2 },
          effects: [{ type: "casualties", count: 1, causeId: "pylosRite" }],
          result: "受驚的祭牛衝破人牆。一名水手被撞落石壇，祭火與歡迎同時熄滅。",
        },
      },
    ],
  },
  py02: {
    art: {
      file: "pylos-oar",
      caption: "老王沒有替英雄開口；火圈中的空位，留給那些一直被史詩省略的人。",
      sigil: "證",
      focal: "30% 56%",
    },
    index: 17,
    chapter: "皮洛斯岔歌 II｜證詞",
    location: "涅斯托耳的火圈",
    title: "老人不替你唱歌",
    body: (state) => [
      "涅斯托耳見過太多王把戰爭說成自己的作品。他不問木馬，只問：誰替你划到了這裡？",
      aboardCrew(state).length > 0
        ? "船員彼此看了一眼。第一次，王的故事要等水手決定從哪裡開始。"
        : "沒有船員能作證，你只能把每個已死之人的聲音放回自己的嘴裡。",
    ],
    choices: [
      {
        label: "讓船員輪流說完，不替任何人修辭",
        detail: "接受同一趟航程可以有彼此衝突的版本。",
        outcome: {
          next: "py03",
          delta: { hearts: 1 },
          flags: ["sharedTestimony"],
          result: "有人控訴你，也有人替你辯護。涅斯托耳聽完後，只替每個說話者添了一杯酒。",
        },
      },
      {
        label: "逐句修正細節，維持唯一的航海紀錄",
        detail: "真相若不整齊，王權就替它排好次序。",
        outcome: {
          next: "py03",
          delta: { wit: 1, hearts: -1 },
          flags: ["editedTestimony"],
          result: "紀錄變得無懈可擊，火圈卻漸漸安靜。船員學會把異議留到你聽不見的地方。",
        },
      },
      {
        label: "請教返鄉的王最容易漏聽什麼",
        detail: "把自己的辯詞收起來，先聽一位倖存老人。",
        outcome: {
          next: "py03",
          delta: { wit: 1, wrath: -1 },
          flags: ["nestorLesson"],
          result: "涅斯托耳說：王最先漏聽的，總是門後那個已經看見結局的人。你想起卡珊德拉。",
        },
      },
    ],
  },
  py03: {
    art: {
      file: "pylos-oar",
      caption: "一個年輕人的繩結留在船舷，像父子之間尚未說出口、卻已拉緊的問題。",
      sigil: "結",
      focal: "50% 55%",
    },
    index: 17,
    chapter: "皮洛斯岔歌 III｜兒子",
    location: "皮洛斯船塢",
    title: "忒勒馬科斯留下的結",
    body: [
      "涅斯托耳帶你到船塢。忒勒馬科斯曾在這裡繫船、問父親的下落，再把恐懼藏進一個太緊的繩結。",
      "你摸到那個結，才明白兒子早已踏上自己的奧德賽。",
    ],
    choices: [
      {
        label: "只問他已成為怎樣的人",
        detail: "不問他替你集結多少刀劍，也不問他是否仍崇拜英雄。",
        outcome: {
          next: "py04",
          delta: { hearts: 1 },
          flags: ["fatherAsksSon"],
          result: "涅斯托耳說，他仍會害怕，但已懂得帶著害怕出航。這個答案比預言更像禮物。",
        },
      },
      {
        label: "先問他招集了多少能戰的盟友",
        detail: "把尚未相認的兒子納入奪宮計畫。",
        outcome: {
          next: "py04",
          delta: { wit: 1, wrath: 1 },
          flags: ["sonAsWeapon"],
          result: "名字與兵力被寫上蠟板。那個繩結在你手中，忽然像一道勒痕。",
        },
      },
      {
        label: "讓每位船員替兒子留一句話",
        detail: "若你回不去，至少讓他知道父親不是獨自活到今天。",
        outcome: {
          next: "py04",
          delta: { hearts: 1 },
          flags: ["crewLetter"],
          result: "有人寫忠告，有人寫控訴，也有人只畫一支槳。信被縫進帆布，等待比你先抵達。",
        },
      },
      {
        label: "循著新繩追上兒子的船，請他並肩完成返鄉",
        detail: "不是召回一名繼承人，而是邀請另一位已經出過海的船長。",
        tag: "特殊招募",
        triggeredBy: "telemachus",
        visible: (state) =>
          state.stats.hearts >= 6 && canRecruitCrew(state, "telemachus"),
        outcome: {
          next: "py04",
          delta: { hearts: 2, wit: 1 },
          flags: ["telemachusAboard", "fatherMeetsSonAtSea"],
          effects: [{ type: "recruit", crewId: "telemachus" }],
          result: "黎明前，一面年輕的帆沿著你的信折返。忒勒馬科斯沒有叫你父親，只把自己的槳扣進空位。",
        },
      },
    ],
  },
  py04: {
    art: {
      file: "pylos-oar",
      caption: "海槳越過浪線走向麥田；當農人把它認成揚穀鏟，預言終於找到岸。",
      sigil: "穀",
      focal: "74% 50%",
    },
    index: 17,
    chapter: "皮洛斯岔歌 IV｜贖罪",
    location: "海風止步的田界",
    title: "槳與揚穀鏟",
    body: [
      "涅斯托耳轉述忒瑞西阿斯最後的命令：帶一支船槳走到沒有人認得海的地方，直到農人把它當成揚穀鏟。",
      "你們在麥田邊停下。遠離浪聲之後，與波塞頓和解不再像投降，反而像學會在陸地活著。",
    ],
    choices: [
      {
        label: "親自扛槳入陸，在田界完成獻祭",
        detail: "把海上的債背到沒有海的地方，然後放下。",
        outcome: {
          next: "py05",
          delta: { hearts: 1, wrath: -2 },
          flags: ["poseidonAppeased"],
          result: "農人問你為何扛著揚穀鏟。你把槳插進土裡，遠處的浪第一次沒有追來。",
        },
      },
      {
        label: "命船員代你走完最後一段田路",
        detail: "債是王欠下的，重量卻仍落在水手肩上。",
        outcome: {
          next: "py05",
          delta: { hearts: -1, wrath: -1 },
          flags: ["borrowedAtonement"],
          result: "祭儀完成了，海風卻只繞過你。船員回來時沒有抱怨，也沒有再看你的眼睛。",
        },
      },
      {
        label: "保留這支海槳，等回伊薩卡再完成預言",
        detail: "把贖罪帶回故土，讓它成為你返鄉後的第一件事。",
        outcome: {
          next: "py05",
          delta: { wit: 1 },
          flags: ["oarPromise"],
          effects: [{ type: "item", itemId: "winnowingOar", amount: 1 }],
          result: "你以麥穗纏住槳柄，把它放進貨艙。它不再是武器，而是一個尚未履行的承諾。",
        },
      },
      {
        label: "讓波呂斐摩斯把槳插進田界，替父子停止追獵",
        detail: "由海神之子親手結束那聲跨越整片海的詛咒。",
        tag: "船員事件",
        triggeredBy: "polyphemus",
        visible: (state) => hasCrew(state, "polyphemus"),
        outcome: {
          next: "py05",
          delta: { hearts: 1, wrath: -1 },
          flags: ["poseidonAppeased", "cyclopsAtonement"],
          result: "獨眼巨人把槳按進泥土，說他不再替父親索取你的命。麥浪越過他巨大的影子，沒有任何人被吃掉。",
        },
      },
    ],
  },
  py05: {
    art: {
      file: "pylos-oar",
      caption: "返鄉船重新向北，老王留在祭火旁；前方等著你的，是一個不再只屬於父親的兒子。",
      sigil: "父",
      focal: "91% 48%",
    },
    index: 17,
    chapter: "皮洛斯岔歌 V｜歸途",
    location: "離開皮洛斯的晨潮",
    title: "不屬於你的兒子",
    body: [
      "涅斯托耳不替你決定如何相認。他只提醒：兒子不是等待父親填滿的空位，倖存者也不是王的附註。",
      "晨潮抬起船身。伊薩卡已在北方，而你終於知道回家不是把二十年前的一切放回原位。",
    ],
    choices: [
      {
        label: "先派皮洛斯信使，把船員的信交給忒勒馬科斯",
        detail: "讓兒子在見到王以前，先見到這趟航程裡的人。",
        outcome: {
          next: "s18",
          delta: { hearts: 1, wrath: -1 },
          flags: ["fatherBeforeKing"],
          result: "快馬沿岸北去。你還沒踏上伊薩卡，兒子已先讀到一群倖存者如何把你帶回來。",
        },
      },
      {
        label: "悄悄返島，先試探兒子與宮廷",
        detail: "把相認留到所有人的選擇都顯出真心之後。",
        outcome: {
          next: "s18",
          delta: { wit: 1, hearts: -1 },
          flags: ["silentPylosReturn"],
          result: "船在無月時靠岸。你帶回一套完整計畫，也把兒子留在計畫之外。",
        },
      },
      {
        label: "請涅斯托耳保存全體船員的證詞",
        detail: "即使伊薩卡只記住一位王，皮洛斯仍會保存所有人的航海史。",
        outcome: {
          next: "s18",
          delta: { hearts: 1 },
          flags: ["publicOdyssey"],
          effects: [{ type: "item", itemId: "namesMast", amount: 1 }],
          result: "老王把每個版本封進陶罐。你的史詩從此不再只有一位作者。",
        },
      },
    ],
  },
  s18: {
    art: {
      file: "homecoming",
      caption: "故土藏在霧裡，乞丐披風替返鄉的王保守最後一個名字。",
      sigil: "霧",
      focal: "34% 52%",
    },
    index: 18,
    chapter: "第十八歌｜故土",
    location: "伊薩卡",
    title: "霧中的乞丐",
    body: [
      "你親吻故土。雅典娜把你變成乞丐；宮殿裡傳來陌生人的笑聲。",
      "二十年後，回家也需要偽裝。",
    ],
    choices: [
      {
        label: "先把麥穗纏繞的海槳帶入山村",
        detail: "在奪回宮殿以前，完成你向波塞頓與無海之地許下的承諾。",
        tag: "皮洛斯信物",
        visible: (state) => hasItem(state, "winnowingOar"),
        outcome: {
          next: "s19",
          delta: { hearts: 1, wrath: -2 },
          flags: ["poseidonAppeased"],
          effects: [{ type: "item", itemId: "winnowingOar", amount: -1 }],
          result: "牧人把槳稱作揚穀鏟。你在伊薩卡的土裡完成獻祭，才披上乞丐的外衣走向宮殿。",
        },
      },
      {
        label: "維持偽裝，先偵察宮殿",
        detail: "忍住第一支箭，找出所有弓的位置。",
        outcome: {
          next: "s19",
          delta: { wit: 1 },
          result: "守門犬先認出你。你把手放在牠頭上，沒有說出自己的名字。",
        },
      },
      {
        label: "向忒勒馬科斯與老僕揭露身分",
        detail: "先相信兒子，再要求他相信你。",
        outcome: {
          next: "s20",
          delta: { hearts: 1 },
          result: "兒子先握住刀，才抱住你。二十年需要兩個動作才能跨過。",
        },
      },
      {
        label: "把一支空槳交給忒勒馬科斯，邀他以船員而非兒子同行",
        detail: "讓他先用自己的判斷看過伊薩卡外礁，再一起決定如何回家。",
        tag: "特殊招募",
        triggeredBy: "telemachus",
        visible: (state) =>
          state.stats.hearts >= 6 && canRecruitCrew(state, "telemachus"),
        outcome: {
          next: "s19",
          delta: { wit: 1, hearts: 1 },
          flags: ["telemachusAboard", "sonJoinsAtIthaca"],
          effects: [{ type: "recruit", crewId: "telemachus" }],
          result: "忒勒馬科斯沒有先叫你父親。他檢查槳葉、問清換哨，然後以自己的名字踏進船員區。",
        },
      },
      {
        label: "接受納烏西卡的請求，讓護航船長瑙西托奧斯也加入",
        detail: "使者與船長不必被王室航線拆開；讓費埃克斯人的兩種聲音都留在船上。",
        tag: "特殊招募",
        triggeredBy: "nausithous",
        visible: (state) =>
          hasCrew(state, "nausicaa") && canRecruitCrew(state, "nausithous"),
        outcome: (state) => ({
          next: "s19",
          delta: { wit: 1, hearts: 1 },
          flags: ["phaeacianCrew", "phaeacianPairReunited"],
          effects: [
            { type: "recruit", crewId: "nausithous" },
            ...(hasItem(state, "phaeacianSeal")
              ? []
              : ([{ type: "item", itemId: "phaeacianSeal", amount: 1 }] satisfies FleetEffect[])),
          ],
          result: "瑙西托奧斯把護航船交給副手，自己帶著兩島印記登上黑船。納烏西卡沒有替他決定，只替他留了一只空杯。",
        }),
      },
      {
        label: "接受瑙西托奧斯的建議，邀納烏西卡以獨立使者身分加入",
        detail: "領航能送英雄回家，使者則要親眼看見英雄如何處理抵岸後的權力。",
        tag: "特殊招募",
        triggeredBy: "nausicaa",
        visible: (state) =>
          hasCrew(state, "nausithous") && canRecruitCrew(state, "nausicaa"),
        outcome: {
          next: "s19",
          delta: { hearts: 2 },
          flags: ["nausicaaAboard", "phaeacianPairReunited"],
          effects: [{ type: "recruit", crewId: "nausicaa" }],
          result: "納烏西卡把白帆從護航船移到黑船，拒絕侍從與嫁妝。她只帶著自己的表決權登船。",
        },
      },
      {
        label: "在大門前升起特洛伊戰旗",
        detail: "讓占據你家的人知道，戰爭回來了。",
        outcome: {
          next: "s22",
          delta: { hearts: -1, wrath: 2 },
          flags: ["warBanner"],
          result: "宮門關閉，城民湧向廣場。你還沒踏進家，就先把故土變成戰場。",
        },
      },
    ],
  },
  s19: {
    art: {
      file: "homecoming",
      caption: "骨頭飛過宴席，帷幕後的目光衡量一位陌生人的忍耐。",
      sigil: "忍",
      focal: "43% 48%",
    },
    index: 19,
    chapter: "第十九歌｜忍耐",
    location: "宮中宴席",
    title: "骨頭與帷幕",
    body: [
      "求婚者向你丟骨頭，一名侍女遭到掌摑。佩涅洛佩在帷幕後注視。",
      "你藏住名字，弓仍掛在牆上。",
    ],
    choices: [
      {
        label: "忍耐羞辱，記住每件武器的位置",
        detail: "把怒火折起來，藏進計畫裡。",
        outcome: {
          next: "s21",
          delta: { wit: 1 },
          result: "你數完十二柄短劍、三支長矛，以及每一扇能上鎖的門。",
        },
      },
      {
        label: "出手保護侍女",
        detail: "偽裝若要求你旁觀，就讓偽裝先裂開。",
        outcome: {
          next: "s21",
          delta: { hearts: 1, wrath: 1 },
          result: "你只用一隻手就讓求婚者跪下。帷幕後，佩涅洛佩沒有移開目光。",
        },
      },
      {
        label: "說出橄欖木婚床的秘密",
        detail: "只讓佩涅洛佩聽見一個不可能偽造的記憶。",
        requires: (state) => state.stats.wit >= 6,
        requirement: "需要智謀 6",
        outcome: {
          next: "s21",
          delta: { hearts: 1, wrath: -1 },
          flags: ["wifeKnows"],
          effects: [{ type: "item", itemId: "oliveRing", amount: 1 }],
          result: "帷幕沒有掀開。片刻後，門外多了兩名忠誠的守衛。",
        },
      },
      {
        label: "這一次，相信卡珊德拉指出的門",
        detail: "先疏散僕役與侍女，再從預言裡沒有染血的入口靠近舊弓。",
        tag: "船員能力",
        triggeredBy: "cassandra",
        visible: (state) => hasCrew(state, "cassandra"),
        outcome: {
          next: "s21",
          delta: { wit: 1, hearts: 1 },
          flags: ["palaceEvacuated", "heardTheWarning"],
          result: "卡珊德拉指出廚房後一扇沒有人看守的門。僕役先離開獵網，你才走進去。",
        },
      },
    ],
  },
  s20: {
    art: {
      file: "homecoming",
      caption: "海灘上的火把照見父子，也照見伊薩卡已長出的新領袖。",
      sigil: "盟",
      focal: "52% 56%",
    },
    index: 20,
    chapter: "第二十歌｜盟誓",
    location: "伊薩卡海灘",
    title: "人數不足以圍城",
    body: [
      "兒子、牧人與倖存水手聚在一起。人數不足以圍城，卻足以開始。",
      "他們等的不是傳說裡的王，而是眼前的決定。",
    ],
    choices: [
      {
        label: "請忒勒馬科斯指揮",
        detail: "承認這座島在你缺席時，也長出了新的領袖。",
        outcome: {
          next: "s21",
          delta: { hearts: 2 },
          result: "兒子接過你的短劍，也接過眾人的目光。你第一次站到他身旁。",
        },
      },
      {
        label: "先與求婚者家族談判",
        detail: "在拉弓前，給故土一條不流血的路。",
        outcome: {
          next: "s22",
          delta: { wit: 1, wrath: -1 },
          flags: ["offeredTalks"],
          result: "只有三個家族願意赴約。但三扇門從宮殿那一側打開了。",
        },
      },
      {
        label: "武裝所有效忠者，準備夜襲",
        detail: "把人心立刻變成兵力。",
        outcome: {
          next: "s22",
          delta: { hearts: 1, wrath: 1 },
          flags: ["nightRaid"],
          effects: [{ type: "casualties", count: 1, causeId: "nightRaid" }],
          result: "火把一支支亮起，一個熟悉的名字倒在第一輪箭雨裡。你知道這種光照不見戰爭之後。",
        },
      },
    ],
  },
  s21: {
    art: {
      file: "homecoming",
      caption: "舊弓記得掌紋，一支箭把十二個斧孔連成回家的證明。",
      sigil: "弓",
      focal: "61% 47%",
    },
    index: 21,
    chapter: "第二十一歌｜舊弓",
    location: "宮殿大廳",
    title: "穿過十二斧",
    body: [
      "佩涅洛佩取出舊弓：能拉開它、讓箭穿過十二柄斧頭的人，才有資格留下。",
      "求婚者一個接一個失敗。弓回到你手上時，木頭仍記得掌紋。",
    ],
    choices: [
      {
        label: "一箭穿過十二斧，公開身分",
        detail: "讓二十年的等待，在一聲弦響裡結束。",
        outcome: {
          next: "s23",
          delta: { wit: 1 },
          result: "箭穿過最後一個孔。大廳安靜到足以聽見每個人改變立場。",
        },
      },
      {
        label: "讓兒子先嘗試，再從他手中接弓",
        detail: "讓眾人先看見伊薩卡的下一位王。",
        outcome: {
          next: "s23",
          delta: { hearts: 1 },
          result: "忒勒馬科斯差一寸拉滿。你接過弓時，他沒有鬆開另一隻手。",
        },
      },
      {
        label: "比試前鎖門並移走敵人的武器",
        detail: "讓表演只剩一個可能的結局。",
        requires: (state) => state.stats.wit >= 7,
        requirement: "需要智謀 7",
        outcome: {
          next: "s23",
          delta: { wit: 1, wrath: -1 },
          result: "門閂落下，武器架已空。你的第一支箭不需要殺人就奪走戰局。",
        },
      },
    ],
  },
  s22: {
    art: {
      file: "homecoming",
      caption: "宮門與廣場彼此對峙，鄰居的名字比任何怪物更難射穿。",
      sigil: "門",
      focal: "70% 52%",
    },
    index: 22,
    chapter: "第二十二歌｜城門",
    location: "伊薩卡廣場",
    title: "沒有比武的戰爭",
    body: [
      "你的旗幟升起。求婚者封鎖宮門，城民擠滿廣場。",
      "這裡沒有海怪，只有鄰居、債務、舊怨與選邊站的人。",
    ],
    choices: [
      {
        label: "向首領提出單挑",
        detail: "把一座城的戰爭壓縮成兩個人的風險。",
        outcome: {
          next: "s23",
          delta: { hearts: 1, wrath: 1 },
          effects: [{ type: "casualties", count: 1, causeId: "ithacaDuel" }],
          result: "首領倒下時，你的一名水手也倒在廣場。其餘人放下武器，不是敬畏你，是害怕下一個名字。",
        },
      },
      {
        label: "公開侵占王產的帳目",
        detail: "讓數字替弓箭拆散敵人的同盟。",
        outcome: {
          next: "s23",
          delta: { wit: 1, wrath: -1 },
          flags: ["publicAccounts"],
          result: "每一筆酒、羊與田地都有主人。廣場開始喊的，不再只是你的名字。",
        },
      },
      {
        label: "黎明前強攻宮門",
        detail: "用熟悉的方式結束最後一場戰爭。",
        outcome: {
          next: "s23",
          delta: { wit: 1, wrath: 2 },
          flags: ["stormedGate"],
          effects: [{ type: "casualties", count: 2, causeId: "palaceAssault" }],
          result: "木門在日出前裂開，兩個熟悉的名字留在門外。你聞到與特洛伊相同的煙。",
        },
      },
    ],
  },
  s23: {
    art: {
      file: "homecoming",
      caption: "最後一支箭仍留在弦上，等待你決定王位是否也能成為家。",
      sigil: "箭",
      focal: "78% 48%",
    },
    index: 23,
    chapter: "終歌｜歸來",
    location: "橄欖木柱前",
    title: "最後一支箭",
    body: [
      "最後一名求婚者放下武器。弓仍在你手上；佩涅洛佩沒有走近。",
      "真正決定你是否回到家的，不是一路射出的箭，而是還留在弦上的這一支。",
    ],
    choices: [
      {
        label: "把王冠、神諭與最後一支箭一同放上公議桌",
        detail: "讓神與王都退出最後裁決，只留下所有人能讀懂的代價。",
        tag: "隱藏結局",
        visible: (state) =>
          hasItem(state, "moiraDial") &&
          state.flags.moiraDialAttuned &&
          state.flags.greyCouncil &&
          state.flags.poseidonAppeased &&
          state.flags.publicOdyssey &&
          hasCrew(state, "mentes") &&
          hasCrew(state, "cassandra") &&
          state.stats.wit >= 8 &&
          state.stats.hearts >= 7 &&
          state.stats.wrath <= 2,
        outcome: {
          next: "e6",
          delta: { wrath: -1 },
          result: "三衡盤停在桌心，卡珊德拉先說出最壞的未來，門忒斯再把神諭拆成每個人都能質疑的條文。你放下王冠，最後一支箭沒有主人。",
        },
      },
      {
        label: "把王位留在岸上，讓相愛者與倖存者共同決定下一座港",
        detail: "伊薩卡可以成為故鄉，卻不必再次成為所有人的命令。",
        tag: "隱藏結局",
        visible: (state) =>
          state.flags.loversCharter &&
          state.flags.romanceShieldTriggered &&
          activeRomanceCount(state) >= 2 &&
          aboardCrew(state).length >= 5 &&
          state.stats.hearts === 10 &&
          state.stats.wrath <= 3,
        outcome: {
          next: "e7",
          delta: { wit: 1 },
          result: "四盞燈從宮門移回主桅。你沒有命令任何人留下或離開，只把第一張空白航圖交給全船表決。",
        },
      },
      {
        label: "殺死所有求婚者與協助者",
        detail: "讓背叛沒有倖存者，也沒有下一次。",
        outcome: {
          next: "e2",
          delta: { wrath: 2 },
          result: "弓弦再次響起。當最後一聲倒下，大廳比你離開時更空。",
        },
      },
      {
        label: "繳械，交由眾人公開審判",
        detail: "把王的復仇，變成一座島共同承擔的法律。",
        outcome: (state) => {
          if (
            (state.flags.fleetHome ||
              state.flags.poseidonAppeased ||
              (state.flags.agamemnonLesson &&
                (state.flags.palaceEvacuated || hasCrew(state, "cassandra")))) &&
            aboardCrew(state).length >= 3 &&
            state.stats.wit >= 7 &&
            state.stats.hearts >= 7 &&
            state.stats.wrath <= 4
          ) {
            return {
              next: "e5",
              delta: { hearts: 1, wrath: -1 },
              result: "倖存者走上前作證。你放下弓，伊薩卡第一次不是靠一個人的命令運轉。",
            };
          }
          if (state.stats.wit >= 6 && state.stats.wrath <= 5) {
            return {
              next: "e1",
              delta: { hearts: 1, wrath: -1 },
              result: "武器落地的聲音此起彼落。復仇退後一步，讓家先走近。",
            };
          }
          return {
            next: "e2",
            delta: { wrath: 1 },
            result: "審判還沒開始，廣場已分裂。你再次用弓結束爭吵。",
          };
        },
      },
      {
        label: "只處決主謀，赦免受脅迫者",
        detail: "讓正義留下邊界，也留下見證者。",
        outcome: (state) =>
          state.stats.hearts >= 6 && state.stats.wrath <= 5
            ? {
                next: "e1",
                delta: { hearts: 1, wrath: -1 },
                result: "主謀伏法，其餘人走出宮門。你選擇讓明天還有人記得今天的分寸。",
              }
            : {
                next: "e2",
                delta: { wrath: 1 },
                result: "沒有人相信赦免會持續。第一個人逃跑時，弓弦又響了。",
              },
      },
    ],
  },
  ce01: {
    art: {
      file: "islands",
      caption: "第一雙踩進陌生沙地的腳停在浪線前，等全船決定勇敢是否必須孤獨。",
      sigil: "疑",
      focal: "11% 41%",
    },
    index: 2,
    chapter: "船員岔歌｜斥候",
    location: "無名潮灘",
    title: "第一個上岸的人",
    triggeredBy: "polites",
    body: [
      "波呂忒斯照例先踏下舷梯，卻沒有立刻往林子走。他問：第一個人必須永遠獨自承擔看不見的危險嗎？",
      "年輕的埃爾佩諾已經把安全繩纏上腰，其他人則在等你把習慣變成命令。",
    ],
    choices: [
      {
        label: "讓波呂忒斯決定同行者與登岸次序",
        detail: "斥候最清楚自己的風險，也應有權決定誰替他看背後。",
        triggeredBy: "polites",
        outcome: {
          next: "s03",
          delta: { wit: 1, hearts: 1 },
          flags: ["shoreTeam", "crewEventPolites"],
          result: "波呂忒斯選了埃爾佩諾。兩條腳印並排進入林中，安全繩第一次不是用來把一個人拖回來。",
        },
      },
      {
        label: "命他獨自追蹤公羊足跡",
        detail: "一個人的腳步更輕，情報也不會被爭論拖慢。",
        triggeredBy: "polites",
        outcome: {
          next: "s03",
          delta: { wit: 2, hearts: -1 },
          flags: ["politesRamTrail", "crewEventPolites"],
          result: "他帶回完整足跡，也帶回一種新的沉默：每個人都知道，下次被派出去的仍可能只有一個名字。",
        },
      },
    ],
  },
  ce02: {
    art: {
      file: "departure",
      caption: "兩隻手在同一輪黑潮上交接舵柄，星光替尚未相識的人留下空位。",
      sigil: "舵夜",
      focal: "15% 58%",
    },
    index: 3,
    chapter: "船員岔歌｜舵手",
    location: "無星外海",
    title: "舵輪以外的星",
    triggeredBy: "perimedes",
    body: [
      "佩里梅德斯連守三夜，仍不肯把舵交給只看得懂星圖的人。他說，浪的重量比王的時程更早知道風暴。",
      "你可以讓一名舵手獨自正確，也可以讓他的判斷成為全船能共享的技藝。",
    ],
    choices: [
      {
        label: "陪他守完夜，要求把暗流讀法教給下一名舵手",
        detail: "真正可靠的判斷，不該只活在一雙手裡。",
        triggeredBy: "perimedes",
        outcome: {
          next: "s04",
          delta: { wit: 1, hearts: 1 },
          flags: ["sharedNightHelm", "crewEventPerimedes"],
          result: "你們在舵邊留下一只空杯，等未來另一名讀浪者加入。佩里梅德斯第一次在換哨後真正睡著。",
        },
      },
      {
        label: "命他把所有浪重換算成最快航速",
        detail: "舵手提供判斷，王決定船願意為時間付出多少。",
        triggeredBy: "perimedes",
        outcome: {
          next: "s04",
          delta: { wit: 2, hearts: -1 },
          flags: ["perimedesOverruled", "crewEventPerimedes"],
          result: "航速確實提高。佩里梅德斯沒有反駁，只在舵柄上刻下每一次被命令忽略的暗流。",
        },
      },
    ],
  },
  ce03: {
    art: {
      file: "crew-rivalry",
      caption: "最後一杯酒在斷桅影下晃動，年輕水手笑得像屋頂永遠不會抵達地面。",
      sigil: "醉桅",
      focal: "19% 44%",
    },
    index: 4,
    chapter: "船員岔歌｜桅手",
    location: "斷桅下層",
    title: "最年輕的杯",
    triggeredBy: "elpenor",
    body: [
      "埃爾佩諾用笑聲掩飾手抖。他總是最先爬上斷桅，也總在下來後把恐懼倒進酒裡。",
      "今夜他把杯舉向你，問英雄是否准許最年輕的人承認自己害怕。",
    ],
    choices: [
      {
        label: "撤走酒杯，替他的睡位綁上安全索",
        detail: "照顧不是羞辱；讓活著醒來成為值夜規則。",
        triggeredBy: "elpenor",
        outcome: {
          next: "s05",
          delta: { wit: 1, hearts: 1 },
          flags: ["elpenorSecured", "crewEventElpenor"],
          result: "埃爾佩諾抱怨繩結太緊，卻在入睡前偷偷再檢查一次。全船從此替疲憊者留下第二道結。",
        },
      },
      {
        label: "與他喝完最後一杯，不問明晨",
        detail: "讓恐懼今晚有出口，即使出口可能通往更高的屋頂。",
        triggeredBy: "elpenor",
        outcome: {
          next: "s05",
          delta: { hearts: 2, wrath: 1 },
          flags: ["elpenorLastCup", "crewEventElpenor"],
          result: "笑聲持續到換哨。沒有人再嘲笑他的害怕，但也沒有人記得替醉倒的少年扣上安全繩。",
        },
      },
    ],
  },
  ce04: {
    art: {
      file: "monsters",
      caption: "弓弦一端指向敵人，另一端繫著落水者；弓手必須決定箭首先是武器還是繩索。",
      sigil: "弦",
      focal: "23% 55%",
    },
    index: 6,
    chapter: "船員岔歌｜弓手",
    location: "搖晃的箭架",
    title: "最後一支箭",
    triggeredBy: "antiphus",
    body: [
      "安提福斯只剩一束完整弓弦。他能把它做成射穿怪物眼窩的重弓，也能做成把落水者拖回甲板的箭索。",
      "兩種選擇都會救人，只是決定誰必須先成為敵人。",
    ],
    choices: [
      {
        label: "把弓改成救生箭索",
        detail: "讓第一支射出的箭永遠朝向需要回來的人。",
        triggeredBy: "antiphus",
        outcome: {
          next: "s07",
          delta: { wit: 1, hearts: 2 },
          flags: ["antiphusHomeArrow", "crewEventAntiphus"],
          result: "箭頭被磨平，繫上細索。安提福斯試射時把一只空桶從浪裡拖回，甲板響起真正放心的笑聲。",
        },
      },
      {
        label: "製作能釘進巨怪骨縫的倒鉤箭",
        detail: "海上沒有城牆，怪物本身就是必須被打開的門。",
        triggeredBy: "antiphus",
        outcome: {
          next: "s07",
          delta: { wit: 1, wrath: 2 },
          flags: ["antiphusBarbedArrow", "crewEventAntiphus"],
          result: "倒鉤在火裡變紅。安提福斯說這支箭只射怪物，但沒有人問誰有權先把對方叫作怪物。",
        },
      },
    ],
  },
  ce05: {
    art: {
      file: "crew-rivalry",
      caption: "副手把一塊停槳木牌放在王的航圖上，反對第一次有了能被全船看見的形狀。",
      sigil: "異",
      focal: "27% 42%",
    },
    index: 7,
    chapter: "船員岔歌｜副手",
    location: "公開航圖桌",
    title: "反對席",
    triggeredBy: "eurylocus",
    body: [
      "歐律洛科斯不要求成為船長，只要求在所有人都看見危險時，有一個人能讓槳停下一刻。",
      "那一刻可能救船，也可能讓命令在最需要速度時裂成兩半。",
    ],
    choices: [
      {
        label: "給副手一次公開停槳否決權",
        detail: "反對不再靠耳語；任何人都能看見誰叫停，又為何叫停。",
        triggeredBy: "eurylocus",
        outcome: {
          next: "s08",
          delta: { hearts: 2, wit: -1 },
          flags: ["eurylocusVeto", "crewEventEurylocus"],
          result: "停槳木牌被掛上主桅。歐律巴忒斯在航海誌替它留下一整頁，兩人的目光在墨跡上停得比必要更久。",
        },
      },
      {
        label: "公開航線，但保留船長最後命令權",
        detail: "讓質疑進入會議，卻不讓會議奪走風暴裡唯一的舵。",
        triggeredBy: "eurylocus",
        outcome: {
          next: "s08",
          delta: { wit: 1, hearts: 1 },
          flags: ["eurylocusBriefed", "crewEventEurylocus"],
          result: "每個人都能讀航圖，最後的命令仍由你下。副手接受規則，也讓全船知道接受不是沉默。",
        },
      },
    ],
  },
  ce06: {
    art: {
      file: "agamemnon",
      caption: "傳令者把互相矛盾的命令攤在同一頁，墨水比任何王旗都更難否認。",
      sigil: "墨",
      focal: "32% 59%",
    },
    index: 9,
    chapter: "船員岔歌｜傳令者",
    location: "航海誌桌",
    title: "誰改寫命令",
    triggeredBy: "eurybates",
    body: [
      "歐律巴忒斯保存了你每一道互相矛盾的命令：救人與趕路、誠實與傳說、返鄉與復仇。",
      "他問這本航海誌屬於王，還是屬於替命令付出代價的人。",
    ],
    choices: [
      {
        label: "向全船朗讀未經刪改的命令簿",
        detail: "讓錯誤也成為共同記憶，而不是船長私下承受的版本。",
        triggeredBy: "eurybates",
        outcome: {
          next: "s10",
          delta: { wit: 1, hearts: 2 },
          flags: ["ordersShared", "crewEventEurybates"],
          result: "他讀到歐律洛科斯曾反對的那一頁時，副手替他扶住被風掀起的紙角。兩人沒有鬆手。",
        },
      },
      {
        label: "封存為船長私人紀錄",
        detail: "錯誤可以教你，但不必在每次換哨時重新審判整艘船。",
        triggeredBy: "eurybates",
        outcome: {
          next: "s10",
          delta: { wit: 2, hearts: -1 },
          flags: ["ordersSealed", "crewEventEurybates"],
          result: "蠟封落下。航海誌沒有消失，只是從此每個人都必須猜測哪一頁仍被允許存在。",
        },
      },
    ],
  },
  ce07: {
    art: {
      file: "islands",
      caption: "白蓮藥在兩只傷杯之間冒煙，醫者拒絕先問哪一邊曾經向船投石。",
      sigil: "鹽夢",
      focal: "39% 53%",
    },
    index: 8,
    chapter: "船員岔歌｜醫者",
    location: "臨時醫艙",
    title: "醫者不問旗幟",
    triggeredBy: "ianthe",
    body: [
      "伊安瑟把最後一劑白蓮苦鹽分在兩只杯裡，一杯給自己人，一杯給剛才還在岸上投石的俘虜。",
      "她只問誰的呼吸先停，船員卻要求她先回答誰配得上被救。",
    ],
    choices: [
      {
        label: "讓她依傷勢救治，不分敵我",
        detail: "醫艙不是戰場的延長；最危急的人先喝藥。",
        triggeredBy: "ianthe",
        outcome: {
          next: "s09",
          delta: { hearts: 2, wrath: -1 },
          flags: ["iantheCrewRemedy", "crewEventIanthe"],
          result: "兩只杯同時見底。沒有人因此原諒敵人，但全船第一次知道，自己倒下時不必先證明忠誠。",
        },
      },
      {
        label: "若卡珊德拉在船，讓預言決定誰必須先被救",
        detail: "把醫者看見的傷口，與先見者看見的明日放在同一張床邊。",
        triggeredBy: "ianthe",
        visible: (state) => hasCrew(state, "cassandra"),
        outcome: {
          next: "s09",
          delta: { wit: 1, hearts: 2, wrath: -1 },
          flags: ["healerTrustedProphet", "crewEventIanthe"],
          result: "卡珊德拉沒有指定誰該放棄，只指出哪一個傷口會在天亮前惡化。伊安瑟握住她的手，像終於有人相信預言可以用來救人。",
        },
      },
      {
        label: "保留完整藥劑給下一場災難",
        detail: "現在的兩個傷者，也許不如明天整艘船重要。",
        triggeredBy: "ianthe",
        outcome: {
          next: "s09",
          delta: { wit: 2, hearts: -2 },
          flags: ["iantheReserve", "crewEventIanthe"],
          result: "藥瓶重新封好。你保住了明日，醫艙裡的每一道呼吸卻都開始計算自己是否只是今日。",
        },
      },
    ],
  },
  ce08: {
    art: {
      file: "witch-underworld",
      caption: "灰眼航士的影子在月下展開梟翼，凡人的名字只剩最後一次被相信的機會。",
      sigil: "梟",
      focal: "44% 57%",
    },
    index: 15,
    chapter: "船員岔歌｜灰眼",
    location: "月下主桅",
    title: "門忒斯的真名",
    triggeredBy: "mentes",
    body: [
      "門忒斯的影子在月下不是人的形狀。她承認雅典娜一直借用這個名字，卻說在你的船上，她第一次必須聽完凡人的反對。",
      "你可以要求女神繼續作一名船員，也可以重新把甲板變成祭壇。",
    ],
    choices: [
      {
        label: "請她保留凡人名字，坐在公開質疑席",
        detail: "智慧若不接受反對，只是另一種神諭。",
        triggeredBy: "mentes",
        outcome: {
          next: "s16",
          delta: { wit: 2, hearts: 1 },
          flags: ["mentesKeepsName", "greyCouncil", "crewEventMentes"],
          result: "梟翼收回人的影子。門忒斯在歐律洛科斯旁留下自己的短刀，表示今天她提出的也只是意見。",
        },
      },
      {
        label: "向雅典娜行禮，請女神直接指出唯一正途",
        detail: "凡人的爭論已經付出太多，讓神的眼睛替船做一次決定。",
        triggeredBy: "mentes",
        outcome: {
          next: "s16",
          delta: { wit: 2, hearts: -1, wrath: -2 },
          flags: ["mentesRevealed", "crewEventMentes"],
          result: "所有人跪下時，航線變得清楚。只有門忒斯看著空出的質疑席，像一位剛失去同伴的女神。",
        },
      },
    ],
  },
  vi01: {
    art: {
      file: "witch-underworld",
      caption: "紅線穿過三道青銅刻度，尚未發生的代價第一次在選擇之前留下重量。",
      sigil: "三衡",
      focal: "58% 51%",
    },
    index: 15,
    chapter: "隱藏岔歌｜命運刻度",
    location: "無月航圖桌",
    title: "三枚不肯落下的石子",
    body: [
      "卡珊德拉把紅線纏上航圖，門忒斯則取出三枚刻著眼、心與浪的青銅石。預言能看見代價，智慧卻必須把代價交給所有人閱讀。",
      "若兩人的方法被校準在同一只盤上，往後每個選項都會顯示三值的直接增減；但被看見的數字，仍不會揭露人物真正的反應。",
    ],
    choices: [
      {
        label: "讓先見與灰眼共同校準三衡盤",
        detail: "把數值變化公開給全船，仍保留命運沒有寫出的部分。",
        tag: "稀有神物",
        outcome: {
          next: "s16",
          delta: { wit: 1, hearts: 1 },
          flags: ["moiraDialAttuned", "openConsequences"],
          effects: [{ type: "item", itemId: "moiraDial", amount: 1 }],
          result: "三枚石子終於同時落下。此後每道命令旁都會浮出智、心、怒的增減，卻沒有人誤以為數字就是全部的真相。",
        },
      },
      {
        label: "把青銅石投入海中，不讓預知取代選擇",
        detail: "不知道代價，也可能是凡人自由的一部分。",
        outcome: {
          next: "s16",
          delta: { hearts: 1, wrath: -1 },
          flags: ["moiraDialRefused"],
          result: "三枚石子沉入黑水。卡珊德拉仍會說出最壞的可能，門忒斯也不再替它標上看似精確的數字。",
        },
      },
    ],
  },
  ce09: {
    art: {
      file: "agamemnon",
      caption: "阿基里斯的長槍橫在年輕人的膝上，槍尖映出被父輩故事省略的每張臉。",
      sigil: "槍",
      focal: "49% 60%",
    },
    index: 3,
    chapter: "船員岔歌｜槍之子",
    location: "盟王船尾",
    title: "父親的長槍",
    triggeredBy: "neoptolemus",
    body: [
      "涅俄普托勒摩斯睡覺也抱著父親的長槍。他說若放下它，所有人就只會記得阿基里斯，而忘記兒子也曾攻破一座城。",
      "卡珊德拉看著槍尖，記得的卻是另一群人的名字。",
    ],
    choices: [
      {
        label: "把長槍交由全船規則封存，只在共同表決後取用",
        detail: "讓力量留下，但不再只聽從血統。",
        triggeredBy: "neoptolemus",
        outcome: {
          next: "ag04",
          delta: { hearts: 2, wrath: -1 },
          flags: ["spearUnderLaw", "crewEventNeoptolemus"],
          result: "長槍被綁進公共武器架。年輕人整夜沒有睡，天亮時卻第一次用自己的名字簽下值勤表。",
        },
      },
      {
        label: "允許他向下一個怪物單挑，贏回自己的傳說",
        detail: "有些年輕人必須先走出父親的影子，才學得會收起武器。",
        triggeredBy: "neoptolemus",
        outcome: {
          next: "ag04",
          delta: { hearts: -1, wrath: 2 },
          flags: ["spearChallenge", "crewEventNeoptolemus"],
          result: "他把槍尖磨得發亮。全船得到一名急著證明自己的戰士，也得到下一場衝突最危險的第一步。",
        },
      },
      {
        label: "讓卡珊德拉念出這支槍下的特洛伊人",
        detail: "若他要繼承武器，也必須繼承武器留下的名字。",
        triggeredBy: "neoptolemus",
        visible: (state) => hasCrew(state, "cassandra"),
        outcome: {
          next: "ag04",
          delta: { hearts: 1, wrath: -2 },
          flags: ["trojanReckoning", "crewEventNeoptolemus"],
          result: "名字念到天亮。涅俄普托勒摩斯沒有丟掉長槍，只在槍桿刻下第一個不是希臘人的名字。",
        },
      },
    ],
  },
  ce10: {
    art: {
      file: "homecoming",
      caption: "白帆披在公主肩上，不像嫁衣，更像一面由她自己決定方向的船旗。",
      sigil: "白帆",
      focal: "53% 47%",
    },
    index: 18,
    chapter: "船員岔歌｜使者",
    location: "費埃克斯返鄉船",
    title: "白帆不屬於嫁妝",
    triggeredBy: "nausicaa",
    body: [
      "水手仍以公主稱呼納烏西卡，並猜測她會被嫁給哪一座島。她把白披巾繫上桅杆，說自己登船不是為了成為任何盟約的獎品。",
      "使者若沒有決定航向的權利，只是會說話的貨物。",
    ],
    choices: [
      {
        label: "給她一票真正的航線表決權",
        detail: "讓兩座島的關係從一名能拒絕的使者開始。",
        triggeredBy: "nausicaa",
        outcome: (state) => ({
          next: afterPhaeacianCrewEvent(state),
          delta: { hearts: 2, wit: 1 },
          flags: ["nausicaaVoice", "crewEventNausicaa"],
          result: "她把白帆移到航圖旁。若忒勒馬科斯仍在海上，這會是他第一次遇見一個不需要被英雄拯救的同齡人。",
        }),
      },
      {
        label: "維持使節身分，只讓她見證而不參與命令",
        detail: "政治需要清楚邊界，船的風險也不該由訪客承擔。",
        triggeredBy: "nausicaa",
        outcome: (state) => ({
          next: afterPhaeacianCrewEvent(state),
          delta: { wit: 1, hearts: -1 },
          flags: ["islandEnvoy", "crewEventNausicaa"],
          result: "她接受座位，卻把白帆從桅杆取下。兩座島仍有使者，只是甲板少了一個願意留下的聲音。",
        }),
      },
    ],
  },
  ce11: {
    art: {
      file: "pylos-oar",
      caption: "父子各握一支槳，兩道槳痕第一次平行，而不是一前一後追逐同一個名字。",
      sigil: "父子",
      focal: "57% 55%",
    },
    index: 17,
    chapter: "船員岔歌｜兒子",
    location: "兩船相接的舷板",
    title: "兩位船長",
    triggeredBy: "telemachus",
    body: [
      "忒勒馬科斯已經帶過自己的船。他願意同行，卻不願把二十年學會的判斷重新交回父親手裡。",
      "你可以得到一名服從的兒子，或一位可能公開反對你的年輕船長。",
    ],
    choices: [
      {
        label: "讓他自己選擇談判或戰鬥，並主持一次換哨",
        detail: "承認兒子不是返鄉獎賞，而是另一段已經開始的奧德賽。",
        triggeredBy: "telemachus",
        outcome: (state) => ({
          next: state.flags.sonJoinsAtIthaca ? "s19" : "py04",
          delta: { wit: 1, hearts: 2, wrath: -1 },
          flags: ["sonOwnChoice", "crewEventTelemachus"],
          result: "他下的第一道命令與你不同，船仍安全轉向。納烏西卡若在甲板上，笑的是他敢於不同，而不是他是王子。",
        }),
      },
      {
        label: "要求他先學會服從父親，再談自己的船",
        detail: "兩個船長只能有一個舵，尤其在宮門已近時。",
        triggeredBy: "telemachus",
        outcome: (state) => ({
          next: state.flags.sonJoinsAtIthaca ? "s19" : "py04",
          delta: { wit: 1, hearts: -2, wrath: 1 },
          flags: ["sonShielded", "crewEventTelemachus"],
          result: "他交出槳，卻沒有叫你父親。你得到一名可靠戰士，也把重逢推遲到戰爭之後。",
        }),
      },
    ],
  },
  ce12: {
    art: {
      file: "homecoming",
      caption: "兩名舵手在同一張礁圖上落筆，墨線於夜潮交會，沒有人急著把手移開。",
      sigil: "雙舵",
      focal: "65% 57%",
    },
    index: 18,
    chapter: "船員岔歌｜領航",
    location: "伊薩卡外礁",
    title: "第二隻手在舵",
    triggeredBy: "nausithous",
    body: [
      "瑙西托奧斯從不追問旅人的舊名，佩里梅德斯則從不相信沒有共同校驗的航線。兩人為同一塊伊薩卡暗礁爭到深夜。",
      "爭論結束後，他們仍站得很近，像舵輪本來就需要兩雙手。",
    ],
    choices: [
      {
        label: "讓兩名舵手共同畫完礁圖並輪值夜航",
        detail: "默契不是讓一人退讓，而是讓兩種判斷都留在船上。",
        triggeredBy: "nausithous",
        visible: (state) => hasCrew(state, "perimedes"),
        outcome: (state) => ({
          next: afterPhaeacianCrewEvent(state),
          delta: { wit: 2, hearts: 1 },
          flags: ["nausithousReefMap", "crewEventNausithous"],
          result: "兩條墨線合成一條安全水道。換哨鐘響後，誰也沒有先離開舵邊。",
        }),
      },
      {
        label: "保留費埃克斯人的單獨領航權",
        detail: "最後一段路需要清楚責任，不需要兩個人同時修正彼此。",
        triggeredBy: "nausithous",
        outcome: (state) => ({
          next: afterPhaeacianCrewEvent(state),
          delta: { wit: 1, hearts: -1 },
          flags: ["nausithousGuestOnly", "crewEventNausithous"],
          result: "礁圖只剩一種筆跡。船安全前進，佩里梅德斯卻把自己的夜哨換到了另一端。",
        }),
      },
    ],
  },
  op01: {
    art: {
      file: "witch-underworld",
      caption: "女巫的禁誓與賽蓮的潮歌纏成一道雙色聲浪，整艘船都在等待誰先領唱。",
      sigil: "合歌",
      focal: "73% 44%",
    },
    index: 12,
    chapter: "多人事件｜禁誓和聲",
    location: "白骨海峽外緣",
    title: "誰領唱禁歌",
    body: [
      "瑟西的禁誓能把歌聲鎖在安全音域，利姬亞卻說只有放開一段旋律，才能讀出前方暗潮。",
      "兩名特殊船員都不可取代；你只能派一人主導，讓另一人承擔退讓。",
    ],
    choices: [
      {
        kind: "dispatch",
        id: "dispatch-forbidden-harmony",
        prompt: "派誰主導禁誓潮歌？",
        detail: "同一首歌只能先服從一種力量；結果會改變兩人的關係。",
        options: [
          {
            label: "派遣瑟西｜以禁誓鎖住每一個危險音程",
            detail: "安全優先，讓女巫決定哪些歌聲可以存在。",
            triggeredBy: "circe",
            outcome: {
              next: "s13",
              delta: { wit: 2, wrath: 1 },
              flags: ["witchLeadsDuet", "forbiddenDuet"],
              result: "瑟西的咒線收緊歌聲。利姬亞失去一段自由，卻在最後一個安全音上與女巫維持了過久的和聲。",
            },
          },
          {
            label: "派遣利姬亞｜讓潮歌先找到暗流，再由咒語收束",
            detail: "相信歌者能在誘惑成形以前讀完海。",
            triggeredBy: "ligeia",
            outcome: {
              next: "s13",
              delta: { hearts: 2, wrath: -1 },
              flags: ["sirenLeadsDuet", "forbiddenDuet"],
              result: "利姬亞放開第一段旋律，瑟西在她身後逐音封印。兩人爭到最後，手指卻仍停在同一條咒線上。",
            },
          },
          {
            label: "派遣歐律洛科斯｜讓凡人記錄並監督每個音節",
            detail: "把魔法與歌聲都交給公開規則制衡。",
            triggeredBy: "eurylocus",
            visible: (state) => hasCrew(state, "eurylocus"),
            outcome: {
              next: "s13",
              delta: { wit: 1, hearts: 1 },
              flags: ["publicRefrain"],
              result: "副手逐句喊停、逐句放行。合奏失去私密，卻讓每名水手都學會如何在歌聲裡保留自己的名字。",
            },
          },
        ],
      },
    ],
  },
  op02: {
    art: {
      file: "proteus-egypt",
      caption: "先見者的紅線與變形者的綠潮交疊，兩種真相在船首爭奪同一個明日。",
      sigil: "雙兆",
      focal: "79% 55%",
    },
    index: 9,
    chapter: "多人事件｜兩種預言",
    location: "法羅斯返航線",
    title: "必然與變化",
    body: [
      "卡珊德拉看見必然撞上的無標礁，伊多忒亞則看見海能變成一條從未存在的暗流。",
      "兩種預言都真，卻不能同時掌舵。你必須派一人把自己的真相變成全船的航線。",
    ],
    choices: [
      {
        kind: "dispatch",
        id: "dispatch-two-prophecies",
        prompt: "派誰替全船讀出下一段海？",
        detail: "先見者相信必然，海神之女相信一切仍能變形。",
        options: [
          {
            label: "派遣卡珊德拉｜公開說出最壞的撞礁時刻",
            detail: "讓所有人先接受代價，再精確避開它。",
            triggeredBy: "cassandra",
            outcome: {
              next: "s09",
              delta: { wit: 2, hearts: 1, wrath: -1 },
              flags: ["cassandraBearing", "joinedProphecy"],
              result: "這一次，全船在預言發生以前就相信她。槳手依照最壞時刻停槳，礁石從船底無聲掠過。",
            },
          },
          {
            label: "派遣伊多忒亞｜變成海鳥，找出尚未定形的潮口",
            detail: "不避開命運，而是在它凝固前改變海。",
            triggeredBy: "eidothea",
            outcome: {
              next: "s09",
              delta: { wit: 2, hearts: -1, wrath: 1 },
              flags: ["eidotheaBearing", "joinedProphecy"],
              result: "伊多忒亞化鳥、化魚、化成一道白浪。卡珊德拉的礁石仍在，船卻從昨天沒有的水道穿過。",
            },
          },
          {
            label: "派遣門忒斯｜逼兩種預言在公開航圖上互相證明",
            detail: "讓神祕失去特權，只留下能被所有人重複的判斷。",
            triggeredBy: "mentes",
            visible: (state) => hasCrew(state, "mentes"),
            outcome: {
              next: "s09",
              delta: { wit: 2, hearts: 2 },
              flags: ["prophecyCouncil", "joinedProphecy"],
              result: "門忒斯把兩人的預言拆成水深、風向與時刻。神諭第一次變成每名槳手都能指出錯誤的航圖。",
            },
          },
        ],
      },
    ],
  },
  op03: {
    art: {
      file: "giant-hunger",
      caption: "獨眼巨人踏進百口食人巨魔的石陣，兩種龐大在船員頭頂撞成一場活著的山崩。",
      sigil: "巨鬥",
      focal: "84% 48%",
    },
    index: 8,
    chapter: "派遣衝突｜巨怪港",
    location: "萊斯特律戈涅斯出口",
    title: "獨眼對百口",
    body: [
      "港口最後一條水道被食人巨魔之王堵住。波呂斐摩斯砸著胸口要求正面對決，涅俄普托勒摩斯則把父親的長槍指向巨魔咽喉。",
      "你也可以派先見者找出不必贏得決鬥的出口。每一名船員會把自己的過去帶進任務。",
    ],
    choices: [
      {
        kind: "dispatch",
        id: "dispatch-laestrygonian-breakout",
        prompt: "派誰替黑船奪回出口？",
        detail: "人物先前獲得的信任、裝備與約束，會改變這場任務的代價。",
        options: [
          {
            label: "派遣波呂斐摩斯｜讓獨眼巨人迎戰食人巨魔之王",
            detail: "以同等龐大的力量，替船員扛下落石與百口。",
            triggeredBy: "polyphemus",
            visible: (state) => hasCrew(state, "polyphemus"),
            outcome: (state) =>
              state.flags.giantGuard || state.flags.giantFed
                ? {
                    next: "s09",
                    delta: { hearts: 2, wrath: 2 },
                    flags: ["cyclopsVsOgreVictory"],
                    result: "波呂斐摩斯撞進石陣，用一隻眼盯住百張嘴。他把食人巨魔之王摔進港牆，黑船從兩座巨大的身影之間衝出。",
                  }
                : {
                    next: "s09",
                    delta: { hearts: -1, wrath: 2 },
                    flags: ["cyclopsVsOgreStalemate"],
                    effects: [{ type: "casualties", count: 1, causeId: "laestrygonianHarbor" }],
                    result: "飢餓的巨人仍敢迎戰，卻在百口圍攻中漏過一塊飛石。出口打開時，甲板也少了一個名字。",
                  },
          },
          {
            label: "派遣涅俄普托勒摩斯｜以阿基里斯長槍挑戰巨魔",
            detail: "速度勝過體型，但年輕戰士可能先與自己的傳說交戰。",
            triggeredBy: "neoptolemus",
            visible: (state) => hasCrew(state, "neoptolemus"),
            outcome: (state) =>
              state.flags.spearUnderLaw
                ? {
                    next: "s09",
                    delta: { wit: 1, hearts: 2, wrath: 1 },
                    flags: ["spearBoulderVictory"],
                    result: "他等全船喊出同一個時機才投槍。長槍釘住港鏈，而不是追逐榮耀；出口在共同命令下崩開。",
                  }
                : {
                    next: "s09",
                    delta: { hearts: -1, wrath: 2 },
                    effects: [{ type: "casualties", count: 1, causeId: "laestrygonianHarbor" }],
                    flags: ["spearChallengePaid"],
                    result: "他衝得比命令更快。巨魔倒下，追著他進石陣的一名水手卻沒有回到船上。",
                  },
          },
          {
            label: "派遣卡珊德拉｜找出巨魔勝利裡唯一的逃生裂縫",
            detail: "不和山一樣大的敵人比力氣，只相信那個終於被聽見的最壞預言。",
            triggeredBy: "cassandra",
            visible: (state) => hasCrew(state, "cassandra"),
            outcome: {
              next: "s09",
              delta: { wit: 2, hearts: 1, wrath: -1 },
              flags: ["prophetBreakout"],
              result: "她指出巨魔獲勝後會忽略的一道潮溝。黑船沒有擊敗任何巨怪，卻帶著所有仍活著的人穿過勝利的陰影。",
            },
          },
        ],
      },
    ],
  },
  ro01: {
    art: {
      file: "crew-rivalry",
      caption: "兩只未收的杯在夜哨後仍靠得很近，甲板第一次讓一段故事不必由船長命名。",
      sigil: "愛",
      focal: "89% 56%",
    },
    index: 18,
    chapter: "甲板之後｜情愫",
    location: "伊薩卡外海的最後夜哨",
    title: "沒有人下令靠近",
    body: (state) => {
      const pair = romancePairForState(state);
      return pair
        ? [
            CREW_CATALOG[pair.crew[0]].name + "與" + CREW_CATALOG[pair.crew[1]].name + "在換哨後仍留在甲板。一路累積的默契已經不只像同伴。",
            "他們沒有請求船長批准，只需要你決定：船規是否必須介入一段由兩個人自己選擇的關係。",
          ]
        : [
            "最後夜哨平靜得像一張空白航圖。有人並肩站了很久，卻仍選擇把話留給靠岸以後。",
            "不是每一段情愫都必須在英雄的故事裡得到名字。",
          ];
    },
    choices: [
      {
        label: "不作聲，讓他們自己走完甲板",
        detail: "船長可以安排值夜，卻不該替兩個人決定何時靠近。",
        outcome: (state) => {
          const pair = romancePairForState(state);
          return pair
            ? {
                next: "s19",
                delta: { hearts: 2 },
                flags: [pair.flag, "romanceWitnessed"],
                result: CREW_CATALOG[pair.crew[0]].name + "與" + CREW_CATALOG[pair.crew[1]].name + "直到日出才分開。沒有誓約，只有兩個人自己留下的位置。",
              }
            : {
                next: "s19",
                delta: { hearts: 1 },
                flags: ["romanceDeferred"],
                result: "你把甲板留給夜色。這次沒有人把未說出口的關係寫進命令簿。",
              };
        },
      },
      {
        label: "以最後一夜需要警戒為由，分開值哨",
        detail: "歸途只剩一步，任何分心都可能讓所有人失去靠岸。",
        outcome: {
          next: "s19",
          delta: { wit: 1, hearts: -1 },
          flags: ["romanceDeferred"],
          result: "兩只杯被移到甲板兩端。船保持完美警戒，那段關係則被留給一個不再需要服從船鐘的明天。",
        },
      },
    ],
  },
  ro02: {
    art: {
      file: "crew-rivalry",
      caption: "兩對相愛者把四盞燈掛在同一根橫桅，船規第一次保護一段不屬於王的未來。",
      sigil: "四燈",
      focal: "76% 52%",
    },
    index: 18,
    chapter: "隱藏岔歌｜相愛者公約",
    location: "伊薩卡外海的無王夜哨",
    title: "四盞不肯熄滅的燈",
    body: [
      "甲板上已不只一段情愫得到名字。相愛者要求一條新船規：任何王、家族或戰爭，都不能把其中一人當成控制另一人的繩索。",
      "這份公約會讓人心在極端時不再反噬，但也可能使整艘船開始把彼此而不是故土視為真正的家。",
    ],
    choices: [
      {
        label: "把四盞燈寫進船規，承認相愛者彼此擁有最後的拒絕權",
        detail: "忠誠可以抵達極值，但任何人仍能對王與群體說不。",
        outcome: {
          next: "s19",
          delta: { hearts: 2, wrath: -1 },
          flags: ["loversCharter", "shipBecomesHome"],
          result: "公約被釘在主桅下。人心高漲，卻不再要求沉默；四盞燈從此代表任何人都不能以愛之名奪走另一人的選擇。",
        },
      },
      {
        label: "把情愫留給靠岸後處理，不讓私情改寫返鄉船規",
        detail: "船距離伊薩卡只剩一夜，現在不是重建所有秩序的時候。",
        outcome: {
          next: "s19",
          delta: { wit: 1, hearts: -1 },
          flags: ["loversCharterDeferred"],
          result: "燈仍亮著，公約卻沒有落墨。相愛者接受最後一夜的秩序，也記住王選擇把他們的未來留到岸上。",
        },
      },
    ],
  },
  e1: {
    art: {
      file: "endings",
      caption: "橄欖木仍從婚床下生長，放下的弓讓兩個等待的人重新靠近。",
      sigil: "床",
      focal: "25% 50%",
    },
    index: 24,
    chapter: "結局 I",
    location: "伊薩卡",
    title: "橄欖木婚床",
    body: [
      "佩涅洛佩問起那張不可能搬動的床。你知道它的根仍長在活橄欖樹裡。她終於走近。",
      "城外仍有人要求復仇，但你第一次選擇把弓放下。你奪回的不只是王位，是一個仍能改變的家。",
    ],
    choices: [],
    ending: { number: "I / VII", epithet: "你回到了家，也保住了回家後的自己。" },
  },
  e2: {
    art: {
      file: "endings",
      caption: "王座回到原主手中，空曠大廳卻把勝利的回聲放得更冷。",
      sigil: "血",
      focal: "38% 46%",
    },
    index: 24,
    chapter: "結局 II",
    location: "血洗的大廳",
    title: "血色王座",
    body: [
      "宮殿重新屬於你，地面也全是你的血債。佩涅洛佩認出了你，卻停在箭射不到的距離。",
      "你奪回王位，卻沒有回到家。特洛伊的戰火，只是換了一座城繼續燃燒。",
    ],
    choices: [],
    ending: { number: "II / VII", epithet: "戰士勝利了，丈夫沒有。" },
  },
  e3: {
    art: {
      file: "endings",
      caption: "不老的海岸每天迎來同一道光，歸途則在永恆裡失去方向。",
      sigil: "囚",
      focal: "50% 42%",
    },
    index: 24,
    chapter: "結局 III",
    location: "沒有季節的島",
    title: "不老的囚徒",
    body: (state) => [
      "歲月不再傷害你，伊薩卡則慢慢變成一個記錯的名字。海每天帶來相同的光。",
      aboardCrew(state).length > 0
        ? "同伴沒有接受你的永生。他們在沒有船長的情況下表決、修船，決定把能老去的人生帶回伊薩卡。"
        : "你永遠不會死，也永遠沒有抵達的那一天。",
    ],
    choices: [],
    ending: { number: "III / VII", epithet: "你戰勝了死亡，也失去了歸途。" },
  },
  e4: {
    art: {
      file: "endings",
      caption: "浪牆在名字上方合攏，大海替挑戰者留下沒有碑文的墓。",
      sigil: "債",
      focal: "63% 46%",
    },
    index: 24,
    chapter: "結局 IV",
    location: "海神的深處",
    title: "海神收債",
    body: (state) => [
      "浪牆合起，黑船與凡人的名字一同消失。大海沒有墓碑，也不替國王保留位置。",
      aboardCrew(state).length > 0
        ? "神話船員被海送往不同岸邊。他們沒有救回奧德修斯，卻各自帶走一小段真相。"
        : "多年以後，人們只記得一位自稱「無人」的王。",
    ],
    choices: [],
    ending: { number: "IV / VII", epithet: "有些挑戰，海會親自回答。" },
  },
  e5: {
    art: {
      file: "endings",
      caption: "宮門由倖存者共同推開，新伊薩卡從眾人的證詞裡開始。",
      sigil: "新",
      focal: "75% 50%",
    },
    index: 24,
    chapter: "結局 V",
    location: "重新打開的宮門",
    title: "新伊薩卡",
    body: [
      "你帶人回來，而不只是自己。倖存者在廣場作證，侵占者歸還土地，佩涅洛佩親手打開宮門。",
      "吟遊詩人仍唱戰功，但孩子們先學會的是：如何讓一艘船全員返航。",
    ],
    choices: [],
    ending: { number: "V / VII", epithet: "最難得的英雄，是讓眾人一起抵達的人。" },
  },
  e6: {
    art: {
      file: "endings",
      caption: "王冠、神諭與弓並排留在空桌上，七道不同筆跡替伊薩卡寫下第一條沒有神授的法律。",
      sigil: "衡",
      focal: "82% 42%",
    },
    index: 24,
    chapter: "隱藏結局 VI",
    location: "沒有神席的議事廳",
    title: "凡人的星圖",
    body: [
      "卡珊德拉不再只負責預言災難，門忒斯也不再以女神身分給出唯一答案。三衡盤被嵌進公議桌，每一項決定都必須先公開誰會付出代價。",
      "你沒有擊敗眾神。你只是讓伊薩卡學會：神諭可以被聽見，卻不能代替凡人共同負責。王冠被封進庫房，最後一支箭則永遠沒有上弦。",
    ],
    choices: [],
    ending: { number: "VI / VII", epithet: "你沒有戰勝神，只讓凡人不再把選擇交給神。" },
  },
  e7: {
    art: {
      file: "endings",
      caption: "四盞燈在新桅上並列，沒有王旗的船帶著不同故鄉的人駛向尚未命名的港。",
      sigil: "燈",
      focal: "90% 54%",
    },
    index: 24,
    chapter: "隱藏結局 VII",
    location: "伊薩卡與海之間",
    title: "第十三艘船",
    body: [
      "伊薩卡接住願意靠岸的人，卻沒有要求所有倖存者把它稱作唯一的家。相愛者公約成為新船的第一條規則：沒有人能以國家、戰爭或愛之名奪走另一人的拒絕。",
      "你留下王位，帶走一張空白航圖。第十三艘船沒有固定船長，每到一座港都重新表決是否停留。多年後，人們仍爭論這算不算返鄉；船上的人只說，他們終於抵達彼此。",
    ],
    choices: [],
    ending: { number: "VII / VII", epithet: "你沒有把所有人帶回舊家，而是讓他們共同造出新的家。" },
  },
};

type StoryDetour = {
  from: string;
  to: string;
  event: string;
  when: (state: GameState) => boolean;
};

const STORY_DETOURS: readonly StoryDetour[] = [
  {
    from: "ce08",
    to: "s16",
    event: "vi01",
    when: (state) =>
      state.flags.mentesKeepsName &&
      hasCrew(state, "mentes") &&
      hasCrew(state, "cassandra") &&
      !hasItem(state, "moiraDial") &&
      !state.flags.moiraDialRefused,
  },
  {
    from: "ro01",
    to: "s19",
    event: "ro01",
    when: (state) => Boolean(romancePairForState(state)),
  },
  {
    from: "ro01",
    to: "s19",
    event: "ro02",
    when: (state) =>
      activeRomanceCount(state) >= 2 &&
      !state.flags.loversCharter &&
      !state.flags.loversCharterDeferred,
  },
  {
    from: "ci04",
    to: "s13",
    event: "op01",
    when: (state) => hasCrew(state, "circe") && hasCrew(state, "ligeia"),
  },
  {
    from: "ci05",
    to: "s09",
    event: "op02",
    when: (state) => hasCrew(state, "cassandra") && hasCrew(state, "eidothea"),
  },
  {
    from: "s08",
    to: "s09",
    event: "op03",
    when: (state) =>
      hasCrew(state, "polyphemus") && hasCrew(state, "neoptolemus"),
  },
  {
    from: "s02",
    to: "s03",
    event: "ce01",
    when: (state) => hasCrew(state, "polites") && !state.flags.crewEventPolites,
  },
  {
    from: "s03",
    to: "s04",
    event: "ce02",
    when: (state) => hasCrew(state, "perimedes") && !state.flags.crewEventPerimedes,
  },
  {
    from: "s04",
    to: "s05",
    event: "ce03",
    when: (state) => hasCrew(state, "elpenor") && !state.flags.crewEventElpenor,
  },
  {
    from: "s06",
    to: "s07",
    event: "ce04",
    when: (state) => hasCrew(state, "antiphus") && !state.flags.crewEventAntiphus,
  },
  {
    from: "s07",
    to: "s08",
    event: "ce05",
    when: (state) => hasCrew(state, "eurylocus") && !state.flags.crewEventEurylocus,
  },
  {
    from: "s09",
    to: "s10",
    event: "ce06",
    when: (state) => hasCrew(state, "eurybates") && !state.flags.crewEventEurybates,
  },
  {
    from: "op03",
    to: "s09",
    event: "ce07",
    when: (state) => hasCrew(state, "ianthe") && !state.flags.crewEventIanthe,
  },
  {
    from: "s08",
    to: "s09",
    event: "ce07",
    when: (state) => hasCrew(state, "ianthe") && !state.flags.crewEventIanthe,
  },
  {
    from: "s15",
    to: "s16",
    event: "ce08",
    when: (state) => hasCrew(state, "mentes") && !state.flags.crewEventMentes,
  },
  {
    from: "ag03",
    to: "ag04",
    event: "ce09",
    when: (state) =>
      hasCrew(state, "neoptolemus") && !state.flags.crewEventNeoptolemus,
  },
  {
    from: "s17",
    to: "s18",
    event: "ce10",
    when: (state) => hasCrew(state, "nausicaa") && !state.flags.crewEventNausicaa,
  },
  {
    from: "py03",
    to: "py04",
    event: "ce11",
    when: (state) => hasCrew(state, "telemachus") && !state.flags.crewEventTelemachus,
  },
  {
    from: "s18",
    to: "s19",
    event: "ce10",
    when: (state) => hasCrew(state, "nausicaa") && !state.flags.crewEventNausicaa,
  },
  {
    from: "s18",
    to: "s19",
    event: "ce12",
    when: (state) => hasCrew(state, "nausithous") && !state.flags.crewEventNausithous,
  },
  {
    from: "s18",
    to: "s19",
    event: "ce11",
    when: (state) => hasCrew(state, "telemachus") && !state.flags.crewEventTelemachus,
  },
  {
    from: "ce10",
    to: "s19",
    event: "ce11",
    when: (state) => hasCrew(state, "telemachus") && !state.flags.crewEventTelemachus,
  },
  {
    from: "ce12",
    to: "s19",
    event: "ce11",
    when: (state) => hasCrew(state, "telemachus") && !state.flags.crewEventTelemachus,
  },
  {
    from: "s17",
    to: "s18",
    event: "ce12",
    when: (state) => hasCrew(state, "nausithous") && !state.flags.crewEventNausithous,
  },
  {
    from: "ce11",
    to: "s19",
    event: "ro01",
    when: (state) => Boolean(romancePairForState(state)),
  },
  {
    from: "s18",
    to: "s19",
    event: "ro01",
    when: (state) => Boolean(romancePairForState(state)),
  },
  {
    from: "ce10",
    to: "s19",
    event: "ro01",
    when: (state) => Boolean(romancePairForState(state)),
  },
  {
    from: "ce12",
    to: "s19",
    event: "ro01",
    when: (state) => Boolean(romancePairForState(state)),
  },
] as const;

function projectedStateAfterOutcome(state: GameState, outcome: Outcome): GameState {
  const fleet = applyFleetEffects(state, outcome.effects, { scene: "航線預演" });
  const crew = { ...fleet.crew };
  outcome.effects?.forEach((effect) => {
    if (effect.type === "recruit" && state.crew[effect.crewId] === "absent") {
      crew[effect.crewId] = "aboard";
    }
  });
  const flags = { ...state.flags };
  outcome.flags?.forEach((flag) => {
    flags[flag] = true;
  });
  return {
    ...state,
    crew,
    cargo: fleet.cargo,
    crewLosses: fleet.crewLosses,
    flags,
  };
}

function routeThroughCrewEvent(
  state: GameState,
  fromSceneId: string,
  outcome: Outcome,
) {
  const projected = projectedStateAfterOutcome(state, outcome);
  return (
    STORY_DETOURS.find(
      (detour) =>
        detour.from === fromSceneId &&
        detour.to === outcome.next &&
        detour.when(projected),
    )?.event ?? outcome.next
  );
}

const STAT_META: Record<
  StatKey,
  { label: string; short: string; hint: string }
> = {
  wit: { label: "智謀", short: "智", hint: "解鎖計策與低傷亡路線" },
  hearts: { label: "人心", short: "心", hint: "同伴與家人是否願意追隨" },
  wrath: { label: "神怒", short: "怒", hint: "越高，海上的代價越沉重" },
};

const STAT_BACKLASH_COPY: Record<
  StatKey,
  Record<StatBacklashEvent["extreme"], { title: string; text: string }>
> = {
  wit: {
    minimum: {
      title: "迷失航向",
      text: "智謀跌至 0，錯誤命令撕裂信任；智謀回到 5，人心承受反噬。",
    },
    maximum: {
      title: "算盡眾人",
      text: "智謀升至 10，傲智開始把同伴當棋子；智謀回到 5，神怒因此上升。",
    },
  },
  hearts: {
    minimum: {
      title: "眾叛親離",
      text: "人心跌至 0，命令在兵變裡失去精確；人心回到 5，智謀承受反噬。",
    },
    maximum: {
      title: "盲從成災",
      text: "人心升至 10，沒有人再敢說不；人心回到 5，眾神開始計算這份盲從。",
    },
  },
  wrath: {
    minimum: {
      title: "失去敬畏",
      text: "神怒降至 0，平靜被誤認為凡人已勝過命運；神怒回到 5，智謀承受反噬。",
    },
    maximum: {
      title: "海神收債",
      text: "神怒升至 10，浪牆直接回答傲慢；神怒回到 5，人心承受反噬。",
    },
  },
};

const RELATIONSHIP_AFTERMATH: Record<
  string,
  readonly { flag: string; status: string }[]
> = {
  "dissent-pact": [
    { flag: "romanceDissentInk", status: "彼此相愛 · 共寫異議" },
  ],
  "witness-and-healer": [
    { flag: "romanceHealerProphet", status: "彼此相愛 · 傷口與預兆同行" },
  ],
  "forbidden-harmony": [
    { flag: "romanceForbiddenHarmony", status: "彼此相愛 · 禁誓成為和聲" },
  ],
  "two-helms": [
    { flag: "romanceTwoHelms", status: "彼此相愛 · 共同接舵" },
  ],
  "two-young-shores": [
    { flag: "romanceYoungShores", status: "彼此相愛 · 拒絕被安排" },
  ],
  "giant-on-the-helm": [
    { flag: "sidedWithCyclops", status: "巨人得勢 · 舵手心存不滿" },
    { flag: "helmsmanBalance", status: "舵手掌權 · 巨人暫時服從" },
  ],
  "witch-and-dissent": [
    { flag: "circeDiscipline", status: "女巫主導 · 副手心存戒備" },
    { flag: "circeWitnesses", status: "凡人監督 · 女巫暫時讓步" },
  ],
  "song-and-order": [
    { flag: "sirenCommand", status: "歌者領唱 · 副手心存不滿" },
    { flag: "ligeiaAccord", status: "船規優先 · 歌者暫時服從" },
  ],
};

function relationshipDisplayLabel(
  relationship: { id: string; label: string },
  flags: Record<string, boolean>,
) {
  const aftermath = RELATIONSHIP_AFTERMATH[relationship.id]?.find(
    ({ flag }) => flags[flag],
  );
  return aftermath
    ? relationship.label + "｜" + aftermath.status
    : relationship.label;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeGameState(value: unknown): GameState {
  const initial = createInitialState();
  if (!isRecord(value)) return initial;

  const sourceVersion =
    typeof value.version === "number" && Number.isFinite(value.version)
      ? Math.floor(value.version)
      : 1;
  const normalizeStoredStat = (stored: unknown, fallback: number) => {
    if (typeof stored !== "number" || !Number.isFinite(stored)) return fallback;
    const scaled = sourceVersion >= 6 ? stored : Math.round((stored / 6) * 10);
    const lowerBound = sourceVersion >= 6 ? VOYAGE_STAT_MIN : VOYAGE_STAT_MIN + 1;
    const upperBound = sourceVersion >= 6 ? VOYAGE_STAT_MAX : VOYAGE_STAT_MAX - 1;
    return Math.max(lowerBound, Math.min(upperBound, scaled));
  };
  const normalizeStoredDelta = (stored: number) => {
    const scaled = sourceVersion >= 6 ? stored : Math.round((stored / 6) * 10);
    return Math.max(-10, Math.min(10, scaled));
  };
  const fleet = normalizeFleetState(value);
  const statsSource = isRecord(value.stats) ? value.stats : {};
  const flagsSource = isRecord(value.flags) ? value.flags : {};
  const flags: Record<string, boolean> = {};
  Object.entries(flagsSource).forEach(([flag, enabled]) => {
    if (enabled === true) flags[flag] = true;
  });
  const cargo = { ...fleet.cargo };
  if (flags.tideMap && !cargo.sirenScore) cargo.sirenScore = 1;

  const history = Array.isArray(value.history)
    ? value.history
        .filter(
          (entry): entry is { scene: string; choice: string } =>
            isRecord(entry) &&
            typeof entry.scene === "string" &&
            typeof entry.choice === "string",
        )
        .slice(-30)
    : [];

  const sceneId =
    typeof value.sceneId === "string" && SCENES[value.sceneId]
      ? value.sceneId
      : initial.sceneId;

  const eventTypes = new Set([
    "crew-joined",
    "crew-lost",
    "crew-departed",
    "crew-waiting",
    "bond-reaction",
    "item-in",
    "item-out",
    "cargo-full",
  ]);
  const pendingSource = isRecord(value.pendingConsequence)
    ? value.pendingConsequence
    : null;
  const pendingStats = pendingSource && isRecord(pendingSource.statChanges)
    ? pendingSource.statChanges
    : null;
  const pendingFleetEvents = pendingSource && Array.isArray(pendingSource.fleetEvents)
    ? pendingSource.fleetEvents.filter(
        (event): event is FleetEvent =>
          isRecord(event) &&
          typeof event.type === "string" &&
          eventTypes.has(event.type) &&
          typeof event.text === "string",
      )
    : [];
  const pendingStatBacklashes = pendingSource && Array.isArray(pendingSource.statBacklashes)
    ? pendingSource.statBacklashes
        .filter(isStatBacklashEvent)
        .filter(
          (event, index, events) =>
            events.findIndex((candidate) => candidate.stat === event.stat) === index,
        )
    : [];
  const pendingConsequence: PendingConsequence | null =
    pendingSource &&
    pendingStats &&
    typeof pendingSource.fromSceneId === "string" &&
    pendingSource.fromSceneId === sceneId &&
    Boolean(SCENES[pendingSource.fromSceneId]) &&
    typeof pendingSource.nextSceneId === "string" &&
    Boolean(SCENES[pendingSource.nextSceneId]) &&
    typeof pendingSource.choiceLabel === "string" &&
    typeof pendingSource.result === "string" &&
    typeof pendingStats.wit === "number" &&
    Number.isFinite(pendingStats.wit) &&
    typeof pendingStats.hearts === "number" &&
    Number.isFinite(pendingStats.hearts) &&
    typeof pendingStats.wrath === "number" &&
    Number.isFinite(pendingStats.wrath)
      ? {
          fromSceneId: pendingSource.fromSceneId,
          nextSceneId: pendingSource.nextSceneId,
          choiceLabel: pendingSource.choiceLabel,
          result: pendingSource.result,
          fleetEvents: pendingFleetEvents,
          statBacklashes: pendingStatBacklashes,
          statChanges: {
            wit: normalizeStoredDelta(pendingStats.wit),
            hearts: normalizeStoredDelta(pendingStats.hearts),
            wrath: normalizeStoredDelta(pendingStats.wrath),
          },
          ...(isCrewId(pendingSource.triggeredBy)
            ? { triggeredBy: pendingSource.triggeredBy }
            : {}),
        }
      : null;

  const pendingRecruitSource = isRecord(value.pendingRecruitment)
    ? value.pendingRecruitment
    : null;
  const pendingRecruitEvents = pendingRecruitSource && Array.isArray(pendingRecruitSource.events)
    ? pendingRecruitSource.events.filter(
        (event): event is FleetEvent =>
          isRecord(event) &&
          typeof event.type === "string" &&
          eventTypes.has(event.type) &&
          typeof event.text === "string",
      )
    : [];
  const pendingRecruitCrewId = pendingRecruitSource?.crewId;
  const pendingRecruitPhase = pendingRecruitSource?.phase;
  const pendingRecruitment: PendingRecruitment | null =
    pendingRecruitSource &&
    typeof pendingRecruitSource.fromSceneId === "string" &&
    pendingRecruitSource.fromSceneId === sceneId &&
    typeof pendingRecruitSource.nextSceneId === "string" &&
    Boolean(SCENES[pendingRecruitSource.nextSceneId]) &&
    isCrewId(pendingRecruitCrewId) &&
    typeof pendingRecruitSource.requiredBerths === "number" &&
    Number.isFinite(pendingRecruitSource.requiredBerths) &&
    (pendingRecruitPhase === "selection" || pendingRecruitPhase === "resolved") &&
    ((pendingRecruitPhase === "selection" && fleet.crew[pendingRecruitCrewId] === "absent") ||
      (pendingRecruitPhase === "resolved" && fleet.crew[pendingRecruitCrewId] === "aboard"))
      ? {
          fromSceneId: pendingRecruitSource.fromSceneId,
          nextSceneId: pendingRecruitSource.nextSceneId,
          crewId: pendingRecruitCrewId,
          requiredBerths:
            pendingRecruitPhase === "selection"
              ? Math.max(
                  1,
                  requiredCrewBerthsForRecruitment(fleet, pendingRecruitCrewId),
                )
              : Math.max(
                  1,
                  Math.min(20, Math.floor(pendingRecruitSource.requiredBerths)),
                ),
          phase: pendingRecruitPhase,
          events: pendingRecruitEvents,
          dismissedCrewIds: Array.isArray(pendingRecruitSource.dismissedCrewIds)
            ? [...new Set(pendingRecruitSource.dismissedCrewIds.filter(isCrewId))]
            : [],
          chainCrewIds: Array.isArray(pendingRecruitSource.chainCrewIds)
            ? [...new Set(pendingRecruitSource.chainCrewIds.filter(isCrewId))]
            : [],
        }
      : null;

  return {
    version: 6,
    started: value.started === true,
    sceneId,
    stats: {
      wit: normalizeStoredStat(statsSource.wit, initial.stats.wit),
      hearts: normalizeStoredStat(statsSource.hearts, initial.stats.hearts),
      wrath: normalizeStoredStat(statsSource.wrath, initial.stats.wrath),
    },
    flags,
    crew: fleet.crew,
    cargo,
    crewLosses: fleet.crewLosses,
    history,
    pendingConsequence,
    pendingRecruitment,
    choicesMade:
      typeof value.choicesMade === "number"
        ? Math.max(0, Math.floor(value.choicesMade))
        : 0,
  };
}

function resolveOutcome(choice: StandardChoice, state: GameState): Outcome {
  return typeof choice.outcome === "function"
    ? choice.outcome(state)
    : choice.outcome;
}

function upcomingEventArt(state: GameState): Set<EventArtFile> {
  const current = SCENES[state.sceneId];
  const upcoming = new Set<EventArtFile>();
  const addScene = (sceneId: string | undefined) => {
    const file = sceneId ? SCENES[sceneId]?.art.file : undefined;
    if (file && file !== current?.art.file) upcoming.add(file);
  };

  const pendingNext =
    state.pendingConsequence?.nextSceneId ??
    state.pendingRecruitment?.nextSceneId;
  if (pendingNext) {
    addScene(pendingNext);
    return upcoming;
  }

  for (const choice of current?.choices ?? []) {
    if (choice.visible && !choice.visible(state)) continue;
    const options =
      choice.kind === "conflict"
        ? [choice.left, choice.right]
        : choice.kind === "dispatch"
          ? choice.options
          : [choice];
    for (const option of options) {
      try {
        addScene(resolveOutcome(option, state).next);
      } catch {
        // Prefetching is best-effort; the scene still loads its art on arrival.
      }
    }
  }
  return upcoming;
}

export function OdysseyGame({ assetBase = "" }: { assetBase?: string }) {
  const [state, setState] = useState<GameState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [shareStatus, setShareStatus] = useState("分享結局");
  const [manifestOpen, setManifestOpen] = useState(false);
  const [selectedDismissals, setSelectedDismissals] = useState<CrewId[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [theatreOn, setTheatreOn] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [replay, setReplay] = useState(0);
  const [activeTrial, setActiveTrial] = useState<{ id: TrialId; mode: "reward" | "practice" } | null>(null);
  const codexRaw = useSyncExternalStore(subscribeCodex, readCodexRaw, () => null);
  const codex = useMemo<Codex>(() => parseCodex(codexRaw), [codexRaw]);
  const [codexTab, setCodexTab] = useState<CodexTab | null>(null);
  const install = useInstallPrompt();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const artRef = useRef<HTMLElement>(null);
  const artImageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const loadSavedVoyage = window.setTimeout(() => {
      let restored: GameState | null = null;
      for (const key of [
        STORAGE_KEY,
        V5_STORAGE_KEY,
        V4_STORAGE_KEY,
        V3_STORAGE_KEY,
        V2_STORAGE_KEY,
        V1_STORAGE_KEY,
      ]) {
        const saved = window.localStorage.getItem(key);
        if (!saved) continue;
        try {
          restored = normalizeGameState(JSON.parse(saved));
          break;
        } catch {
          continue;
        }
      }

      if (restored) {
        setState(restored);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
          window.localStorage.removeItem(V5_STORAGE_KEY);
          window.localStorage.removeItem(V4_STORAGE_KEY);
          window.localStorage.removeItem(V3_STORAGE_KEY);
          window.localStorage.removeItem(V2_STORAGE_KEY);
          window.localStorage.removeItem(V1_STORAGE_KEY);
        } catch {
          // Keep the older save when the browser cannot persist the upgrade.
        }
      }
      try {
        if (window.localStorage.getItem(SOUND_KEY) === "off") setSoundOn(false);
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setReducedMotion(reduce);
        const theatre = window.localStorage.getItem(THEATRE_KEY);
        if (theatre === "off" || (theatre === null && reduce)) setTheatreOn(false);
      } catch {
        // Sound and animation stay on when the preference cannot be read.
      }
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(loadSavedVoyage);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The voyage remains playable when storage is unavailable or full.
    }
    // Same-tab listeners (onboarding guide) sync on this instead of polling.
    window.dispatchEvent(new Event(VOYAGE_SAVED_EVENT));
  }, [hydrated, state]);

  useEffect(() => {
    if (!state.started) return;
    // Keep the scene's art (and its cutscene) in view; focus moves without scrolling.
    headingRef.current?.focus({ preventScroll: true });
    artRef.current?.scrollIntoView({ block: "nearest" });
  }, [
    state.pendingConsequence,
    state.pendingRecruitment,
    state.sceneId,
    state.started,
  ]);

  useEffect(() => {
    setSoundEnabled(soundOn);
    if (!soundOn) return;
    // Browsers only start audio from a user gesture; any tap or key will do.
    const unlock = () => unlockSound();
    SOUND_UNLOCK_EVENTS.forEach((type) =>
      window.addEventListener(type, unlock, { capture: true, passive: true }),
    );
    return () =>
      SOUND_UNLOCK_EVENTS.forEach((type) =>
        window.removeEventListener(type, unlock, { capture: true }),
      );
  }, [soundOn]);

  const trialOpen = activeTrial !== null;
  useEffect(() => {
    setMusicActive(state.started || trialOpen);
  }, [state.started, trialOpen]);

  const sceneIsEnding = Boolean(SCENES[state.sceneId]?.ending);
  useEffect(() => {
    setMusicIntensity(trialOpen ? 2 : sceneIsEnding ? 0 : intensityForStats(state.stats));
  }, [sceneIsEnding, state.stats, trialOpen]);

  // Each stretch of the voyage has its own theme; crew interludes keep the current one.
  const musicThemeRef = useRef<ThemeId>("ash");
  const activeTrialId = activeTrial?.id;
  useEffect(() => {
    if (activeTrialId) {
      setMusicTheme(TRIALS[activeTrialId].theme);
      return;
    }
    const next = themeForScene(state.sceneId, musicThemeRef.current);
    musicThemeRef.current = next;
    setMusicTheme(next);
  }, [activeTrialId, state.sceneId]);

  useEffect(() => {
    registerServiceWorker(assetBase);
  }, [assetBase]);

  useEffect(() => {
    if (!hydrated || !state.started) return;
    updateCodex((entry) => withCrew(entry, state.crew));
  }, [hydrated, state.crew, state.started]);

  useEffect(() => {
    if (!hydrated || !state.started || !SCENES[state.sceneId]?.ending) return;
    const endingId = state.sceneId;
    updateCodex((entry) => withEnding(entry, endingId, new Date().toISOString().slice(0, 10)));
  }, [hydrated, state.sceneId, state.started]);

  useEffect(() => {
    if (!state.started) return;
    const files = upcomingEventArt(state);
    if (files.size === 0) return;
    const run = () => prefetchEventArt(assetBase, files);
    if ("requestIdleCallback" in window) {
      const idle = window.requestIdleCallback(run, { timeout: 2500 });
      return () => window.cancelIdleCallback(idle);
    }
    const timer = globalThis.setTimeout(run, 600);
    return () => globalThis.clearTimeout(timer);
  }, [assetBase, state]);

  // Fetch the split-off views once the page has settled, so the first
  // cutscene, trial and codex open instantly.
  useEffect(
    () =>
      whenIdle(() => {
        void codexView.preload();
        void theatreView.preload();
        void trialView.preload();
      }, 4000),
    [],
  );

  // Have the cutscene ready before the player chooses: grade this scene's
  // painting while the page is idle.
  useEffect(() => {
    const image = artImageRef.current;
    if (!state.started || !theatreOn || !image) return;
    let cancelled = false;
    let cancelIdle: (() => void) | undefined;
    const prepare = () => {
      void import("./theatre/grade").then(({ gradedPainting }) => {
        if (!cancelled && artImageRef.current === image) gradedPainting(image);
      });
    };
    const start = () => {
      cancelIdle = whenIdle(prepare, 3000);
    };
    if (image.complete) start();
    else image.addEventListener("load", start, { once: true });
    return () => {
      cancelled = true;
      image.removeEventListener("load", start);
      cancelIdle?.();
    };
  }, [state.started, state.sceneId, theatreOn]);

  const scene = SCENES[state.sceneId];
  const body =
    typeof scene.body === "function" ? scene.body(state) : scene.body;
  const eligibleChoices = scene.choices.filter(
    (choice) => !choice.visible || choice.visible(state),
  );
  const activeDecisionCards = eligibleChoices.filter(
    (choice): choice is ConflictChoice | DispatchChoice =>
      choice.kind === "conflict" || choice.kind === "dispatch",
  );
  const visibleChoices = activeDecisionCards.length > 0
    ? activeDecisionCards
    : eligibleChoices;
  const crewAboard = aboardCrew(state);
  const fallenCrew = (Object.keys(CREW_CATALOG) as CrewId[]).filter(
    (crewId) => state.crew[crewId] === "dead",
  );
  const departedCrew = (Object.keys(CREW_CATALOG) as CrewId[]).filter(
    (crewId) => state.crew[crewId] === "departed",
  );
  const crewBerths = occupiedCrewBerths(state);
  const dismissalPreview = state.pendingRecruitment?.phase === "selection"
    ? previewCrewDismissal(state, selectedDismissals)
    : null;
  const cargoEntries = (Object.keys(CARGO_CATALOG) as ItemId[]).filter(
    (itemId) => (state.cargo[itemId] ?? 0) > 0,
  );
  const cargoSlots = occupiedCargoSlots(state);
  const endingId = scene.ending ? state.sceneId : null;
  const epilogueEndingId =
    endingId && ["e1", "e2", "e3", "e4", "e5"].includes(endingId)
      ? (endingId as EndingId)
      : null;
  const survivorEpilogues = epilogueEndingId
    ? buildSurvivorEpilogues(state, epilogueEndingId)
    : [];
  const romanceEpilogues = epilogueEndingId
    ? buildRomanceEpilogues(state, epilogueEndingId)
    : [];
  const activeTriggerId =
    state.pendingConsequence?.triggeredBy ??
    state.pendingRecruitment?.crewId ??
    scene.triggeredBy;
  const sceneTrigger = activeTriggerId
    ? CREW_CATALOG[activeTriggerId]
    : null;
  const sceneAccentStyle = sceneTrigger
    ? ({ "--crew-accent": sceneTrigger.accent } as CSSProperties)
    : undefined;
  const progress = Math.min(100, Math.round((scene.index / 23) * 100));
  const heroSrc = assetBase + "/images/odyssey-hero.webp";
  const heroSrcSet =
    assetBase + "/images/odyssey-hero-960.webp 960w, " + heroSrc + " 1881w";
  const eventArt = eventArtPaths(assetBase, scene.art.file);
  const sceneTrialId = TRIAL_BY_SCENE[state.sceneId] as TrialId | undefined;
  const sceneTrial = sceneTrialId ? TRIALS[sceneTrialId] : null;
  const sceneTrialDone = sceneTrial ? Boolean(state.flags[trialFlag(sceneTrial.id)]) : false;
  const endingEntries = Object.entries(SCENES)
    .filter(([, entry]) => entry.ending)
    .map(([id, entry]) => ({
      id,
      number: entry.ending!.number,
      title: entry.title,
      location: entry.location,
      epithet: entry.ending!.epithet,
      caption: entry.art.caption,
      focal: entry.art.focal,
      hidden: entry.chapter.startsWith("隱藏"),
    }));
  const endingArt = eventArtPaths(assetBase, "endings");
  const pending = state.pendingConsequence;
  const cutscene: Cutscene | null = useMemo(() => {
    if (pending) {
      const from = SCENES[pending.fromSceneId];
      return buildCutscene({
        sceneId: pending.fromSceneId,
        artGroup: from?.art.file ?? "departure",
        focal: from?.art.focal,
        choiceLabel: pending.choiceLabel,
        result: pending.result,
        statChanges: pending.statChanges,
        fleetEvents: pending.fleetEvents,
        backlash: pending.statBacklashes.length > 0,
      });
    }
    const current = SCENES[state.sceneId];
    return current?.ending ? buildEnding(state.sceneId, current.art.focal) : null;
  }, [pending, state.sceneId]);
  const staging = Boolean(cutscene && theatreOn);

  function beginVoyage() {
    updateCodex((entry) => {
      entry.voyages += 1;
      return true;
    });
    setState({ ...createInitialState(), started: true });
  }

  function finishTrial(stars: Stars) {
    const current = activeTrial;
    setActiveTrial(null);
    if (!current) return;
    updateCodex((entry) => withTrial(entry, current.id, stars));
    if (current.mode !== "reward") return;
    const flag = trialFlag(current.id);
    const sceneId = TRIALS[current.id].sceneId;
    setState((voyage) => {
      if (voyage.flags[flag] || voyage.sceneId !== sceneId || voyage.pendingConsequence) return voyage;
      return {
        ...voyage,
        stats: trialReward(voyage.stats, stars).stats,
        flags: { ...voyage.flags, [flag]: true },
      };
    });
  }

  function restartVoyage() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(V5_STORAGE_KEY);
    window.localStorage.removeItem(V4_STORAGE_KEY);
    window.localStorage.removeItem(V3_STORAGE_KEY);
    window.localStorage.removeItem(V2_STORAGE_KEY);
    window.localStorage.removeItem(V1_STORAGE_KEY);
    setShareStatus("分享結局");
    setManifestOpen(false);
    setSelectedDismissals([]);
    setState(createInitialState());
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) unlockSound();
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // The toggle still works for this visit.
    }
  }

  function toggleTheatre() {
    const next = !theatreOn;
    setTheatreOn(next);
    if (next) setReplay((value) => value + 1);
    try {
      window.localStorage.setItem(THEATRE_KEY, next ? "on" : "off");
    } catch {
      // The toggle still works for this visit.
    }
  }

  function choose(choice: StandardChoice) {
    const expectedSceneId = state.sceneId;
    playBowRelease();
    setManifestOpen(false);
    setState((current) => {
      if (current.sceneId !== expectedSceneId) return current;
      if (current.pendingConsequence || current.pendingRecruitment) return current;
      if (choice.requires && !choice.requires(current)) return current;
      if (choice.visible && !choice.visible(current)) return current;

      const currentScene = SCENES[current.sceneId];
      const outcome = resolveOutcome(choice, current);
      return applyResolvedChoice(
        current,
        {
          nextSceneId: routeThroughCrewEvent(
            current,
            current.sceneId,
            outcome,
          ),
          choiceLabel: choice.label,
          result: outcome.result,
          delta: outcome.delta,
          flags: outcome.flags,
          effects: outcome.effects,
          triggeredBy: choice.triggeredBy ?? currentScene.triggeredBy,
        },
        currentScene.title,
      );
    });
  }

  function continueVoyage() {
    setManifestOpen(false);
    setState((current) => continueFromConsequence(current));
  }

  function toggleCrewDismissal(crewId: CrewId) {
    setSelectedDismissals((current) =>
      current.includes(crewId)
        ? current.filter((selectedId) => selectedId !== crewId)
        : [...current, crewId],
    );
  }

  function confirmCrewTransfer() {
    if (!state.pendingRecruitment || !dismissalPreview) return;
    if (dismissalPreview.freedBerths < state.pendingRecruitment.requiredBerths) return;
    playBowRelease();
    setState((current) =>
      resolvePendingRecruitment(current, selectedDismissals, SCENES[current.sceneId].title),
    );
  }

  function continueAfterCrewTransfer() {
    setSelectedDismissals([]);
    setState((current) => continueFromRecruitment(current));
  }

  async function shareEnding() {
    const text =
      "我在《Odysseus》抵達了「" +
      scene.title +
      "」——你的選擇會把你帶到哪裡？";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Odysseus", text, url: location.href });
      } else {
        await navigator.clipboard.writeText(text + " " + location.href);
        setShareStatus("已複製連結");
      }
    } catch {
      setShareStatus("分享結局");
    }
  }

  const rootStyle = {
    "--progress": progress + "%",
  } as CSSProperties;
  const revealsStatDeltas = hasItem(state, "moiraDial");

  function renderChoiceDelta(choice: StandardChoice) {
    if (!revealsStatDeltas) return null;
    const delta = resolveOutcome(choice, state).delta ?? {};
    const entries = (Object.keys(STAT_META) as StatKey[])
      .map((stat) => ({ stat, amount: delta[stat] ?? 0 }))
      .filter(({ amount }) => amount !== 0);
    return (
      <span className="choice-delta-preview" aria-label="三衡盤預示的直接數值變化">
        <em>三衡盤</em>
        {entries.length === 0 ? (
          <i data-direction="flat">三值不變</i>
        ) : (
          entries.map(({ stat, amount }) => (
            <i data-direction={amount > 0 ? "up" : "down"} key={stat}>
              {STAT_META[stat].short}{amount > 0 ? "+" : ""}{amount}
            </i>
          ))
        )}
      </span>
    );
  }

  return (
    <main className={"odyssey" + (state.started ? " odyssey--voyage" : "")} style={rootStyle}>
      <img
        className="odyssey__backdrop"
        src={heroSrc}
        srcSet={heroSrcSet}
        sizes="100vw"
        width={1881}
        height={836}
        fetchPriority="high"
        alt=""
      />
      <div className="odyssey__veil" aria-hidden="true" />
      <div className="odyssey__grain" aria-hidden="true" />

      {!state.started ? (
        <section className="landing" aria-labelledby="landing-title">
          <header className="brand-row">
            <a className="wordmark" href="#top" aria-label="Odysseus 首頁">
              <span className="wordmark__mark">O</span>
              <span>Odysseus</span>
            </a>
            <div className="brand-row__tools">
              <span className="edition">一段原創互動史詩</span>
              <SoundToggle on={soundOn} onToggle={toggleSound} />
            </div>
          </header>

          <div className="landing__content" id="top">
            <p className="eyebrow">THE LONG WAY HOME · 歸途</p>
            <h1 id="landing-title">
              戰爭結束了。
              <span>回家，才是考驗。</span>
            </h1>
            <p className="landing__lede">
              你是奧德修斯。海神記得你的傲慢，同伴記得你的每道命令，
              而伊薩卡已等了二十年。每一個選擇，都會改寫歸途。
            </p>

            <div className="landing__actions">
              <button className="primary-cta" type="button" onClick={beginVoyage}>
                <span>啟航</span>
                <span aria-hidden="true">→</span>
              </button>
              <div className="game-facts" aria-label="遊戲資訊">
                <span>三值 0–10</span>
                <i aria-hidden="true" />
                <span>4 場試煉與戰役</span>
                <i aria-hidden="true" />
                <span>7 種結局</span>
              </div>
            </div>

            <nav className="landing-menu" aria-label="圖鑑與說明">
              <button type="button" onClick={() => setCodexTab("endings")}>
                結局圖鑑
                <small>
                  {Object.keys(codex.endings).length} / {endingEntries.length}
                </small>
              </button>
              <button type="button" onClick={() => setCodexTab("crew")}>
                船員圖鑑
                <small>
                  {Object.keys(codex.crew).length} / {Object.keys(CREW_CATALOG).length}
                </small>
              </button>
              <button type="button" onClick={() => setCodexTab("trials")}>
                試煉場
                <small>
                  {Object.keys(codex.trials).length} / {Object.keys(TRIALS).length}
                </small>
              </button>
              <button type="button" onClick={() => setCodexTab("guide")}>
                玩法說明
              </button>
              {install.available ? (
                <button
                  type="button"
                  className="landing-menu__install"
                  onClick={install.canPrompt ? install.prompt : () => setCodexTab("guide")}
                >
                  安裝成 App
                </button>
              ) : null}
            </nav>
          </div>

          <footer className="landing__footer">
            <p>取材自荷馬史詩《奧德賽》的原創互動冒險</p>
            <p className="scroll-cue">
              <span aria-hidden="true" /> 選擇 · 承擔 · 歸來
            </p>
          </footer>
        </section>
      ) : (
        <section className="voyage" aria-label="奧德賽互動冒險">
          <header className="voyage__header">
            <button className="wordmark wordmark--button" type="button" onClick={restartVoyage}>
              <span className="wordmark__mark">O</span>
              <span>Odysseus</span>
            </button>
            <div className="voyage__chapter">
              <span>{scene.chapter}</span>
              <span className="voyage__progress" aria-label={"航程進度 " + progress + "%"}>
                <i />
              </span>
              <span>{Math.min(scene.index, 23).toString().padStart(2, "0")} / 23</span>
            </div>
            <div className="voyage__tools">
              <SoundToggle on={soundOn} onToggle={toggleSound} />
              <button
                className="manifest-toggle"
                type="button"
                aria-controls="ship-manifest"
                aria-expanded={manifestOpen}
                onClick={() => setManifestOpen((open) => !open)}
              >
                船位 {crewBerths}/{CREW_CAPACITY} · 貨艙 {cargoSlots}/{CARGO_CAPACITY}
              </button>
              <button className="text-button" type="button" onClick={restartVoyage}>
                重新啟航
              </button>
            </div>
          </header>

          <StatHud voyage={state} />

          <aside
            className={"ship-manifest" + (manifestOpen ? " is-open" : "")}
            id="ship-manifest"
            aria-label="黑帆號船舶介面"
          >
            <header className="manifest__header">
              <div>
                <p>ITHACA · FLAGSHIP</p>
                <h2>黑帆號</h2>
              </div>
              <button
                className="manifest-close"
                type="button"
                aria-label="關閉船況"
                onClick={() => setManifestOpen(false)}
              >
                ×
              </button>
            </header>

            <div className="ship-figure" aria-hidden="true">
              <span className="ship-figure__mast" />
              <span className="ship-figure__sail" />
              <span className="ship-figure__hull" />
              <span className="ship-figure__wake" />
            </div>

            <div className="stats" aria-label="旅程狀態">
              {(Object.keys(STAT_META) as StatKey[]).map((key) => {
                const meta = STAT_META[key];
                const value = state.stats[key];
                return (
                  <div className="stat" data-stat={key} key={key} title={meta.hint}>
                    <div className="stat__topline">
                      <span className="stat__sigil" aria-hidden="true">{meta.short}</span>
                      <span>{meta.label}</span>
                      <strong>{value}</strong>
                    </div>
                    <span className="stat__track" aria-hidden="true">
                      <i style={{ width: (value / VOYAGE_STAT_MAX) * 100 + "%" }} />
                    </span>
                  </div>
                );
              })}
            </div>

            <section className="manifest-section crew-quarters" aria-labelledby="crew-title">
              <div className="manifest-section__title">
                <div>
                  <span>CREW QUARTERS</span>
                  <h3 id="crew-title">船員區</h3>
                </div>
                <strong>{crewBerths} / {CREW_CAPACITY} 船位</strong>
              </div>
              <div className="crew-list">
                <article className="crew-card crew-card--captain">
                  <span className="crew-card__sigil">王</span>
                  <div>
                    <strong>奧德修斯</strong>
                    <small>船長 · 伊薩卡之王</small>
                  </div>
                  <i>船長</i>
                </article>
                {crewAboard.map((crewId) => {
                  const crew = CREW_CATALOG[crewId];
                  const relationships = activeRelationshipsForCrew(state, crewId);
                  return (
                    <article className="crew-card" data-kind={crew.kind} key={crewId} title={crew.trait}>
                      <span className="crew-card__sigil">{crew.sigil}</span>
                      <div>
                        <strong>{crew.name}</strong>
                        <small>{crew.role} · {crew.origin}</small>
                        {relationships.length > 0 && (
                          <small className="crew-card__bond">
                            {relationships.map((relationship) =>
                              relationshipDisplayLabel(relationship, state.flags),
                            ).join(" · ")}
                          </small>
                        )}
                      </div>
                      <i>{CREW_BERTH_COSTS[crewId]} 席</i>
                    </article>
                  );
                })}
              </div>
              {fallenCrew.length > 0 && (
                <div className="fallen-strip">
                  <span>未歸者</span>
                  <ul>
                    {fallenCrew.map((crewId) => {
                      const loss = state.crewLosses[crewId] ?? {
                        causeId: "legacyUnknown" as const,
                        scene: "舊航程",
                      };
                      return (
                        <li key={crewId}>
                          <strong>{CREW_CATALOG[crewId].name}</strong>
                          <small>{CREW_LOSS_CATALOG[loss.causeId].label}</small>
                          <i>{loss.scene}</i>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {departedCrew.length > 0 && (
                <div className="fallen-strip departed-strip">
                  <span>已離船</span>
                  <ul>
                    {departedCrew.map((crewId) => {
                      const departure = state.crewLosses[crewId] ?? {
                        causeId: "dismissedForBerth" as const,
                        scene: "未記名港灣",
                      };
                      return (
                        <li key={crewId}>
                          <strong>{CREW_CATALOG[crewId].name}</strong>
                          <small>{CREW_LOSS_CATALOG[departure.causeId].label}</small>
                          <i>{departure.scene}</i>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>

            <section className="manifest-section cargo-hold" aria-labelledby="cargo-title">
              <div className="manifest-section__title">
                <div>
                  <span>CARGO HOLD</span>
                  <h3 id="cargo-title">貨艙區</h3>
                </div>
                <strong>{cargoSlots} / {CARGO_CAPACITY}</strong>
              </div>
              <div className="cargo-grid">
                {cargoEntries.map((itemId) => {
                  const item = CARGO_CATALOG[itemId];
                  const amount = state.cargo[itemId] ?? 0;
                  return (
                    <article className="cargo-slot" key={itemId} title={item.description}>
                      <span>{item.sigil}</span>
                      <div>
                        <strong>{item.name}</strong>
                        <small>{item.kind}</small>
                      </div>
                      {amount > 1 && <i>×{amount}</i>}
                    </article>
                  );
                })}
                {Array.from({ length: CARGO_CAPACITY - cargoSlots }, (_, index) => (
                  <article className="cargo-slot cargo-slot--empty" key={"empty-" + index} aria-label="空貨位">
                    <span>＋</span>
                    <small>空貨位</small>
                  </article>
                ))}
              </div>
            </section>

            <div className="wake-log" aria-label="最近的選擇">
              <span>航跡</span>
              {state.history.length === 0 && <p>第一道槳痕尚未落下。</p>}
              {state.history.slice(-3).map((entry, index) => (
                <p key={entry.scene + index}>
                  <b>{entry.scene}</b>
                  {entry.choice}
                </p>
              ))}
            </div>
          </aside>
          <button
            className={"manifest-scrim" + (manifestOpen ? " is-open" : "")}
            type="button"
            aria-label="關閉船況"
            onClick={() => setManifestOpen(false)}
          />

          <article
            className={[
              "story-card",
              scene.ending && !state.pendingConsequence && !state.pendingRecruitment
                ? "story-card--ending"
                : "",
              state.pendingConsequence ? "story-card--reveal" : "",
              state.pendingRecruitment ? "story-card--transfer" : "",
              sceneTrigger ? "story-card--crew-triggered" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={sceneAccentStyle}
          >
            {sceneTrigger && (
              <div className="crew-trigger-banner" aria-label={sceneTrigger.name + "相關人物事件"}>
                <span className="crew-trigger-banner__sigil" aria-hidden="true">
                  {sceneTrigger.sigil}
                </span>
                <span className="crew-trigger-banner__copy">
                  <small className="crew-trigger-banner__label">CREW INCIDENT · 人物事件</small>
                  <strong className="crew-trigger-banner__name">
                    {sceneTrigger.name}的能力或處境觸發了這一幕
                  </strong>
                </span>
                <span className="crew-trigger-banner__warning">專色外框標示人物相關風險與抉擇</span>
              </div>
            )}

            <figure ref={artRef} className={"event-art" + (staging ? " is-staging" : "")}>
              <img
                ref={artImageRef}
                key={state.sceneId}
                src={eventArt.src}
                srcSet={eventArt.srcSet}
                sizes={EVENT_ART_SIZES}
                width={1600}
                height={900}
                decoding="async"
                alt=""
                style={{ objectPosition: scene.art.focal }}
              />
              {staging && cutscene ? (
                <Suspense fallback={null}>
                  <Theatre
                    cutscene={cutscene}
                    imageRef={artImageRef}
                    playKey={`${cutscene.key}:${replay}`}
                    animate={!reducedMotion}
                    onCue={cutsceneCue}
                  />
                </Suspense>
              ) : null}
              <figcaption>
                <span className="event-art__sigil" aria-hidden="true">
                  {scene.art.sigil}
                </span>
                <p>{scene.art.caption}</p>
              </figcaption>
              <div className="theatre-tools">
                {staging ? (
                  <button
                    type="button"
                    className="theatre-tools__button"
                    onClick={() => setReplay((value) => value + 1)}
                    aria-label="重播演出"
                  >
                    ↻ 重播
                  </button>
                ) : null}
                <button
                  type="button"
                  className="theatre-tools__button"
                  aria-pressed={theatreOn}
                  onClick={toggleTheatre}
                >
                  演出：{theatreOn ? "開" : "關"}
                </button>
              </div>
            </figure>

            {state.pendingConsequence ? (
              <section className="consequence-reveal" aria-live="polite" aria-labelledby="consequence-title">
                <p className="consequence-reveal__kicker">CHOICE REVEALED · 即時後果</p>
                <p className="consequence-reveal__choice">你選擇了：{state.pendingConsequence.choiceLabel}</p>
                <h1 id="consequence-title" ref={headingRef} tabIndex={-1}>漣漪已經抵達船身</h1>

                <div className="consequence-reveal__result">
                  <span>此刻發生</span>
                  <p>{state.pendingConsequence.result}</p>
                </div>

                {Object.entries(state.pendingConsequence.statChanges).some(([, change]) => change !== 0) && (
                  <div className="consequence-reveal__stats" aria-label="能力變化">
                    {(Object.keys(STAT_META) as StatKey[]).map((stat) => {
                      const change = state.pendingConsequence?.statChanges[stat] ?? 0;
                      if (change === 0) return null;
                      return (
                        <span data-direction={change > 0 ? "up" : "down"} key={stat}>
                          <small>{STAT_META[stat].label}</small>
                          <strong>{change > 0 ? "+" : ""}{change}</strong>
                        </span>
                      );
                    })}
                  </div>
                )}

                {state.pendingConsequence.statBacklashes.length > 0 && (
                  <div className="stat-backlashes" aria-label="極值反噬">
                    {state.pendingConsequence.statBacklashes.map((backlash) => {
                      const copy = STAT_BACKLASH_COPY[backlash.stat][backlash.extreme];
                      return (
                        <article className="stat-backlash" data-stat={backlash.stat} key={backlash.flag + backlash.extreme}>
                          <span className="stat-backlash__sigil" aria-hidden="true">
                            {STAT_META[backlash.stat].short}
                          </span>
                          <div>
                            <small>EXTREME BACKLASH · 極值反噬</small>
                            <strong>{copy.title}</strong>
                            <p>{copy.text}</p>
                          </div>
                          <span className="stat-backlash__math">
                            <i>{backlash.reachedValue} → {backlash.resetValue}</i>
                            <em>
                              {STAT_META[backlash.penaltyStat].label}
                              {backlash.penaltyAmount > 0 ? "+" : ""}
                              {backlash.penaltyAmount}
                            </em>
                          </span>
                        </article>
                      );
                    })}
                  </div>
                )}

                {state.pendingConsequence.fleetEvents.length > 0 && (
                  <div className="fleet-events fleet-events--reveal" aria-label="船隊即時變化">
                    {state.pendingConsequence.fleetEvents.map((event, index) => (
                      <em data-event={event.type} key={event.type + event.text + index}>
                        {event.text}
                      </em>
                    ))}
                  </div>
                )}

                <div className="consequence-reveal__next">
                  <span>{state.pendingRecruitment ? "下一步" : "下一幕"}</span>
                  <strong>
                    {state.pendingRecruitment
                      ? "安排有限船位"
                      : SCENES[state.pendingConsequence.nextSceneId].title}
                  </strong>
                </div>
                <button className="primary-cta consequence-reveal__continue" type="button" onClick={continueVoyage}>
                  {state.pendingRecruitment
                    ? "安排船位"
                    : SCENES[state.pendingConsequence.nextSceneId].ending
                      ? "查看你的結局"
                      : "承擔後果，繼續"}
                  <span aria-hidden="true">→</span>
                </button>
              </section>
            ) : state.pendingRecruitment ? (
              <section
                className="crew-transfer"
                aria-live="polite"
                aria-labelledby="crew-transfer-title"
                style={
                  {
                    "--candidate-accent":
                      CREW_CATALOG[state.pendingRecruitment.crewId].accent,
                  } as CSSProperties
                }
              >
                <p className="crew-transfer__kicker">CREW TRANSFER · 船位整編</p>
                <h1 id="crew-transfer-title" ref={headingRef} tabIndex={-1}>
                  {state.pendingRecruitment.phase === "selection"
                    ? "一艘船，不能留下所有人"
                    : "新的名冊已經落墨"}
                </h1>

                <article className="crew-transfer__candidate">
                  <span aria-hidden="true">
                    {CREW_CATALOG[state.pendingRecruitment.crewId].sigil}
                  </span>
                  <div>
                    <small>等待登船</small>
                    <strong>{CREW_CATALOG[state.pendingRecruitment.crewId].name}</strong>
                    <p>{CREW_CATALOG[state.pendingRecruitment.crewId].trait}</p>
                  </div>
                  <i>{CREW_BERTH_COSTS[state.pendingRecruitment.crewId]} 席</i>
                </article>

                <div className="crew-transfer__capacity">
                  <div>
                    <span>船員席位</span>
                    <strong>{crewBerths} / {CREW_CAPACITY}</strong>
                  </div>
                  <span className="crew-transfer__track" aria-hidden="true">
                    <i style={{ width: Math.min(100, (crewBerths / CREW_CAPACITY) * 100) + "%" }} />
                  </span>
                </div>

                {state.pendingRecruitment.phase === "selection" ? (
                  <>
                    <div className="crew-transfer__instruction">
                      <p>
                        還需釋出 <strong>{state.pendingRecruitment.requiredBerths}</strong> 個船位。
                        選擇要遣下船的舊船員；深厚情愫可能使其他人跟著離開。
                      </p>
                      <span>
                        已選擇釋出 {dismissalPreview?.freedBerths ?? 0} 席
                      </span>
                    </div>

                    <div className="dismissal-grid" role="group" aria-label="選擇離船船員">
                      {crewAboard.map((crewId) => {
                        const crew = CREW_CATALOG[crewId];
                        const selected = selectedDismissals.includes(crewId);
                        const following = Boolean(
                          dismissalPreview?.followers.some(
                            (follower) => follower.crewId === crewId,
                          ),
                        );
                        const oneCrewPreview = previewCrewDismissal(state, [crewId]);
                        const linkedNames = oneCrewPreview.followers.map(
                          (follower) => CREW_CATALOG[follower.crewId].name,
                        );
                        return (
                          <button
                            className={
                              "dismissal-card" +
                              (selected ? " is-selected" : "") +
                              (following ? " is-following" : "")
                            }
                            style={{ "--crew-accent": crew.accent } as CSSProperties}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleCrewDismissal(crewId)}
                            key={crewId}
                          >
                            <span className="dismissal-card__sigil" aria-hidden="true">{crew.sigil}</span>
                            <span className="dismissal-card__copy">
                              <strong>{crew.name}</strong>
                              <small>{crew.role} · 釋出 {CREW_BERTH_COSTS[crewId]} 席</small>
                              {linkedNames.length > 0 && (
                                <em>情感連鎖：{linkedNames.join("、")}可能同行</em>
                              )}
                            </span>
                            <i aria-hidden="true">
                              {selected ? "已選" : following ? "將同行" : "選擇"}
                            </i>
                          </button>
                        );
                      })}
                    </div>

                    {dismissalPreview && dismissalPreview.followers.length > 0 && (
                      <div className="crew-transfer__chain" role="status">
                        <span>連鎖離船</span>
                        <p>
                          {dismissalPreview.followers.map((follower) =>
                            follower.relationshipLabel + "使" +
                            CREW_CATALOG[follower.crewId].name + "跟著" +
                            CREW_CATALOG[follower.followsCrewId].name + "離開",
                          ).join("；")}
                        </p>
                      </div>
                    )}

                    <button
                      className="primary-cta crew-transfer__confirm"
                      type="button"
                      disabled={
                        !dismissalPreview ||
                        dismissalPreview.freedBerths < state.pendingRecruitment.requiredBerths
                      }
                      onClick={confirmCrewTransfer}
                    >
                      確認換員
                      <span aria-hidden="true">→</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="crew-transfer__resolved">
                      <span>名冊變動</span>
                      <p>
                        {CREW_CATALOG[state.pendingRecruitment.crewId].name}已登船。
                        {state.pendingRecruitment.chainCrewIds.length > 0
                          ? " 你的遣離決定引發了同伴跟隨離船。"
                          : " 舊船員已在最近的安全港下船。"}
                      </p>
                    </div>
                    <div className="fleet-events fleet-events--reveal" aria-label="換員結果">
                      {state.pendingRecruitment.events.map((event, index) => (
                        <em data-event={event.type} key={event.type + event.text + index}>
                          {event.text}
                        </em>
                      ))}
                    </div>
                    <div className="consequence-reveal__next">
                      <span>下一幕</span>
                      <strong>{SCENES[state.pendingRecruitment.nextSceneId].title}</strong>
                    </div>
                    <button
                      className="primary-cta crew-transfer__confirm"
                      type="button"
                      onClick={continueAfterCrewTransfer}
                    >
                      帶著新名冊繼續
                      <span aria-hidden="true">→</span>
                    </button>
                  </>
                )}
              </section>
            ) : (
              <>
                <div className="story-card__heading">
                  <p className="eyebrow">{scene.location}</p>
                  {scene.ending && <span className="ending-number">{scene.ending.number}</span>}
                  <h1 ref={headingRef} tabIndex={-1}>{scene.title}</h1>
                </div>

                <div className="story-card__body">
                  {body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>

                {sceneTrial && !scene.ending ? (
                  <aside
                    className={"trial-card" + (sceneTrialDone ? " is-done" : "")}
                    aria-labelledby="trial-card-title"
                  >
                    <span className="trial-card__sigil" aria-hidden="true">
                      {sceneTrial.kind === "battle" ? "戰" : "試"}
                    </span>
                    <div className="trial-card__text">
                      <p className="trial-card__kicker">
                        {sceneTrial.kind === "battle" ? "可選戰役" : "可選試煉"}
                        {sceneTrialDone ? ` ・ 已完成 ${"★".repeat(codex.trials[sceneTrial.id] ?? 0)}` : ""}
                      </p>
                      <h2 className="trial-card__title" id="trial-card-title">
                        {sceneTrial.title}
                      </h2>
                      <p className="trial-card__teaser">
                        {sceneTrialDone ? "已收下這場試煉的獎勵，可以再玩一次練手。" : sceneTrial.teaser}
                      </p>
                    </div>
                    <button
                      className="trial-card__button"
                      type="button"
                      onClick={() =>
                        setActiveTrial({ id: sceneTrial.id, mode: sceneTrialDone ? "practice" : "reward" })
                      }
                    >
                      {sceneTrialDone ? "再玩一次" : sceneTrial.kind === "battle" ? "開戰" : "挑戰"}
                    </button>
                  </aside>
                ) : null}

                {scene.ending ? (
              <div className="ending-actions">
                <p className="ending-epithet">{scene.ending.epithet}</p>
                <section className="memorial-stele" aria-labelledby="memorial-title">
                  <header className="memorial-stele__header">
                    <div>
                      <p className="memorial-stele__kicker">THE NAMES WE CARRY</p>
                      <h2 className="memorial-stele__title" id="memorial-title">弔念者石碑</h2>
                    </div>
                    <strong className="memorial-stele__count">{fallenCrew.length} 名未歸者</strong>
                  </header>
                  {fallenCrew.length > 0 ? (
                    <ul className="memorial-stele__list">
                      {fallenCrew.map((crewId) => {
                        const crew = CREW_CATALOG[crewId];
                        const loss = state.crewLosses[crewId] ?? {
                          causeId: "legacyUnknown" as const,
                          scene: "舊航程",
                        };
                        return (
                          <li className="memorial-stele__entry" key={crewId}>
                            <span className="memorial-stele__name">
                              {crew.sigil} · {crew.name}
                            </span>
                            <div>
                              <p className="memorial-stele__cause">
                                {CREW_LOSS_CATALOG[loss.causeId].label}
                              </p>
                              <i className="memorial-stele__scene">記於：{loss.scene}</i>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="memorial-stele__empty">
                      碑面沒有新刻下的名字。你把所有同行者帶過了這條歸途。
                    </p>
                  )}
                </section>
                {romanceEpilogues.length > 0 && (
                  <section className="romance-epilogues" aria-labelledby="romance-title">
                    <header>
                      <div>
                        <span>AFTER THE LAST WATCH</span>
                        <h2 id="romance-title">甲板之後</h2>
                      </div>
                      <strong>{romanceEpilogues.length} 段情愫</strong>
                    </header>
                    <div className="romance-grid">
                      {romanceEpilogues.map((romance) => (
                        <article key={romance.id}>
                          <span aria-hidden="true">{romance.sigils}</span>
                          <div>
                            <small>{romance.title}</small>
                            <h3>{romance.names}</h3>
                            <p>{romance.text}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
                <section className="survivor-epilogues" aria-labelledby="survivor-title">
                  <header>
                    <div>
                      <span>AFTER THE ODYSSEY</span>
                      <h2 id="survivor-title">倖存者尾聲</h2>
                    </div>
                    <strong>{survivorEpilogues.length} 人</strong>
                  </header>
                  {survivorEpilogues.length > 0 ? (
                    <div className="survivor-grid">
                      {survivorEpilogues.map((epilogue) => (
                        <article key={epilogue.crewId}>
                          <span>{epilogue.sigil}</span>
                          <div>
                            <h3>{epilogue.name}</h3>
                            <small>{epilogue.role}</small>
                            <p>{epilogue.text}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="survivor-empty">
                      船員區沒有倖存者。只有航海日誌裡的死因，證明他們曾與你同行。
                    </p>
                  )}
                </section>
                <div className="ending-buttons">
                  <button className="primary-cta primary-cta--small" type="button" onClick={restartVoyage}>
                    再走一次歸途 <span aria-hidden="true">↻</span>
                  </button>
                  <button className="secondary-cta" type="button" onClick={shareEnding}>
                    {shareStatus}
                  </button>
                </div>
              </div>
                ) : (
                  <div className="choices" role="group" aria-labelledby="choices-prompt">
                <p className="choices__prompt" id="choices-prompt">你要怎麼做？</p>
                {visibleChoices.map((choice, index) => {
                  if (choice.kind === "conflict") {
                    const conflictStyle = {
                      "--left-accent": CREW_CATALOG[choice.left.triggeredBy].accent,
                      "--right-accent": CREW_CATALOG[choice.right.triggeredBy].accent,
                    } as CSSProperties;
                    return (
                      <fieldset
                        className="conflict-choice"
                        style={conflictStyle}
                        key={choice.id}
                      >
                        <legend>
                          <em>CREW DIVIDED · 船員分歧</em>
                          <strong>{choice.prompt}</strong>
                          <small>{choice.detail}</small>
                        </legend>
                        <div className="conflict-choice__sides">
                          {([choice.left, choice.right] as const).map((side, sideIndex) => {
                            const source = CREW_CATALOG[side.triggeredBy];
                            const locked = Boolean(side.requires && !side.requires(state));
                            return (
                              <button
                                className="conflict-choice__side"
                                data-side={sideIndex === 0 ? "left" : "right"}
                                style={{ "--side-accent": source.accent } as CSSProperties}
                                type="button"
                                disabled={locked}
                                onClick={() => choose(side)}
                                key={source.name}
                              >
                                <span className="conflict-choice__source">
                                  <i aria-hidden="true">{source.sigil}</i>
                                  <small>支持</small>
                                  <strong>{source.name}</strong>
                                </span>
                                <span className="conflict-choice__copy">
                                  <strong>{side.label.replace(/^支持[^｜]+｜/, "")}</strong>
                                  <small>{locked ? side.requirement : side.detail}</small>
                                  {!locked && renderChoiceDelta(side)}
                                </span>
                                <span className="conflict-choice__mark" aria-hidden="true">
                                  {(index + 1).toString().padStart(2, "0")}{sideIndex === 0 ? "L" : "R"}
                                </span>
                              </button>
                            );
                          })}
                          <span className="conflict-choice__versus" aria-hidden="true">VS</span>
                        </div>
                      </fieldset>
                    );
                  }
                  if (choice.kind === "dispatch") {
                    const dispatchOptions = choice.options.filter(
                      (option) => !option.visible || option.visible(state),
                    );
                    return (
                      <fieldset className="dispatch-choice" key={choice.id}>
                        <legend>
                          <em>CREW DISPATCH · 船員派遣</em>
                          <strong>{choice.prompt}</strong>
                          <small>{choice.detail}</small>
                        </legend>
                        <div className="dispatch-choice__grid">
                          {dispatchOptions.map((option, optionIndex) => {
                            const source = CREW_CATALOG[option.triggeredBy];
                            const locked = Boolean(
                              option.requires && !option.requires(state),
                            );
                            return (
                              <button
                                className="dispatch-choice__option"
                                style={{ "--crew-accent": source.accent } as CSSProperties}
                                type="button"
                                disabled={locked}
                                onClick={() => choose(option)}
                                key={option.triggeredBy + option.label}
                              >
                                <span className="dispatch-choice__source">
                                  <i aria-hidden="true">{source.sigil}</i>
                                  <span>
                                    <small>派遣</small>
                                    <strong>{source.name}</strong>
                                  </span>
                                </span>
                                <span className="dispatch-choice__copy">
                                  <strong>{option.label.replace(/^派遣[^｜]+｜/, "")}</strong>
                                  <small>{locked ? option.requirement : option.detail}</small>
                                  {!locked && renderChoiceDelta(option)}
                                </span>
                                <span className="dispatch-choice__mark" aria-hidden="true">
                                  {(optionIndex + 1).toString().padStart(2, "0")}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    );
                  }
                  const locked = Boolean(choice.requires && !choice.requires(state));
                  const choiceTrigger = choice.triggeredBy
                    ? CREW_CATALOG[choice.triggeredBy]
                    : null;
                  const choiceAccentStyle = choiceTrigger
                    ? ({ "--crew-accent": choiceTrigger.accent } as CSSProperties)
                    : undefined;
                  return (
                    <button
                      className={"choice" + (choiceTrigger ? " choice--crew-triggered" : "")}
                      style={choiceAccentStyle}
                      type="button"
                      disabled={locked}
                      onClick={() => choose(choice)}
                      key={choice.label}
                    >
                      <span className="choice__number">{(index + 1).toString().padStart(2, "0")}</span>
                      <span className="choice__copy">
                        {choiceTrigger && (
                          <em className="choice__crew-source">
                            {choiceTrigger.sigil} · {choiceTrigger.name}相關
                          </em>
                        )}
                        {choice.tag && <em className="choice__tag">{choice.tag}</em>}
                        <strong>{choice.label}</strong>
                        <small>{locked ? choice.requirement : choice.detail}</small>
                        {!locked && renderChoiceDelta(choice)}
                      </span>
                      <span className="choice__arrow" aria-hidden="true">{locked ? "鎖" : "→"}</span>
                    </button>
                  );
                })}
                  </div>
                )}
              </>
            )}
          </article>

          <p className="voyage__credit">取材自荷馬史詩《奧德賽》· 非官方電影改編</p>
        </section>
      )}
      {activeTrial ? (
        <Suspense fallback={null}>
          <TrialOverlay
            trialId={activeTrial.id}
            mode={activeTrial.mode}
            stats={state.stats}
            bestStars={codex.trials[activeTrial.id] ?? 0}
            onFinish={finishTrial}
            onClose={() => setActiveTrial(null)}
          />
        </Suspense>
      ) : null}

      {codexTab ? (
        <Suspense fallback={null}>
          <CodexDialog
            tab={codexTab}
            codex={codex}
            endings={endingEntries}
            endingArt={endingArt}
            install={install}
            onTab={setCodexTab}
            onClose={() => setCodexTab(null)}
            onPractice={(id) => {
              setCodexTab(null);
              setActiveTrial({ id, mode: "practice" });
            }}
          />
        </Suspense>
      ) : null}
    </main>
  );
}
