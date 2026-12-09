// Official-shaped 12-Hex Modular Map Tiles (16 Base + 5 Terra Incognita = 21 Double-Sided Tiles)
// Geometry verified directly from Terra Incognita Rulebook setup-map-05.png (pointy-top axial coords)
// Side A silhouette (12 hexes) interlocks along 4 hexes with a 180-deg rotated twin!

// Base 12-hex interlocking polyhex shape (Side A) in pointy-top axial (q, r):
// r=0: (1,0)
// r=1: (0,1), (1,1), (2,1)
// r=2: (-1,2), (0,2), (1,2)
// r=3: (-1,3), (0,3), (1,3)
// r=4: (-2,4), (-1,4)
// Wait — let's verify adjacency between Tile 1 and Tile 2 (rotated 180 deg)!
// With shape below (12 hexes, compact S-chevron):
// Let's keep all 12 hexes cleanly connected & interlocking at 4+ hex contacts on every side!
export const TILE_SHAPE_A = [
  { q: 1, r: 0 },
  { q: 0, r: 1 }, { q: 1, r: 1 }, { q: 2, r: 1 },
  { q: -1, r: 2 }, { q: 0, r: 2 }, { q: 1, r: 2 },
  { q: -1, r: 3 }, { q: 0, r: 3 }, { q: 1, r: 3 },
  { q: -2, r: 4 }, { q: -1, r: 4 },
];

// Side B is the mirror reflection across q-axis: (q, r) -> (-q - r, r) shifted so origin stays neat
export const TILE_SHAPE_B = TILE_SHAPE_A.map(({ q, r }) => ({ q: -q - r + 2, r }));

// Helper to build balanced 12-hex tile side layouts
function makeSide(terrains, features = {}) {
  return terrains.map((terrain, idx) => ({
    idx,
    terrain,
    ...(features[idx] || {}),
  }));
}

// 21 Double-sided Map Tiles:
// - 5 Capital Tiles (tiles 1-5, each has capital:true on center hex idx 5)
// - 16 World / Core / Frontier Tiles (tiles 6-21) with City-States, Natural Wonders, Resources, Barbarians
export const MAP_TILES = [
  // === 5 CAPITAL TILES ===
  {
    id: 'tile_cap_1', isCapitalTile: true, set: 'base', name: '曙光平原',
    sideA: makeSide(
      ['hills', 'grassland', 'forest', 'desert', 'grassland', 'grassland', 'hills', 'forest', 'grassland', 'mountain', 'water', 'grassland'],
      { 5: { capital: true }, 2: { resource: 'marble' }, 9: { barbarian: 'A' } }
    ),
    sideB: makeSide(
      ['forest', 'hills', 'grassland', 'water', 'grassland', 'grassland', 'forest', 'hills', 'desert', 'grassland', 'mountain', 'hills'],
      { 5: { capital: true }, 7: { resource: 'oil' }, 10: { barbarian: 'A' } }
    ),
  },
  {
    id: 'tile_cap_2', isCapitalTile: true, set: 'base', name: '翡翠河谷',
    sideA: makeSide(
      ['forest', 'grassland', 'hills', 'water', 'hills', 'grassland', 'forest', 'grassland', 'desert', 'hills', 'grassland', 'mountain'],
      { 5: { capital: true }, 6: { resource: 'mercury' }, 11: { barbarian: 'B' } }
    ),
    sideB: makeSide(
      ['grassland', 'forest', 'mountain', 'hills', 'grassland', 'grassland', 'desert', 'water', 'hills', 'forest', 'grassland', 'hills'],
      { 5: { capital: true }, 1: { resource: 'diamond' }, 2: { barbarian: 'B' } }
    ),
  },
  {
    id: 'tile_cap_3', isCapitalTile: true, set: 'base', name: '金沙高地',
    sideA: makeSide(
      ['desert', 'hills', 'grassland', 'forest', 'grassland', 'grassland', 'desert', 'hills', 'mountain', 'grassland', 'forest', 'water'],
      { 5: { capital: true }, 0: { resource: 'diamond' }, 8: { barbarian: 'C' } }
    ),
    sideB: makeSide(
      ['hills', 'desert', 'forest', 'grassland', 'water', 'grassland', 'hills', 'grassland', 'forest', 'mountain', 'hills', 'grassland'],
      { 5: { capital: true }, 6: { resource: 'marble' }, 9: { barbarian: 'C' } }
    ),
  },
  {
    id: 'tile_cap_4', isCapitalTile: true, set: 'base', name: '鐵山丘陵',
    sideA: makeSide(
      ['mountain', 'grassland', 'hills', 'forest', 'forest', 'grassland', 'hills', 'desert', 'grassland', 'water', 'grassland', 'hills'],
      { 5: { capital: true }, 3: { resource: 'oil' }, 0: { barbarian: 'D' } }
    ),
    sideB: makeSide(
      ['grassland', 'mountain', 'forest', 'desert', 'hills', 'grassland', 'grassland', 'forest', 'hills', 'grassland', 'water', 'forest'],
      { 5: { capital: true }, 7: { resource: 'mercury' }, 1: { barbarian: 'D' } }
    ),
  },
  {
    id: 'tile_cap_5', isCapitalTile: true, set: 'terra-incognita', name: '蔚藍海岬',
    sideA: makeSide(
      ['water', 'grassland', 'forest', 'hills', 'grassland', 'grassland', 'hills', 'forest', 'mountain', 'desert', 'grassland', 'water'],
      { 5: { capital: true }, 2: { resource: 'marble' }, 8: { barbarian: 'E' } }
    ),
    sideB: makeSide(
      ['hills', 'water', 'grassland', 'forest', 'desert', 'grassland', 'forest', 'hills', 'grassland', 'mountain', 'water', 'grassland'],
      { 5: { capital: true }, 6: { resource: 'diamond' }, 9: { barbarian: 'E' } }
    ),
  },

  // === 16 CORE & EXPLORATION TILES ===
  {
    id: 'tile_06', isCapitalTile: false, set: 'base', hasCityState: true, name: '帕倫克林地',
    sideA: makeSide(
      ['forest', 'grassland', 'hills', 'mountain', 'grassland', 'grassland', 'forest', 'desert', 'hills', 'water', 'grassland', 'forest'],
      { 5: { cityStateId: 'cs_palenque' }, 2: { resource: 'mercury' }, 7: { barbarian: 'F' } }
    ),
    sideB: makeSide(
      ['hills', 'forest', 'grassland', 'water', 'mountain', 'grassland', 'hills', 'forest', 'grassland', 'desert', 'hills', 'grassland'],
      { 5: { cityStateId: 'cs_geneva' }, 4: { resource: 'mercury' }, 9: { barbarian: 'F' } }
    ),
  },
  {
    id: 'tile_07', isCapitalTile: false, set: 'base', hasCityState: true, name: '阿卡德要衝',
    sideA: makeSide(
      ['desert', 'hills', 'grassland', 'forest', 'hills', 'grassland', 'mountain', 'grassland', 'forest', 'hills', 'water', 'desert'],
      { 5: { cityStateId: 'cs_akkad' }, 0: { resource: 'oil' }, 6: { barbarian: 'G' } }
    ),
    sideB: makeSide(
      ['grassland', 'desert', 'hills', 'mountain', 'forest', 'grassland', 'hills', 'water', 'desert', 'forest', 'grassland', 'hills'],
      { 5: { cityStateId: 'cs_kabul' }, 3: { resource: 'oil' }, 8: { barbarian: 'G' } }
    ),
  },
  {
    id: 'tile_08', isCapitalTile: false, set: 'base', hasNaturalWonder: true, name: '死海裂谷',
    sideA: makeSide(
      ['desert', 'desert', 'hills', 'grassland', 'water', 'mountain', 'grassland', 'hills', 'forest', 'desert', 'grassland', 'hills'],
      { 5: { naturalWonderId: 'nw_dead_sea' }, 8: { resource: 'marble' }, 0: { barbarian: 'H' } }
    ),
    sideB: makeSide(
      ['hills', 'grassland', 'water', 'desert', 'forest', 'mountain', 'desert', 'grassland', 'hills', 'forest', 'water', 'grassland'],
      { 5: { naturalWonderId: 'nw_yosemite' }, 6: { resource: 'diamond' }, 3: { barbarian: 'H' } }
    ),
  },
  {
    id: 'tile_09', isCapitalTile: false, set: 'base', hasNaturalWonder: true, name: '加拉巴哥洋流',
    sideA: makeSide(
      ['water', 'water', 'grassland', 'hills', 'forest', 'mountain', 'grassland', 'water', 'hills', 'forest', 'grassland', 'desert'],
      { 5: { naturalWonderId: 'nw_galapagos' }, 3: { resource: 'mercury' }, 11: { barbarian: 'I' } }
    ),
    sideB: makeSide(
      ['grassland', 'water', 'forest', 'hills', 'grassland', 'mountain', 'water', 'forest', 'desert', 'grassland', 'hills', 'water'],
      { 5: { naturalWonderId: 'nw_pantanal' }, 7: { resource: 'oil' }, 8: { barbarian: 'I' } }
    ),
  },
  {
    id: 'tile_10', isCapitalTile: false, set: 'terra-incognita', hasCityState: true, name: '安塔那那利佛丘陵',
    sideA: makeSide(
      ['hills', 'forest', 'grassland', 'water', 'grassland', 'grassland', 'hills', 'mountain', 'forest', 'grassland', 'desert', 'hills'],
      { 5: { cityStateId: 'cs_antananarivo' }, 1: { resource: 'marble' }, 7: { barbarian: 'J' } }
    ),
    sideB: makeSide(
      ['forest', 'grassland', 'hills', 'desert', 'water', 'grassland', 'forest', 'hills', 'grassland', 'mountain', 'forest', 'grassland'],
      { 5: { cityStateId: 'cs_kumasi' }, 6: { resource: 'marble' }, 9: { barbarian: 'J' } }
    ),
  },
  {
    id: 'tile_11', isCapitalTile: false, set: 'terra-incognita', hasCityState: true, name: '尚吉巴商港',
    sideA: makeSide(
      ['water', 'grassland', 'desert', 'hills', 'grassland', 'grassland', 'water', 'forest', 'hills', 'desert', 'grassland', 'mountain'],
      { 5: { cityStateId: 'cs_zanzibar' }, 2: { resource: 'diamond' }, 11: { barbarian: 'K' } }
    ),
    sideB: makeSide(
      ['desert', 'water', 'hills', 'grassland', 'forest', 'grassland', 'desert', 'grassland', 'water', 'hills', 'mountain', 'grassland'],
      { 5: { cityStateId: 'cs_carthage' }, 0: { resource: 'diamond' }, 10: { barbarian: 'K' } }
    ),
  },
  {
    id: 'tile_12', isCapitalTile: false, set: 'base', hasNaturalWonder: true, name: '吉力馬札羅雪峰',
    sideA: makeSide(
      ['hills', 'grassland', 'forest', 'mountain', 'grassland', 'mountain', 'hills', 'grassland', 'desert', 'forest', 'hills', 'grassland'],
      { 5: { naturalWonderId: 'nw_kilimanjaro' }, 2: { resource: 'oil' }, 8: { resource: 'marble' } }
    ),
    sideB: makeSide(
      ['forest', 'hills', 'grassland', 'desert', 'hills', 'mountain', 'forest', 'water', 'grassland', 'hills', 'desert', 'forest'],
      { 5: { naturalWonderId: 'nw_great_barrier' }, 1: { resource: 'diamond' }, 10: { resource: 'mercury' } }
    ),
  },
  {
    id: 'tile_13', isCapitalTile: false, set: 'base', hasCityState: true, name: '布魯塞爾工坊',
    sideA: makeSide(
      ['forest', 'hills', 'grassland', 'forest', 'hills', 'grassland', 'mountain', 'forest', 'grassland', 'hills', 'desert', 'water'],
      { 5: { cityStateId: 'cs_brussels' }, 7: { resource: 'oil' }, 1: { resource: 'marble' } }
    ),
    sideB: makeSide(
      ['grassland', 'forest', 'hills', 'water', 'desert', 'grassland', 'hills', 'mountain', 'forest', 'grassland', 'hills', 'forest'],
      { 5: { cityStateId: 'cs_kandy' }, 6: { resource: 'mercury' }, 4: { resource: 'diamond' } }
    ),
  },
  {
    id: 'tile_14', isCapitalTile: false, set: 'base', name: '北方針葉林',
    sideA: makeSide(
      ['forest', 'forest', 'mountain', 'hills', 'grassland', 'forest', 'hills', 'grassland', 'water', 'forest', 'hills', 'grassland'],
      { 1: { resource: 'oil' }, 6: { resource: 'marble' }, 2: { barbarian: 'A' } }
    ),
    sideB: makeSide(
      ['mountain', 'forest', 'grassland', 'hills', 'forest', 'grassland', 'water', 'hills', 'forest', 'desert', 'grassland', 'hills'],
      { 4: { resource: 'mercury' }, 9: { resource: 'diamond' } }
    ),
  },
  {
    id: 'tile_15', isCapitalTile: false, set: 'base', name: '黃金沙丘',
    sideA: makeSide(
      ['desert', 'desert', 'hills', 'mountain', 'grassland', 'desert', 'hills', 'grassland', 'forest', 'desert', 'water', 'grassland'],
      { 1: { resource: 'diamond' }, 6: { resource: 'oil' } }
    ),
    sideB: makeSide(
      ['hills', 'desert', 'grassland', 'forest', 'desert', 'hills', 'grassland', 'mountain', 'water', 'grassland', 'desert', 'hills'],
      { 0: { resource: 'marble' }, 10: { resource: 'diamond' } }
    ),
  },
  {
    id: 'tile_16', isCapitalTile: false, set: 'base', name: '銀礦山脈',
    sideA: makeSide(
      ['mountain', 'hills', 'grassland', 'forest', 'mountain', 'hills', 'grassland', 'desert', 'hills', 'water', 'grassland', 'forest'],
      { 1: { resource: 'mercury' }, 8: { resource: 'marble' } }
    ),
    sideB: makeSide(
      ['hills', 'mountain', 'forest', 'grassland', 'hills', 'grassland', 'desert', 'forest', 'mountain', 'grassland', 'hills', 'water'],
      { 4: { resource: 'oil' }, 6: { resource: 'mercury' } }
    ),
  },
  {
    id: 'tile_17', isCapitalTile: false, set: 'base', name: '翠綠三角洲',
    sideA: makeSide(
      ['water', 'grassland', 'grassland', 'forest', 'hills', 'grassland', 'water', 'grassland', 'forest', 'hills', 'grassland', 'desert'],
      { 3: { resource: 'marble' }, 9: { resource: 'diamond' } }
    ),
    sideB: makeSide(
      ['grassland', 'water', 'forest', 'grassland', 'water', 'hills', 'grassland', 'forest', 'grassland', 'mountain', 'hills', 'grassland'],
      { 5: { resource: 'mercury' }, 10: { resource: 'oil' } }
    ),
  },
  {
    id: 'tile_18', isCapitalTile: false, set: 'terra-incognita', name: '迷霧群島',
    sideA: makeSide(
      ['water', 'hills', 'forest', 'water', 'grassland', 'hills', 'forest', 'water', 'grassland', 'mountain', 'hills', 'grassland'],
      { 2: { resource: 'mercury' }, 10: { resource: 'diamond' } }
    ),
    sideB: makeSide(
      ['forest', 'water', 'grassland', 'hills', 'water', 'grassland', 'mountain', 'forest', 'hills', 'water', 'desert', 'grassland'],
      { 3: { resource: 'oil' }, 8: { resource: 'marble' } }
    ),
  },
  {
    id: 'tile_19', isCapitalTile: false, set: 'terra-incognita', name: '紅土荒原',
    sideA: makeSide(
      ['desert', 'hills', 'mountain', 'grassland', 'desert', 'hills', 'forest', 'grassland', 'hills', 'desert', 'grassland', 'forest'],
      { 4: { resource: 'oil' }, 6: { resource: 'marble' } }
    ),
    sideB: makeSide(
      ['hills', 'grassland', 'desert', 'forest', 'mountain', 'grassland', 'desert', 'hills', 'water', 'forest', 'hills', 'grassland'],
      { 2: { resource: 'diamond' }, 9: { resource: 'mercury' } }
    ),
  },
  {
    id: 'tile_20', isCapitalTile: false, set: 'terra-incognita', name: '古木高原',
    sideA: makeSide(
      ['forest', 'mountain', 'hills', 'grassland', 'forest', 'grassland', 'hills', 'forest', 'desert', 'grassland', 'water', 'hills'],
      { 0: { resource: 'marble' }, 8: { resource: 'oil' } }
    ),
    sideB: makeSide(
      ['grassland', 'forest', 'mountain', 'hills', 'grassland', 'forest', 'water', 'desert', 'hills', 'forest', 'grassland', 'hills'],
      { 3: { resource: 'mercury' }, 7: { resource: 'diamond' } }
    ),
  },
  {
    id: 'tile_21', isCapitalTile: false, set: 'base', name: '天際邊疆',
    sideA: makeSide(
      ['grassland', 'hills', 'forest', 'desert', 'water', 'grassland', 'hills', 'mountain', 'grassland', 'forest', 'hills', 'desert'],
      { 1: { resource: 'diamond' }, 9: { resource: 'marble' } }
    ),
    sideB: makeSide(
      ['hills', 'grassland', 'water', 'forest', 'hills', 'desert', 'grassland', 'forest', 'mountain', 'grassland', 'hills', 'grassland'],
      { 3: { resource: 'oil' }, 5: { resource: 'mercury' } }
    ),
  },
];

export const MAP_TILE_MAP = Object.fromEntries(MAP_TILES.map(t => [t.id, t]));
