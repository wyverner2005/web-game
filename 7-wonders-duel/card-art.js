// Repos Production / Board Game Arena artwork, same atlas cells as the previous loader.
// Source: https://github.com/koenheltzel/bga-sevenwondersduel (f023693f)
// Pre-cut at original cell dimensions: no download/decode/canvas loop before rendering.
function loadDuelCardArt(destination, onReady) {
  const ids = ["lumber_yard", "stone_pit", "clay_pool", "logging_camp", "quarry", "clay_pit", "glassworks", "press", "stable", "garrison", "palisade", "guard_tower", "scriptorium", "workshop", "pharmacist", "apothecary", "tavern", "stone_reserve", "clay_reserve", "wood_reserve", "theater", "altar", "baths", "sawmill", "shelf_quarry", "brickyard", "glass_blower", "drying_room", "horse_breeders", "barracks", "walls", "archery_range", "parade_ground", "school", "laboratory", "dispensary", "library", "brewery", "forum", "caravansery", "customs_house", "temple", "statue", "tribunal", "aqueduct", "rostrum", "circus", "arsenal", "siege_workshop", "fortifications", "pretorium", "academy", "university", "study", "observatory", "arena", "chamber_of_commerce", "port", "lighthouse", "armory", "palace", "gardens", "pantheon", "town_hall", "senate", "obelisk", "merchants_guild", "shipowners_guild", "builders_guild", "magistrates_guild", "scientists_guild", "moneylenders_guild", "tacticians_guild", "senator_left", "senator_center", "senator_right", "senator_conspirator", "grand_temple_mesopotamian", "grand_temple_phoenician", "grand_temple_greek", "grand_temple_egyptian", "grand_temple_roman", "age1_back", "age2_back", "age3_back", "guild_back", "senator_back", "grand_temple_back", "the_pyramids", "the_colossus", "the_great_lighthouse", "the_temple_of_artemis", "the_mausoleum", "the_great_library", "piraeus", "the_hanging_gardens", "the_statue_of_zeus", "the_sphinx", "the_appian_way", "circus_maximus", "curia_julia", "knossos", "the_sanctuary", "the_divine_theater", "enki", "ishtar", "nisaba", "astarte", "baal", "tanit", "aphrodite", "hades", "zeus", "anubis", "isis", "ra", "mars", "minerva", "neptune", "gate", "progress_agriculture", "progress_architecture", "progress_economy", "progress_law", "progress_masonry", "progress_mathematics", "progress_philosophy", "progress_strategy", "progress_theology", "progress_urbanism", "conspiracy_extortion", "conspiracy_coup", "conspiracy_espionage", "conspiracy_sabotage"];
  for (const id of ids) destination[id] = 'art/' + id + '.webp';
  destination.conspiracy_back = destination.senator_back;
  destination.progress_corruption = 'art/progress_corruption.png';
  destination.progress_organized_crime = 'art/progress_organized_crime.png';

  // Map all 16 official Agora v2 conspiracy IDs (consp_*) to existing official Agora conspiracy artwork.
  const conspiracyArtMap = {
    consp_place_move:     'art/conspiracy_coup.webp',
    consp_move_decree:    'art/conspiracy_coup.webp',
    consp_build_end:      'art/conspiracy_coup.webp',
    consp_swap_bg:        'art/conspiracy_coup.webp',
    consp_half_coins:     'art/conspiracy_extortion.webp',
    consp_own_inf_coins:  'art/conspiracy_extortion.webp',
    consp_opp_inf_lose:   'art/conspiracy_extortion.webp',
    consp_steal_res:      'art/conspiracy_extortion.webp',
    consp_unused_token:   'art/conspiracy_espionage.webp',
    consp_build_removed:  'art/conspiracy_espionage.webp',
    consp_ban_token:      'art/conspiracy_espionage.webp',
    consp_steal_wonder:   'art/conspiracy_espionage.webp',
    consp_destroy_wonder: 'art/conspiracy_sabotage.webp',
    consp_destroy_blue:   'art/conspiracy_sabotage.webp',
    consp_destroy_yellow: 'art/conspiracy_sabotage.webp',
    consp_discard_2:      'art/conspiracy_sabotage.webp'
  };
  for (const [id, src] of Object.entries(conspiracyArtMap)) {
    destination[id] = src;
  }

  onReady?.();
}
// Row-major thumbnails made from the built-in card files. Full-size images remain available for zoom.
const duelThumbSheets = [
  ['art/thumb-age1-1.webp', 104, 150, 6,
    'lumber_yard logging_camp clay_pool clay_pit quarry stone_pit glassworks press guard_tower stable garrison palisade workshop apothecary scriptorium pharmacist stone_reserve clay_reserve wood_reserve tavern theater altar baths'],
  ['art/thumb-age2-1.webp', 104, 150, 6,
    'sawmill brickyard shelf_quarry glass_blower drying_room walls horse_breeders barracks archery_range parade_ground library dispensary school laboratory forum caravansery customs_house brewery tribunal statue temple aqueduct rostrum'],
  ['art/thumb-age3-1.webp', 104, 150, 6,
    'arsenal pretorium fortifications siege_workshop circus academy study university observatory chamber_of_commerce port armory lighthouse arena palace town_hall obelisk gardens pantheon senate merchants_guild shipowners_guild builders_guild magistrates_guild scientists_guild moneylenders_guild tacticians_guild grand_temple_greek grand_temple_egyptian grand_temple_phoenician grand_temple_mesopotamian grand_temple_roman'],
  ['art/thumb-shared-1.webp', 104, 150, 5,
    'senator_left senator_center senator_right senator_conspirator age1_back age2_back age3_back guild_back senator_back grand_temple_back'],
  ['art/thumb-wonders-1.webp', 176, 110, 6,
    'the_appian_way circus_maximus the_colossus the_great_library the_great_lighthouse the_hanging_gardens the_mausoleum piraeus the_pyramids the_sphinx the_statue_of_zeus the_temple_of_artemis rome abu_simbel the_sanctuary the_divine_theater curia_julia knossos'],
];

const duelThumbs = new Map();
for (const [url, w, h, columns, entries] of duelThumbSheets) {
  const ids = entries.split(' ');
  const sheet = { url, w, h, width:columns * w, height:Math.ceil(ids.length / columns) * h };
  ids.forEach((id, index) => {
    const folder = id === 'rome' || id === 'abu_simbel' ? 'leaders' : 'art';
    duelThumbs.set(`${folder}/${id}.webp`, {
      sheet,
      x:(index % columns) * w,
      y:Math.floor(index / columns) * h
    });
  });
}
