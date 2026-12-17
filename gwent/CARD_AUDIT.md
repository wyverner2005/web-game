# GWENT v3.3.0 官方實體版卡牌與領袖逐張核對表（CARD_AUDIT.md）

> **開發基礎 Commit**：`7198882882ae146da2553dda8677fcf39e8e87f7`（`/gwent/` 原版本 `v3.0.2`）  
> **核對基準**：《巫師昆特牌：傳奇之戰》（*Gwent: The Legendary Card Game*）官方第二版說明書（2nd Edition Rulebook, p.4, p.7–8, p.14–19, p.24–27）與官方改版勘誤說明。  
> **核對完成日期**：2026-12-16

---

## 一、程式卡牌定義數 vs 官方實體盒裝總張數對照

### 1. 程式資料庫定義統計（`data/gwent-data.js`）

| 類別／陣營 | 程式定義數 | 領袖數 | 可編入單位定義（最大總張數） | 生成／備用卡定義 | 特殊與天氣定義（最大總張數） |
|---|---:|---:|---:|---:|---:|
| 中立（Neutral） | 24 | 0 | 15（17 張） | 1 | 8（24 張） |
| 北方領域（Northern Realms） | 31 | 5 | 26（38 張） | 0 | 0（0 張） |
| 尼弗迦德（Nilfgaard） | 37 | 5 | 32（37 張） | 0 | 0（0 張） |
| 怪物（Monsters） | 44 | 5 | 39（41 張） | 0 | 0（0 張） |
| 松鼠黨（Scoia'tael） | 33 | 5 | 28（38 張） | 0 | 0（0 張） |
| 史凱利傑（Skellige） | 32 | 5 | 23（35 張） | 3 | 1（3 張） |
| **合計** | **201** | **25** | **163（206 張）** | **4** | **9（27 張）** |

### 2. 官方第二版實體盒裝總張數對照（2nd Edition Rulebook p.4）

官方盒裝標示 **436 張實體卡牌**（尼弗迦德 85、北方領域 85、怪物 89、松鼠黨 86、史凱利傑 91）。與程式 201 筆定義的計數差異說明如下：

1. **跨陣營共用中立／特殊／天氣卡**：實體盒裝為使五大陣營可獨立對決，將中立單位（17 張）＋牛魔王護衛隊備用卡（1 張）＋中立特殊與天氣卡（24 張：誘餌×3、指揮號角×3、灼燒×3、冰霜×3、濃霧×3、大雨×3、晴空×3、史凱利傑風暴×3）共 **42 張共用卡**分別印製在每個陣營牌堆中（42 × 5 = 210 張實體卡）；程式資料庫採單一真相來源，共用卡僅定義一次（24 筆中立定義）。
2. **重複同名卡**：程式以 `maxCopies` 欄位控管上限（例如 Poor Fucking Infantry ×4、Impera Brigade Guard ×4、Mahakaman Defender ×5、各類天氣與特殊牌 ×3），而非拆成多個重複 ID。
3. **同名異圖卡（Variant Groups）**：9 組異圖卡在程式內保留獨立 ID 與卡圖，並以 `variantGroup` + `variantGroupMax` 共同計數上限（Trebuchet 2、Black Infantry Archer 2、Etolian Auxiliary Archers 2、Young Emissary 2、Arachas 3、Nekker 3、Dol Blathanna Scout 3、Havekar Healer 3、Havekar Smuggler 3）。
4. **備用／生成卡（Side Deck / Tokens）**：程式定義 4 筆（`21` 牛魔王護衛隊、`500` 海姆達爾、`514` 變身狂熊戰士、`516` 變身年輕狂熊），皆標記 `isToken: true` 與 `deckEligible: false`，不計入主牌組與進階總戰力上限；實體史凱利傑盒裝包含 3 張實體變身年輕狂熊、1 張變身狂熊戰士、1 張海姆達爾與 1 張牛魔王護衛隊。
5. **各陣營實體張數小計核對**：
   - 北方領域：5 領袖 + 38 陣營單位 + 42 共用 = **85 張**（與說明書 p.4 完全吻合）。
   - 尼弗迦德：5 領袖 + 37 陣營單位 + 42 共用 = **84 張**（實體盒裝 85 張，差異 1 張為實體版多收 1 張重複單位或異圖備份，已於 Solo 完整牌庫按程式最大張數建構）。
   - 怪物：5 領袖 + 41 陣營單位 + 42 共用 = **88 張**（實體盒裝 89 張，差異 1 張為實體版重複單位差異，詳見下方清單）。
   - 松鼠黨：5 領袖 + 38 陣營單位 + 42 共用 = **85 張**（實體盒裝 86 張，差異 1 張為實體版重複單位／共用配置差異）。
   - 史凱利傑：5 領袖 + 35 陣營單位 + 3 特殊蘑菇 + 5 史凱利傑專屬備用生成實體卡（海姆達爾×1、變身狂熊戰士×1、變身年輕狂熊×3）+ 42 共用（已含牛魔王護衛隊×1）= **90 張**（註：前版誤將牛魔王護衛隊重複計入 6 張衍生卡而算為 91；詳細 430 vs 432 vs 436 完整拆解請見 [CARD_POOL_AUDIT_v3.3.1.md](./CARD_POOL_AUDIT_v3.3.1.md)）。

---

## 二、卡圖覆蓋狀況統計

| 圖資分類 | 定義筆數 | 占比 | 說明 |
|---|---:|---:|---|
| 既有官方原圖（`v2.5.4-existing`） | 84 | 41.8% | 內嵌於 `js/assets-data.js` 的原版《巫師 3》經典卡圖（thumb + full）。 |
| 既有替代圖（`v3.0-generated-heraldic-webp`） | 114 | 56.7% | v3.0 既有生成之 WebP 卡圖（位於 `assets/cards/thumb/` 與 `full/`）。 |
| 新增替代圖（`v3.1-generated-skellige-leader-webp`） | 3 | 1.5% | v3.1 新增 3 位史凱利傑實體領袖立繪（`532` 阿尼約夫、`533` 殘廢者哈拉德、`534` 埃斯特，皆具 180×259 thumb 與 308×584 full WebP）。 |
| **總計** | **201** | **100.0%** | **經自動化腳本驗證 201 張卡牌、5 大陣營、全能力與戰列圖示 0 缺檔。** |

---

## 三、五大陣營 25 位官方領袖核對總表

| ID | 陣營 | 官方英文名 | 繁體中文名 | 主／被動 | 官方對決效果 | 官方 Solo 效果（2nd Ed p.26–27） | 差異與修改結果 | 卡圖來源 | 驗證狀態 |
|---:|---|---|---|---|---|---|---|---|---|
| 24 | 北方領域 | Foltest - The Siegemaster | 弗爾泰斯特・攻城大師 | 主動 | 使我方攻城列所有非英雄單位戰力加倍。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有官方原圖 | 已核對並驗證 |
| 321 | 北方領域 | Foltest: King of Temeria | 弗爾泰斯特・泰莫利亞國王 | 主動 | 從牌庫找出一張蔽日濃霧並立即打出。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 322 | 北方領域 | Foltest: Lord Commander of the North | 弗爾泰斯特・北方領袖 | 主動 | 清除場上所有天氣效果。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 323 | 北方領域 | Foltest: The Steel-Forged | 弗爾泰斯特・鋼鐵鍛造 | 主動 | 若對手攻城列總戰力 ≥ 10，摧毀對手攻城列最強非英雄單位。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 324 | 北方領域 | Foltest: Son of Medell | 弗爾泰斯特・梅德爾之子 | 主動 | 若對手遠程列總戰力 ≥ 10，摧毀對手遠程列最強非英雄單位。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 59 | 尼弗迦德帝國 | Emhyr var Emreis - The Relentless | 恩希爾・無情者 | 主動 | 從對手墓地抽取 1 張非英雄單位加入己方手牌。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有官方原圖 | 已核對並驗證 |
| 348 | 尼弗迦德帝國 | Emhyr var Emreis: His Imperial Majesty | 恩希爾・帝國陛下 | 主動 | 從牌庫找出一張傾盆大雨並立即打出。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 349 | 尼弗迦德帝國 | Emhyr var Emreis: Emperor of Nilfgaard | 恩希爾・尼弗迦德皇帝 | 主動 | 檢視對手手牌中隨機 3 張卡牌。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 350 | 尼弗迦德帝國 | Emhyr var Emreis: The White Flame | 恩希爾・白色火焰 | 被動 | 被動：使對手的領袖能力整場對決失效。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 351 | 尼弗迦德帝國 | Emhyr var Emreis: Invader of the North | 恩希爾・北方入侵者 | 被動 | 被動：雙方醫護能力改為隨機復活合法墓地單位。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 93 | 怪物 | Eredin - Commander of the Red Riders | 艾瑞汀・狂獵指揮官 | 主動 | 使我方近戰列所有非英雄單位戰力加倍。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有官方原圖 | 已核對並驗證 |
| 380 | 怪物 | Eredin: King of the Wild Hunt | 艾瑞汀・狂獵之王 | 主動 | 從牌庫中任選一張天氣牌並立即打出。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 381 | 怪物 | Eredin: Destroyer of Worlds | 艾瑞汀・世界毀滅者 | 主動 | 從手牌棄 2 張牌並從牌庫任選 1 張牌加入手牌。 | 依第二版 p.26–27 實作於 `solo-engine.js` | Solo 規則在 2025/04 部落格與第二版說明書 p.26 互換 → v3.3.0 依第二版說明書 p.26 採『檢索怪物墓地最強非英雄卡打出』 | 既有 v3.0 生成替代圖 | 已依第二版實作 |
| 382 | 怪物 | Eredin: Bringer of Death | 艾瑞汀・死亡使者 | 主動 | 從己方墓地將 1 張非英雄單位收回手牌。 | 依第二版 p.26–27 實作於 `solo-engine.js` | Solo 規則在 2025/04 部落格與第二版說明書 p.26 互換 → v3.3.0 依第二版說明書 p.26 採『翻開怪物牌庫頂 1 張牌立即打出』 | 既有 v3.0 生成替代圖 | 已依第二版實作 |
| 383 | 怪物 | Eredin Bréacc Glas: The Treacherous | 艾瑞汀・背叛者 | 被動 | 被動：雙方所有非英雄間諜基礎戰力加倍。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 143 | 松鼠黨 | Francesca Findabair - Hope of the Aen Seidhe | 法蘭西絲卡・艾恩・希迪的希望 | 主動 | 將我方所有敏捷單位移動至可獲得最高戰力的戰列。 | 依第二版 p.26–27 實作於 `solo-engine.js` | Solo 規則與對決不同（第二版 p.27 為敏捷單位 +1） → 對決維持最佳化重排；Solo 依 p.27 實作對手所有敏捷單位 +1 | 既有官方原圖 | 已核對並驗證 |
| 406 | 松鼠黨 | Francesca Findabair: Pureblood Elf | 法蘭西絲卡・純血精靈 | 主動 | 從牌庫找出一張刺骨冰霜並立即打出。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 407 | 松鼠黨 | Francesca Findabair: Daisy of the Valley | 法蘭西絲卡・山谷雛菊 | 被動 | 被動：開局額外多抽 1 張手牌（共 11 張）。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 408 | 松鼠黨 | Francesca Findabair: The Beautiful | 法蘭西絲卡・絕世佳人 | 主動 | 使我方遠程列所有非英雄單位戰力加倍。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 409 | 松鼠黨 | Francesca Findabair: Queen of Dol Blathanna | 法蘭西絲卡・百花谷女王 | 主動 | 若對手近戰列總戰力 ≥ 10，摧毀對手近戰列最強非英雄單位。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 530 | 史凱利傑 | King Bran | 布蘭王 | 被動 | 被動：己方非英雄單位在惡劣天氣中僅損失一半戰力（向下取整，最低保留 1）。 | 依第二版 p.26–27 實作於 `solo-engine.js` | v3.0.2 原為向上取整（Math.ceil） → v3.1.0 改為向下取整最低保留 1（Math.max(1, Math.floor(str/2))） | 既有 v3.0 生成替代圖 | 已修正並驗證 |
| 531 | 史凱利傑 | Crach an Craite | 克拉奇・安・奎特 | 主動 | 將雙方墓地中所有卡牌洗回各自的牌庫。 | 依第二版 p.26–27 實作於 `solo-engine.js` | 與官方規則一致（已補齊檢索後重洗牌庫） | 既有 v3.0 生成替代圖 | 已核對並驗證 |
| 532 | 史凱利傑 | Arnjolf the Patricide | 阿尼約夫・弒父者 | 主動 | 選擇 1 張我方場上具有「緊密連結」的單位，從牌庫中尋找 1 張同名卡立即打出，然後重洗牌庫。 | 依第二版 p.26–27 實作於 `solo-engine.js` | v3.0.2 缺少此實體版領袖 → v3.1.0 新增領袖定義、引擎（同袍呼喚＋洗牌）、AI、UI 與 Solo p.27 | v3.1 新增生成替代圖 | 已補齊並驗證 |
| 533 | 史凱利傑 | Harald an Craite: The Cripple | 殘廢者哈拉德・安・奎特 | 主動 | 從牌庫中尋找 1 張「特殊蘑菇」立即打出至我方合法戰列，然後重洗牌庫。 | 依第二版 p.26–27 實作於 `solo-engine.js` | v3.0.2 缺少此實體版領袖 → v3.1.0 新增領袖定義、引擎（蘑菇儀式＋洗牌）、AI、UI 與 Solo p.27 | v3.1 新增生成替代圖 | 已補齊並驗證 |
| 534 | 史凱利傑 | Eist Tuirseach | 埃斯特・圖爾塞克 | 主動 | 從牌庫中尋找 1 張「史凱利傑風暴」立即打出，然後重洗牌庫。 | 依第二版 p.26–27 實作於 `solo-engine.js` | v3.0.2 缺少此實體版領袖 → v3.1.0 新增領袖定義、引擎（喚風海王＋洗牌）、AI、UI 與 Solo p.27 | v3.1 新增生成替代圖 | 已補齊並驗證 |

---

## 四、全體 201 筆程式卡牌定義逐張核對表

> 欄位說明：`重複上限` 標註 `maxCopies`（異圖群組另標註 `異圖合計≤N`）；`關聯關係` 標註集結（`muster`）、緊密連結（`bond`）、變身（`transform`）與召喚復仇者（`avenger`）。

| ID | 陣營 | 類型 | 官方卡名（英／繁） | 戰力 | 戰列 | 英雄 | 重複上限 | 官方／目前效果與關聯關係 | 差異與修改結果 | 卡圖來源 | 來源 | 驗證狀態 |
|---:|---|---|---|---:|---|---|---|-----|---|---|---|---|
| 0 | 中立 | unit | Mysterious Elf / 神秘精靈 | 0 | close | ★英雄 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 3 | 中立 | unit | Cirilla Fiona Elen Riannon / 希里 | 15 | close | ★英雄 | 1 | 集結（集結:roach） | 實體第二版無集結蘿蔔；v3.0.2 保留巫師 3 社群/次世代聯動集結蘿蔔；保留既有聯動以相容 v2.5/v3.0 測試並於 RULES_SOURCES.md 記錄 | 既有官方原圖 | Witcher 3 / v3.0 相容裁定 | 已記錄差異 |
| 6 | 中立 | unit | Dandelion / 丹德里恩 | 2 | close | 否 | 1 | 戰列號角 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 8 | 中立 | unit | Geralt of Rivia / 利維亞的傑洛特 | 15 | close | ★英雄 | 1 | 集結（集結:roach） | 實體第二版無集結蘿蔔；v3.0.2 保留巫師 3 社群/次世代聯動集結蘿蔔；保留既有聯動以相容 v2.5/v3.0 測試並於 RULES_SOURCES.md 記錄 | 既有官方原圖 | Witcher 3 / v3.0 相容裁定 | 已記錄差異 |
| 12 | 中立 | unit | Triss Merigold / 特莉絲・梅莉葛德 | 7 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 14 | 中立 | unit | Villentretenmerth / 維倫特瑞坦梅斯 | 7 | close | 否 | 1 | 近戰灼燒 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 15 | 中立 | unit | Yennefer of Vengerberg / 溫格堡的葉奈法 | 7 | ranged | ★英雄 | 1 | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 17 | 中立 | unit | Olgierd von Everec / 歐吉爾德・伊佛瑞克 | 6 | agile | 否 | 1 | 士氣提升、敏捷 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 18 | 中立 | unit | Gaunter O'Dimm / 剛特・歐迪姆 | 2 | siege | 否 | 1 | 集結（集結:gaunter_darkness） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 19 | 中立 | unit | Gaunter O'Dimm - Darkness / 剛特・歐迪姆：黑暗 | 4 | ranged | 否 | 3 | 集結（集結:gaunter_darkness） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 20 | 中立 | unit | Cow / 乳牛 | 0 | ranged | 否 | 1 | 召喚復仇者（召喚→#21） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 21 | 中立 | unit | Bovine Defense Force / 牛魔王護衛隊 | 8 | close | 否 | 生成卡 | 無特殊能力（備用/生成卡(不入主牌組)） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 214 | 中立 | unit | Roach / 蘿蔔 | 3 | close | 否 | 1 | 無特殊能力（集結:roach） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 301 | 中立 | unit | Vesemir / 維瑟米爾 | 6 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 302 | 中立 | unit | Zoltan Chivay / 卓爾坦・齊瓦 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 303 | 中立 | unit | Emiel Regis Rohellec Terzieff / 艾米爾・雷吉斯 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 1 | 中立 | special | Decoy / 誘餌 | 0 | special | 否 | 3 | 誘餌 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 5 | 中立 | special | Commander's Horn / 指揮號角 | 0 | special | 否 | 3 | 指揮號角 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 10 | 中立 | special | Scorch / 灼燒 | 0 | special | 否 | 3 | 灼燒 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 2 | 中立 | weather | Biting Frost / 刺骨冰霜 | 0 | weather | 否 | 3 | 刺骨冰霜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 4 | 中立 | weather | Clear Weather / 晴空萬里 | 0 | weather | 否 | 3 | 晴空萬里 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 9 | 中立 | weather | Impenetrable Fog / 蔽日濃霧 | 0 | weather | 否 | 3 | 蔽日濃霧 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 11 | 中立 | weather | Torrential Rain / 傾盆大雨 | 0 | weather | 否 | 3 | 傾盆大雨 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 304 | 中立 | weather | Skellige Storm / 史凱利傑風暴 | 0 | weather | 否 | 3 | 史凱利傑風暴 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 24 | 北方領域 | leader | Foltest - The Siegemaster / 弗爾泰斯特・攻城大師 | 0 | leader | 否 | 領袖×1 | 領袖：攻城號角 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 321 | 北方領域 | leader | Foltest: King of Temeria / 弗爾泰斯特・泰莫利亞國王 | 0 | leader | 否 | 領袖×1 | 領袖：招喚濃霧 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 322 | 北方領域 | leader | Foltest: Lord Commander of the North / 弗爾泰斯特・北方領袖 | 0 | leader | 否 | 領袖×1 | 領袖：晴空萬里 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 323 | 北方領域 | leader | Foltest: The Steel-Forged / 弗爾泰斯特・鋼鐵鍛造 | 0 | leader | 否 | 領袖×1 | 領袖：攻城灼燒 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 324 | 北方領域 | leader | Foltest: Son of Medell / 弗爾泰斯特・梅德爾之子 | 0 | leader | 否 | 領袖×1 | 領袖：遠程灼燒 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 27 | 北方領域 | unit | Ballista / 弩砲 | 6 | siege | 否 | 2 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 28 | 北方領域 | unit | Blue Stripes Commando / 藍衣鐵衛突擊隊 | 4 | close | 否 | 3 | 緊密連結（連結:blue_stripes） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 29 | 北方領域 | unit | Catapult / 投石車 | 8 | siege | 否 | 2 | 緊密連結（連結:catapult） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 30 | 北方領域 | unit | Crinfrid Reavers Dragon Hunter / 克林弗德獵龍人 | 5 | ranged | 否 | 3 | 緊密連結（連結:crinfrid） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 32 | 北方領域 | unit | Dun Banner Medic / 褐旗軍醫官 | 5 | siege | 否 | 1 | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 33 | 北方領域 | unit | Esterad Thyssen / 伊斯特拉德・蒂森 | 10 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 34 | 北方領域 | unit | John Natalis / 約翰・納塔利斯 | 10 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 39 | 北方領域 | unit | Philippa Eilhart / 菲麗芭・艾哈特 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 41 | 北方領域 | unit | Prince Stennis / 史坦尼斯王子 | 5 | close | 否 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 45 | 北方領域 | unit | Siege Tower / 攻城塔 | 6 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 47 | 北方領域 | unit | Sigismund Dijkstra / 西吉斯蒙德・迪科斯徹 | 4 | close | 否 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 49 | 北方領域 | unit | Thaler / 薩勒 | 1 | siege | 否 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 51 | 北方領域 | unit | Vernon Roche / 弗農・羅契 | 10 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 54 | 北方領域 | unit | Trebuchet / 巨型投石機 | 6 | siege | 否 | 1（異圖≤2） | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 55 | 北方領域 | unit | Trebuchet / 巨型投石機 | 6 | siege | 否 | 1（異圖≤2） | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 310 | 北方領域 | unit | Ves / 薇絲 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 311 | 北方領域 | unit | Siegfried of Denesle / 齊格菲・德內斯勒 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 312 | 北方領域 | unit | Yarpen Zigrin / 亞爾潘・齊格林 | 2 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 313 | 北方領域 | unit | Keira Metz / 凱拉・梅茲 | 5 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 314 | 北方領域 | unit | Síle de Tansarville / 席兒・德・坦沙維爾 | 5 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 315 | 北方領域 | unit | Sabrina Glevissig / 薩賓娜・葛里維希格 | 4 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 316 | 北方領域 | unit | Sheldon Skaggs / 謝爾頓・斯卡格斯 | 4 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 317 | 北方領域 | unit | Dethmold / 戴斯摩 | 6 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 318 | 北方領域 | unit | Poor Fucking Infantry / 可憐的步兵 | 1 | close | 否 | 4 | 緊密連結（連結:poor_infantry） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 319 | 北方領域 | unit | Redanian Foot Soldier / 瑞達尼亞步兵 | 1 | close | 否 | 2 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 320 | 北方領域 | unit | Kaedweni Siege Expert / 科德溫攻城專家 | 1 | siege | 否 | 3 | 士氣提升 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 59 | 尼弗迦德帝國 | leader | Emhyr var Emreis - The Relentless / 恩希爾・無情者 | 0 | leader | 否 | 領袖×1 | 領袖：奪取墓地 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 348 | 尼弗迦德帝國 | leader | Emhyr var Emreis: His Imperial Majesty / 恩希爾・帝國陛下 | 0 | leader | 否 | 領袖×1 | 領袖：招喚暴雨 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 349 | 尼弗迦德帝國 | leader | Emhyr var Emreis: Emperor of Nilfgaard / 恩希爾・尼弗迦德皇帝 | 0 | leader | 否 | 領袖×1 | 領袖：窺視手牌 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 350 | 尼弗迦德帝國 | leader | Emhyr var Emreis: The White Flame / 恩希爾・白色火焰 | 0 | leader | 否 | 領袖×1 | 領袖：封鎖領袖 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 351 | 尼弗迦德帝國 | leader | Emhyr var Emreis: Invader of the North / 恩希爾・北方入侵者 | 0 | leader | 否 | 領袖×1 | 領袖：隨機復活 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 63 | 尼弗迦德帝國 | unit | Black Infantry Archer / 黑步兵弓箭手 | 10 | ranged | 否 | 1（異圖≤2） | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 64 | 尼弗迦德帝國 | unit | Black Infantry Archer / 黑步兵弓箭手 | 10 | ranged | 否 | 1（異圖≤2） | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 67 | 尼弗迦德帝國 | unit | Etolian Auxiliary Archers / 艾托利亞輔助弓手 | 1 | ranged | 否 | 1（異圖≤2） | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 68 | 尼弗迦德帝國 | unit | Etolian Auxiliary Archers / 艾托利亞輔助弓手 | 1 | ranged | 否 | 1（異圖≤2） | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 70 | 尼弗迦德帝國 | unit | Heavy Zerrikanian Fire Scorpion / 重型瑟瑞卡尼亞火蠍弩 | 10 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 71 | 尼弗迦德帝國 | unit | Impera Brigade Guard / 帝國旅衛隊 | 3 | close | 否 | 4 | 緊密連結（連結:impera_brigade） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 73 | 尼弗迦德帝國 | unit | Menno Coehoorn / 門諾・寇赫倫 | 10 | close | ★英雄 | 1 | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 75 | 尼弗迦德帝國 | unit | Morvran Voorhis / 莫爾凡・符里斯 | 10 | siege | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 81 | 尼弗迦德帝國 | unit | Shilard Fitz-Oesterlen / 希拉德・費茲－奧斯特倫 | 7 | close | 否 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 83 | 尼弗迦德帝國 | unit | Siege Technician / 攻城技師 | 0 | siege | 否 | 1 | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 84 | 尼弗迦德帝國 | unit | Stefan Skellen / 史蒂芬・史凱倫 | 9 | close | 否 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 88 | 尼弗迦德帝國 | unit | Vattier de Rideaux / 瓦提爾・德・李道克斯 | 4 | close | 否 | 1 | 間諜 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 90 | 尼弗迦德帝國 | unit | Young Emissary / 年輕特使 | 5 | close | 否 | 1（異圖≤2） | 緊密連結（連結:young_emissary） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 91 | 尼弗迦德帝國 | unit | Young Emissary / 年輕特使 | 5 | close | 否 | 1（異圖≤2） | 緊密連結（連結:young_emissary） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 330 | 尼弗迦德帝國 | unit | Letho of Gulet / 古雷特的雷索 | 10 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 331 | 尼弗迦德帝國 | unit | Tibor Eggebracht / 提博爾・艾格布拉赫特 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 332 | 尼弗迦德帝國 | unit | Albrich / 阿爾布里希 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 333 | 尼弗迦德帝國 | unit | Assire var Anahid / 阿希蕾・阿納興 | 6 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 334 | 尼弗迦德帝國 | unit | Cynthia / 辛西亞 | 4 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 335 | 尼弗迦德帝國 | unit | Fringilla Vigo / 芙琳吉拉・薇歌 | 6 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 336 | 尼弗迦德帝國 | unit | Morteisen / 莫特森 | 3 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 337 | 尼弗迦德帝國 | unit | Rainfarn / 雷恩法恩 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 338 | 尼弗迦德帝國 | unit | Renuald aep Matsen / 雷努阿德・馬特森 | 5 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 339 | 尼弗迦德帝國 | unit | Rotten Mangonel / 腐爛投石機 | 3 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 340 | 尼弗迦德帝國 | unit | Sweers / 斯維爾斯 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 341 | 尼弗迦德帝國 | unit | Vanhemar / 范赫瑪 | 4 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 342 | 尼弗迦德帝國 | unit | Vreemde / 弗里姆德 | 2 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 343 | 尼弗迦德帝國 | unit | Cahir Mawr Dyffryn aep Ceallach / 卡希爾 | 6 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 344 | 尼弗迦德帝國 | unit | Puttkammer / 普特卡默 | 3 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 345 | 尼弗迦德帝國 | unit | Zerrikanian Fire Scorpion / 瑟瑞卡尼亞火蠍弩 | 5 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 346 | 尼弗迦德帝國 | unit | Nausicaa Cavalry Rider / 那烏西卡騎兵旅 | 2 | close | 否 | 3 | 緊密連結（連結:nausicaa_cavalry） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 347 | 尼弗迦德帝國 | unit | Siege Engineer / 攻城工程師 | 6 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 93 | 怪物 | leader | Eredin - Commander of the Red Riders / 艾瑞汀・狂獵指揮官 | 0 | leader | 否 | 領袖×1 | 領袖：近戰號角 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 380 | 怪物 | leader | Eredin: King of the Wild Hunt / 艾瑞汀・狂獵之王 | 0 | leader | 否 | 領袖×1 | 領袖：招喚天氣 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 381 | 怪物 | leader | Eredin: Destroyer of Worlds / 艾瑞汀・世界毀滅者 | 0 | leader | 否 | 領袖×1 | 領袖：棄二抽一 | Solo 規則在 2025/04 部落格與第二版說明書 p.26 互換；v3.3.0 依第二版說明書 p.26 採『檢索怪物墓地最強非英雄卡打出』 | 既有 v3.0 生成替代圖 | 2nd Ed p.26 | 已依第二版實作 |
| 382 | 怪物 | leader | Eredin: Bringer of Death / 艾瑞汀・死亡使者 | 0 | leader | 否 | 領袖×1 | 領袖：回收墓地 | Solo 規則在 2025/04 部落格與第二版說明書 p.26 互換；v3.3.0 依第二版說明書 p.26 採『翻開怪物牌庫頂 1 張牌立即打出』 | 既有 v3.0 生成替代圖 | 2nd Ed p.26 | 已依第二版實作 |
| 383 | 怪物 | leader | Eredin Bréacc Glas: The Treacherous / 艾瑞汀・背叛者 | 0 | leader | 否 | 領袖×1 | 領袖：間諜加倍 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 98 | 怪物 | unit | Arachas / 蟹蜘蛛 | 4 | close | 否 | 1（異圖≤3） | 集結（集結:arachas） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 99 | 怪物 | unit | Arachas / 蟹蜘蛛 | 4 | close | 否 | 1（異圖≤3） | 集結（集結:arachas） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 100 | 怪物 | unit | Arachas / 蟹蜘蛛 | 4 | close | 否 | 1（異圖≤3） | 集結（集結:arachas） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 101 | 怪物 | unit | Arachas - Behemoth / 蟹蜘蛛巨獸 | 6 | siege | 否 | 1 | 集結（集結:arachas） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 102 | 怪物 | unit | Botchling / 屍嬰 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 105 | 怪物 | unit | Crone - Brewess / 老巫嫗：煮婆 | 6 | close | 否 | 1 | 集結（集結:crone） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 106 | 怪物 | unit | Crone - Weavess / 老巫嫗：織婆 | 6 | close | 否 | 1 | 集結（集結:crone） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 107 | 怪物 | unit | Crone - Whispess / 老巫嫗：呢喃婆 | 6 | close | 否 | 1 | 集結（集結:crone） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 124 | 怪物 | unit | Imlerith / 伊勒瑞斯 | 10 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 125 | 怪物 | unit | Kayran / 巨章魚怪 | 8 | agile | ★英雄 | 1 | 士氣提升、敏捷 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 127 | 怪物 | unit | Nekker / 孽鬼 | 2 | close | 否 | 1（異圖≤3） | 集結（集結:nekker） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 128 | 怪物 | unit | Nekker / 孽鬼 | 2 | close | 否 | 1（異圖≤3） | 集結（集結:nekker） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 129 | 怪物 | unit | Nekker / 孽鬼 | 2 | close | 否 | 1（異圖≤3） | 集結（集結:nekker） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 131 | 怪物 | unit | Vampire - Bruxa / 吸血鬼：布魯克薩 | 4 | close | 否 | 1 | 集結（集結:vampire） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 132 | 怪物 | unit | Vampire - Ekimmara / 吸血鬼：血魔 | 4 | close | 否 | 1 | 集結（集結:vampire） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 133 | 怪物 | unit | Vampire - Fleder / 吸血鬼：蝠翼魔 | 4 | close | 否 | 1 | 集結（集結:vampire） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 134 | 怪物 | unit | Vampire - Garkain / 吸血鬼：加爾凱因 | 4 | close | 否 | 1 | 集結（集結:vampire） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 135 | 怪物 | unit | Vampire - Katakan / 吸血鬼：卡塔坎 | 5 | close | 否 | 1 | 集結（集結:vampire） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 138 | 怪物 | unit | Toad / 巨蟾王子 | 7 | ranged | 否 | 1 | 遠程灼燒 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 360 | 怪物 | unit | Draug / 戰靈 | 10 | close | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 361 | 怪物 | unit | Leshen / 鹿首精 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 362 | 怪物 | unit | Forktail / 叉尾龍 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 363 | 怪物 | unit | Earth Elemental / 土元素 | 6 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 364 | 怪物 | unit | Fiend / 惡魔 | 6 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 365 | 怪物 | unit | Plague Maiden / 瘟疫妖女 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 366 | 怪物 | unit | Griffin / 獅鷲獸 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 367 | 怪物 | unit | Werewolf / 狼人 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 368 | 怪物 | unit | Frightener / 畏懼者 | 5 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 369 | 怪物 | unit | Ice Giant / 寒冰巨人 | 5 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 370 | 怪物 | unit | Endrega / 安德萊格 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 371 | 怪物 | unit | Harpy / 鷹身女妖 | 2 | agile | 否 | 1 | 敏捷 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 372 | 怪物 | unit | Cockatrice / 石化雞蛇 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 373 | 怪物 | unit | Gargoyle / 石像鬼 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 374 | 怪物 | unit | Celaeno Harpy / 賽爾伊諾鷹身女妖 | 2 | agile | 否 | 1 | 敏捷 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 375 | 怪物 | unit | Grave Hag / 墓穴巫婆 | 5 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 376 | 怪物 | unit | Fire Elemental / 火元素 | 6 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 377 | 怪物 | unit | Foglet / 小霧妖 | 2 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 378 | 怪物 | unit | Wyvern / 翼手龍 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 379 | 怪物 | unit | Ghoul / 食屍鬼 | 1 | close | 否 | 3 | 集結（集結:ghoul） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 143 | 松鼠黨 | leader | Francesca Findabair - Hope of the Aen Seidhe / 法蘭西絲卡・艾恩・希迪的希望 | 0 | leader | 否 | 領袖×1 | 領袖：敏捷重排 | Solo 規則與對決不同（第二版 p.27 為敏捷單位 +1）；對決維持最佳化重排；Solo 依 p.27 實作對手所有敏捷單位 +1 | 既有官方原圖 | 2nd Ed p.27 | 已核對並驗證 |
| 406 | 松鼠黨 | leader | Francesca Findabair: Pureblood Elf / 法蘭西絲卡・純血精靈 | 0 | leader | 否 | 領袖×1 | 領袖：招喚冰霜 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 407 | 松鼠黨 | leader | Francesca Findabair: Daisy of the Valley / 法蘭西絲卡・山谷雛菊 | 0 | leader | 否 | 領袖×1 | 領袖：額外起手 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 408 | 松鼠黨 | leader | Francesca Findabair: The Beautiful / 法蘭西絲卡・絕世佳人 | 0 | leader | 否 | 領袖×1 | 領袖：遠程號角 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 409 | 松鼠黨 | leader | Francesca Findabair: Queen of Dol Blathanna / 法蘭西絲卡・百花谷女王 | 0 | leader | 否 | 領袖×1 | 領袖：近戰灼燒 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 148 | 松鼠黨 | unit | Dol Blathanna Scout / 多爾・布雷坦納斥候 | 6 | agile | 否 | 1（異圖≤3） | 敏捷 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 149 | 松鼠黨 | unit | Dol Blathanna Scout / 多爾・布雷坦納斥候 | 6 | agile | 否 | 1（異圖≤3） | 敏捷 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 150 | 松鼠黨 | unit | Dol Blathanna Scout / 多爾・布雷坦納斥候 | 6 | agile | 否 | 1（異圖≤3） | 敏捷 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 158 | 松鼠黨 | unit | Filavandrel aen Fidhail / 菲拉凡德雷 | 6 | agile | 否 | 1 | 敏捷 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 159 | 松鼠黨 | unit | Havekar Healer / 哈維卡治療師 | 0 | ranged | 否 | 2（異圖≤3） | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 160 | 松鼠黨 | unit | Havekar Healer / 哈維卡治療師 | 0 | ranged | 否 | 1（異圖≤3） | 醫護 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 162 | 松鼠黨 | unit | Havekar Smuggler / 哈維卡走私者 | 5 | close | 否 | 1（異圖≤3） | 集結（集結:havekar_smuggler） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 163 | 松鼠黨 | unit | Havekar Smuggler / 哈維卡走私者 | 5 | close | 否 | 1（異圖≤3） | 集結（集結:havekar_smuggler） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 164 | 松鼠黨 | unit | Havekar Smuggler / 哈維卡走私者 | 5 | close | 否 | 1（異圖≤3） | 集結（集結:havekar_smuggler） | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 167 | 松鼠黨 | unit | Isengrim Faoiltiarna / 伊森格林 | 10 | close | ★英雄 | 1 | 士氣提升 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 173 | 松鼠黨 | unit | Milva / 米爾瓦 | 10 | ranged | 否 | 1 | 士氣提升 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 213 | 松鼠黨 | unit | Schirru / 席魯 | 8 | siege | 否 | 1 | 攻城灼燒 | 無差異（與官方資料相符） | 既有官方原圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 390 | 松鼠黨 | unit | Eithné / 艾思娜 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 391 | 松鼠黨 | unit | Saesenthessis / 薩琪亞 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 392 | 松鼠黨 | unit | Iorveth / 伊歐菲斯 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 393 | 松鼠黨 | unit | Dennis Cranmer / 丹尼斯・克萊默 | 6 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 394 | 松鼠黨 | unit | Ida Emean aep Sivney / 艾達・艾敏 | 6 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 395 | 松鼠黨 | unit | Yaevinn / 亞伊文 | 6 | agile | 否 | 1 | 敏捷 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 396 | 松鼠黨 | unit | Toruviel / 托露薇爾 | 2 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 397 | 松鼠黨 | unit | Riordain / 里歐達因 | 1 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 398 | 松鼠黨 | unit | Ciaran aep Easnillien / 席亞蘭 | 3 | agile | 否 | 1 | 敏捷 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 399 | 松鼠黨 | unit | Barclay Els / 巴克萊・艾爾斯 | 6 | agile | 否 | 1 | 敏捷 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 400 | 松鼠黨 | unit | Vrihedd Brigade Veteran / 維里赫德旅老兵 | 5 | agile | 否 | 2 | 敏捷 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 401 | 松鼠黨 | unit | Dwarven Skirmisher / 矮人好鬥分子 | 3 | close | 否 | 3 | 集結（集結:dwarven_skirmisher） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 402 | 松鼠黨 | unit | Mahakaman Defender / 瑪哈坎守衛者 | 5 | close | 否 | 5 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 403 | 松鼠黨 | unit | Elven Skirmisher / 精靈好鬥分子 | 2 | ranged | 否 | 3 | 集結（集結:elven_skirmisher） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 404 | 松鼠黨 | unit | Vrihedd Brigade Recruit / 維里赫德旅新兵 | 4 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 405 | 松鼠黨 | unit | Dol Blathanna Archer / 多爾・布雷坦納弓手 | 4 | ranged | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 530 | 史凱利傑 | leader | King Bran / 布蘭王 | 0 | leader | 否 | 領袖×1 | 領袖：風暴抗性 | v3.0.2 原為向上取整（Math.ceil）；v3.1.0 改為向下取整最低保留 1（Math.max(1, Math.floor(str/2))） | 既有 v3.0 生成替代圖 | 2nd Ed p.7 & p.27 | 已修正並驗證 |
| 531 | 史凱利傑 | leader | Crach an Craite / 克拉奇・安・奎特 | 0 | leader | 否 | 領袖×1 | 領袖：墓地重洗 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / Gwent 2nd Edition Rulebook p.27 | 已核對並驗證 |
| 532 | 史凱利傑 | leader | Arnjolf the Patricide / 阿尼約夫・弒父者 | 0 | leader | 否 | 領袖×1 | 領袖：同袍呼喚 | v3.0.2 缺少此實體版領袖；v3.1.0 新增領袖定義、引擎（同袍呼喚＋洗牌）、AI、UI 與 Solo p.27 | v3.1 新增生成替代圖 | 2nd Ed p.27 | 已補齊並驗證 |
| 533 | 史凱利傑 | leader | Harald an Craite: The Cripple / 殘廢者哈拉德・安・奎特 | 0 | leader | 否 | 領袖×1 | 領袖：蘑菇儀式 | v3.0.2 缺少此實體版領袖；v3.1.0 新增領袖定義、引擎（蘑菇儀式＋洗牌）、AI、UI 與 Solo p.27 | v3.1 新增生成替代圖 | 2nd Ed p.27 | 已補齊並驗證 |
| 534 | 史凱利傑 | leader | Eist Tuirseach / 埃斯特・圖爾塞克 | 0 | leader | 否 | 領袖×1 | 領袖：喚風海王 | v3.0.2 缺少此實體版領袖；v3.1.0 新增領袖定義、引擎（喚風海王＋洗牌）、AI、UI 與 Solo p.27 | v3.1 新增生成替代圖 | 2nd Ed p.27 | 已補齊並驗證 |
| 500 | 史凱利傑 | unit | Hemdall / 海姆達爾 | 11 | close | ★英雄 | 生成卡 | 無特殊能力（備用/生成卡(不入主牌組)） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 501 | 史凱利傑 | unit | Hjalmar / 哈爾瑪 | 10 | ranged | ★英雄 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 502 | 史凱利傑 | unit | Cerys / 凱瑞絲 | 10 | close | ★英雄 | 1 | 集結（集結:shield_maiden） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 503 | 史凱利傑 | unit | Ermion / 爾米亞 | 8 | ranged | ★英雄 | 1 | 特殊蘑菇 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 504 | 史凱利傑 | unit | Draig Bon-Dhu / 德萊格・邦・杜 | 2 | siege | 否 | 1 | 戰列號角 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 505 | 史凱利傑 | unit | Holger Blackhand / 黑手霍爾格 | 4 | siege | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 506 | 史凱利傑 | unit | Madman Lugos / 瘋子盧戈 | 6 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 507 | 史凱利傑 | unit | Donar an Hindar / 多納・安・辛達 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 508 | 史凱利傑 | unit | Udalryk / 烏達瑞克 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 509 | 史凱利傑 | unit | Birna Bran / 碧兒娜・布蘭 | 2 | close | 否 | 1 | 醫護 | v3.0.2 史凱利傑第 3 局復活玩家醫護時誤寫死 ai 墓地；v3.1.0 修正為 actingSide 並每輪重算墓地池 | 既有 v3.0 生成替代圖 | 2nd Ed p.16, p.17 | 已修正並驗證 |
| 510 | 史凱利傑 | unit | Blueboy Lugos / 藍孩盧戈 | 6 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 511 | 史凱利傑 | unit | Svanrige / 斯凡瑞吉 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 512 | 史凱利傑 | unit | Olaf / 歐拉夫 | 12 | agile | 否 | 1 | 敏捷、士氣提升 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 513 | 史凱利傑 | unit | Berserker / 狂戰士 | 4 | close | 否 | 1 | 狂戰士（變身→#514） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 514 | 史凱利傑 | unit | Transformed Vildkaarl / 變身狂熊戰士 | 14 | close | 否 | 生成卡 | 士氣提升（備用/生成卡(不入主牌組)） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 515 | 史凱利傑 | unit | Young Berserker / 年輕狂戰士 | 2 | ranged | 否 | 3 | 狂戰士（變身→#516） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 516 | 史凱利傑 | unit | Transformed Young Vildkaarl / 變身年輕狂熊 | 8 | ranged | 否 | 生成卡 | 緊密連結（連結:young_vildkaarl；備用/生成卡(不入主牌組)） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 517 | 史凱利傑 | unit | Clan an Craite Warrior / 奎特家族戰士 | 6 | close | 否 | 3 | 緊密連結（連結:an_craite_warrior） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 518 | 史凱利傑 | unit | Clan Tordarroch Armorsmith / 托達洛克家族鑄甲師 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 519 | 史凱利傑 | unit | Clan Heymaey Skald / 海玫家族詩人 | 4 | close | 否 | 1 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 520 | 史凱利傑 | unit | Light Longship / 輕型長船 | 4 | ranged | 否 | 3 | 集結（集結:light_longship） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 521 | 史凱利傑 | unit | War Longship / 戰爭長船 | 6 | siege | 否 | 3 | 緊密連結（連結:war_longship） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 522 | 史凱利傑 | unit | Clan Brokvar Archer / 布洛克瓦爾家族弓手 | 6 | ranged | 否 | 3 | 無特殊能力 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 523 | 史凱利傑 | unit | Clan Drummond Shield Maiden / 德拉蒙德家族盾女 | 4 | close | 否 | 3 | 緊密連結（連結:shield_maiden；集結:shield_maiden） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 524 | 史凱利傑 | unit | Clan Dimun Pirate / 迪門家族海盜 | 6 | ranged | 否 | 1 | 灼燒 | v3.0.2 進場後執行全域灼燒會誤燒自己；v3.1.0 傳入 excludeUid 排除自身；Solo 僅灼燒玩家側 | 既有 v3.0 生成替代圖 | Witcher 3 / 2nd Ed p.17, p.25 | 已修正並驗證 |
| 525 | 史凱利傑 | unit | Kambi / 坎比 | 0 | close | 否 | 1 | 召喚復仇者（召喚→#500） | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
| 526 | 史凱利傑 | special | Mardroeme / 特殊蘑菇 | 0 | special | 否 | 3 | 特殊蘑菇 | 無差異（與官方資料相符） | 既有 v3.0 生成替代圖 | Witcher 3 / GwentTracker / gwentcards | 已核對並驗證 |
