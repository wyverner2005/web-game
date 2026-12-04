# 素材來源與授權清單（ASSETS.md）

本專案（《Age of Galaxy｜銀河開拓史》）結合**全新設計之官方風格星系圖卡與金屬標誌**，並直接沿用使用者自製之角色圖卡。

## 1. 沿用之使用者自製無浮水印角色圖卡（全 45 張：40 張基本＋5 張募資限定）

來源：使用者自製圖鑑站（`https://age-of-galaxy-tw.wyverner.chatgpt.site/#factions` / Drive `Age-of-Galaxy-Story-Planet.zip`），存放於專案 `img/factions/` 目錄（單檔 Canvas 版已內嵌為 WebP Data URI）：

- `mazarfa.webp`（曦光航運會）
- `zephrion.webp`（以太觀星院）
- `auralis.webp`（翡翠共生體）
- `slasher.webp`（緋焰先鋒團）
- `legarchaea.webp`（深淵領航者）
- `ophrellic.webp`（黑曜考古團）
- `zahaleon.webp`（鐵星重工聯）
- `mobesus.webp`（流光特使團）
- `tekhlifa.webp`（新星築造師）
- `shrynix.webp`（極寒守望者）
- `sojourner.webp`（星穹遊牧族）
- `celestavis.webp`（穹頂元老院）

## 2. 全新設計之官方風格星系圖卡與金屬標誌（程式化 SVG／CSS）

| 項目 | 設計依據與實作方式 | 檔案位置 |
| --- | --- | --- |
| 官方風格星系航路圖卡（S1–S8） | 依據 Drive 實拍 `System-Cards-8-Fronts.jpeg` 之星雲配色、中央脈衝星、行星空間座標、邊緣獎勵徽章與四角星異象重新繪製 | `js/data.js`、`js/ui.js`、`styles.css` |
| 官方風格星系卡背 | 依據 Drive 實拍 `System-Card-Back.jpeg` 之深空紅紫星雲與大型半透明前進箭頭（`❯`）重新繪製 | `js/data.js` `systemBackSvg()` |
| 官方風格古銅金金屬標誌 | 參考 `Age-of-Galaxy-Logo-Web-Demo.png` 之斜切古銅金漸層、科幻分段橫線與底線金屬光澤設計 | `js/data.js` `officialLogoSvg()` |
| 遊戲音效 | Web Audio API 即時波形合成（無外部音檔） | `js/audio.js` |

## 3. 外部 CDN 函式庫與字體

- **Tailwind CSS 3.4.17** (`https://cdn.tailwindcss.com/3.4.17`, MIT License)
- **Google Fonts**（Inter / Noto Sans TC / Orbitron, SIL OFL 1.1）

## 4. 官方試玩資源圖示

- `img/icons/*.png`（10 張）：裁切自雲端資料夾 `Age-of-Galaxy-Icons-Web-Demo.png`，用於遊戲內資源條、公共聲望軌與圖示說明面板。
