from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def replace_once(path: str, old: str, new: str) -> None:
    file_path = ROOT / path
    text = file_path.read_text(encoding="utf-8")
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one match, found {count}: {old[:80]!r}")
    file_path.write_text(text.replace(old, new, 1), encoding="utf-8")


replace_once(
    "components/OdysseyGame.tsx",
    '''function buildRomanceEpilogues(state: GameState, endingId: EndingId) {\n  return ROMANCE_PAIRS.filter(\n    (pair) =>\n      state.flags[pair.flag] &&\n      pair.crew.every((crewId) => hasCrew(state, crewId)),\n  ).map((pair) => ({''',
    '''function activeRomancePairs(state: GameState) {\n  return ROMANCE_PAIRS.filter(\n    (pair) =>\n      state.flags[pair.flag] &&\n      pair.crew.every((crewId) => hasCrew(state, crewId)),\n  );\n}\n\nfunction activeRomanceCount(state: GameState) {\n  return activeRomancePairs(state).length;\n}\n\nfunction buildRomanceEpilogues(state: GameState, endingId: EndingId) {\n  return activeRomancePairs(state).map((pair) => ({''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''  const endingId = scene.ending ? (state.sceneId as EndingId) : null;\n  const survivorEpilogues = endingId\n    ? buildSurvivorEpilogues(state, endingId)\n    : [];\n  const romanceEpilogues = endingId\n    ? buildRomanceEpilogues(state, endingId)\n    : [];''',
    '''  const endingId = scene.ending ? state.sceneId : null;\n  const epilogueEndingId =\n    endingId && ["e1", "e2", "e3", "e4", "e5"].includes(endingId)\n      ? (endingId as EndingId)\n      : null;\n  const survivorEpilogues = epilogueEndingId\n    ? buildSurvivorEpilogues(state, epilogueEndingId)\n    : [];\n  const romanceEpilogues = epilogueEndingId\n    ? buildRomanceEpilogues(state, epilogueEndingId)\n    : [];''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''  ce09: {\n    art: {''',
    '''  vi01: {\n    art: {\n      file: "witch-underworld.png",\n      caption: "紅線穿過三道青銅刻度，尚未發生的代價第一次在選擇之前留下重量。",\n      sigil: "三衡",\n      focal: "58% 51%",\n    },\n    index: 15,\n    chapter: "隱藏岔歌｜命運刻度",\n    location: "無月航圖桌",\n    title: "三枚不肯落下的石子",\n    body: [\n      "卡珊德拉把紅線纏上航圖，門忒斯則取出三枚刻著眼、心與浪的青銅石。預言能看見代價，智慧卻必須把代價交給所有人閱讀。",\n      "若兩人的方法被校準在同一只盤上，往後每個選項都會顯示三值的直接增減；但被看見的數字，仍不會揭露人物真正的反應。",\n    ],\n    choices: [\n      {\n        label: "讓先見與灰眼共同校準三衡盤",\n        detail: "把數值變化公開給全船，仍保留命運沒有寫出的部分。",\n        tag: "稀有神物",\n        outcome: {\n          next: "s16",\n          delta: { wit: 1, hearts: 1 },\n          flags: ["moiraDialAttuned", "openConsequences"],\n          effects: [{ type: "item", itemId: "moiraDial", amount: 1 }],\n          result: "三枚石子終於同時落下。此後每道命令旁都會浮出智、心、怒的增減，卻沒有人誤以為數字就是全部的真相。",\n        },\n      },\n      {\n        label: "把青銅石投入海中，不讓預知取代選擇",\n        detail: "不知道代價，也可能是凡人自由的一部分。",\n        outcome: {\n          next: "s16",\n          delta: { hearts: 1, wrath: -1 },\n          flags: ["moiraDialRefused"],\n          result: "三枚石子沉入黑水。卡珊德拉仍會說出最壞的可能，門忒斯也不再替它標上看似精確的數字。",\n        },\n      },\n    ],\n  },\n  ce09: {\n    art: {''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''  e1: {\n    art: {''',
    '''  ro02: {\n    art: {\n      file: "crew-rivalry.png",\n      caption: "兩對相愛者把四盞燈掛在同一根橫桅，船規第一次保護一段不屬於王的未來。",\n      sigil: "四燈",\n      focal: "76% 52%",\n    },\n    index: 18,\n    chapter: "隱藏岔歌｜相愛者公約",\n    location: "伊薩卡外海的無王夜哨",\n    title: "四盞不肯熄滅的燈",\n    body: [\n      "甲板上已不只一段情愫得到名字。相愛者要求一條新船規：任何王、家族或戰爭，都不能把其中一人當成控制另一人的繩索。",\n      "這份公約會讓人心在極端時不再反噬，但也可能使整艘船開始把彼此而不是故土視為真正的家。",\n    ],\n    choices: [\n      {\n        label: "把四盞燈寫進船規，承認相愛者彼此擁有最後的拒絕權",\n        detail: "忠誠可以抵達極值，但任何人仍能對王與群體說不。",\n        outcome: {\n          next: "s19",\n          delta: { hearts: 2, wrath: -1 },\n          flags: ["loversCharter", "shipBecomesHome"],\n          result: "公約被釘在主桅下。人心高漲，卻不再要求沉默；四盞燈從此代表任何人都不能以愛之名奪走另一人的選擇。",\n        },\n      },\n      {\n        label: "把情愫留給靠岸後處理，不讓私情改寫返鄉船規",\n        detail: "船距離伊薩卡只剩一夜，現在不是重建所有秩序的時候。",\n        outcome: {\n          next: "s19",\n          delta: { wit: 1, hearts: -1 },\n          flags: ["loversCharterDeferred"],\n          result: "燈仍亮著，公約卻沒有落墨。相愛者接受最後一夜的秩序，也記住王選擇把他們的未來留到岸上。",\n        },\n      },\n    ],\n  },\n  e1: {\n    art: {''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''    choices: [\n      {\n        label: "殺死所有求婚者與協助者",''',
    '''    choices: [\n      {\n        label: "把王冠、神諭與最後一支箭一同放上公議桌",\n        detail: "讓神與王都退出最後裁決，只留下所有人能讀懂的代價。",\n        tag: "隱藏結局",\n        visible: (state) =>\n          hasItem(state, "moiraDial") &&\n          state.flags.moiraDialAttuned &&\n          state.flags.greyCouncil &&\n          state.flags.poseidonAppeased &&\n          state.flags.publicOdyssey &&\n          hasCrew(state, "mentes") &&\n          hasCrew(state, "cassandra") &&\n          state.stats.wit >= 8 &&\n          state.stats.hearts >= 7 &&\n          state.stats.wrath <= 2,\n        outcome: {\n          next: "e6",\n          delta: { wrath: -1 },\n          result: "三衡盤停在桌心，卡珊德拉先說出最壞的未來，門忒斯再把神諭拆成每個人都能質疑的條文。你放下王冠，最後一支箭沒有主人。",\n        },\n      },\n      {\n        label: "把王位留在岸上，讓相愛者與倖存者共同決定下一座港",\n        detail: "伊薩卡可以成為故鄉，卻不必再次成為所有人的命令。",\n        tag: "隱藏結局",\n        visible: (state) =>\n          state.flags.loversCharter &&\n          state.flags.romanceShieldTriggered &&\n          activeRomanceCount(state) >= 2 &&\n          aboardCrew(state).length >= 5 &&\n          state.stats.hearts === 10 &&\n          state.stats.wrath <= 3,\n        outcome: {\n          next: "e7",\n          delta: { wit: 1 },\n          result: "四盞燈從宮門移回主桅。你沒有命令任何人留下或離開，只把第一張空白航圖交給全船表決。",\n        },\n      },\n      {\n        label: "殺死所有求婚者與協助者",''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''const STORY_DETOURS: readonly StoryDetour[] = [\n  {\n    from: "ci04",''',
    '''const STORY_DETOURS: readonly StoryDetour[] = [\n  {\n    from: "ce08",\n    to: "s16",\n    event: "vi01",\n    when: (state) =>\n      state.flags.mentesKeepsName &&\n      hasCrew(state, "mentes") &&\n      hasCrew(state, "cassandra") &&\n      !hasItem(state, "moiraDial") &&\n      !state.flags.moiraDialRefused,\n  },\n  {\n    from: "ro01",\n    to: "s19",\n    event: "ro01",\n    when: (state) => Boolean(romancePairForState(state)),\n  },\n  {\n    from: "ro01",\n    to: "s19",\n    event: "ro02",\n    when: (state) =>\n      activeRomanceCount(state) >= 2 &&\n      !state.flags.loversCharter &&\n      !state.flags.loversCharterDeferred,\n  },\n  {\n    from: "ci04",''',
)

replace_once(
    "components/OdysseyGame.tsx",
    '''  e5: {\n    art: {\n      file: "endings.png",\n      caption: "宮門由倖存者共同推開，新伊薩卡從眾人的證詞裡開始。",\n      sigil: "新",\n      focal: "75% 50%",\n    },\n    index: 24,\n    chapter: "結局 V",\n    location: "重新打開的宮門",\n    title: "新伊薩卡",\n    body: [\n      "你帶人回來，而不只是自己。倖存者在廣場作證，侵占者歸還土地，佩涅洛佩親手打開宮門。",\n      "吟遊詩人仍唱戰功，但孩子們先學會的是：如何讓一艘船全員返航。",\n    ],\n    choices: [],\n    ending: { number: "V / V", epithet: "最難得的英雄，是讓眾人一起抵達的人。" },\n  },\n};''',
    '''  e5: {\n    art: {\n      file: "endings.png",\n      caption: "宮門由倖存者共同推開，新伊薩卡從眾人的證詞裡開始。",\n      sigil: "新",\n      focal: "75% 50%",\n    },\n    index: 24,\n    chapter: "結局 V",\n    location: "重新打開的宮門",\n    title: "新伊薩卡",\n    body: [\n      "你帶人回來，而不只是自己。倖存者在廣場作證，侵占者歸還土地，佩涅洛佩親手打開宮門。",\n      "吟遊詩人仍唱戰功，但孩子們先學會的是：如何讓一艘船全員返航。",\n    ],\n    choices: [],\n    ending: { number: "V / VII", epithet: "最難得的英雄，是讓眾人一起抵達的人。" },\n  },\n  e6: {\n    art: {\n      file: "endings.png",\n      caption: "王冠、神諭與弓並排留在空桌上，七道不同筆跡替伊薩卡寫下第一條沒有神授的法律。",\n      sigil: "衡",\n      focal: "82% 42%",\n    },\n    index: 24,\n    chapter: "隱藏結局 VI",\n    location: "沒有神席的議事廳",\n    title: "凡人的星圖",\n    body: [\n      "卡珊德拉不再只負責預言災難，門忒斯也不再以女神身分給出唯一答案。三衡盤被嵌進公議桌，每一項決定都必須先公開誰會付出代價。",\n      "你沒有擊敗眾神。你只是讓伊薩卡學會：神諭可以被聽見，卻不能代替凡人共同負責。王冠被封進庫房，最後一支箭則永遠沒有上弦。",\n    ],\n    choices: [],\n    ending: { number: "VI / VII", epithet: "你沒有戰勝神，只讓凡人不再把選擇交給神。" },\n  },\n  e7: {\n    art: {\n      file: "endings.png",\n      caption: "四盞燈在新桅上並列，沒有王旗的船帶著不同故鄉的人駛向尚未命名的港。",\n      sigil: "燈",\n      focal: "90% 54%",\n    },\n    index: 24,\n    chapter: "隱藏結局 VII",\n    location: "伊薩卡與海之間",\n    title: "第十三艘船",\n    body: [\n      "伊薩卡接住願意靠岸的人，卻沒有要求所有倖存者把它稱作唯一的家。相愛者公約成為新船的第一條規則：沒有人能以國家、戰爭或愛之名奪走另一人的拒絕。",\n      "你留下王位，帶走一張空白航圖。第十三艘船沒有固定船長，每到一座港都重新表決是否停留。多年後，人們仍爭論這算不算返鄉；船上的人只說，他們終於抵達彼此。",\n    ],\n    choices: [],\n    ending: { number: "VII / VII", epithet: "你沒有把所有人帶回舊家，而是讓他們共同造出新的家。" },\n  },\n};''',
)

for roman in ["I", "II", "III", "IV"]:
    replace_once(
        "components/OdysseyGame.tsx",
        f'ending: {{ number: "{roman} / V",',
        f'ending: {{ number: "{roman} / VII",',
    )

print("Patched special events and two hidden endings.")
