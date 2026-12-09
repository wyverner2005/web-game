# Mistborn: The Deckbuilding Game（迷霧之子：牌庫構築遊戲）— 繁體中文 Web Game V1

> 以 Brandon Sanderson《迷霧之子：最後帝國》與 Brotherwise Games 官方桌遊規則書 V1 / FAQ / Dominance Track Pack 為最高依據打造的純前端繁體中文 Web Game。

## 版本範圍（V1 官方單人版）

- **完整可遊玩模式**：官方單人挑戰（對抗統御主 Lord Ruler）
  - 4 名原版角色：`Vin 紋`、`Kelsier 凱西爾`、`Shan 珊`、`Marsh 馬許`（各自含專屬 4 張起始訓練牌＋6 張資金牌）
  - 6 條官方統御軌道難度：`入門 Intro`、`標準 A（推薦）`、`標準 B`、`困難 A`、`困難 B`、`極限 Extreme`
  - 完整鎔金術狀態機：`Burn`、`Flare`、`Refresh`、`卡牌作為金屬`、`Savant 專家獎勵`、`Atium 萬用神金屬`、`21 格訓練軌與持續鉵金`
  - 完整 65 種（82 張）市場牌庫、8 張官方任務卡、36 張統御主挑戰牌庫（24 張敕令＋12 張爪牙）
  - 完整關鍵字實作：`PUSH 推擊`、`PULL 拉引`、`SEEK 探測`、`SOOTHE 撫慰`、`RIOT 煽動`、`CLOUD 銅雲反應`、`DEFENDER 守護者`、`SENSE 感官壓制`
  - 自動存檔與讀檔（localStorage 版本管理）、戰績統計、完整行動紀錄匯出、原創 Web Audio 暗黑奇幻 BGM／音效、路瑟戴爾灰燼與鎔金術 Canvas 特效、本機匯入自訂卡圖
- **明確標示後續版本（無假功能）**：
  - `V2`：AI 對決（1v1～1v3，簡單／一般／困難）
  - `V3`：合作挑戰與本機多人

## 部署方式（GitHub Pages 相容）

純靜態 HTML / CSS / ES Modules JS，無需 Node.js 後端或建置步驟：

1. 將整個資料夾內容部署至 `https://wyverner2005.github.io/web-game/mistborn/`。
2. 直接開啟 `index.html`（建議經由 HTTP / GitHub Pages 或本機簡易靜態伺服器如 `python3 -m http.server 8080`）。

## 目錄結構

```text
mistborn/
├── index.html
├── styles.css
├── README.md
├── js/
│   ├── main.js           # 入口啟動
│   ├── icons.js          # 9 種鎔金術金屬標誌（常態／強燃）＋ 11 種規則圖示 ＋ 彩繪玻璃與卡背 SVG
│   ├── card-renderer.js  # 9 種卡面原創排版渲染器
│   ├── data.js           # 統一卡牌與官方統御軌資料庫（遊戲引擎與圖鑑共用）
│   ├── state.js          # 狀態管理、版本化 localStorage 存檔、戰績與紀錄匯出
│   ├── allomancy.js      # 鎔金術核心狀態機
│   ├── rules.js          # 官方規則引擎與合法性驗證
│   ├── lord-ruler.js     # 官方統御主挑戰牌庫與 6 條統御軌道驅動引擎
│   ├── ai.js             # V2 AI 預留架構與合法操作過濾介面
│   ├── effects.js        # 路瑟戴爾飄落灰燼與鎔金術視覺特效 Canvas
│   ├── audio.js          # 原創 Web Audio 暗黑奇幻管弦 BGM 與音效合成器
│   └── ui.js             # 桌機大螢幕（1920/2560）與手機直／橫式 RWD 介面
├── assets/
│   ├── cards/            # 13 張原創油畫風格卡面插畫
│   ├── icons/            # 獨立匯出之 9 種金屬（含強燃）與卡背 SVG
│   └── backgrounds/      # 原創路瑟戴爾哥德城市全景封面圖
├── tests/
│   └── rules.test.mjs    # 12 大項自動化規則引擎單元測試
└── docs/
    ├── card-verification.json
    ├── RULES-AUDIT.md
    ├── ASSET-SOURCES.md
    └── TEST-REPORT.md
```

## 執行自動化測試

```bash
node --test tests/rules.test.mjs
```
