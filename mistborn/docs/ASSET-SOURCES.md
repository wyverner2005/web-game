# Mistborn: The Deckbuilding Game Web App — 素材來源與版權聲明 (ASSET-SOURCES)

本專案嚴格遵守原創與授權合規原則：**未直接複製任何 Brotherwise Games 官方卡圖、商業音樂或未授權之第三方程式碼**。

## 一、圖片與插畫素材（100% 原創繪製）

| 檔案路徑 | 用途 | 來源與授權狀態 |
| :--- | :--- | :--- |
| `assets/backgrounds/luthadel_hero.jpg` | 首頁路瑟戴爾哥德城市全景背景（1920px） | 本專案原創 AI 繪製（無版權侵權素材） |
| `assets/cards/vin.jpg` | 角色卡 H1：Vin 紋（戰士） | 本專案原創 AI 繪製 |
| `assets/cards/kelsier.jpg` | 角色卡 H2：Kelsier 凱西爾（倖存者） | 本專案原創 AI 繪製 |
| `assets/cards/shan.jpg` | 角色卡 H3：Shan 珊（貴族） | 本專案原創 AI 繪製 |
| `assets/cards/marsh.jpg` | 角色卡 H4：Marsh 馬許（間諜） | 本專案原創 AI 繪製 |
| `assets/cards/action_steelpush.jpg` | 鋼系行動牌原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/action_iron.jpg` | 鐵系行動牌原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/action_coppercloud.jpg` | 銅系行動牌原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/action_bronze.jpg` | 青銅／錫系行動牌原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/ally_pewterarm.jpg` | 盟友卡（白鑞打手／衛士）原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/starter_funding.jpg` | 起始資金卡原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/mission_kredik_shaw.jpg` | 任務卡（克雷迪克·肖宮）原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/edict_lord_ruler.jpg` | 統御主敕令卡原創插畫 | 本專案原創 AI 繪製 |
| `assets/cards/adversary_inquisitor.jpg` | 統御主爪牙卡（鋼鐵審判官）原創插畫 | 本專案原創 AI 繪製 |

### 尚待補齊之獨立專繪插畫清單（目前以同金屬系原創插畫共用＋支援本機匯入覆蓋）
- 65 張市場牌目前依金屬分類與角色／場景原型共用上述 13 張原創高解析油畫插畫（搭配各張獨立生成的繁中排版、金屬藥瓶、費用與規則圖示）。
- 若後續取得合法授權卡圖，或欲逐張擴充獨立插畫，使用者可直接在 **「設定 → 本機匯入合法原版素材」** 替換任一卡牌圖片，或將圖片直接覆蓋至 `assets/cards/` 並更新 `js/data.js`。

## 二、向量圖示與配件（100% 原創手寫 SVG）

- `assets/icons/metal_*.svg`（9 種常態＋8 種強燃 Flared）與 `js/icons.js`：依迷霧之子金屬符號幾何原創編寫之純向量 SVG。
- `assets/icons/card_back.svg`：原創八金屬彩繪輪盤＋鉵金核心卡背 SVG。
- 11 種官方規則圖示（傷害、任務、金幣、治療、訓練、抽牌、刷新、移除、燃燒+1、統御上升、護盾）與起始訓練彩繪玻璃玫瑰窗皆由 `js/icons.js` 原創生成。

## 三、音樂與音效（100% 原創即時合成）

- `js/audio.js` 透過瀏覽器原生 **Web Audio API** 即時合成 D 小調黑暗奇幻管弦氛圍 BGM、哥德鐘聲以及全套鎔金術／戰鬥／購買／統御音效，零外部商用音檔。

## 四、字型（開源授權）

- **Cinzel**（SIL Open Font License 1.1，透過 Google Fonts 載入，離線自動降級至系統襯線字型）
- **Noto Serif TC / Noto Sans TC**（SIL Open Font License 1.1，透過 Google Fonts 載入，離線自動降級至本機繁體中文黑體／明體）

## 五、商標聲明

*Mistborn* 及 *Mistborn: The Deckbuilding Game* 相關世界觀與遊戲設計版權歸 Brandon Sanderson / Dragonsteel Entertainment, LLC 與 Brotherwise Games, LLC 所有。本 Web App 為個人非營利學習與同好開發專案。
