import {
  aboardCrew,
  CARGO_CATALOG,
  CREW_CATALOG,
  type CargoHold,
  type CrewRoster,
} from "./fleet-engine.ts";

export type ChronicleStatKey = "wit" | "hearts" | "wrath";

export type VoyageChronicleState = {
  stats: Record<ChronicleStatKey, number>;
  flags: Record<string, boolean>;
  crew: CrewRoster;
  cargo: CargoHold;
  choicesMade: number;
};

export type ChronicleLine = {
  title: string;
  text: string;
};

export type VoyageChronicle = {
  choicesMade: number;
  crewAboard: number;
  fallenCrew: number;
  departedCrew: number;
  specialCrew: string[];
  stats: Array<{ key: ChronicleStatKey; label: string; value: number }>;
  routes: ChronicleLine[];
  milestones: ChronicleLine[];
  relics: Array<{ sigil: string; name: string; amount: number }>;
  replayHint: ChronicleLine | null;
};

const INITIAL_CREW = new Set([
  "eurylocus",
  "polites",
  "perimedes",
  "elpenor",
  "eurybates",
  "antiphus",
]);

const ROUTES: Array<ChronicleLine & { flag: string }> = [
  {
    flag: "agamemnonRoute",
    title: "阿格門農的獅旗",
    text: "你曾折向阿爾戈斯艦隊，把另一位歸鄉國王的命運帶進自己的航程。",
  },
  {
    flag: "proteusRoute",
    title: "普洛透斯的變形",
    text: "你曾在法羅斯島追問海神，從每一張變幻的臉裡找回返航方向。",
  },
  {
    flag: "pylosRoute",
    title: "皮洛斯的海槳",
    text: "你曾讓航程偏向皮洛斯，把對亡者與父子的回答帶回甲板。",
  },
];

const MILESTONES: Array<ChronicleLine & { when: (state: VoyageChronicleState) => boolean }> = [
  {
    title: "名字沒有沉沒",
    text: "你把失去的人刻上桅木；他們不再只是航海日誌裡的一筆損失。",
    when: (state) => Boolean(state.flags.namesOnMast || state.cargo.namesMast),
  },
  {
    title: "怪物對怪物",
    text: "獨眼巨人曾替你迎戰食人巨魔，力量被用來守住同伴，而非只為報復。",
    when: (state) => Boolean(state.flags.cyclopsVsOgreVictory),
  },
  {
    title: "海神的債",
    text: "你沒有把一切交給風暴；賠償與承認，讓波塞頓的怒意有了出口。",
    when: (state) => Boolean(state.flags.poseidonAppeased),
  },
  {
    title: "兩帆重逢",
    text: "費埃克斯的兩位船員在同一條船上再度並肩，家鄉成了可以分享的方向。",
    when: (state) => Boolean(state.flags.phaeacianPairReunited),
  },
  {
    title: "把帳說給眾人聽",
    text: "你沒有讓英雄故事遮住船員的代價，宮殿與港口都聽見了這趟航程的全貌。",
    when: (state) => Boolean(state.flags.publicAccounts || state.flags.publicOdyssey),
  },
  {
    title: "預言交還凡人",
    text: "三衡盤不再替任何人決定命運；你讓預言被公開、被質疑，也被願意承擔的人共同改寫。",
    when: (state) => Boolean(state.flags.moiraDialAttuned && state.flags.greyCouncil),
  },
  {
    title: "四盞燈的公約",
    text: "相愛者的拒絕權被寫進船規。人心抵達極值時，關係沒有成為枷鎖，反而保住了選擇。",
    when: (state) => Boolean(state.flags.loversCharter && state.flags.romanceShieldTriggered),
  },
  {
    title: "火塘的飢餓規約",
    text: "你燒掉特洛伊火種，讓巨人的力量先服從能被眾人見證的配給與守夜規則。",
    when: (state) =>
      Boolean(state.flags.circeGiantPact && state.flags.giantHearth && !state.flags.giantBound),
  },
  {
    title: "航圖焚成禁食規約",
    text: "你把冥海航圖燒成公開的禁食條文；巨人的飢餓不再是祕密，也不再能被任何人單獨原諒。",
    when: (state) => Boolean(state.flags.giantHearth && state.flags.giantBound),
  },
  {
    title: "真名交給全船",
    text: "你沒有把辨認彼此的權力留給神或少數人；甲板學會在恐懼升起時，先共同說出名字。",
    when: (state) => Boolean(state.flags.identityCovenant || state.flags.faceCouncil),
  },
  {
    title: "甲板上的情愫",
    text: "有人沒有把彼此留在傳說之外；他們在終局前選擇了共同的未來。",
    when: (state) => Boolean(state.flags.romanceWitnessed),
  },
];

const REPLAY_HINTS: Array<ChronicleLine & { flag: string }> = [
  {
    flag: "agamemnonRoute",
    title: "未走航線：阿格門農的獅旗",
    text: "另一趟歸途可折向阿爾戈斯艦隊，選擇是警告、結盟，或讓預言被海風吞沒。",
  },
  {
    flag: "proteusRoute",
    title: "未走航線：普洛透斯的變形",
    text: "帶著王印前往法羅斯島，海豹皮與潮貝會打開另一種與海神交涉的方法。",
  },
  {
    flag: "pylosRoute",
    title: "未走航線：皮洛斯的海槳",
    text: "在斯刻里亞把真話說出口，便有機會折向皮洛斯，替航程尋找一種不靠殺戮的贖償。",
  },
];

const STAT_LABELS: Array<{ key: ChronicleStatKey; label: string }> = [
  { key: "wit", label: "智謀" },
  { key: "hearts", label: "人心" },
  { key: "wrath", label: "神怒" },
];

export function buildVoyageChronicle(state: VoyageChronicleState): VoyageChronicle {
  const crewAboard = aboardCrew(state);
  const crewIds = Object.keys(CREW_CATALOG) as Array<keyof typeof CREW_CATALOG>;
  const specialCrew = crewIds
    .filter((crewId) => !INITIAL_CREW.has(crewId) && state.crew[crewId] !== "absent")
    .map((crewId) => CREW_CATALOG[crewId].name);
  const relics = (Object.keys(CARGO_CATALOG) as Array<keyof typeof CARGO_CATALOG>)
    .filter((itemId) => itemId !== "rations" && (state.cargo[itemId] ?? 0) > 0)
    .map((itemId) => ({
      sigil: CARGO_CATALOG[itemId].sigil,
      name: CARGO_CATALOG[itemId].name,
      amount: state.cargo[itemId] ?? 0,
    }));

  return {
    choicesMade: state.choicesMade,
    crewAboard: crewAboard.length,
    fallenCrew: crewIds.filter((crewId) => state.crew[crewId] === "dead").length,
    departedCrew: crewIds.filter((crewId) => state.crew[crewId] === "departed").length,
    specialCrew,
    stats: STAT_LABELS.map(({ key, label }) => ({ key, label, value: state.stats[key] })),
    routes: ROUTES.filter((route) => state.flags[route.flag]).map((route) => ({
      title: route.title,
      text: route.text,
    })),
    milestones: MILESTONES.filter((milestone) => milestone.when(state))
      .map((milestone) => ({ title: milestone.title, text: milestone.text })),
    relics,
    replayHint:
      REPLAY_HINTS.find((hint) => !state.flags[hint.flag]) ?? null,
  };
}
