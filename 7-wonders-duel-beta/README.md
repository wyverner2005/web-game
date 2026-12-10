# 七大奇蹟：對決（7 Wonders Duel）— Grand Tabletop & PWA (`v3.0.0-gt-pwa.1`)

本版本以 GitHub 既有專案（基準 commit `c8c8bac837a5260e4aa6e680d7f2d4aa5b59f0cb`）為基礎進行**增量升級**，完整保留所有既有玩法、原版圖卡配對與匯入機制、Firebase 雲端存檔相容性、音樂音效及擴充組合，並整合：

- **P0 圖片效能修復（Image Performance Fix）**：獨立 `js/image-manager.js`、增量 DOM 渲染（不重建未變更 `<img>`、隱藏城市不渲染）、IndexedDB 輕量鍵值索引＋按需載入＋受保護 LRU Blob URL、雙層永久圖片快取（`7wd-shell-3.0.0-gt-pwa.1` / `7wd-art-v1-e756a25f3c`）、本機預編譯 `css/tailwind.min.css`（27 KB）、延遲載入 JSZip，以及設定內「圖片與離線資源」管理面板。
- **P0 圖卡與 Card Codex 修復**：全 194 張圖卡映射與 203 個靜態素材 SHA-256 雜湊驗證（0 缺檔、0 大小寫不一致），新增可離線瀏覽 201 張卡牌的 **Card Codex 完整卡牌圖鑑**（含尚未招募的領袖與未取得神祇，明確標示領袖為自製 PnP 擴充）。
- **P0 建造費用與規則稽核＋存檔遷移**：自動化驗證全 213 個遊戲實體、`computeBuildCost()` 18 項核心與擴充測試全數通過；統一費用明細 UI（原始成本、自有資源抵扣、萬用資源分配、缺少資源買價、科技／政令減免、領袖折扣、實付、建後收入、國庫淨變動）；新增 `saveSchemaVersion: 2` 非破壞性存檔遷移與遷移前本機備份；新增預設關閉的 Rules Debug Mode 與匿名 Bug Report 匯出。
- **P1 Grand Tabletop 大螢幕模式與 Card Inspector 2.0**：移除 `#app` 1640px 與卡牌 104px 上限（1920×1080 卡寬 111px、2560×1440 卡寬 183px、3840×2160 卡寬 240px），提供獨立 Fullscreen API 全螢幕按鈕、各裝置本機獨立顯示設定（不受 Firebase 覆蓋）、桌機右側即時 Card Inspector 2.0 與手機左右滑動 Bottom Sheet 2.0。
- **P0 完整 PWA 與 Firebase 5 狀態同步**：嚴格限縮於 `/web-game/7-wonders-duel/` Scope、不強制遊戲中重載的安全更新橫幅、Firebase 五種同步狀態（已同步／同步中／離線／同步失敗／存檔衝突）、popup 受限環境自動降級 `signInWithRedirect`，以及修復 `firestore.rules` 允許 `'master'` AI 難度。

## 版本資訊

| 項目 | 值 |
|---|---|
| Build Version | `3.0.0-gt-pwa.1` |
| Asset Version | `v1-e756a25f3c` |
| Save Schema Version | `v2` |
| Rules Version | `2026.12.10-agora-v2-audit` |
| Card Data Version | `2026.12.10-194cards-v1` |
| GitHub 基準 Commit | `c8c8bac837a5260e4aa6e680d7f2d4aa5b59f0cb` |

## 執行自動化測試

```bash
node tests/check-images.mjs
node tests/audit-cards.mjs
node tests/test-rules-cost.mjs
node tests/test-migration.mjs
```
