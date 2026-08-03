"use client";

/* eslint-disable @next/next/no-img-element -- GitHub Pages needs a base-path-prefixed static asset. */

import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  aboardCrew,
  applyFleetEffects,
  buildSurvivorEpilogues,
  CARGO_CAPACITY,
  CARGO_CATALOG,
  CREW_CATALOG,
  CREW_LOSS_CATALOG,
  createInitialCargo,
  createInitialCrew,
  createInitialCrewLosses,
  hasCrew,
  hasItem,
  MORTAL_CREW_IDS,
  normalizeFleetState,
  occupiedCargoSlots,
  type CargoHold,
  type CrewId,
  type CrewLossLedger,
  type CrewRoster,
  type EndingId,
  type FleetEffect,
  type FleetEvent,
  type ItemId,
} from "./fleet-engine";

type StatKey = "wit" | "hearts" | "wrath";

type Stats = Record<StatKey, number>;

type Outcome = {
  next: string;
  delta?: Partial<Stats>;
  flags?: string[];
  effects?: FleetEffect[];
  result: string;
};

type GameState = {
  version: 3;
  started: boolean;
  sceneId: string;
  stats: Stats;
  flags: Record<string, boolean>;
  crew: CrewRoster;
  cargo: CargoHold;
  crewLosses: CrewLossLedger;
  history: Array<{ scene: string; choice: string }>;
  lastResult: string;
  lastFleetEvents: FleetEvent[];
  choicesMade: number;
};

type Choice = {
  label: string;
  detail: string;
  outcome: Outcome | ((state: GameState) => Outcome);
  requires?: (state: GameState) => boolean;
  requirement?: string;
  visible?: (state: GameState) => boolean;
  tag?: string;
};

type EventArtFile =
  | "departure.png"
  | "agamemnon.png"
  | "islands.png"
  | "monsters.png"
  | "witch-underworld.png"
  | "sirens-storm.png"
  | "homecoming.png"
  | "endings.png";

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
  ending?: {
    number: string;
    epithet: string;
  };
};

const STORAGE_KEY = "odisis-voyage-v3";
const V2_STORAGE_KEY = "odisis-voyage-v2";
const V1_STORAGE_KEY = "odisis-voyage-v1";

function createInitialState(): GameState {
  return {
    version: 3,
    started: false,
    sceneId: "s01",
    stats: { wit: 3, hearts: 3, wrath: 1 },
    flags: {},
    crew: createInitialCrew(),
    cargo: createInitialCargo(),
    crewLosses: createInitialCrewLosses(),
    history: [],
    lastResult: "",
    lastFleetEvents: [],
    choicesMade: 0,
  };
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
          !hasCrew(state, "cassandra"),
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
        outcome: {
          next: "s03",
          delta: { wit: 1 },
          flags: ["partedInHonor"],
          effects: [{ type: "item", itemId: "blackWine", amount: 1 }],
          result: "王印讓護航船沒有追問你的突然轉向。破曉前，東方只剩一點獅旗。",
        },
      },
      {
        label: "聽從紅線的預兆，夜裡安靜離開",
        detail: "不再與一支注定走向獵網的艦隊共享風向。",
        requires: (state) =>
          hasCrew(state, "cassandra") || hasItem(state, "cassandraThread"),
        requirement: "需要卡珊德拉或她留下的紅線",
        outcome: {
          next: "s03",
          delta: { hearts: 1, wrath: -1 },
          flags: ["avoidedAtreusWake"],
          effects: [{ type: "item", itemId: "blackWine", amount: 1 }],
          result: "你沒有吹分航號。黑船像從夢裡退出，卡珊德拉則在天亮前剪斷最後一個結。",
        },
      },
      {
        label: "與阿格門農競帆，直到暴風拆散船隊",
        detail: "讓兩位攻下特洛伊的王，最後仍以速度決定誰先轉身。",
        outcome: {
          next: "s03",
          delta: { wit: 1, wrath: 1 },
          flags: ["stormParting"],
          effects: [
            { type: "casualties", count: 1, causeId: "stormParting" },
            { type: "item", itemId: "blackWine", amount: 1 },
          ],
          result: "兩支艦隊把帆推到極限。暴風替勝負落幕，也從你的甲板帶走一個名字。",
        },
      },
      {
        label: "拖走一艘受創的邁錫尼船，再獨自轉西",
        detail: "先替盟王救回落後者，再承擔偏離歸途的代價。",
        requires: (state) => aboardCrew(state).length >= 3,
        requirement: "需要至少 3 名船員",
        outcome: (state) => ({
          next: "s03",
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
        visible: (state) =>
          Boolean(state.flags.guestMercy) &&
          !state.flags.plunderedCave &&
          state.stats.hearts >= 4 &&
          state.stats.wrath <= 2 &&
          hasItem(state, "blackWine") &&
          hasItem(state, "lotusSalt") &&
          !hasCrew(state, "polyphemus"),
        outcome: {
          next: "s06",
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
    body: [
      "酒一落喉，船員變成豬。女巫問你：是來求同伴，還是來求回家的路？",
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
        visible: (state) =>
          Boolean(state.flags.circePact) &&
          hasItem(state, "molyRoot") &&
          state.stats.hearts >= 4 &&
          state.stats.wrath <= 3 &&
          !hasCrew(state, "circe"),
        outcome: {
          next: "s11",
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
        visible: (state) =>
          hasCrew(state, "circe") &&
          hasItem(state, "underworldChart") &&
          state.stats.wit >= 5 &&
          state.stats.hearts >= 4 &&
          !hasCrew(state, "ligeia"),
        outcome: {
          next: "s13",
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
        visible: (state) => hasCrew(state, "polyphemus"),
        outcome: {
          next: "s14",
          delta: { hearts: 1, wrath: 1 },
          flags: ["cyclopsPassage"],
          result: "波呂斐摩斯以肩膀抵住斷裂的桅座。船越過浪峰時，怪物第一次救下人類。",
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
        label: "把返鄉船舵交給遞來船槳的領航員",
        detail: "讓一位陌生人把你的故事變成共同的航線。",
        tag: "特殊招募",
        visible: (state) =>
          (Boolean(state.flags.fleetHome) || hasItem(state, "namesMast")) &&
          state.stats.hearts >= 5 &&
          !hasCrew(state, "nausithous"),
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

  const eventTypes = new Set([
    "crew-joined",
    "crew-lost",
    "item-in",
    "item-out",
    "cargo-full",
  ]);
  const lastFleetEvents = Array.isArray(value.lastFleetEvents)
    ? value.lastFleetEvents
        .filter(
          (event): event is FleetEvent =>
            isRecord(event) &&
            typeof event.type === "string" &&
            eventTypes.has(event.type) &&
            typeof event.text === "string",
        )
        .slice(-8)
    : [];

  return {
    version: 3,
    started: value.started === true,
    sceneId:
      typeof value.sceneId === "string" && SCENES[value.sceneId]
        ? value.sceneId
        : initial.sceneId,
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
    lastResult: typeof value.lastResult === "string" ? value.lastResult : "",
    lastFleetEvents,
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

function resolveOutcome(choice: Choice, state: GameState): Outcome {
  return typeof choice.outcome === "function"
    ? choice.outcome(state)
    : choice.outcome;
}

export function OdysseyGame({ assetBase = "" }: { assetBase?: string }) {
  const [state, setState] = useState<GameState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [shareStatus, setShareStatus] = useState("分享結局");
  const [manifestOpen, setManifestOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const loadSavedVoyage = window.setTimeout(() => {
      let restored: GameState | null = null;
      for (const key of [STORAGE_KEY, V2_STORAGE_KEY, V1_STORAGE_KEY]) {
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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [hydrated, state]);

  useEffect(() => {
    if (state.started) headingRef.current?.focus();
  }, [state.sceneId, state.started]);

  const scene = SCENES[state.sceneId];
  const body =
    typeof scene.body === "function" ? scene.body(state) : scene.body;
  const visibleChoices = scene.choices.filter(
    (choice) => !choice.visible || choice.visible(state),
  );
  const crewAboard = aboardCrew(state);
  const fallenCrew = (Object.keys(CREW_CATALOG) as CrewId[]).filter(
    (crewId) => state.crew[crewId] === "dead",
  );
  const cargoEntries = (Object.keys(CARGO_CATALOG) as ItemId[]).filter(
    (itemId) => (state.cargo[itemId] ?? 0) > 0,
  );
  const cargoSlots = occupiedCargoSlots(state);
  const endingId = scene.ending ? (state.sceneId as EndingId) : null;
  const survivorEpilogues = endingId
    ? buildSurvivorEpilogues(state, endingId)
    : [];
  const progress = Math.min(100, Math.round((scene.index / 23) * 100));
  const heroSrc = assetBase + "/images/odyssey-hero.png";

  function beginVoyage() {
    setState({ ...createInitialState(), started: true });
  }

  function restartVoyage() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(V2_STORAGE_KEY);
    window.localStorage.removeItem(V1_STORAGE_KEY);
    setShareStatus("分享結局");
    setManifestOpen(false);
    setState(createInitialState());
  }

  function choose(choice: Choice) {
    const expectedSceneId = state.sceneId;
    setManifestOpen(false);
    setState((current) => {
      if (current.sceneId !== expectedSceneId) return current;
      if (choice.requires && !choice.requires(current)) return current;
      if (choice.visible && !choice.visible(current)) return current;

      const currentScene = SCENES[current.sceneId];
      const outcome = resolveOutcome(choice, current);
      const delta = outcome.delta ?? {};
      const nextStats = clampStats({
        wit: current.stats.wit + (delta.wit ?? 0),
        hearts: current.stats.hearts + (delta.hearts ?? 0),
        wrath: current.stats.wrath + (delta.wrath ?? 0),
      });
      const nextFlags = { ...current.flags };
      outcome.flags?.forEach((flag) => {
        nextFlags[flag] = true;
      });
      const fleet = applyFleetEffects(current, outcome.effects, {
        scene: currentScene.title,
      });

      return {
        ...current,
        sceneId: outcome.next,
        stats: nextStats,
        flags: nextFlags,
        crew: fleet.crew,
        cargo: fleet.cargo,
        crewLosses: fleet.crewLosses,
        history: [
          ...current.history,
          { scene: currentScene.title, choice: choice.label },
        ],
        lastResult: outcome.result,
        lastFleetEvents: fleet.events.slice(-8),
        choicesMade: current.choicesMade + 1,
      };
    });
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
                <span>船員會死傷</span>
                <i aria-hidden="true" />
                <span>特殊招募</span>
                <i aria-hidden="true" />
                <span>貨艙物件</span>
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
                船況 {crewAboard.length} · {cargoSlots}/{CARGO_CAPACITY}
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
                <strong>{crewAboard.length + 1} 人</strong>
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
                  return (
                    <article className="crew-card" data-kind={crew.kind} key={crewId} title={crew.trait}>
                      <span className="crew-card__sigil">{crew.sigil}</span>
                      <div>
                        <strong>{crew.name}</strong>
                        <small>{crew.role} · {crew.origin}</small>
                      </div>
                      {crew.kind === "mythic" && <i>神話</i>}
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

          <article className={"story-card" + (scene.ending ? " story-card--ending" : "")}>
            {state.lastResult && (
              <div className="consequence" aria-live="polite">
                <span>你的選擇留下了漣漪</span>
                <p>{state.lastResult}</p>
                {state.lastFleetEvents.length > 0 && (
                  <div className="fleet-events" aria-label="船隊變化">
                    {state.lastFleetEvents.map((event, index) => (
                      <em data-event={event.type} key={event.type + event.text + index}>
                        {event.text}
                      </em>
                    ))}
                  </div>
                )}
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
              <div className="choices" aria-label="選擇下一步">
                <p className="choices__prompt">你要怎麼做？</p>
                {visibleChoices.map((choice, index) => {
                  const locked = Boolean(choice.requires && !choice.requires(state));
                  return (
                    <button
                      className="choice"
                      type="button"
                      disabled={locked}
                      onClick={() => choose(choice)}
                      key={choice.label}
                    >
                      <span className="choice__number">{(index + 1).toString().padStart(2, "0")}</span>
                      <span className="choice__copy">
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
          </article>

          <p className="voyage__credit">取材自荷馬史詩《奧德賽》· 非官方電影改編</p>
        </section>
      )}
    </main>
  );
}
