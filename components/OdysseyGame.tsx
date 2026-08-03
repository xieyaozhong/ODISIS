"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  activeRelationshipsForCrew,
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
  resolvePendingRecruitment,
  type PendingConsequence,
  type PendingRecruitment,
  type VoyageStats,
} from "./choice-flow";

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
  version: 5;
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

type Choice = StandardChoice | ConflictChoice;

type EventArtFile =
  | "departure.png"
  | "agamemnon.png"
  | "islands.png"
  | "monsters.png"
  | "witch-underworld.png"
  | "sirens-storm.png"
  | "homecoming.png"
  | "endings.png"
  | "crew-rivalry.png"
  | "giant-hunger.png"
  | "proteus-egypt.png"
  | "pylos-oar.png";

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

const STORAGE_KEY = "odisis-voyage-v5";
const V4_STORAGE_KEY = "odisis-voyage-v4";
const V3_STORAGE_KEY = "odisis-voyage-v3";
const V2_STORAGE_KEY = "odisis-voyage-v2";
const V1_STORAGE_KEY = "odisis-voyage-v1";

function createInitialState(): GameState {
  return {
    version: 5,
    started: false,
    sceneId: "s01",
    stats: { wit: 3, hearts: 3, wrath: 1 },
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

const SCENES: Record<string, Scene> = {
  s01: {
    art: {
      file: "departure.png",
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
    ],
  },
  ag01: {
    art: {
      file: "agamemnon.png",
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
        requires: (state) => hasCrew(state, "eurybates") || state.stats.wit >= 4,
        requirement: "需要歐律巴忒斯在船上，或智謀 4",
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
    ],
  },
  ag02: {
    art: {
      file: "agamemnon.png",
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
      file: "agamemnon.png",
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
        requires: (state) => hasCrew(state, "perimedes") || state.stats.wit >= 4,
        requirement: "需要佩里梅德斯在船上，或智謀 4",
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
      file: "agamemnon.png",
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
        requires: (state) => hasItem(state, "atreusSeal") && state.stats.wit >= 4,
        requirement: "需要阿特柔斯獅印與智謀 4",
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
          state.stats.hearts >= 4 &&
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
      file: "agamemnon.png",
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
      "獅旗升到最高處。阿格門農送來一甕黑酒，說下一次飲用應該是在彼此仍活著的宮中。",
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
          effects: [{ type: "item", itemId: "blackWine", amount: 1 }],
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
          effects: [{ type: "item", itemId: "blackWine", amount: 1 }],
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
          ],
          result: "受創王船重新升帆，你的斷纜卻帶走一名救援者。阿格門農送來獅印，兩支船隊從此分航。",
        }),
      },
    ],
  },
  ci01: {
    art: {
      file: "crew-rivalry.png",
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
      file: "islands.png",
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
      file: "monsters.png",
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
      file: "monsters.png",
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
        requires: (state) => state.stats.wit >= 4 && state.stats.hearts >= 5,
        requirement: "需要智謀 4、人心 5",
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
          state.stats.hearts >= 4 &&
          state.stats.wrath <= 2 &&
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
      file: "giant-hunger.png",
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
        requires: (state) => (state.cargo.rations ?? 0) >= 1 && state.stats.wit >= 4,
        requirement: "需要 1 份最後軍糧與智謀 4",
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
      file: "monsters.png",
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
      file: "islands.png",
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
          state.stats.hearts >= 4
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
      file: "proteus-egypt.png",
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
      file: "proteus-egypt.png",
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
      file: "proteus-egypt.png",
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
      file: "proteus-egypt.png",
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
      file: "proteus-egypt.png",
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
          state.stats.hearts >= 4 &&
          state.stats.wrath <= 3 &&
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
      file: "proteus-egypt.png",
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
      file: "islands.png",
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
      file: "islands.png",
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
      file: "witch-underworld.png",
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
        requires: (state) => state.stats.wit >= 4,
        requirement: "需要智謀 4",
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
      file: "witch-underworld.png",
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
        outcome: {
          next: "s11",
          delta: { hearts: 1 },
          effects: [
            { type: "kill", crewIds: ["elpenor"], causeId: "elpenorFall" },
          ],
          result: "沒有號角，沒有宴會。你們在月落前把船推回黑海。",
        },
      },
      {
        label: "再留三日，學會死亡之海的路",
        detail: "用一點信任，換下一段航程的地圖。",
        outcome: {
          next: "s11",
          delta: { wit: 1, hearts: -1 },
          effects: [
            { type: "kill", crewIds: ["elpenor"], causeId: "elpenorFall" },
            { type: "item", itemId: "underworldChart", amount: 1 },
          ],
          result: "喀耳刻在灰上畫出冥府入口。第四日，你沒有再找留下的理由。",
        },
      },
      {
        label: "邀瑟西以女巫航士的身分同行",
        detail: "把和平誓約從島上帶到船上，讓曾經的敵人成為歸途的一部分。",
        tag: "特殊招募",
        triggeredBy: "circe",
        visible: (state) =>
          Boolean(state.flags.circePact) &&
          hasItem(state, "molyRoot") &&
          state.stats.hearts >= 4 &&
          state.stats.wrath <= 3 &&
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
      file: "crew-rivalry.png",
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
      file: "witch-underworld.png",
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
      file: "sirens-storm.png",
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
          state.stats.hearts >= 3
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
        requires: (state) => state.stats.wit >= 5,
        requirement: "需要智謀 5",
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
          state.stats.wit >= 5 &&
          state.stats.hearts >= 4 &&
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
      file: "crew-rivalry.png",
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
      file: "sirens-storm.png",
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
          state.stats.wit >= 5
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
        requires: (state) => hasItem(state, "sirenScore") && state.stats.wit >= 5,
        requirement: "需要潮圖與智謀 5",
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
      file: "sirens-storm.png",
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
          state.stats.hearts >= 4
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
        requires: (state) => state.stats.wit >= 5,
        requirement: "需要智謀 5",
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
      file: "sirens-storm.png",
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
          state.stats.hearts >= 5 && state.stats.wrath <= 4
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
          state.stats.wrath >= 5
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
      file: "islands.png",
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
      file: "homecoming.png",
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
          state.stats.hearts >= 5 &&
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
    ],
  },
  py01: {
    art: {
      file: "pylos-oar.png",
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
      file: "pylos-oar.png",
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
      file: "pylos-oar.png",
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
    ],
  },
  py04: {
    art: {
      file: "pylos-oar.png",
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
      file: "pylos-oar.png",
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
      file: "homecoming.png",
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
      file: "homecoming.png",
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
        requires: (state) => state.stats.wit >= 4,
        requirement: "需要智謀 4",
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
      file: "homecoming.png",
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
      file: "homecoming.png",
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
        requires: (state) => state.stats.wit >= 5,
        requirement: "需要智謀 5",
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
      file: "homecoming.png",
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
      file: "homecoming.png",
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
            state.stats.wit >= 5 &&
            state.stats.hearts >= 5 &&
            state.stats.wrath <= 3
          ) {
            return {
              next: "e5",
              delta: { hearts: 1, wrath: -1 },
              result: "倖存者走上前作證。你放下弓，伊薩卡第一次不是靠一個人的命令運轉。",
            };
          }
          if (state.stats.wit >= 4 && state.stats.wrath <= 4) {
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
          state.stats.hearts >= 4 && state.stats.wrath <= 4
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
  e1: {
    art: {
      file: "endings.png",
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
    ending: { number: "I / V", epithet: "你回到了家，也保住了回家後的自己。" },
  },
  e2: {
    art: {
      file: "endings.png",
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
    ending: { number: "II / V", epithet: "戰士勝利了，丈夫沒有。" },
  },
  e3: {
    art: {
      file: "endings.png",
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
    ending: { number: "III / V", epithet: "你戰勝了死亡，也失去了歸途。" },
  },
  e4: {
    art: {
      file: "endings.png",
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
    ending: { number: "IV / V", epithet: "有些挑戰，海會親自回答。" },
  },
  e5: {
    art: {
      file: "endings.png",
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
    ending: { number: "V / V", epithet: "最難得的英雄，是讓眾人一起抵達的人。" },
  },
};

const STAT_META: Record<
  StatKey,
  { label: string; short: string; hint: string }
> = {
  wit: { label: "智謀", short: "智", hint: "解鎖計策與低傷亡路線" },
  hearts: { label: "人心", short: "心", hint: "同伴與家人是否願意追隨" },
  wrath: { label: "神怒", short: "怒", hint: "越高，海上的代價越沉重" },
};

const RELATIONSHIP_AFTERMATH: Record<
  string,
  readonly { flag: string; status: string }[]
> = {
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
          statChanges: {
            wit: Math.max(-6, Math.min(6, pendingStats.wit)),
            hearts: Math.max(-6, Math.min(6, pendingStats.hearts)),
            wrath: Math.max(-6, Math.min(6, pendingStats.wrath)),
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
    version: 5,
    started: value.started === true,
    sceneId,
    stats: clampStats({
      wit: typeof statsSource.wit === "number" ? statsSource.wit : initial.stats.wit,
      hearts:
        typeof statsSource.hearts === "number"
          ? statsSource.hearts
          : initial.stats.hearts,
      wrath:
        typeof statsSource.wrath === "number"
          ? statsSource.wrath
          : initial.stats.wrath,
    }),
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

function clampStats(stats: Stats): Stats {
  return {
    wit: Math.max(0, Math.min(6, stats.wit)),
    hearts: Math.max(0, Math.min(6, stats.hearts)),
    wrath: Math.max(0, Math.min(6, stats.wrath)),
  };
}

function resolveOutcome(choice: StandardChoice, state: GameState): Outcome {
  return typeof choice.outcome === "function"
    ? choice.outcome(state)
    : choice.outcome;
}

export function OdysseyGame({ assetBase = "" }: { assetBase?: string }) {
  const [state, setState] = useState<GameState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [shareStatus, setShareStatus] = useState("分享結局");
  const [manifestOpen, setManifestOpen] = useState(false);
  const [selectedDismissals, setSelectedDismissals] = useState<CrewId[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const loadSavedVoyage = window.setTimeout(() => {
      let restored: GameState | null = null;
      for (const key of [
        STORAGE_KEY,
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
          window.localStorage.removeItem(V4_STORAGE_KEY);
          window.localStorage.removeItem(V3_STORAGE_KEY);
          window.localStorage.removeItem(V2_STORAGE_KEY);
          window.localStorage.removeItem(V1_STORAGE_KEY);
        } catch {
          // Keep the older save when the browser cannot persist the upgrade.
        }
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
  }, [hydrated, state]);

  useEffect(() => {
    if (state.started) headingRef.current?.focus();
  }, [
    state.pendingConsequence,
    state.pendingRecruitment,
    state.sceneId,
    state.started,
  ]);

  const scene = SCENES[state.sceneId];
  const body =
    typeof scene.body === "function" ? scene.body(state) : scene.body;
  const eligibleChoices = scene.choices.filter(
    (choice) => !choice.visible || choice.visible(state),
  );
  const activeConflicts = eligibleChoices.filter(
    (choice): choice is ConflictChoice => choice.kind === "conflict",
  );
  const visibleChoices = activeConflicts.length > 0
    ? activeConflicts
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
  const endingId = scene.ending ? (state.sceneId as EndingId) : null;
  const survivorEpilogues = endingId
    ? buildSurvivorEpilogues(state, endingId)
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
  const heroSrc = assetBase + "/images/odyssey-hero.png";

  function beginVoyage() {
    setState({ ...createInitialState(), started: true });
  }

  function restartVoyage() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(V4_STORAGE_KEY);
    window.localStorage.removeItem(V3_STORAGE_KEY);
    window.localStorage.removeItem(V2_STORAGE_KEY);
    window.localStorage.removeItem(V1_STORAGE_KEY);
    setShareStatus("分享結局");
    setManifestOpen(false);
    setSelectedDismissals([]);
    setState(createInitialState());
  }

  function choose(choice: StandardChoice) {
    const expectedSceneId = state.sceneId;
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
          nextSceneId: outcome.next,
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

  return (
    <main className="odyssey" style={rootStyle}>
      <img className="odyssey__backdrop" src={heroSrc} alt="" />
      <div className="odyssey__veil" aria-hidden="true" />
      <div className="odyssey__grain" aria-hidden="true" />

      {!state.started ? (
        <section className="landing" aria-labelledby="landing-title">
          <header className="brand-row">
            <a className="wordmark" href="#top" aria-label="Odysseus 首頁">
              <span className="wordmark__mark">O</span>
              <span>Odysseus</span>
            </a>
            <span className="edition">一段原創互動史詩</span>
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
                <span>9 格船員席</span>
                <i aria-hidden="true" />
                <span>情感連鎖</span>
                <i aria-hidden="true" />
                <span>雙色分歧</span>
              </div>
            </div>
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
                      <i style={{ width: (value / 6) * 100 + "%" }} />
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

            <figure className="event-art">
              <img
                src={assetBase + "/images/events/" + scene.art.file}
                alt=""
                style={{ objectPosition: scene.art.focal }}
              />
              <figcaption>
                <span className="event-art__sigil" aria-hidden="true">
                  {scene.art.sigil}
                </span>
                <p>{scene.art.caption}</p>
              </figcaption>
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
    </main>
  );
}
