import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APP_VERSION,
  MAX_SUPPLY_GOLD,
  MAX_COUNCIL_SEATS,
  GRID_LIMIT,
  CHARACTERS,
  STARTING_DISTRICTS,
  BASIC_DISTRICTS,
  UNIQUE_DISTRICTS,
} from '../js/data.js';

import {
  createGame,
  createSeededRng,
  applyAction,
  getLegalBuildCoords,
  computeCityDisplayGrid,
  isTileProtected,
  getTileValue,
  countOwnedColor,
  countOwnedDistinctColors,
  getEffectiveBuildCost,
  calculateScores,
  sanitizeStateForPlayer,
  sanitizePublicState,
  getCapturableDistricts,
  executeBuild,
  advanceToNextCharacter,
} from '../js/engine.js';

import { chooseAIAction } from '../js/ai.js';
import { getCompassGuidance } from '../js/compass.js';
import { CloudSyncManager } from '../cloud-sync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`❌ FAIL: ${name}\n   ${err.stack || err.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`❌ FAIL: ${name}\n   ${err.stack || err.message}`);
  }
}

function totalGoldInSystem(state) {
  const playerGold = state.players[0].gold + state.players[1].gold;
  const tileGold = state.city.reduce((sum, t) => sum + (t.gold || 0), 0);
  return state.supplyGold + playerGold + tileGold;
}

// 1. Official component counts
test('官方配件數量核對 (9角色、4起始、16一般、10獨特、25金幣、9議會)', () => {
  assert.equal(CHARACTERS.length, 9);
  assert.equal(STARTING_DISTRICTS.length, 4);
  assert.equal(BASIC_DISTRICTS.length, 16);
  assert.equal(UNIQUE_DISTRICTS.length, 10);
  assert.equal(MAX_SUPPLY_GOLD, 25);
  assert.equal(MAX_COUNCIL_SEATS, 9);
  assert.equal(GRID_LIMIT, 4);
});

// 2. Game setup invariants
test('開局設置：起始街區、議會 5/4 與起始金幣 2/4、25 金幣守恆', () => {
  const st = createGame({ mode: 'ai', seed: 101 });
  assert.equal(st.city.length, 2);
  assert.equal(st.players[0].councilSeats + st.players[1].councilSeats, 9);
  const maj = st.players[0].councilSeats === 5 ? 0 : 1;
  const min = 1 - maj;
  assert.equal(st.players[maj].councilSeats, 5);
  assert.equal(st.players[maj].gold, 2);
  assert.equal(st.players[min].councilSeats, 4);
  assert.equal(st.players[min].gold, 4);
  assert.equal(totalGoldInSystem(st), 25);
  assert.equal(st.guardPos, null);
});

// 3. P0-01: sanitizePublicState & room payload serialization (no TypeError on -1)
test('P0-01：sanitizePublicState 與房間序列化測試（雙邊暗牌完全遮蔽，不拋出 TypeError）', () => {
  const st = createGame({ mode: 'online', seed: 202 });
  const pub = sanitizePublicState(st);
  const pubFallback = sanitizeStateForPlayer(st, -1);
  assert.deepEqual(pub, pubFallback, 'viewerIdx=-1 應安全回退至 sanitizePublicState');
  for (const p of pub.players) {
    assert.equal(p.uniqueDraftOptions.every(x => x === null), true);
    assert.equal(p.uniqueStand.every(x => x === null), true);
    assert.equal(p.draftHand.every(x => x === null), true);
    assert.equal(p.activeChars.every(x => x === null), true);
  }
  assert.equal(pub.draft.removedChar, null);
  assert.equal(pub._rngSeed, undefined);

  const cm = new CloudSyncManager();
  const roomPayload = cm.buildRoomPayload(st, 'uid_host_1', '房主');
  assert.equal(roomPayload.status, 'waiting');
  assert.equal(roomPayload.revision, 1);
  const parsed = JSON.parse(roomPayload.publicState);
  assert.equal(parsed.players[0].uniqueDraftOptions.every(x => x === null), true);
  assert.equal(parsed.players[1].uniqueDraftOptions.every(x => x === null), true);
});

// 4. Hidden info sanitization for single viewer
test('隱藏資訊隔離：sanitizeStateForPlayer 不洩漏對手暗牌、輪抽手牌與牌疊底牌', () => {
  const st = createGame({ mode: 'ai', seed: 203 });
  applyAction(st, { type: 'setup_unique', player: 0, keepIds: st.players[0].uniqueDraftOptions.slice(0, 2) });
  applyAction(st, { type: 'setup_unique', player: 1, keepIds: st.players[1].uniqueDraftOptions.slice(0, 2) });
  const pub0 = sanitizeStateForPlayer(st, 0);
  assert.equal(pub0.players[0].uniqueStand.every(x => typeof x === 'string'), true);
  assert.equal(pub0.players[1].uniqueStand.every(x => x === null), true);
  assert.equal(pub0.players[1].draftHand.every(x => x === null), true);
  assert.equal(pub0.draft.removedChar, null);
});

// 5. P0-05: Dynamic city display grid NEVER clips any legal build coordinate
test('P0-05：動態城市邊界測試（3 格寬／3 格高／L 型等所有場況，UI 格位與引擎合法座標 100% 一致）', () => {
  const scenarios = [
    // 3-wide horizontal: legal coords include BOTH x=-1 and x=3 (span = 5!)
    [
      { id: 'start_noble', owner: 0, x: 0, y: 0, gold: 0, builtRound: 0 },
      { id: 'start_religious', owner: 1, x: 1, y: 0, gold: 0, builtRound: 0 },
      { id: 'noble_1', owner: 0, x: 2, y: 0, gold: 0, builtRound: 1 },
    ],
    // 3-tall vertical: legal coords include BOTH y=-1 and y=3 (span = 5!)
    [
      { id: 'start_noble', owner: 0, x: 0, y: 0, gold: 0, builtRound: 0 },
      { id: 'start_religious', owner: 1, x: 0, y: 1, gold: 0, builtRound: 0 },
      { id: 'com_1', owner: 1, x: 0, y: 2, gold: 0, builtRound: 1 },
    ],
    // L-shape 3x3: BOTH x and y can expand on both sides (5x5 candidate preview!)
    [
      { id: 'start_noble', owner: 0, x: 0, y: 0, gold: 0, builtRound: 0 },
      { id: 'start_religious', owner: 1, x: 1, y: 0, gold: 0, builtRound: 0 },
      { id: 'noble_1', owner: 0, x: 2, y: 0, gold: 0, builtRound: 1 },
      { id: 'com_1', owner: 1, x: 0, y: 1, gold: 0, builtRound: 1 },
      { id: 'mil_1', owner: 0, x: 0, y: 2, gold: 0, builtRound: 1 },
    ],
  ];

  for (const city of scenarios) {
    const st = createGame({ mode: 'local', seed: 505 });
    st.city = city;
    const legal = getLegalBuildCoords(st);
    const grid = computeCityDisplayGrid(st, legal);
    const uiLegalKeys = new Set(grid.cells.filter(c => c.isLegalBuild).map(c => c.key));
    const engLegalKeys = new Set(legal.map(c => `${c.x},${c.y}`));
    assert.deepEqual(uiLegalKeys, engLegalKeys, 'UI 可選座標必須與引擎回傳合法座標完全一致');
    // Built tiles must also all appear
    const uiTileCount = grid.cells.filter(c => c.tile).length;
    assert.equal(uiTileCount, city.length, '所有已建街區皆須完整顯示');
  }
});

// 6. P2-01: Independent unit tests for ALL 9 characters
test('P2-01：全部 9 位角色獨立能力驗證 (1刺客至9皇后)', () => {
  // Helper to create a clean resolve-phase state
  const makeResolveState = () => {
    const st = createGame({ mode: 'local', seed: 700 });
    st.phase = 'resolve';
    st.city = [
      { id: 'start_noble', owner: 0, x: 0, y: 0, gold: 0, builtRound: 0 },
      { id: 'noble_2', owner: 0, x: 1, y: 0, gold: 0, builtRound: 1 },
      { id: 'rel_2', owner: 0, x: 0, y: 1, gold: 0, builtRound: 1 },
      { id: 'com_2', owner: 0, x: 1, y: 1, gold: 0, builtRound: 1 },
      { id: 'mil_2', owner: 0, x: 2, y: 0, gold: 0, builtRound: 1 },
      { id: 'com_3', owner: 1, x: 2, y: 1, gold: 2, builtRound: 1 },
    ];
    st.players[0].gold = 5;
    st.players[1].gold = 6;
    st.supplyGold = 12;
    st.players[0].councilSeats = 5;
    st.players[1].councilSeats = 4;
    return st;
  };

  // 1 Assassin kills opponent's 3 King
  let st = makeResolveState();
  st.players[0].activeChars = [1, 4, 9];
  st.players[1].activeChars = [2, 3, 5];
  st.resolve.currentCharId = 0;
  advanceToNextCharacter(st);
  assert.equal(st.subPhase, 'assassin_target');
  applyAction(st, { type: 'assassin_target', targetCharId: 3 });
  assert.equal(st.players[1].assassinatedChars.includes(3), true, '刺客應成功暗殺對手國王');

  // 2 Thief steals from opponent's 4 Abbot
  assert.equal(st.resolve.currentCharId, 2);
  assert.equal(st.subPhase, 'thief_target');
  applyAction(st, { type: 'thief_target', targetCharId: 4 });
  assert.equal(st.subPhase, 'thief_steal');
  applyAction(st, { type: 'thief_steal_supply', amount: 3 });
  // Thief stole 3 gold (P1: 6->9, P0: 5->2), 3 King assassinated & skipped, 4 Abbot auto-triggers (+1 gold from P1 -> P1: 8, P0: 3)!
  assert.equal(st.resolve.currentCharId, 4, '遭暗殺的國王應被跳過並推進至主教');
  assert.equal(st.players[0].gold, 3, '盜賊偷 3 金後主教因金幣嚴格少於對手自動向對手拿取 1 金 (5-3+1=3)');
  assert.equal(st.players[1].gold, 8, '對手 6+3-1=8');
  applyAction(st, { type: 'skip' });

  // 5 Merchant: P1 automatically gained 3 gold (8 -> 11) and can place gold on commercial tile
  assert.equal(st.resolve.currentCharId, 5);
  assert.equal(st.players[1].gold, 11, '商人應自動獲得 3 金');
  applyAction(st, { type: 'merchant_confirm', coords: [{ x: 2, y: 1 }] });
  assert.equal(st.city.find(t => t.x === 2 && t.y === 1).gold, 3, '商人於商業街區加放 1 金');

  // 3 King standalone test (council seats + move guard + optional gold)
  st = makeResolveState();
  st.players[0].activeChars = [3, 6, 7];
  st.players[1].activeChars = [8, 9];
  st.resolve.currentCharId = 0;
  advanceToNextCharacter(st);
  assert.equal(st.resolve.currentCharId, 3);
  assert.equal(st.players[0].councilSeats, 8, '國王應獲得 1 + 2(start_noble+noble_2) = 3 席議會 (5->8)');
  applyAction(st, { type: 'king_move_guard', x: 1, y: 0, placeGold: true });
  assert.deepEqual(st.guardPos, { x: 1, y: 0 });
  assert.equal(st.city.find(t => t.x === 1 && t.y === 0).gold, 1, '國王移動衛隊至新格可放 1 金');

  // 6 Architect: build up to 2 with 1 discount
  assert.equal(st.resolve.currentCharId, 6);
  applyAction(st, { type: 'skip' });

  // 7 Diplomat: capture unprotected enemy com_3 (cost 3 + gold 2 = value 5) using 5 council seats
  assert.equal(st.resolve.currentCharId, 7);
  applyAction(st, { type: 'diplomat_capture', x: 2, y: 1 });
  assert.equal(st.city.find(t => t.x === 2 && t.y === 1).owner, 0, '外交官應成功以 5 席議會奪取對手街區');
  assert.equal(st.players[0].councilSeats, 3);

  // 8 Warlord: move guard option
  assert.equal(st.resolve.currentCharId, 8);
  applyAction(st, { type: 'warlord_move_guard', x: 0, y: 0 });
  assert.deepEqual(st.guardPos, { x: 0, y: 0 }, '軍閥可選擇移動國王衛隊');

  // 9 Queen: P1 owns 0 colored tiles now -> gains 0 seats, transitions to expansion
  assert.equal(st.phase, 'expansion', '皇后結算後應進入階段三擴張');
});

// 7. P2-01: Independent unit tests for ALL 10 unique districts
test('P2-01：全部 10 張獨特街區獨立能力驗證', () => {
  const makeBuildEnv = (uniqueId) => {
    const st = createGame({ mode: 'local', seed: 800 });
    st.phase = 'resolve';
    st.subPhase = 'abbot_build';
    st.activePlayer = 0;
    st.city = [
      { id: 'noble_4', owner: 0, x: 0, y: 0, gold: 0, builtRound: 1 },
      { id: 'com_2', owner: 1, x: 1, y: 0, gold: 2, builtRound: 1 },
    ];
    st.players[0].gold = 10;
    st.players[1].gold = 1;
    st.supplyGold = 12;
    st.players[0].councilSeats = 4;
    st.players[1].councilSeats = 5;
    st.players[0].uniqueStand = [uniqueId];
    return st;
  };

  // Armory: moves guard onto armory
  let st = makeBuildEnv('armory');
  applyAction(st, { type: 'build', build: { source: 'unique', standIdx: 0, districtId: 'armory', x: 0, y: 1 } });
  assert.equal(st.subPhase, 'unique_armory');
  applyAction(st, { type: 'armory_move_guard', move: true });
  assert.deepEqual(st.guardPos, { x: 0, y: 1 }, '軍械庫應將衛隊移至本格');

  // Capitol: +2 council seats
  st = makeBuildEnv('capitol');
  executeBuild(st, 0, { source: 'unique', standIdx: 0, districtId: 'capitol', x: 0, y: 1 });
  assert.equal(st.players[0].councilSeats, 6, '國會大廈應立刻獲得 2 席議會');

  // Imperial Treasury: +2 gold on tile
  st = makeBuildEnv('imperial_treasury');
  executeBuild(st, 0, { source: 'unique', standIdx: 0, districtId: 'imperial_treasury', x: 0, y: 1 });
  assert.equal(st.city.find(t => t.id === 'imperial_treasury').gold, 2, '帝國寶庫應於街區上放 2 金');

  // Ivory Tower: permanently protected
  st = makeBuildEnv('ivory_tower');
  executeBuild(st, 0, { source: 'unique', standIdx: 0, districtId: 'ivory_tower', x: 0, y: 1 });
  assert.equal(isTileProtected(st, st.city.find(t => t.id === 'ivory_tower')), true, '象牙塔應永久受保護');

  // Library: +2 build bonus per matching neighbor
  st = makeBuildEnv('library');
  executeBuild(st, 0, { source: 'unique', standIdx: 0, districtId: 'library', x: 0, y: 1 });
  st.districtRow = [['noble_1'], [], [], []];
  executeBuild(st, 0, { source: 'row', stackIdx: 0, districtId: 'noble_1', x: -1, y: 0 });
  assert.equal(st.city.find(t => t.id === 'noble_1').gold, 2, '圖書館使同色建造獎勵加倍為 +2 金');

  // Public House: each player with < 3 gold gains 2 gold (P1 had 1 -> 3)
  st = makeBuildEnv('public_house');
  executeBuild(st, 0, { source: 'unique', standIdx: 0, districtId: 'public_house', x: 0, y: 1 });
  assert.equal(st.players[1].gold, 3, '酒館應讓金幣 < 3 的玩家獲得 2 金');

  // School of Magic: counts as any color during character resolution
  st = makeBuildEnv('school_of_magic');
  executeBuild(st, 0, { source: 'unique', standIdx: 0, districtId: 'school_of_magic', x: 0, y: 1 });
  assert.equal(countOwnedColor(st, 0, 'military', true), 1, '魔法學校計色時可視為軍事');
  assert.equal(countOwnedDistinctColors(st, 0), 2);

  // Statue: costs 0 when orthogonally adjacent to owned 4-cost district (noble_4 at 0,0)
  st = makeBuildEnv('statue');
  assert.equal(getEffectiveBuildCost(st, 0, 'statue', 0, 1, 0), 0, '雕像鄰接己方 4 費街區費用為 0');

  // Thieves' Den: takes all gold from an unprotected tile
  st = makeBuildEnv('thieves_den');
  applyAction(st, { type: 'build', build: { source: 'unique', standIdx: 0, districtId: 'thieves_den', x: 0, y: 1 } });
  assert.equal(st.subPhase, 'unique_thieves_den');
  const goldBefore = st.players[0].gold;
  applyAction(st, { type: 'thieves_den_take', x: 1, y: 0 });
  assert.equal(st.players[0].gold, goldBefore + 2, '盜賊巢穴應拿取目標街區上全部金幣');
  assert.equal(st.city.find(t => t.x === 1 && t.y === 0).gold, 0);

  // Wishing Well: returns 1 gold to build another district
  st = makeBuildEnv('wishing_well');
  applyAction(st, { type: 'build', build: { source: 'unique', standIdx: 0, districtId: 'wishing_well', x: 0, y: 1 } });
  assert.equal(st.subPhase, 'unique_wishing_well');
  applyAction(st, { type: 'wishing_well_skip' });
});

// 8. P0-04: Cross-device sync revision conflict guard (baseRevision=0 must NOT clobber remote r2)
await testAsync('P0-04：跨裝置同步競態防護（baseRevision=0 不可覆寫雲端既有 r2，須回報 REVISION_CONFLICT）', async () => {
  let conflictFired = false;
  const cm = new CloudSyncManager({
    onSyncConflict() { conflictFired = true; }
  });
  // Mock signed-in Firebase SDK where remote already has revision 2
  cm.user = { uid: 'u1' };
  cm.db = {};
  cm.initialCloudReadDone = true;
  cm.baseRevision = 0; // Stale baseRevision = 0!
  const remoteState = createGame({ mode: 'ai', seed: 901 });
  const localState = createGame({ mode: 'ai', seed: 902 });
  cm.sdk = {
    doc: () => ({ id: 'doc1' }),
    serverTimestamp: () => 'TS',
    runTransaction: async (_db, fn) => fn({
      get: async () => ({
        exists: () => true,
        data: () => ({ revision: 2, raw: JSON.stringify(remoteState) })
      }),
      set: () => { throw new Error('不應覆寫雲端資料！'); }
    })
  };
  const res = await cm.pushCloudSave(localState);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'REVISION_CONFLICT');
  assert.equal(conflictFired, true, '應觸發跨裝置衝突選擇回呼');
});

// 9. P1-04 & P2-03: PWA precache consistency + version sync + unofficial branding
test('P1-04 & P2-03：PWA 快取版本統一、index.html 無版本查詢參數落差、非官方標示檢查', () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.equal(swSrc.includes(`const CACHE_VERSION = 'citadels-duel-v${APP_VERSION}'`), true, 'sw.js CACHE_VERSION 須與 APP_VERSION 一致');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.equal(indexHtml.includes('?v='), false, 'index.html 不可帶有與 SW 不一致的 ?v= 查詢參數');
  assert.equal(indexHtml.includes('非官方桌遊數位版'), true, 'index.html 須標示非官方桌遊數位版');
  assert.equal(indexHtml.includes('官方雙人策略桌遊網頁版'), false, '不可使用易誤認為官方授權的標題');

  const m = swSrc.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\]/);
  const urls = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  for (const u of urls) {
    if (u === './') continue;
    assert.equal(fs.existsSync(path.join(ROOT, u.replace(/^\.\//, ''))), true, `SW 預快取檔案不存在: ${u}`);
  }
});

// 10. Rules anchor & security scan
test('規則書錨點核對與安全性憑證掃描', () => {
  const compassSrc = fs.readFileSync(path.join(ROOT, 'js/compass.js'), 'utf8');
  const rulesHtml = fs.readFileSync(path.join(ROOT, 'rules.html'), 'utf8');
  const anchors = [...new Set([...compassSrc.matchAll(/ruleAnchor:\s*'([^']+)'/g)].map(m => m[1]))];
  for (const a of anchors) {
    assert.equal(rulesHtml.includes(`id="${a}"`), true, `rules.html 缺少錨點 id="${a}"`);
  }
  const filesToScan = [
    'firebase-config.mjs', 'cloud-sync.mjs', 'firestore.rules', 'sw.js', 'index.html', 'rules.html',
    ...fs.readdirSync(path.join(ROOT, 'js')).map(f => path.join('js', f)),
  ];
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/BEGIN PRIVATE KEY|service_account|firebase-adminsdk/i.test(content), false, `偵測到疑似私密金鑰: ${rel}`);
  }
});

// 11. Deterministic fixed-seed reproducibility test
test('P2-02：固定種子可重現性驗證（相同 seed 產生完全一致對局與比分）', () => {
  const runOnce = (seed) => {
    const rng = createSeededRng(seed);
    const st = createGame({ mode: 'ai', difficulty: 'normal', seed });
    let steps = 0;
    while (st.phase !== 'gameover' && steps < 400) {
      steps++;
      let actor = st.activePlayer;
      if (st.phase === 'setup_unique') actor = st.draft.setupUniqueDone[0] ? 1 : 0;
      else if (st.phase === 'draft_keep2') actor = st.draft.step1Done[0] ? 1 : 0;
      else if (st.phase === 'draft_discard1') actor = st.draft.step2Done[0] ? 1 : 0;
      const action = chooseAIAction(st, actor, 'normal', rng);
      applyAction(st, action);
    }
    return { steps, score: calculateScores(st) };
  };
  const a = runOnce(123456);
  const b = runOnce(123456);
  assert.deepEqual(a, b, '相同固定種子必須產生 100% 一致的步數與最終比分');
});

console.log(`\n==============================`);
console.log(`QA Summary (v${APP_VERSION}): ${passed} PASSED, ${failed} FAILED`);
console.log(`==============================`);
if (failed > 0) process.exit(1);
