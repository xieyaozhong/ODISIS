export type CrewStatus = "absent" | "aboard" | "departed" | "dead";
export type EndingId = "e1" | "e2" | "e3" | "e4" | "e5" | "e6" | "e7";
export type HexColor = `#${string}`;

export type CrewProfile = {
  name: string;
  role: string;
  origin: string;
  kind: "mortal" | "mythic";
  trait: string;
  sigil: string;
  accent: HexColor;
};

export const CREW_CATALOG = {
  eurylocus: {
    name: "歐律洛科斯",
    role: "副手",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "敢在眾人沉默時質疑船長",
    sigil: "副",
    accent: "#B87752",
  },
  polites: {
    name: "波呂忒斯",
    role: "斥候",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "總是第一個踏上陌生海岸",
    sigil: "斥",
    accent: "#D1A85B",
  },
  perimedes: {
    name: "佩里梅德斯",
    role: "舵手",
    origin: "薩摩斯",
    kind: "mortal",
    trait: "能從浪的重量辨認暗流",
    sigil: "舵",
    accent: "#4E91A3",
  },
  elpenor: {
    name: "埃爾佩諾",
    role: "桅手",
    origin: "阿卡迪亞",
    kind: "mortal",
    trait: "最年輕，也最不怕爬上斷桅",
    sigil: "桅",
    accent: "#8CA6B8",
  },
  eurybates: {
    name: "歐律巴忒斯",
    role: "傳令者",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "記得每一道命令由誰付出代價",
    sigil: "令",
    accent: "#A789C4",
  },
  antiphus: {
    name: "安提福斯",
    role: "弓手",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "在搖晃甲板上仍能射中繩結",
    sigil: "弓",
    accent: "#C86D63",
  },
  ianthe: {
    name: "伊安瑟",
    role: "蓮島醫者",
    origin: "食蓮者之島",
    kind: "mortal",
    trait: "能把遺忘調成救命的藥",
    sigil: "醫",
    accent: "#5BAE8B",
  },
  polyphemus: {
    name: "波呂斐摩斯",
    role: "獨眼守衛",
    origin: "巨人島",
    kind: "mythic",
    trait: "佔去三排槳位、吃雙份口糧，卻能替整艘船擋住落石與風暴",
    sigil: "眼",
    accent: "#9A7449",
  },
  circe: {
    name: "瑟西",
    role: "女巫航士",
    origin: "埃埃亞島",
    kind: "mythic",
    trait: "能看見人心在變成野獸前的模樣",
    sigil: "巫",
    accent: "#B45A87",
  },
  ligeia: {
    name: "利姬亞",
    role: "賽蓮歌者",
    origin: "白骨海峽",
    kind: "mythic",
    trait: "她的歌既是誘惑，也是潮汐圖",
    sigil: "歌",
    accent: "#4F8BD6",
  },
  nausithous: {
    name: "瑙西托奧斯",
    role: "費埃克斯領航員",
    origin: "斯刻里亞",
    kind: "mortal",
    trait: "從不向旅人追問不願說的過去",
    sigil: "航",
    accent: "#61AFC0",
  },
  cassandra: {
    name: "卡珊德拉",
    role: "先見者",
    origin: "特洛伊",
    kind: "mortal",
    trait: "總能看見代價，卻從未被允許決定誰相信她",
    sigil: "兆",
    accent: "#C64D5F",
  },
  eidothea: {
    name: "伊多忒亞",
    role: "海潮嚮導",
    origin: "法羅斯島",
    kind: "mythic",
    trait: "知曉如何逼善變的普洛透斯說出唯一不變的航路",
    sigil: "潮",
    accent: "#42B8A8",
  },
  mentes: {
    name: "門忒斯",
    role: "灰眼謀士",
    origin: "塔菲奧斯（雅典娜化名）",
    kind: "mythic",
    trait: "以凡人的身分拆解神諭，能讓兩名互不信任的船員共同完成計策",
    sigil: "梟",
    accent: "#8096C8",
  },
  neoptolemus: {
    name: "涅俄普托勒摩斯",
    role: "紅髮槍士",
    origin: "斯庫羅斯",
    kind: "mortal",
    trait: "阿基里斯之子；正面迎戰巨怪時無人能及，卻容易把談判逼成決鬥",
    sigil: "槍",
    accent: "#D45D48",
  },
  nausicaa: {
    name: "納烏西卡",
    role: "費埃克斯使節",
    origin: "斯刻里亞",
    kind: "mortal",
    trait: "熟悉待客、盟誓與宮廷禮法，能替陌生人爭取一次不拔劍的機會",
    sigil: "紗",
    accent: "#E19AAB",
  },
  telemachus: {
    name: "特勒馬科斯",
    role: "尋父弓手",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "在父親傳說的陰影外尋找自己的判斷，能號召年輕船員卻挑戰舊權威",
    sigil: "芽",
    accent: "#7FAE67",
  },
} as const satisfies Record<string, CrewProfile>;

export type CrewId = keyof typeof CREW_CATALOG;
export type CrewRoster = Record<CrewId, CrewStatus>;

export const CREW_CAPACITY = 9;

export const CREW_BERTH_COSTS = {
  eurylocus: 1,
  polites: 1,
  perimedes: 1,
  elpenor: 1,
  eurybates: 1,
  antiphus: 1,
  ianthe: 1,
  polyphemus: 3,
  circe: 1,
  ligeia: 1,
  nausithous: 1,
  cassandra: 1,
  eidothea: 1,
  mentes: 1,
  neoptolemus: 1,
  nausicaa: 1,
  telemachus: 1,
} as const satisfies Record<CrewId, number>;

export type CrewRelationship = {
  id: string;
  crew: readonly [CrewId, CrewId];
  label: string;
  description: string;
  tone: "bond" | "tension";
  followOnDismissal?: boolean;
};

export const CREW_RELATIONSHIPS = [
  {
    id: "shore-brothers",
    crew: ["polites", "elpenor"],
    label: "岸巡兄弟",
    description: "波呂忒斯總會替最年輕的桅手先踏上岸；其中一人遭逐，另一人會跟著離船。",
    tone: "bond",
    followOnDismissal: true,
  },
  {
    id: "dissent-pact",
    crew: ["eurylocus", "eurybates"],
    label: "異議同盟",
    description: "副手與傳令者共同保存反對命令的權利；驅逐一人，另一人也會拒絕續航。",
    tone: "bond",
    followOnDismissal: true,
  },
  {
    id: "two-helms",
    crew: ["perimedes", "nausithous"],
    label: "雙舵默契",
    description: "兩名舵手能在無星夜裡讀懂彼此的槳聲，也不願獨自留下。",
    tone: "bond",
    followOnDismissal: true,
  },
  {
    id: "forbidden-harmony",
    crew: ["circe", "ligeia"],
    label: "禁誓知音",
    description: "女巫替歌者立下禁誓，歌者則把女巫的孤獨唱成潮圖；其中一人被逐，另一人會同行。",
    tone: "bond",
    followOnDismissal: true,
  },
  {
    id: "witness-and-healer",
    crew: ["ianthe", "cassandra"],
    label: "醫者與先見",
    description: "伊安瑟是少數會先替卡珊德拉包紮、再問預言的人；她們不願讓對方獨自被留在岸上。",
    tone: "bond",
    followOnDismissal: true,
  },
  {
    id: "giant-on-the-helm",
    crew: ["polyphemus", "perimedes"],
    label: "重量與航速",
    description: "巨人的三排船位與舵手要求的配重，經常把同一道命令拉向相反方向。",
    tone: "tension",
  },
  {
    id: "witch-and-dissent",
    crew: ["circe", "eurylocus"],
    label: "咒術與戒心",
    description: "瑟西相信公開法器足以建立信任，歐律洛科斯則認為任何咒術都必須被凡人制衡。",
    tone: "tension",
  },
  {
    id: "song-and-order",
    crew: ["ligeia", "eurylocus"],
    label: "歌聲與紀律",
    description: "利姬亞用歌聲讀潮，歐律洛科斯擔心水手再次把服從交給誘惑。",
    tone: "tension",
  },
  {
    id: "faces-and-omens",
    crew: ["eidothea", "cassandra"],
    label: "真臉與預兆",
    description: "變形者相信秘密能救船，先見者堅持所有危險都應在甲板上被說破。",
    tone: "tension",
  },
  {
    id: "owl-and-heir",
    crew: ["mentes", "telemachus"],
    label: "灰眼授策",
    description: "門忒斯教王子先問船員要承受什麼，再問英雄能得到什麼；兩人同行時能把神意拆成凡人可執行的計策。",
    tone: "bond",
  },
  {
    id: "trojan-wound",
    crew: ["neoptolemus", "cassandra"],
    label: "特洛伊舊傷",
    description: "槍士繼承勝利者的名字，先見者記得城破的每一聲哭喊；任何涉及俘虜的命令都會使兩人公開對立。",
    tone: "tension",
  },
  {
    id: "phaeacian-home",
    crew: ["nausicaa", "nausithous"],
    label: "故鄉雙帆",
    description: "使節理解港口的人情，領航員理解港外的潮汐；共同派遣時，能讓陌生海岸同時願意接船與送船。",
    tone: "bond",
  },
  {
    id: "two-young-shores",
    crew: ["nausicaa", "telemachus"],
    label: "兩岸初盟",
    description: "兩名被家國寄予厚望的年輕人，在夜間值班時談起不必由父輩決定的未來；長久同行可能長成更深的情愫。",
    tone: "bond",
  },
  {
    id: "spear-and-boulder",
    crew: ["neoptolemus", "polyphemus"],
    label: "槍鋒與巨石",
    description: "槍士想證明凡人也能獨力斬怪，獨眼巨人則厭惡被當成攻城器械；若同時出戰，強大武力也可能先彼此較量。",
    tone: "tension",
  },
] as const satisfies readonly CrewRelationship[];

export const CREW_LOSS_CATALOG = {
  legacyUnknown: { kind: "unknown", label: "舊航程紀錄未載明" },
  winterWave: { kind: "death", label: "被冬季外海的第一道巨浪捲走" },
  lotusFire: { kind: "death", label: "為救人衝入燃燒的蓮花田，遭濃煙吞沒" },
  lotusStay: { kind: "departed", label: "自願留在食蓮者之島，從此沒有返航" },
  cyclopsCave: { kind: "death", label: "在獨眼巨人的洞穴裡遭波呂斐摩斯殺害" },
  defiedRite: { kind: "death", label: "倉促離開祭岸時，被失控纜繩拖入海中" },
  falseBeacon: { kind: "death", label: "受卡菲里斯偽燈誤導，撞礁後溺亡" },
  stormParting: { kind: "missing", label: "與阿格門農王船競帆時遭暴風捲走" },
  argiveRescue: { kind: "death", label: "拖救邁錫尼破船時，被崩斷纜索擊落入海" },
  flogging: { kind: "death", label: "死於甲板鞭刑造成的傷勢" },
  sweptOverboard: { kind: "missing", label: "船長獨掌舵輪時，在亂風中墜海失蹤" },
  laestrygonianHarbor: { kind: "missing", label: "割斷纜繩撤退時，被留在食人巨人的港灣" },
  circeClash: { kind: "death", label: "死於刀劍與瑟西咒術正面衝突" },
  abandonedAsSwine: { kind: "departed", label: "以豬身遭遺棄在瑟西島上" },
  elpenorFall: { kind: "death", label: "酒後從瑟西宮殿屋頂墜落" },
  sirenShore: { kind: "death", label: "繩索鬆脫後被賽蓮歌聲引向白骨岸" },
  scylla: { kind: "death", label: "通過海峽時被六首海怪斯庫拉攫走" },
  charybdis: { kind: "missing", label: "船尾遭卡律布狄斯吞沒後失蹤" },
  starvation: { kind: "death", label: "困在太陽神之島的暴雨中飢餓而死" },
  thunderWreck: { kind: "death", label: "太陽神降下雷霆擊碎船隊後溺亡" },
  untreatedWound: { kind: "death", label: "返航途中舊傷惡化，傷重不治" },
  nightRaid: { kind: "death", label: "夜襲伊薩卡宮殿時中箭陣亡" },
  ithacaDuel: { kind: "death", label: "伊薩卡廣場單挑爆發混戰時陣亡" },
  palaceAssault: { kind: "death", label: "黎明前強攻宮門時陣亡" },
  deckRivalry: { kind: "death", label: "因爭風吃醋引發甲板決鬥，遭短劍刺死" },
  giantHunger: { kind: "death", label: "糧食耗盡後，被飢餓的波呂斐摩斯吞食" },
  witchPanic: { kind: "death", label: "誤認瑟西正在施咒，恐慌推擠中墜海溺亡" },
  sirenRivalry: { kind: "death", label: "為爭奪利姬亞的歌聲在甲板械鬥中喪命" },
  shapeshifterPanic: { kind: "missing", label: "目睹普洛透斯變形後驚逃，跌入霧海失蹤" },
  proteusTrial: { kind: "death", label: "壓制普洛透斯時未能撐過獅爪與海蛇變形" },
  pharosStarvation: { kind: "death", label: "受困法羅斯島，糧秣耗盡後飢餓而死" },
  pylosRite: { kind: "death", label: "闖入皮洛斯海神祭時，被受驚祭牛撞落火壇重傷而亡" },
  dismissedForBerth: { kind: "departed", label: "為騰出有限船位，被船長遣下船" },
  bondDeparture: { kind: "departed", label: "因親近同伴遭逐而拒絕續航，隨之下船" },
} as const;

export type CrewLossCauseId = keyof typeof CREW_LOSS_CATALOG;
export type CrewLossRecord = {
  causeId: CrewLossCauseId;
  scene: string;
};
export type CrewLossLedger = Partial<Record<CrewId, CrewLossRecord>>;

export type CargoProfile = {
  name: string;
  kind: string;
  description: string;
  sigil: string;
};

export const CARGO_CATALOG = {
  rations: {
    name: "最後軍糧",
    kind: "補給",
    description: "從特洛伊帶出的乾餅與鹽肉，只夠撐過幾次壞天氣。",
    sigil: "糧",
  },
  trojanEmber: {
    name: "特洛伊火種",
    kind: "遺物",
    description: "封在青銅盒裡的餘燼，能點燃濕透的木頭，也會喚起戰爭。",
    sigil: "火",
  },
  blackWine: {
    name: "伊斯馬洛斯黑酒",
    kind: "珍品",
    description: "濃得必須以二十份水稀釋；怪物也無法拒絕它的香氣。",
    sigil: "酒",
  },
  lotusSalt: {
    name: "白蓮苦鹽",
    kind: "藥材",
    description: "鹽、苦橄欖與白蓮花粉。能喚醒遺忘，也能中和幻術。",
    sigil: "鹽",
  },
  windBag: {
    name: "風神皮袋",
    kind: "神物",
    description: "袋口後傳來整片天空的呼吸。只有信任能讓它保持封閉。",
    sigil: "風",
  },
  hermesCoin: {
    name: "赫密士銅幣",
    kind: "信物",
    description: "硬幣兩面都刻著張開的眼；在魔法面前，它總會立起來。",
    sigil: "幣",
  },
  molyRoot: {
    name: "摩呂草根",
    kind: "神草",
    description: "黑根白花，凡人難以拔起。它讓變形與謊言失去力量。",
    sigil: "草",
  },
  underworldChart: {
    name: "冥海航圖",
    kind: "航具",
    description: "以灰燼畫成的地圖；只有在沒有星光時，線條才會浮現。",
    sigil: "冥",
  },
  sirenScore: {
    name: "賽蓮潮歌",
    kind: "秘譜",
    description: "歌譜記下聲音與暗流的對應，能揭開海怪忽略的第三條路。",
    sigil: "歌",
  },
  goldenNet: {
    name: "金線漁網",
    kind: "航具",
    description: "用太陽神牧場邊的金草編成，能在沒有風的日子養活一船人。",
    sigil: "網",
  },
  namesMast: {
    name: "銘名桅木",
    kind: "遺物",
    description: "刻滿死者姓名的斷桅。只要它還在船上，就沒有人被故事省略。",
    sigil: "名",
  },
  phaeacianSeal: {
    name: "費埃克斯王印",
    kind: "信物",
    description: "證明一位陌生人曾說出真話，並得到全港船主的庇護。",
    sigil: "印",
  },
  oliveRing: {
    name: "橄欖木環",
    kind: "家徽",
    description: "從婚床樹根削下的木環。它記得伊薩卡，也記得誰真正回家。",
    sigil: "木",
  },
  atreusSeal: {
    name: "阿特柔斯獅印",
    kind: "王印",
    description: "阿格門農艦隊的通行信物，也證明兩位王曾在返航前共同立誓。",
    sigil: "獅",
  },
  cassandraThread: {
    name: "卡珊德拉紅線",
    kind: "預兆",
    description: "紅線打著浴池、獵網與雙刃斧三個結；沒有人能再說那只是裝飾。",
    sigil: "兆",
  },
  sealSkin: {
    name: "普洛透斯海豹皮",
    kind: "偽裝",
    description: "法羅斯島海豹留下的厚皮，能遮住凡人氣味，讓人伏近沉睡的海神。",
    sigil: "豹",
  },
  tideShell: {
    name: "伊多忒亞潮貝",
    kind: "航具",
    description: "貝殼會在退潮前發出低鳴，也記得普洛透斯終於吐露的埃及航路。",
    sigil: "潮",
  },
  moiraDial: {
    name: "摩伊賴三衡盤",
    kind: "神諭儀",
    description: "卡珊德拉的紅線穿過雅典娜刻下的三道刻度。持有時，選定後會立刻揭露智謀、人心與神怒的直接變化；仍被命運遮住的代價不會預告。",
    sigil: "衡",
  },
  winnowingOar: {
    name: "麥芒海槳",
    kind: "祭器",
    description: "以麥穗纏住的船槳，等待被無海之地的農人誤認為揚穀鏟。",
    sigil: "穀",
  },
} as const satisfies Record<string, CargoProfile>;

export type ItemId = keyof typeof CARGO_CATALOG;
export type CargoHold = Partial<Record<ItemId, number>>;

// The existing cargo capacity intentionally counts distinct item stacks.  Load
// units add a second, physical constraint for future events without changing
// the save format or the current item effect behaviour.
export const CARGO_LOAD_UNITS = {
  rations: 1,
  trojanEmber: 1,
  blackWine: 2,
  lotusSalt: 1,
  windBag: 2,
  hermesCoin: 1,
  molyRoot: 1,
  underworldChart: 1,
  sirenScore: 1,
  goldenNet: 2,
  namesMast: 3,
  phaeacianSeal: 1,
  oliveRing: 1,
  atreusSeal: 1,
  cassandraThread: 1,
  sealSkin: 2,
  tideShell: 1,
  moiraDial: 2,
  winnowingOar: 3,
} as const satisfies Record<ItemId, number>;

export type FleetState = {
  crew: CrewRoster;
  cargo: CargoHold;
  crewLosses: CrewLossLedger;
};

export type FleetEvent = {
  type:
    | "crew-joined"
    | "crew-lost"
    | "crew-departed"
    | "crew-waiting"
    | "bond-reaction"
    | "item-in"
    | "item-out"
    | "cargo-full";
  text: string;
  crewId?: CrewId;
  causeId?: CrewLossCauseId;
};

export type FleetEffect =
  | { type: "recruit"; crewId: CrewId }
  | { type: "kill"; crewIds: CrewId[]; causeId: CrewLossCauseId }
  | {
      type: "casualties";
      count: number;
      candidates?: CrewId[];
      causeId: CrewLossCauseId;
    }
  | { type: "item"; itemId: ItemId; amount: number }
  | { type: "clearCargo" };

export const CARGO_CAPACITY = 8;

/**
 * Unlike cargo slots, load represents the real mass and awkward space used
 * below deck.  It is deliberately checked through the report helpers below;
 * old saves and ordinary item effects remain valid even when they exceed it.
 */
export const CARGO_LOAD_CAPACITY = 18;
export const RATION_BERTH_DIVISOR = 3;

export type CrewDispatchDomain =
  | "force"
  | "navigation"
  | "remedy"
  | "omens"
  | "diplomacy"
  | "command";

export type CrewOperationalProfile = {
  /** Permanent hold space occupied by this crew member's body, gear, or retinue. */
  cargoBurden: number;
  /** Extra ration crates that must be kept in reserve while this crew member is aboard. */
  rationReserve: number;
  /** Dispatch strengths are additive when a crew member is selected for a task. */
  dispatch: Partial<Record<CrewDispatchDomain, number>>;
};

/**
 * Data-only crew capabilities.  A scene can consume these values to present a
 * dispatch choice without duplicating special-crew rules in the UI.
 */
export const CREW_OPERATIONAL_PROFILES = {
  eurylocus: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { command: 3, force: 1 },
  },
  polites: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { diplomacy: 2, command: 1 },
  },
  perimedes: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { navigation: 3, command: 1 },
  },
  elpenor: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { navigation: 1, diplomacy: 1 },
  },
  eurybates: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { command: 3, diplomacy: 1 },
  },
  antiphus: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { force: 2, navigation: 1 },
  },
  ianthe: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { remedy: 3, diplomacy: 1 },
  },
  polyphemus: {
    cargoBurden: 4,
    rationReserve: 2,
    dispatch: { force: 4 },
  },
  circe: {
    cargoBurden: 1,
    rationReserve: 0,
    dispatch: { remedy: 4, omens: 2 },
  },
  ligeia: {
    cargoBurden: 1,
    rationReserve: 0,
    dispatch: { navigation: 3, diplomacy: 2 },
  },
  nausithous: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { navigation: 3, diplomacy: 2 },
  },
  cassandra: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { omens: 4, diplomacy: 1 },
  },
  eidothea: {
    cargoBurden: 1,
    rationReserve: 0,
    dispatch: { omens: 4, navigation: 2 },
  },
  mentes: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { command: 3, diplomacy: 3 },
  },
  neoptolemus: {
    cargoBurden: 1,
    rationReserve: 0,
    dispatch: { force: 4, command: 1 },
  },
  nausicaa: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { diplomacy: 3, navigation: 1 },
  },
  telemachus: {
    cargoBurden: 0,
    rationReserve: 0,
    dispatch: { force: 2, command: 2 },
  },
} as const satisfies Record<CrewId, CrewOperationalProfile>;

export type CrewCargoSupport = {
  id: string;
  crewId: CrewId;
  itemId: ItemId;
  domain: CrewDispatchDomain;
  bonus: number;
  label: string;
};

/** Cargo that lets a special crew member use their talent more safely or fully. */
export const CREW_CARGO_SUPPORTS = [
  {
    id: "giant-black-wine",
    crewId: "polyphemus",
    itemId: "blackWine",
    domain: "diplomacy",
    bonus: 1,
    label: "黑酒安撫巨人的怒氣",
  },
  {
    id: "circe-moly",
    crewId: "circe",
    itemId: "molyRoot",
    domain: "remedy",
    bonus: 1,
    label: "茉莉根讓瑟西的藥術可控",
  },
  {
    id: "ligeia-score",
    crewId: "ligeia",
    itemId: "sirenScore",
    domain: "navigation",
    bonus: 1,
    label: "海妖樂譜校正歌聲的航向",
  },
  {
    id: "eidothea-shell",
    crewId: "eidothea",
    itemId: "tideShell",
    domain: "omens",
    bonus: 1,
    label: "潮汐螺殼放大伊多忒亞的預見",
  },
  {
    id: "cassandra-thread",
    crewId: "cassandra",
    itemId: "cassandraThread",
    domain: "omens",
    bonus: 1,
    label: "卡珊德拉的線索讓預言能被追溯",
  },
  {
    id: "neoptolemus-ember",
    crewId: "neoptolemus",
    itemId: "trojanEmber",
    domain: "force",
    bonus: 1,
    label: "特洛伊餘燼使尼俄普托勒摩斯收束戰意",
  },
  {
    id: "mentes-chart",
    crewId: "mentes",
    itemId: "underworldChart",
    domain: "command",
    bonus: 1,
    label: "冥界海圖替門忒斯補全指揮線",
  },
  {
    id: "nausithous-seal",
    crewId: "nausithous",
    itemId: "phaeacianSeal",
    domain: "diplomacy",
    bonus: 1,
    label: "費埃西亞印璽為瑙西托斯開啟港口",
  },
] as const satisfies readonly CrewCargoSupport[];

export type SpecialCrewRiskCondition = "ration-shortfall" | "missing-item";

export type SpecialCrewRiskRule = {
  id: string;
  crewIds: readonly CrewId[];
  condition: SpecialCrewRiskCondition;
  severity: "warning" | "critical";
  itemId?: ItemId;
  relationshipId?: string;
  title: string;
  description: string;
};

/**
 * These risks are reported, never applied automatically.  Events can decide
 * whether a warning costs a stat, blocks a route, or becomes a casualty.
 */
export const SPECIAL_CREW_RISK_RULES = [
  {
    id: "giant-hunger",
    crewIds: ["polyphemus"],
    condition: "ration-shortfall",
    severity: "critical",
    title: "巨人的飢餓",
    description: "獨眼巨人的口糧高於普通船員；存糧不足時，他的保護會轉成威脅。",
  },
  {
    id: "witch-dissent",
    crewIds: ["circe", "eurylocus"],
    condition: "missing-item",
    itemId: "molyRoot",
    relationshipId: "witch-and-dissent",
    severity: "warning",
    title: "女巫與副手的猜忌",
    description: "沒有茉莉根作為約束，瑟西與歐律洛科斯的每次命令都可能分裂甲板。",
  },
  {
    id: "siren-order",
    crewIds: ["ligeia", "eurylocus"],
    condition: "missing-item",
    itemId: "sirenScore",
    relationshipId: "song-and-order",
    severity: "warning",
    title: "歌聲越過船令",
    description: "沒有樂譜校準，利吉亞的歌會與副手的船令彼此壓過對方。",
  },
  {
    id: "omens-schism",
    crewIds: ["eidothea", "cassandra"],
    condition: "missing-item",
    itemId: "tideShell",
    relationshipId: "faces-and-omens",
    severity: "warning",
    title: "兩種預言",
    description: "潮汐螺殼不在艙內時，伊多忒亞與卡珊德拉的預言難以相互驗證。",
  },
  {
    id: "trojan-wound",
    crewIds: ["neoptolemus", "cassandra"],
    condition: "missing-item",
    itemId: "cassandraThread",
    relationshipId: "trojan-wound",
    severity: "warning",
    title: "特洛伊舊傷",
    description: "卡珊德拉的線索若不在場，尼俄普托勒摩斯與她會把舊戰的責任帶回船上。",
  },
  {
    id: "spear-and-boulder",
    crewIds: ["neoptolemus", "polyphemus"],
    condition: "missing-item",
    itemId: "trojanEmber",
    relationshipId: "spear-and-boulder",
    severity: "warning",
    title: "長矛與巨石",
    description: "沒有特洛伊餘燼提醒戰爭代價，戰士與巨人會爭奪誰有資格保護這艘船。",
  },
] as const satisfies readonly SpecialCrewRiskRule[];

const CASUALTY_ORDER: CrewId[] = [
  "antiphus",
  "eurybates",
  "elpenor",
  "perimedes",
  "polites",
  "eurylocus",
  "cassandra",
  "ianthe",
  "nausithous",
  "ligeia",
  "eidothea",
  "polyphemus",
  "circe",
  "neoptolemus",
  "telemachus",
  "nausicaa",
  "mentes",
];

export const MORTAL_CREW_IDS: CrewId[] = [
  "eurylocus",
  "polites",
  "perimedes",
  "elpenor",
  "eurybates",
  "antiphus",
  "ianthe",
  "nausithous",
  "cassandra",
  "neoptolemus",
  "nausicaa",
  "telemachus",
];

export function createInitialCrew(): CrewRoster {
  return {
    eurylocus: "aboard",
    polites: "aboard",
    perimedes: "aboard",
    elpenor: "aboard",
    eurybates: "aboard",
    antiphus: "aboard",
    ianthe: "absent",
    polyphemus: "absent",
    circe: "absent",
    ligeia: "absent",
    nausithous: "absent",
    cassandra: "absent",
    eidothea: "absent",
    mentes: "absent",
    neoptolemus: "absent",
    nausicaa: "absent",
    telemachus: "absent",
  };
}

export function createInitialCargo(): CargoHold {
  return { rations: 2, trojanEmber: 1 };
}

export function createInitialCrewLosses(): CrewLossLedger {
  return {};
}

export function isCrewId(value: unknown): value is CrewId {
  return typeof value === "string" && value in CREW_CATALOG;
}

export function isItemId(value: unknown): value is ItemId {
  return typeof value === "string" && value in CARGO_CATALOG;
}

export function isCrewLossCauseId(value: unknown): value is CrewLossCauseId {
  return typeof value === "string" && value in CREW_LOSS_CATALOG;
}

export function hasCrew(state: Pick<FleetState, "crew">, crewId: CrewId) {
  return state.crew[crewId] === "aboard";
}

export function canRecruitCrew(
  state: Pick<FleetState, "crew">,
  crewId: CrewId,
) {
  return state.crew[crewId] === "absent";
}

export function hasItem(state: Pick<FleetState, "cargo">, itemId: ItemId, amount = 1) {
  return (state.cargo[itemId] ?? 0) >= amount;
}

export function aboardCrew(state: Pick<FleetState, "crew">) {
  return (Object.keys(CREW_CATALOG) as CrewId[]).filter(
    (crewId) => state.crew[crewId] === "aboard",
  );
}

export function occupiedCrewBerths(state: Pick<FleetState, "crew">) {
  return aboardCrew(state).reduce(
    (total, crewId) => total + CREW_BERTH_COSTS[crewId],
    0,
  );
}

export function requiredCrewBerthsForRecruitment(
  state: Pick<FleetState, "crew">,
  crewId: CrewId,
) {
  if (state.crew[crewId] !== "absent") return 0;
  return Math.max(
    0,
    occupiedCrewBerths(state) + CREW_BERTH_COSTS[crewId] - CREW_CAPACITY,
  );
}

export function activeRelationshipsForCrew(
  state: Pick<FleetState, "crew">,
  crewId: CrewId,
) {
  return CREW_RELATIONSHIPS.filter(
    (relationship) =>
      (relationship.crew as readonly CrewId[]).includes(crewId) &&
      relationship.crew.every((memberId) => state.crew[memberId] === "aboard"),
  );
}

export type ActiveCrewRelationshipEffect = {
  relationshipId: string;
  crew: readonly [CrewId, CrewId];
  label: string;
  tone: CrewRelationship["tone"];
  /** Bonds cooperate when sent together; tensions interfere with one another. */
  dispatchModifier: 1 | -1;
};

export function activeCrewRelationshipEffects(
  state: Pick<FleetState, "crew">,
): ActiveCrewRelationshipEffect[] {
  return CREW_RELATIONSHIPS.filter((relationship) =>
    relationship.crew.every((crewId) => state.crew[crewId] === "aboard"),
  ).map((relationship) => ({
    relationshipId: relationship.id,
    crew: relationship.crew,
    label: relationship.label,
    tone: relationship.tone,
    dispatchModifier: relationship.tone === "bond" ? 1 : -1,
  }));
}

export type CrewDismissalFollower = {
  crewId: CrewId;
  followsCrewId: CrewId;
  relationshipId: string;
  relationshipLabel: string;
};

export type CrewDismissalPreview = {
  selectedCrewIds: CrewId[];
  followers: CrewDismissalFollower[];
  departingCrewIds: CrewId[];
  freedBerths: number;
};

export function previewCrewDismissal(
  state: Pick<FleetState, "crew">,
  selectedCrewIds: CrewId[],
): CrewDismissalPreview {
  const selected = [...new Set(selectedCrewIds)].filter(
    (crewId) => state.crew[crewId] === "aboard",
  );
  const departing = new Set<CrewId>(selected);
  const followers: CrewDismissalFollower[] = [];
  const queue = [...selected];

  while (queue.length > 0) {
    const dismissedCrewId = queue.shift();
    if (!dismissedCrewId) continue;
    CREW_RELATIONSHIPS.forEach((relationship) => {
      if (!("followOnDismissal" in relationship) || !relationship.followOnDismissal) return;
      if (!(relationship.crew as readonly CrewId[]).includes(dismissedCrewId)) return;
      const followerId = relationship.crew.find(
        (crewId) => crewId !== dismissedCrewId,
      );
      if (!followerId || state.crew[followerId] !== "aboard" || departing.has(followerId)) {
        return;
      }
      departing.add(followerId);
      queue.push(followerId);
      followers.push({
        crewId: followerId,
        followsCrewId: dismissedCrewId,
        relationshipId: relationship.id,
        relationshipLabel: relationship.label,
      });
    });
  }

  const departingCrewIds = [...departing];
  return {
    selectedCrewIds: selected,
    followers,
    departingCrewIds,
    freedBerths: departingCrewIds.reduce(
      (total, crewId) => total + CREW_BERTH_COSTS[crewId],
      0,
    ),
  };
}

export type RecruitmentTransferResult = FleetState & {
  completed: boolean;
  events: FleetEvent[];
  dismissedCrewIds: CrewId[];
  chainCrewIds: CrewId[];
};

export function completeRecruitmentTransfer(
  state: FleetState,
  recruitId: CrewId,
  selectedCrewIds: CrewId[],
  context: { scene?: string } = {},
): RecruitmentTransferResult {
  const requiredBerths = requiredCrewBerthsForRecruitment(state, recruitId);
  const preview = previewCrewDismissal(state, selectedCrewIds);
  if (
    state.crew[recruitId] !== "absent" ||
    preview.freedBerths < requiredBerths
  ) {
    return {
      ...state,
      completed: false,
      events: [],
      dismissedCrewIds: [],
      chainCrewIds: [],
    };
  }

  const crew = { ...state.crew };
  const crewLosses = { ...state.crewLosses };
  const events: FleetEvent[] = [];
  const scene = context.scene ?? "未記名港灣";
  const followerIds = new Set(preview.followers.map((entry) => entry.crewId));

  preview.selectedCrewIds.forEach((crewId) => {
    crew[crewId] = "departed";
    crewLosses[crewId] = { causeId: "dismissedForBerth", scene };
    events.push({
      type: "crew-departed",
      crewId,
      causeId: "dismissedForBerth",
      text:
        CREW_CATALOG[crewId].name +
        "｜為新船員騰出 " +
        CREW_BERTH_COSTS[crewId] +
        " 個船位，奉命下船",
    });
  });

  preview.followers.forEach((follower) => {
    crew[follower.crewId] = "departed";
    crewLosses[follower.crewId] = { causeId: "bondDeparture", scene };
    events.push({
      type: "bond-reaction",
      crewId: follower.crewId,
      causeId: "bondDeparture",
      text:
        follower.relationshipLabel +
        "｜" +
        CREW_CATALOG[follower.crewId].name +
        "拒絕留下，跟著" +
        CREW_CATALOG[follower.followsCrewId].name +
        "下船",
    });
  });

  crew[recruitId] = "aboard";
  delete crewLosses[recruitId];
  events.push({
    type: "crew-joined",
    crewId: recruitId,
    text:
      CREW_CATALOG[recruitId].name +
      "佔用 " +
      CREW_BERTH_COSTS[recruitId] +
      " 個船位，正式加入船員區",
  });

  return {
    crew,
    cargo: { ...state.cargo },
    crewLosses,
    completed: true,
    events,
    dismissedCrewIds: preview.selectedCrewIds.filter(
      (crewId) => !followerIds.has(crewId),
    ),
    chainCrewIds: preview.followers.map((entry) => entry.crewId),
  };
}

export function occupiedCargoSlots(state: Pick<FleetState, "cargo">) {
  return (Object.keys(CARGO_CATALOG) as ItemId[]).filter(
    (itemId) => (state.cargo[itemId] ?? 0) > 0,
  ).length;
}

function normalizedCargoAmount(amount: number) {
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.floor(amount));
}

/** Returns the physical hold load for a given stack, not its number of slots. */
export function cargoLoadForItem(itemId: ItemId, amount = 1) {
  return CARGO_LOAD_UNITS[itemId] * normalizedCargoAmount(amount);
}

export function occupiedCargoLoad(state: Pick<FleetState, "cargo">) {
  return (Object.keys(CARGO_CATALOG) as ItemId[]).reduce(
    (total, itemId) => total + cargoLoadForItem(itemId, state.cargo[itemId] ?? 0),
    0,
  );
}

/** Special passengers can consume hold volume beyond their berth cost. */
export function occupiedCrewCargoBurden(state: Pick<FleetState, "crew">) {
  return aboardCrew(state).reduce(
    (total, crewId) => total + CREW_OPERATIONAL_PROFILES[crewId].cargoBurden,
    0,
  );
}

export type CargoLoadReport = {
  cargoLoad: number;
  crewBurden: number;
  totalLoad: number;
  capacity: number;
  remainingLoad: number;
  overload: number;
  cargoSlots: number;
  remainingSlots: number;
};

export function cargoLoadReport(
  state: Pick<FleetState, "crew" | "cargo">,
): CargoLoadReport {
  const cargoLoad = occupiedCargoLoad(state);
  const crewBurden = occupiedCrewCargoBurden(state);
  const totalLoad = cargoLoad + crewBurden;
  const cargoSlots = occupiedCargoSlots(state);
  return {
    cargoLoad,
    crewBurden,
    totalLoad,
    capacity: CARGO_LOAD_CAPACITY,
    remainingLoad: Math.max(0, CARGO_LOAD_CAPACITY - totalLoad),
    overload: Math.max(0, totalLoad - CARGO_LOAD_CAPACITY),
    cargoSlots,
    remainingSlots: Math.max(0, CARGO_CAPACITY - cargoSlots),
  };
}

/**
 * A non-mutating stowage check.  It enforces both distinct-stack capacity and
 * physical load capacity, while applyFleetEffects keeps its legacy semantics.
 */
export function canStowCargo(
  state: Pick<FleetState, "crew" | "cargo">,
  itemId: ItemId,
  amount = 1,
) {
  const addedLoad = cargoLoadForItem(itemId, amount);
  if (addedLoad <= 0) return false;

  const report = cargoLoadReport(state);
  const addsNewSlot = !hasItem(state, itemId);
  return (
    report.overload === 0 &&
    report.remainingLoad >= addedLoad &&
    (!addsNewSlot || report.remainingSlots > 0)
  );
}

export type ProvisionReport = {
  rations: number;
  requiredReserve: number;
  surplus: number;
  shortfall: number;
};

/**
 * Rations represent voyage crates rather than individual meals.  Three berth
 * units need one reserve crate; special passengers may demand additional crates.
 */
export function requiredRationReserve(state: Pick<FleetState, "crew">) {
  const baseReserve = Math.ceil(
    occupiedCrewBerths(state) / RATION_BERTH_DIVISOR,
  );
  const specialReserve = aboardCrew(state).reduce(
    (total, crewId) =>
      total + CREW_OPERATIONAL_PROFILES[crewId].rationReserve,
    0,
  );
  return baseReserve + specialReserve;
}

export function provisionReport(
  state: Pick<FleetState, "crew" | "cargo">,
): ProvisionReport {
  const rations = normalizedCargoAmount(state.cargo.rations ?? 0);
  const requiredReserve = requiredRationReserve(state);
  return {
    rations,
    requiredReserve,
    surplus: Math.max(0, rations - requiredReserve),
    shortfall: Math.max(0, requiredReserve - rations),
  };
}

export function activeCrewCargoSupports(
  state: Pick<FleetState, "crew" | "cargo">,
  crewIds: readonly CrewId[] = aboardCrew(state),
): CrewCargoSupport[] {
  const selected = new Set(crewIds);
  return CREW_CARGO_SUPPORTS.filter(
    (support) =>
      selected.has(support.crewId) &&
      state.crew[support.crewId] === "aboard" &&
      hasItem(state, support.itemId),
  ).map((support) => ({ ...support }));
}

export type FleetOperationalRisk = {
  id: string;
  source: "cargo" | "provisions" | "special-crew";
  severity: "warning" | "critical";
  crewIds: CrewId[];
  relationshipId?: string;
  mitigationItemId?: ItemId;
  title: string;
  description: string;
};

/** Story flags may resolve a practical risk without changing the cargo itself. */
export type OperationalFleetState = Pick<FleetState, "crew" | "cargo"> & {
  flags?: Readonly<Record<string, boolean>>;
};

/**
 * Reveals current shipboard dangers without forcing an outcome.  The caller
 * can turn a risk into narrative, a dispatch penalty, or a casualty as needed.
 */
export function assessFleetOperationalRisks(
  state: OperationalFleetState,
): FleetOperationalRisk[] {
  const risks: FleetOperationalRisk[] = [];
  const cargo = cargoLoadReport(state);
  const provisions = provisionReport(state);
  const livingCrew = aboardCrew(state);
  const publicIdentityCovenant = Boolean(
    state.flags?.identityCovenant || state.flags?.faceCouncil,
  );

  if (cargo.overload > 0) {
    risks.push({
      id: "cargo-overload",
      source: "cargo",
      severity: "critical",
      crewIds: [],
      title: "貨艙超載",
      description: `貨艙超出 ${cargo.overload} 單位負載；在風浪或緊急轉舵時會拖慢全船。`,
    });
  }

  if (provisions.shortfall > 0 && livingCrew.length > 0) {
    risks.push({
      id: "rations-shortfall",
      source: "provisions",
      severity: "critical",
      crewIds: livingCrew,
      title: "備糧不足",
      description: `現有糧箱比最低備糧少 ${provisions.shortfall} 箱；長航或爭執都可能讓它立刻惡化。`,
    });
  }

  (SPECIAL_CREW_RISK_RULES as readonly SpecialCrewRiskRule[]).forEach((rule) => {
    if (!rule.crewIds.every((crewId) => state.crew[crewId] === "aboard")) {
      return;
    }
    const triggered =
      rule.condition === "ration-shortfall"
        ? provisions.shortfall > 0
        : !rule.itemId ||
          (!hasItem(state, rule.itemId) &&
            !(rule.id === "omens-schism" && publicIdentityCovenant));
    if (!triggered) return;

    risks.push({
      id: rule.id,
      source: "special-crew",
      severity: rule.severity,
      crewIds: [...rule.crewIds],
      ...(rule.relationshipId
        ? { relationshipId: rule.relationshipId }
        : {}),
      ...(rule.itemId ? { mitigationItemId: rule.itemId } : {}),
      title: rule.title,
      description: rule.description,
    });
  });

  return risks;
}

export type CrewDispatchPreview = {
  requestedCrewIds: CrewId[];
  assignedCrewIds: CrewId[];
  unavailableCrewIds: CrewId[];
  domain: CrewDispatchDomain;
  available: boolean;
  baseScore: number;
  relationshipModifier: number;
  cargoModifier: number;
  totalScore: number;
  relationships: ActiveCrewRelationshipEffect[];
  cargoSupports: CrewCargoSupport[];
  risks: FleetOperationalRisk[];
};

/**
 * Scores a selected crew team for a route, rescue, or confrontation.  Active
 * bonds help only when both people are sent; active tensions impose friction.
 */
export function previewCrewDispatch(
  state: OperationalFleetState,
  crewIds: readonly CrewId[],
  domain: CrewDispatchDomain,
): CrewDispatchPreview {
  const requestedCrewIds = [...new Set(crewIds)];
  const unavailableCrewIds = requestedCrewIds.filter(
    (crewId) => state.crew[crewId] !== "aboard",
  );
  const assignedCrewIds = requestedCrewIds.filter(
    (crewId) => state.crew[crewId] === "aboard",
  );
  const selected = new Set(assignedCrewIds);
  const available = requestedCrewIds.length > 0 && unavailableCrewIds.length === 0;
  const relationships = activeCrewRelationshipEffects(state).filter((effect) =>
    effect.crew.every((crewId) => selected.has(crewId)),
  );
  const cargoSupports = activeCrewCargoSupports(state, assignedCrewIds).filter(
    (support) => support.domain === domain,
  );
  const baseScore = assignedCrewIds.reduce(
    (total, crewId) =>
      total + (CREW_OPERATIONAL_PROFILES[crewId].dispatch[domain] ?? 0),
    0,
  );
  const relationshipModifier = relationships.reduce(
    (total, effect) => total + effect.dispatchModifier,
    0,
  );
  const cargoModifier = cargoSupports.reduce(
    (total, support) => total + support.bonus,
    0,
  );
  const risks = assessFleetOperationalRisks(state).filter(
    (risk) =>
      risk.crewIds.length === 0 ||
      risk.crewIds.some((crewId) => selected.has(crewId)),
  );

  return {
    requestedCrewIds,
    assignedCrewIds,
    unavailableCrewIds,
    domain,
    available,
    baseScore: available ? baseScore : 0,
    relationshipModifier: available ? relationshipModifier : 0,
    cargoModifier: available ? cargoModifier : 0,
    totalScore: available
      ? Math.max(0, baseScore + relationshipModifier + cargoModifier)
      : 0,
    relationships,
    cargoSupports,
    risks,
  };
}

export type FleetOperationalReport = {
  cargo: CargoLoadReport;
  provisions: ProvisionReport;
  relationships: ActiveCrewRelationshipEffect[];
  supports: CrewCargoSupport[];
  risks: FleetOperationalRisk[];
};

export function buildFleetOperationalReport(
  state: OperationalFleetState,
): FleetOperationalReport {
  return {
    cargo: cargoLoadReport(state),
    provisions: provisionReport(state),
    relationships: activeCrewRelationshipEffects(state),
    supports: activeCrewCargoSupports(state),
    risks: assessFleetOperationalRisks(state),
  };
}

export function applyFleetEffects(
  state: FleetState,
  effects: FleetEffect[] = [],
  context: { scene?: string } = {},
): FleetState & { events: FleetEvent[] } {
  const crew = { ...state.crew };
  const cargo = { ...state.cargo };
  const crewLosses = { ...state.crewLosses };
  const events: FleetEvent[] = [];

  const loseCrew = (crewIds: CrewId[], causeId: CrewLossCauseId) => {
    crewIds.forEach((crewId) => {
      if (crew[crewId] !== "aboard") return;
      const departed = CREW_LOSS_CATALOG[causeId].kind === "departed";
      crew[crewId] = departed ? "departed" : "dead";
      crewLosses[crewId] = {
        causeId,
        scene: context.scene ?? "未記名海域",
      };
      events.push({
        type: departed ? "crew-departed" : "crew-lost",
        crewId,
        causeId,
        text:
          CREW_CATALOG[crewId].name +
          "｜" +
          CREW_LOSS_CATALOG[causeId].label,
      });
    });
  };

  effects.forEach((effect) => {
    if (effect.type === "recruit") {
      if (crew[effect.crewId] !== "absent") return;
      const requiredBerths = requiredCrewBerthsForRecruitment(
        { crew },
        effect.crewId,
      );
      if (requiredBerths > 0) {
        events.push({
          type: "crew-waiting",
          crewId: effect.crewId,
          text:
            CREW_CATALOG[effect.crewId].name +
            "正在舷梯等待；必須先釋出 " +
            requiredBerths +
            " 個船位",
        });
        return;
      }
      crew[effect.crewId] = "aboard";
      events.push({
        type: "crew-joined",
        crewId: effect.crewId,
        text:
          CREW_CATALOG[effect.crewId].name +
          "佔用 " +
          CREW_BERTH_COSTS[effect.crewId] +
          " 個船位，加入船員區",
      });
      return;
    }

    if (effect.type === "kill") {
      loseCrew(effect.crewIds, effect.causeId);
      return;
    }

    if (effect.type === "casualties") {
      const pool = effect.candidates ?? CASUALTY_ORDER;
      const victims = pool
        .filter((crewId) => crew[crewId] === "aboard")
        .slice(0, Math.max(0, effect.count));
      loseCrew(victims, effect.causeId);
      return;
    }

    if (effect.type === "clearCargo") {
      (Object.keys(cargo) as ItemId[]).forEach((itemId) => {
        const amount = cargo[itemId] ?? 0;
        if (amount <= 0) return;
        delete cargo[itemId];
        events.push({
          type: "item-out",
          text: CARGO_CATALOG[itemId].name + "沉入海中",
        });
      });
      return;
    }

    const current = cargo[effect.itemId] ?? 0;
    if (effect.amount > 0) {
      const isNewSlot = current <= 0;
      const usedSlots = (Object.keys(cargo) as ItemId[]).filter(
        (itemId) => (cargo[itemId] ?? 0) > 0,
      ).length;
      if (isNewSlot && usedSlots >= CARGO_CAPACITY) {
        events.push({
          type: "cargo-full",
          text: "貨艙已滿，未能收下" + CARGO_CATALOG[effect.itemId].name,
        });
        return;
      }
      cargo[effect.itemId] = current + effect.amount;
      events.push({
        type: "item-in",
        text: CARGO_CATALOG[effect.itemId].name + "收入貨艙",
      });
      return;
    }

    const used = Math.min(current, Math.abs(effect.amount));
    if (used <= 0) return;
    const remaining = current - used;
    if (remaining > 0) cargo[effect.itemId] = remaining;
    else delete cargo[effect.itemId];
    events.push({
      type: "item-out",
      text: CARGO_CATALOG[effect.itemId].name + "已消耗",
    });
  });

  events.forEach((event) => {
    if (event.type !== "crew-waiting" || !event.crewId) return;
    if (crew[event.crewId] !== "absent") return;
    if (requiredCrewBerthsForRecruitment({ crew }, event.crewId) > 0) return;
    crew[event.crewId] = "aboard";
    event.type = "crew-joined";
    event.text =
      CREW_CATALOG[event.crewId].name +
      "佔用 " +
      CREW_BERTH_COSTS[event.crewId] +
      " 個船位，加入船員區";
  });

  return { crew, cargo, crewLosses, events };
}

const CREW_EPILOGUES: Record<CrewId, Record<EndingId, string>> = {
  eurylocus: {
    e1: "回到港口議事席，專門質疑國王的遠航命令；伊薩卡第一次把反對寫進航海法。",
    e2: "在第一個冬天交回短劍，拒絕成為血色王座的近衛，夜裡獨自離港。",
    e3: "召集船員第一次在沒有船長時表決，接過臨時船長的位置，帶船向東。",
    e4: "抱住碎舵漂過三日，最後被商船救起；他餘生只說海沒有承認任何王。",
    e5: "成為歸航議會的反對席，任何戰爭都必須先由他讀出船員可能付出的代價。",
    e6: "坐在沒有神席的公議桌前，專職追問每條漂亮法令由誰付出代價；反對終於不再只是船長的麻煩。",
    e7: "登上第十三艘船，替每座新港保留拒絕開戰的表決；他說沒有王旗的航線才需要最誠實的異議。",
  },
  polites: {
    e1: "不再替國王尋找可掠奪的海岸，轉而帶領失蹤船隻的搜救隊。",
    e2: "在宮殿陰影裡守了一季，最終把盔甲掛在城門，回到沒有旗幟的鄉村。",
    e3: "從卡呂普索島北岸找到一股向東的暖流，成為無王返航的第一名斥候。",
    e4: "抓住一塊刻有伊薩卡字樣的船板獲救，卻再也不替英雄探查陌生島嶼。",
    e5: "負責陌生海岸與救援航線，規定斥候永遠可以拒絕船長的第二次登岸命令。",
    e6: "成為議會第一位海岸證人，要求每次遠航先列出能撤離的人；勇敢不再由最先上岸的人獨自證明。",
    e7: "替第十三艘船探查沒有國王的港灣，總帶回兩份地圖：一份寫靠岸的方法，一份寫安全離開的方法。",
  },
  perimedes: {
    e1: "在港邊開設航海學堂，把暗流與回頭風教給從未上過戰場的孩子。",
    e2: "趁血洗後的退潮駛走最後一艘黑船，終身沒有再進伊薩卡港。",
    e3: "依星位與浪重重畫歸途，多年後把一艘沒有國王的船帶回伊薩卡。",
    e4: "以斷槳撐過漩渦，獲救後將海神收債的精確潮時刻在港牆上。",
    e5: "建立由多名舵手共同校驗的航海學校，讓讀浪者的判斷可以推翻王的衝動。",
    e6: "把潮汐、糧秣與船員意見畫成同一張公開圖表，讓每次出航都能被質疑、被修正，也被共同承擔。",
    e7: "與願意學航海的每個人輪流掌舵；第十三艘船不再有唯一舵手，但所有人都學會看懂回頭風。",
  },
  elpenor: {
    e1: "活著走下桅杆後成為造船匠，所有新船都替最年輕的水手留下安全繩。",
    e2: "拒絕在染血的宮殿屋頂守望，拆下自己的梯子，跟商隊離開伊薩卡。",
    e3: "用女神島上的杉木重造主桅，讓同伴有一艘能離開永生誘惑的船。",
    e4: "在雷光中抱緊斷桅奇蹟生還，從此每一根桅木都刻上失蹤者姓名。",
    e5: "主管船塢安全，禁止任何船長讓醉酒或疲憊的少年獨自值夜。",
    e6: "負責替議會造一張能圍坐眾人的長桌；他把安全繩結刻在桌腳，提醒所有人制度也要先保護最年輕的人。",
    e7: "成了第十三艘船的桅手與修船匠，每到一港就教少年打安全繩，然後讓他們自己選擇要不要登船。",
  },
  eurybates: {
    e1: "寫下沒有刪去失敗者的航海誌，並把副本放進港口公庫供所有人查閱。",
    e2: "拒絕替王座撰寫無瑕勝利史，把空白卷軸留在血跡旁後離去。",
    e3: "帶走完整航海誌返鄉，讓佩涅洛佩知道奧德修斯是自己選擇留下。",
    e4: "把航海誌封進油布浮箱；他獲救後，第一件事是補上沉船者的最後一頁。",
    e5: "成為歸航議會書記，每一項徵糧、出航與戰爭都必須留下船員署名。",
    e6: "保管第一部公開航海簿，連神諭被否決的理由也逐字記下；伊薩卡第一次能查到權力曾如何改變主意。",
    e7: "把第十三艘船的每一次表決抄成可帶走的卷軸，讓每座港都能知道：離開不是失蹤，而是被好好記錄的選擇。",
  },
  antiphus: {
    e1: "把戰弓改成港口救生索發射器，教年輕弓手先救落水者、再瞄準敵人。",
    e2: "在最後一次屠殺後折斷弓臂，帶著家人搬到王權箭程之外。",
    e3: "用僅剩的箭獵食養活造筏隊，直到所有人都能離開女神的海岸。",
    e4: "靠一支纏住漂木的箭索存活；返鄉後再也沒有把箭頭指向人。",
    e5: "負責海岸防衛，但任何放箭命令都必須由三名非軍人共同簽署。",
    e6: "把王宮武器庫改成救援庫，弓弦與箭索只用來拉回落水者；他在公議桌旁守著不讓恐懼先拿到武器。",
    e7: "把弓留在伊薩卡，帶著救生索登上第十三艘船；他說最遠的航線先要知道怎麼把人拉回甲板。",
  },
  ianthe: {
    e1: "在港口開設醫舍，用白蓮苦鹽治療失眠、戰傷與不願被遺忘的人。",
    e2: "替敵我雙方包紮到血乾，天亮前帶著藥箱離開王宮與新的戰爭。",
    e3: "讓造筏隊熬過傷口與飢餓；她不保證船長回來，只保證活人能回去。",
    e4: "以蓮鹽維持清醒抓住浮木，被漁船救起後建立沉船者醫舍。",
    e5: "主持不問身分的港口醫舍，醫療不再依照王、奴隸或外鄉人的位置排序。",
    e6: "主持沒有神授特權的醫療席，要求每個危險計畫先寫下傷者由誰照顧；她讓預防成為法律的一部分。",
    e7: "在第十三艘船上開設小小醫艙，從不問誰屬於哪座島；她把願意回家與願意繼續走的人都照顧到靠岸。",
  },
  polyphemus: {
    e1: "住在伊薩卡北崖牧羊，以巨石築起防波堤，始終不踏進王宮。",
    e2: "折斷受封長矛，在血乾以前離開港口，回到只聽得見羊鈴的海崖。",
    e3: "一肩推開困住木筏的礁石，把凡人送離女神島，自己沿海床步行遠去。",
    e4: "父親的浪把他送回礁島；他沒有再請求復仇，只替沉船者堆起石塚。",
    e5: "為港口築成巨石防波堤，並在議會保留一個從前被叫作怪物的席位。",
    e6: "以巨石替公議廳築起沒有王座的圓牆，仍保留那個曾被稱為怪物的席位，讓每個被恐懼排除的人都能發言。",
    e7: "替第十三艘船推開最危險的礁門，從不踏上指揮台；他的力量終於只替願意同行的人守住回頭路。",
  },
  circe: {
    e1: "治癒最後一批傷者後返回埃埃亞島，此後每年送來一箱沒有附帶咒語的藥草。",
    e2: "在大廳血跡凝固前化作海鳥離船，從此不再替奧德修斯解任何咒。",
    e3: "解開卡呂普索籠罩海岸的迷霧，替船員指出一條不需要永生也能離開的路。",
    e4: "化作海鳥飛出浪牆，銜走一片銘名桅木，讓死者仍有東西抵達岸上。",
    e5: "替港口醫舍守住藥草與隔離線，並把變形術只用在阻止瘟疫蔓延。",
    e6: "把魔法的代價寫進公開條文，任何法器都得由受影響的人同意；她第一次讓咒術接受凡人的質問。",
    e7: "在新船的藥圃種下不會逼人變形的草，偶爾隨船航行，卻從不替任何人決定哪一座島才是家。",
  },
  ligeia: {
    e1: "住進潮汐塔，把死者姓名唱成入港歌；她的聲音第一次使人靠岸而非觸礁。",
    e2: "在血乾以前跳回海裡，此後每逢伊薩卡戰船出港，海面便完全無歌。",
    e3: "唱出只有舵手聽得見的回流，帶領無王之船穿過卡呂普索島外的霧。",
    e4: "回到海中，從此不唱誘惑，只在暴風夜逐一唱出沉船者的名字。",
    e5: "主持潮汐塔，將賽蓮歌譜變成所有漁民都能讀懂的公共海圖。",
    e6: "在公議開始前唱出每條法令可能吞沒的名字；她的歌不再讓人服從，卻讓沉默的人終於被聽見。",
    e7: "把潮歌教給每一座靠岸的港，讓第十三艘船不用王的通行令也能被辨認、被歡迎，或被坦然拒絕。",
  },
  nausithous: {
    e1: "完成最後一次護航後建立費埃克斯—伊薩卡航線，讓兩座港口每月互通消息。",
    e2: "載走不願效忠血色王座的家眷，將他們安全送往費埃克斯人的海岸。",
    e3: "接下船舵，依費埃克斯人的無星航法，把沒有國王的船送回伊薩卡。",
    e4: "乘船尾殘片穿過浪牆，獲救後封存那條航線，不再讓任何船追逐神怒。",
    e5: "把費埃克斯無星航法帶進公共航海學校，也成為伊薩卡第一位外鄉議員。",
    e6: "負責把遠方港口的消息帶進公議廳，提醒伊薩卡的法律不能只替本島的人畫航線。",
    e7: "在第十三艘船上教人用無星航法找方向；他從不替誰選港，只確保每個人都有能安全抵達的水道。",
  },
  cassandra: {
    e1: "在議事場得到公開席位；她的警告第一次被完整記錄，也第一次能改變決定。",
    e2: "拒絕替血色王座祝福，把紅線繫在宮門，帶著願意相信她的人離城。",
    e3: "沒有承諾奧德修斯會回來，只準確指出船員能回家的風，然後親自登船。",
    e4: "以紅線綁住漂木生還；那條線先於她漂上伊薩卡，成為第一則可信的噩耗。",
    e5: "取得『警告未被完整聽完前不得表決』的權利，成為歸航議會的先見席。",
    e6: "預言終於有了可被追問的席位；她把每個最壞未來攤在桌上，卻讓眾人一起選擇要承擔、要改寫的那一條。",
    e7: "把紅線綁在第十三艘船的空白航圖上；她預見岔路，卻永遠把筆交給真正要走那條路的人。",
  },
  eidothea: {
    e1: "在伊薩卡潮岸豎起法羅斯石標，替迷航者讀出海神也無法任意改寫的退潮時刻。",
    e2: "看見王宮染血後吹響潮貝離船，回到法羅斯島，不再向奧德修斯透露海路。",
    e3: "以潮貝喚出離島暗流，帶船員離開永生海岸；自己則留下確保最後一艘筏啟航。",
    e4: "化入父親普洛透斯變出的海霧而生還，此後每逢沉船便替死者指引回岸的潮線。",
    e5: "成為歸航議會的潮汐席，任何遠航都須先備妥返程糧秣與失事者的救援航線。",
    e6: "在公議桌上放下一碗海水，要求所有遠航計畫先說清楚返程、糧秣與救援；海的真相不再只屬於神。",
    e7: "為第十三艘船保存不寫在王室海圖上的潮路，讓任何想離開或回來的人都不必向神或國王乞求方向。",
  },
  mentes: {
    e1: "在慶典黎明卸下門忒斯的凡人面容，雅典娜只留下那枚梟羽，讓伊薩卡知道這次歸航也由凡人的選擇完成。",
    e2: "拒絕替血洗披上神意的外衣，在王宮屋脊顯露灰眼真身；從此奧德修斯的祈禱再也沒有得到她的回答。",
    e3: "把最後一道離島計策寫在橄欖皮上交給船員，隨後化成海燕離去，讓沒有英雄的眾人親自選出船長。",
    e4: "以青銅盾替兩名水手擋住雷火後消失於浪牆；倖存者只撈到一根乾燥梟羽，證明神也曾替凡人付出代價。",
    e5: "不以女神身分占據議席，而讓門忒斯成為公開職稱：任何出航者都可擔任質疑權力、拆解神諭的灰眼謀士。",
    e6: "卸下神意的最後一道面具，卻保留質疑權力的門忒斯職稱；她坐在眾人之外，確保沒有預言再被當成命令。",
    e7: "把青銅眼留給第十三艘船的輪值謀士；她不再領航，只在所有人忘了彼此能拒絕時，提醒他們看向甲板。",
  },
  neoptolemus: {
    e1: "把父親的長槍熔成港門門閂，轉而訓練護航隊；他第一次因守住一條生命而非攻下一座城被人記住。",
    e2: "在宮殿血泊裡看見另一個特洛伊，拒絕再替英雄之名殺人，獨自乘小艇返回斯庫羅斯尋找沒有戰歌的家。",
    e3: "以長槍撐起造筏棚架，帶領年輕船員離開永生島；他不再自稱阿基里斯之子，只報上自己的名字。",
    e4: "抓住浪裡一根巨木衝出雷海，獲救後在槍柄刻滿沉船者姓名，從此每次拔槍前都先讀一遍。",
    e5: "擔任歸航議會的岸防官，但接受非軍人席否決任何復仇遠征；那柄最鋒利的槍終於學會停在命令之前。",
    e6: "把阿基里斯之子的長槍交給公開兵庫，接受任何平民席否決；他終於明白勇敢也包含讓別人阻止自己。",
    e7: "留在第十三艘船的最後一列槳位，不再領兵；每次靠岸，他先問誰不想上岸，再替那個人守住位置。",
  },
  nausicaa: {
    e1: "以費埃克斯使節身分留在伊薩卡，開設不問來歷的旅人之家；任何濕透的陌生人都能先得到衣服與麵包。",
    e2: "護送宮殿裡的孩子與傷者登上中立船，隨後封閉兩國王室航線，直到伊薩卡願意為血洗接受審判。",
    e3: "把自己的白紗撕成船帆標記，引導筏隊穿過無風海；她選擇與返鄉者同行，而非等待故事裡的英雄來求婚。",
    e4: "靠費埃克斯人的浮布袋撐過巨浪，回國後建立海難接待所，將每一位無名漂流者都當作可能歸來的親人。",
    e5: "成為兩島間第一位常駐使節，堅持任何同行與去留都由本人選擇；婚盟不再是國王交換航路的條件。",
    e6: "把旅人之家的門開到議事廳旁，讓每個受法律影響的陌生人都能先有座位、衣服與說話的時間。",
    e7: "成了第十三艘船與各港之間的使節，從不替任何人談婚盟或效忠，只替想同行的人確認那是自己的決定。",
  },
  telemachus: {
    e1: "與父親並肩走入港口，卻拒絕只做王位的影子；他召集同齡船員成立議席，讓歸來者也必須回答留下者的質問。",
    e2: "在王宮殺戮後放下祖傳弓，帶著願意離開的人重建岸村；他沒有繼承血色王座，也沒有再追逐父親的傳說。",
    e3: "接受船員推選而非血統任命，帶筏隊離開女神海岸；第一次掌舵時，他選擇的方向與父親完全不同。",
    e4: "用祖傳弓弦綁住三名落水者，自己最後才攀上殘骸；返鄉後，他把王子的稱號刻進沉船者石碑最下方。",
    e5: "在歸航議會保留年輕席，也讓每個年輕人自由決定同行或離岸；伊薩卡的未來第一次不由缺席的父親安排。",
    e6: "放下繼承人的席位，改為主持年輕人的公開問答；他要求每一項長輩的計畫都先回答誰能說不。",
    e7: "隨第十三艘船走過幾座港，又回伊薩卡幾次；他終於把父親的名字放在自己的名字旁邊，而不是前面。",
  },
};

export type SurvivorEpilogue = {
  crewId: CrewId;
  name: string;
  role: string;
  sigil: string;
  text: string;
};

export function buildSurvivorEpilogues(
  state: Pick<FleetState, "crew">,
  endingId: EndingId,
): SurvivorEpilogue[] {
  return aboardCrew(state).map((crewId) => ({
    crewId,
    name: CREW_CATALOG[crewId].name,
    role: CREW_CATALOG[crewId].role,
    sigil: CREW_CATALOG[crewId].sigil,
    text: CREW_EPILOGUES[crewId][endingId],
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function normalizeFleetState(value: unknown): FleetState {
  const initialCrew = createInitialCrew();
  const initialCargo = createInitialCargo();
  const initialLosses = createInitialCrewLosses();
  if (!isRecord(value)) {
    return { crew: initialCrew, cargo: initialCargo, crewLosses: initialLosses };
  }

  const crewSource = isRecord(value.crew) ? value.crew : null;
  const cargoSource = isRecord(value.cargo) ? value.cargo : null;
  const lossSource = isRecord(value.crewLosses) ? value.crewLosses : null;

  const crew = crewSource ? { ...initialCrew } : initialCrew;
  if (crewSource) {
    (Object.keys(CREW_CATALOG) as CrewId[]).forEach((crewId) => {
      const status = crewSource[crewId];
      if (
        status === "absent" ||
        status === "aboard" ||
        status === "departed" ||
        status === "dead"
      ) {
        crew[crewId] = status;
      }
    });
  }

  const crewLosses: CrewLossLedger = {};
  (Object.keys(CREW_CATALOG) as CrewId[]).forEach((crewId) => {
    const saved = lossSource?.[crewId];
    if (
      crew[crewId] === "dead" &&
      isRecord(saved) &&
      isCrewLossCauseId(saved.causeId) &&
      CREW_LOSS_CATALOG[saved.causeId].kind === "departed"
    ) {
      crew[crewId] = "departed";
    }
    if (crew[crewId] !== "dead" && crew[crewId] !== "departed") return;
    if (isRecord(saved) && isCrewLossCauseId(saved.causeId)) {
      crewLosses[crewId] = {
        causeId: saved.causeId,
        scene:
          typeof saved.scene === "string" && saved.scene.trim()
            ? saved.scene.slice(0, 80)
            : "未記名海域",
      };
      return;
    }
    crewLosses[crewId] = {
      causeId:
        crew[crewId] === "departed"
          ? "dismissedForBerth"
          : "legacyUnknown",
      scene: "舊航程",
    };
  });

  const cargo: CargoHold = cargoSource ? {} : initialCargo;
  if (cargoSource) {
    Object.entries(cargoSource).forEach(([itemId, amount]) => {
      if (!isItemId(itemId) || typeof amount !== "number" || amount <= 0) return;
      if (occupiedCargoSlots({ cargo }) >= CARGO_CAPACITY) return;
      cargo[itemId] = Math.floor(amount);
    });
  }

  return { crew, cargo, crewLosses };
}
