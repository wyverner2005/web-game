# Firebase Firestore Security Rules 安全合併說明（Citadels Duel v1.0.1）

> **重要警告**：`web-app-885cf` Firebase 專案由多個 `web-game` 遊戲共用（包含 `santorini`、`age-of-galaxy`、`7-wonders-duel`、`gwent` 等）。**嚴禁直接以本專案的 `firestore.rules` 整份覆蓋線上規則**，以免中斷其他遊戲的登入、存檔與同步！

---

## 一、統一後的 Firestore 資料路徑（程式碼 × 規則 × 文件 100% 一致）

| 用途 | 統一 Firestore 路徑 | 讀寫權限摘要 |
| :--- | :--- | :--- |
| **單人 AI 跨裝置存檔** | `gameAccounts/{uid}/games/citadels-duel` | 僅本人（`request.auth.uid == uid`）可讀寫，強制 `revision` 單調遞增（`+1`）與 `updatedAt == request.time` |
| **單人對局戰績紀錄** | `citadelsDuelAccounts/{uid}/results/{matchId}` | 僅本人可讀取與新增 |
| **線上雙人房間（開發中預留）** | `citadelsDuelRooms/{roomId}` | 僅參戰者可讀寫公開狀態，禁止 `list` 枚舉與寫入任何私密欄位 |
| **線上雙人私密手牌（預留）** | `citadelsDuelRooms/{roomId}/private/{seatUid}` | 僅 `request.auth.uid == seatUid` 本人可讀寫 |
| **線上輪抽單向信箱（預留）** | `citadelsDuelRooms/{roomId}/mailboxes/{recipientUid}` | 僅同房對手可寫、僅收件人本人可讀 |

---

## 二、可安全合併的 Firestore Rules 專用片段

### 步驟 1：在既有的 `match /gameAccounts/{uid}/games/{game}` 區塊中
於 `validGame()` 陣列補上 `'citadels-duel'`（**保留既有所有遊戲 ID，切勿刪除**）：
```firestore
function validGame() {
  return game in ['santorini', 'age-of-galaxy', '7-wonders-duel', 'gwent', 'citadels-duel'];
}
```
並確認 `validSave()` 的 `hasOnly(...)` 允許 `appVersion` 與 `schemaVersion`（或依既有專案格式保留既有欄位並加入此兩項可選欄位）。

### 步驟 2：在既有 `match /databases/{database}/documents { ... }` 內新增以下兩個獨立區塊
（與既有其他遊戲集合完全不重名，不會互相影響）：

```firestore
    // === Citadels Duel Single-Player Match History ===
    match /citadelsDuelAccounts/{uid}/results/{matchId} {
      allow get, list: if request.auth != null && request.auth.uid == uid;
      allow create: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasAll(['completedAt', 'mode', 'difficulty', 'winner', 'scores'])
        && request.resource.data.mode in ['ai', 'local', 'online']
        && request.resource.data.difficulty in ['easy', 'normal', 'hard', 'master', 'pvp']
        && request.resource.data.scores is list && request.resource.data.scores.size() == 2;
    }

    // === Citadels Duel Online 2P Rooms (Reserved for Authoritative Backend) ===
    match /citadelsDuelRooms/{roomId} {
      function cdSignedIn() { return request.auth != null; }
      function cdParticipant(data) {
        return cdSignedIn() && (data.hostUid == request.auth.uid || data.guestUid == request.auth.uid);
      }

      allow get: if cdSignedIn() && (resource.data.status == 'waiting' || cdParticipant(resource.data));
      allow list: if false;

      allow create: if cdSignedIn()
        && request.resource.data.hostUid == request.auth.uid
        && request.resource.data.status == 'waiting'
        && request.resource.data.revision == 1
        && request.resource.data.updatedAt == request.time
        && !('privateHands' in request.resource.data)
        && !('secretUniqueStands' in request.resource.data);

      allow update: if cdSignedIn()
        && request.resource.data.revision == resource.data.revision + 1
        && request.resource.data.updatedAt == request.time
        && !('privateHands' in request.resource.data)
        && !('secretUniqueStands' in request.resource.data)
        && (
          (resource.data.status == 'waiting'
            && resource.data.guestUid == null
            && request.resource.data.guestUid == request.auth.uid
            && request.resource.data.hostUid == resource.data.hostUid)
          ||
          (cdParticipant(resource.data)
            && request.resource.data.hostUid == resource.data.hostUid
            && request.resource.data.guestUid == resource.data.guestUid)
        );

      match /private/{seatUid} {
        allow get: if cdSignedIn() && request.auth.uid == seatUid;
        allow list: if false;
        allow create, update: if cdSignedIn() && request.auth.uid == seatUid
          && exists(/databases/$(database)/documents/citadelsDuelRooms/$(roomId))
          && (
            get(/databases/$(database)/documents/citadelsDuelRooms/$(roomId)).data.hostUid == request.auth.uid ||
            get(/databases/$(database)/documents/citadelsDuelRooms/$(roomId)).data.guestUid == request.auth.uid
          );
      }

      match /mailboxes/{recipientUid} {
        allow get: if cdSignedIn() && request.auth.uid == recipientUid;
        allow list: if false;
        allow create, update: if cdSignedIn()
          && exists(/databases/$(database)/documents/citadelsDuelRooms/$(roomId))
          && (
            (get(/databases/$(database)/documents/citadelsDuelRooms/$(roomId)).data.hostUid == request.auth.uid
              && get(/databases/$(database)/documents/citadelsDuelRooms/$(roomId)).data.guestUid == recipientUid)
            ||
            (get(/databases/$(database)/documents/citadelsDuelRooms/$(roomId)).data.guestUid == request.auth.uid
              && get(/databases/$(database)/documents/citadelsDuelRooms/$(roomId)).data.hostUid == recipientUid)
          );
      }
    }
```

---

## 三、合併後部署與驗收步驟
1. 先備份目前線上規則：`firebase firestore:rules get --project web-app-885cf > firestore.rules.backup`（或於 Firebase Console 複製備份）。
2. 將上述片段合併進主專案共用 `firestore.rules`。
3. 執行部署：`firebase deploy --only firestore:rules --project web-app-885cf`。
4. **回歸驗收**：
   - 確認既有的 `santorini` / `7-wonders-duel` / `age-of-galaxy` / `gwent` 登入與雲端存檔正常無錯誤。
   - 登入 `citadels-duel`，開新單人 AI 對局並操作 1 步，於 Firestore Console 確認 `gameAccounts/{uid}/games/citadels-duel` 已寫入 `revision: 1`。
   - 以另一帳號嘗試讀取該文件，應回傳 `PERMISSION_DENIED`。
