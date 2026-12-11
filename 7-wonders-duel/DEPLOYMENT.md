# 七大奇蹟：對決 v3.2.2 部署指南（整合 v3.2.1 萬神殿祭壇 ＋ v3.2.2 元老院 V2）

## 1. 版本基線與快取資訊
- **目標 Repository**：`wyverner2005/web-game`（分支 `main`，目錄 `7-wonders-duel/`）
- **整合範圍**：
  - 保留 `main` 最新修正：`75ba223`（桌面版明確 `⛶ 全螢幕`／`⤢ 退出全螢幕` 按鈕）、`b88f88b`（SW `cache:'reload'`）、大師 AI v3.1.0、領袖選牌防閃爍、Firebase 與既有存檔相容性。
  - **v3.2.1**：萬神殿「神殿祭壇模組」精雕細修（凹陷祭壇底座、五大神系專屬底紋徽章卡背、空神位石龕、整合式金屬價格底座、玩家神祇徽章列）。
  - **v3.2.2**：市政廣場・元老院 UI 美化 V2（大字級可讀性、羅馬石柱三區分隔、翡翠／酒紅旗幟列、3D 立體影響力方塊、月桂控制徽章、全底色六態辨識）。
- **PWA Service Worker 版本**：`7wd-20261212-r6-agora-v2`（共 22 支本地預快取檔案，零 `skipWaiting()`）。

## 2. 覆蓋部署步驟（使用 Overlay ZIP）
```bash
git checkout main && git pull origin main
unzip -o 7-wonders-duel-v3.2.2-code-and-ui-update.zip -d .
git status
```
確認 `7-wonders-duel/index.html`、`7-wonders-duel/sw.js`、`7-wonders-duel/assets/ui/`（共 10 支 SVG）、`7-wonders-duel/duel-app-icon-180.png`、`7-wonders-duel/duel-app-icon-512.png` 與文件檔皆已到位且未刪除 `art/`、`leaders/` 與音效檔後提交推送：
```bash
git add 7-wonders-duel/
git commit -m "feat(7wd): refine Pantheon altar (v3.2.1) & Agora Senate V2 (v3.2.2)"
git push origin main
```

## 3. 上線後必測項目（實機驗收）
1. **PWA 快取更新**：開啟 `https://wyverner2005.github.io/web-game/7-wonders-duel/`，確認 DevTools → Application → Cache Storage 出現 `7wd-20261212-r6-agora-v2`。
2. **全螢幕按鈕**：確認桌面版 Chrome 頂部工具列於音效與深淺色切換間顯示 `⛶ 全螢幕`，點擊可正常進出全螢幕並切換為 `⤢ 退出全螢幕`。
3. **元老院 V2（深色／羊皮紙／字體縮放／手機 390px）**：確認羅馬石柱分隔、翡翠／酒紅旗幟列、18–22px 放大字體、立體方塊、六種控制狀態底色與提比略 `4/5` 動態目標正常運作。
4. **萬神殿 v3.2.1**：確認時代 I 蓋牌不洩漏身分、時代 II 可召喚金框高亮、價格與既有邏輯完全一致。
