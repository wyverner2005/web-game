# 官方規則參考與美術素材授權說明（RULES_AND_ASSETS）

## 一、官方規則參考來源

本遊戲所有規則邏輯皆依據 **Z-Man Games 於 2026 年發行之獨立雙人作品《Citadels Duel》（富饒之城：對決）**（設計師：Bruno Faidutti、Guillaume Montiage、Manuel Rozoy）進行核對，絕不混入原版《富饒之城》（Citadels）之多人或雙人變體規則。

主要核對來源：
1. **Z-Man Games 官方產品頁**：`https://www.zmangames.com/game/citadels-duel/`
2. **Board Game Arena（BGA）官方規則輔助文件**：`https://en.doc.boardgamearena.com/Gamehelpcitadelsduel`
3. **BRDGMZ 完整規則詳解**：`https://www.brdgmz.nl/2026/12/05/citadels-duel-spelregels-en-speluitleg/`
4. **Opinionated Gamers 規則與實玩評析**：`https://opinionatedgamers.com/2026/10/25/dale-yu-review-of-citadels-duel/`
5. **RulesPal 規則條目交叉比對（議會 5/4 與起始金幣 2/4 核實）**：`https://www.rulespal.com/citadels-duel/rulebook`

---

## 二、美術素材與音效授權說明

### 1. 智慧財產權與美術自製決策
原版實體桌遊美術（插畫家：Aldrey de Godoy、Damien Mammoliti、Graey Erb）屬於 Z-Man Games / Asmodee 受版權保護之商業素材，未開放免費網頁公開再散佈授權。為確保本網頁版可合法部署於公開 GitHub Pages 並具備極速離線載入體驗：
- **全面採用 100% 原創本地化向量美術 (`js/art-svg.js`)**：所有 9 位角色徽章插畫、26 塊一般與獨特街區建築插畫、4 塊起始街區、白太陽獅／黑銀月鴉所有權旗幟、國王衛隊模型圖示與議會標記，皆由專案內建 SVG 引擎動態繪製，風格呼應中世紀奇幻羊皮紙、深色木紋與古典金飾。
- **本地化 PWA 圖示 (`icons/`)**：`icon.svg`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png` 皆為本專案原創設計並本地打包，完全不依賴任何外部圖床或第三方 CDN，避免破圖或載入延遲。
- **本地化合成音效 (`js/audio.js`)**：使用瀏覽器原生 Web Audio API 即時合成金幣、建城、翻牌、衛隊移動與勝利號角音效，無任何外部音檔版權風險，且支援一鍵靜音。

### 2. 商標聲明
《Citadels Duel》名稱與相關桌遊設計概念歸 Z-Man Games / Asmodee 及原設計師所有。本網頁專案僅供個人學習、規則推廣與非商業性質之數位化練習使用。
