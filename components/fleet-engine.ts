export type CrewStatus = "absent" | "aboard" | "dead";

export type CrewProfile = {
  name: string;
  role: string;
  origin: string;
  kind: "mortal" | "mythic";
  trait: string;
  sigil: string;
};

export const CREW_CATALOG = {
  eurylocus: {
    name: "歐律洛科斯",
    role: "副手",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "敢在眾人沉默時質疑船長",
    sigil: "副",
  },
  polites: {
    name: "波呂忒斯",
    role: "斥候",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "總是第一個踏上陌生海岸",
    sigil: "斥",
  },
  perimedes: {
    name: "佩里梅德斯",
    role: "舵手",
    origin: "薩摩斯",
    kind: "mortal",
    trait: "能從浪的重量辨認暗流",
    sigil: "舵",
  },
  elpenor: {
    name: "埃爾佩諾",
    role: "桅手",
    origin: "阿卡迪亞",
    kind: "mortal",
    trait: "最年輕，也最不怕爬上斷桅",
    sigil: "桅",
  },
  eurybates: {
    name: "歐律巴忒斯",
    role: "傳令者",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "記得每一道命令由誰付出代價",
    sigil: "令",
  },
  antiphus: {
    name: "安提福斯",
    role: "弓手",
    origin: "伊薩卡",
    kind: "mortal",
    trait: "在搖晃甲板上仍能射中繩結",
    sigil: "弓",
  },
  ianthe: {
    name: "伊安瑟",
    role: "蓮島醫者",
    origin: "食蓮者之島",
    kind: "mortal",
    trait: "能把遺忘調成救命的藥",
    sigil: "醫",
  },
  polyphemus: {
    name: "波呂斐摩斯",
    role: "獨眼守衛",
    origin: "巨人島",
    kind: "mythic",
    trait: "一人便能替整艘船拉住風暴",
    sigil: "眼",
  },
  circe: {
    name: "瑟西",
    role: "女巫航士",
    origin: "埃埃亞島",
    kind: "mythic",
    trait: "能看見人心在變成野獸前的模樣",
    sigil: "巫",
  },
  ligeia: {
    name: "利姬亞",
    role: "賽蓮歌者",
    origin: "白骨海峽",
    kind: "mythic",
    trait: "她的歌既是誘惑，也是潮汐圖",
    sigil: "歌",
  },
  nausithous: {
    name: "瑙西托奧斯",
    role: "費埃克斯領航員",
    origin: "斯刻里亞",
    kind: "mortal",
    trait: "從不向旅人追問不願說的過去",
    sigil: "航",
  },
} as const satisfies Record<string, CrewProfile>;

export type CrewId = keyof typeof CREW_CATALOG;
export type CrewRoster = Record<CrewId, CrewStatus>;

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
} as const satisfies Record<string, CargoProfile>;

export type ItemId = keyof typeof CARGO_CATALOG;
export type CargoHold = Partial<Record<ItemId, number>>;

export type FleetState = {
  crew: CrewRoster;
  cargo: CargoHold;
};

export type FleetEvent = {
  type: "crew-joined" | "crew-lost" | "item-in" | "item-out" | "cargo-full";
  text: string;
};

export type FleetEffect =
  | { type: "recruit"; crewId: CrewId }
  | { type: "kill"; crewIds: CrewId[] }
  | { type: "casualties"; count: number; candidates?: CrewId[] }
  | { type: "item"; itemId: ItemId; amount: number }
  | { type: "clearCargo" };

export const CARGO_CAPACITY = 8;

const CASUALTY_ORDER: CrewId[] = [
  "antiphus",
  "eurybates",
  "elpenor",
  "perimedes",
  "polites",
  "eurylocus",
  "ianthe",
  "nausithous",
  "ligeia",
  "polyphemus",
  "circe",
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
  };
}

export function createInitialCargo(): CargoHold {
  return { rations: 2, trojanEmber: 1 };
}

export function isCrewId(value: unknown): value is CrewId {
  return typeof value === "string" && value in CREW_CATALOG;
}

export function isItemId(value: unknown): value is ItemId {
  return typeof value === "string" && value in CARGO_CATALOG;
}

export function hasCrew(state: FleetState, crewId: CrewId) {
  return state.crew[crewId] === "aboard";
}

export function hasItem(state: FleetState, itemId: ItemId, amount = 1) {
  return (state.cargo[itemId] ?? 0) >= amount;
}

export function aboardCrew(state: FleetState) {
  return (Object.keys(CREW_CATALOG) as CrewId[]).filter(
    (crewId) => state.crew[crewId] === "aboard",
  );
}

export function occupiedCargoSlots(state: FleetState) {
  return (Object.keys(CARGO_CATALOG) as ItemId[]).filter(
    (itemId) => (state.cargo[itemId] ?? 0) > 0,
  ).length;
}

export function applyFleetEffects(
  state: FleetState,
  effects: FleetEffect[] = [],
): FleetState & { events: FleetEvent[] } {
  const crew = { ...state.crew };
  const cargo = { ...state.cargo };
  const events: FleetEvent[] = [];

  const loseCrew = (crewIds: CrewId[]) => {
    crewIds.forEach((crewId) => {
      if (crew[crewId] !== "aboard") return;
      crew[crewId] = "dead";
      events.push({
        type: "crew-lost",
        text: CREW_CATALOG[crewId].name + "殞落，從船員區除名",
      });
    });
  };

  effects.forEach((effect) => {
    if (effect.type === "recruit") {
      if (crew[effect.crewId] !== "absent") return;
      crew[effect.crewId] = "aboard";
      events.push({
        type: "crew-joined",
        text: CREW_CATALOG[effect.crewId].name + "加入船員區",
      });
      return;
    }

    if (effect.type === "kill") {
      loseCrew(effect.crewIds);
      return;
    }

    if (effect.type === "casualties") {
      const pool = effect.candidates ?? CASUALTY_ORDER;
      const victims = pool
        .filter((crewId) => crew[crewId] === "aboard")
        .slice(0, Math.max(0, effect.count));
      loseCrew(victims);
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

  return { crew, cargo, events };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function normalizeFleetState(value: unknown): FleetState {
  const initialCrew = createInitialCrew();
  const initialCargo = createInitialCargo();
  if (!isRecord(value)) return { crew: initialCrew, cargo: initialCargo };

  const crewSource = isRecord(value.crew) ? value.crew : null;
  const cargoSource = isRecord(value.cargo) ? value.cargo : null;

  const crew = crewSource ? { ...initialCrew } : initialCrew;
  if (crewSource) {
    (Object.keys(CREW_CATALOG) as CrewId[]).forEach((crewId) => {
      const status = crewSource[crewId];
      if (status === "absent" || status === "aboard" || status === "dead") {
        crew[crewId] = status;
      }
    });
  }

  const cargo: CargoHold = cargoSource ? {} : initialCargo;
  if (cargoSource) {
    Object.entries(cargoSource).forEach(([itemId, amount]) => {
      if (!isItemId(itemId) || typeof amount !== "number" || amount <= 0) return;
      if (occupiedCargoSlots({ crew, cargo }) >= CARGO_CAPACITY) return;
      cargo[itemId] = Math.floor(amount);
    });
  }

  return { crew, cargo };
}
