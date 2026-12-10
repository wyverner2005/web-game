# 快取策略說明（CACHE_STRATEGY.md）

## 雙層快取架構

| 快取區名稱 | 涵蓋資源 | 策略 | 更新時機 |
|---|---|---|---|
| `7wd-shell-3.0.0-gt-pwa.1` | `index.html`、`manifest.webmanifest`、`ASSET_MANIFEST.json`、`css/*.css`、`js/*.js`、`card-art.js`、`duel-cloud*.mjs` | **Network-First**（離線降級快取，導航 fallback `./index.html`） | 每次 `BUILD_VERSION` 升級時更新 |
| `7wd-art-v1-e756a25f3c` | `../7-wonders-duel/art/*`、`leaders/*`、`icons/*`、`../7-wonders-duel/duel-hud-icons.webp`、`../7-wonders-duel/leader-thumbnails.webp` | **Cache-First**（無 `Date.now()` cache-busting；`ignoreSearch: true`） | **僅在 `ASSET_VERSION` 變動時更新**；HTML／規則更新時完整保留！ |

## 安全性與隔離保證
1. **路徑隔離**：Service Worker 嚴格檢查 `url.origin === self.location.origin` 與 `url.href.startsWith(self.registration.scope)`（`/web-game/7-wonders-duel/`），絕不攔截或清除其他 Web Game（如 `gwent/`）的快取。
2. **私人與認證排除**：明確排除所有非 GET 請求、跨網域請求、`/__/auth/`、`firebase`、`identitytoolkit`、`securetoken`、`firestore` 及含 `token`/`auth`/`key` 參數之請求。
3. **非破壞性更新**：安裝新版 SW 時**不自動呼叫 `self.skipWaiting()`**，改由 UI 顯示更新橫幅，待玩家點擊「立即更新」並確認對局存檔完成後才切換。
4. **清除官方素材快取邊界**：`clearOfficialArtCache()` 僅刪除 `7wd-art-*`，絕不觸碰 IndexedDB 自訂圖卡（`7wd_art_cache_v1`）、`localStorage` 對戰紀錄與顯示設定、登入狀態或 Firebase 雲端存檔。
5. **非必要資源延後**：`../7-wonders-duel/battle-music.mp3`（392 KB）維持 `preload="none"` 且不加入 SW install 預快取；JSZip 僅於匯入 ZIP 時動態載入。
