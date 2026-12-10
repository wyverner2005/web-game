# 規則回歸與存檔遷移測試報告（RULES_TEST_REPORT.md）

執行日期：2026-12-10

## 1. 費用引擎與規則回歸測試（`node tests/test-rules-cost.mjs`）
- **執行結果**：**18 / 18 通過（100%）**
- 涵蓋項目：
  1. 木材／石料／黏土儲備無政令時實付 3 金 ✅
  2. 商業減免政令（`decree_disc_yellow`）免除整組金幣成本符號 ✅
  3. 貿易優惠政令（`decree_trade_1`）僅減資源買價、不減金幣成本 ✅
  4. 商業稅收政令（`decree_tax_yellow`）屬建後收入、不混入建造費用 ✅
  5. 萬用資源最佳分配（自動抵扣最貴缺少資源）✅
  6. 建築學／泥瓦術減免 2 份最貴資源 ✅
  7. 奇蹟減免政令（`decree_disc_wonder`）減少 1 份奇蹟資源 ✅
  8. 連鎖免費建造（`freeByChain: true`, `total: 0`）✅
  9. 阿斯塔蒂保護金計入可用金額且於國庫耗盡後才扣款 ✅
  10. 玩家 0 與 AI 玩家 1 共用完全一致的 `computeBuildCost()` ✅
  11. 元老招募費用隨既有元老數遞增（0 / 1 / 2 金）✅
  12. 萬神殿神祇召喚距離費用與祭品折抵 ✅
  13. 時代 II 倒金字塔配置（頂排 6 張、底排 2 張）✅
  14. 軍事壓制勝利（±9 格觸發）✅
  15. 科技壓制 6 種不同科技符號判定 ✅
  16. 市政廣場政治壓制（控制 6 座議院觸發）✅
  17. 拉美西斯（領袖自製 PnP 擴充）`ageBonus: 'ramses'` 與 `minAge` 招募限制 ✅
  18. 4 種 AI 難度（簡單／一般／困難／大師）於全擴充組合皆產出合法行動 ✅

## 2. 舊存檔非破壞性遷移測試（`node tests/test-migration.mjs`）
- **執行結果**：**13 / 13 通過（100%）**
- 驗證項目：
  - 自動升級至 `saveSchemaVersion: 2`，寫入 `rulesVersion` 與 `cardDataVersion` ✅
  - 遷移前於 `localStorage` 自動建立完整原始備份 ✅
  - 修正遭汙染的舊存檔靜態定義（`wood_reserve` 費用 2→3、`circus_maximus` `extraTurn: true→false`、`senateChambers[0].decrees[0]` 政令效果校正）✅
  - 完整保留動態狀態：牌陣 `faceUp`/`taken`、金幣與阿斯塔蒂保護金、已建奇蹟、Euclid 改變的科技符號、**Theano 動態固定領袖費用（測試抓出並已修復！）**、已準備陰謀卡 ✅
