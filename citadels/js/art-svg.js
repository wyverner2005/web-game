import { CHAR_BY_ID, DIST_BY_ID, DISTRICT_COLORS } from './data.js';

const ART_WIDTH = 384;
const ART_HEIGHT = 288;
const COLUMNS = 3;

const artworkSheets = {
  'roles-court': [
    'assassin', 'witch', 'thief', 'tax_collector', 'magician', 'wizard',
    'king', 'emperor', 'bishop'
  ],
  'roles-city': [
    'abbot', 'merchant', 'alchemist', 'architect', 'navigator', 'warlord',
    'diplomat', 'artist', 'queen'
  ],
  'districts-civic': [
    'manor', 'castle', 'palace', 'temple', 'church', 'monastery',
    'cathedral', 'tavern', 'market', 'trading_post', 'docks', 'harbor'
  ],
  'districts-fortified': [
    'town_hall', 'watchtower', 'prison', 'battlefield', 'fortress', 'haunted_city',
    'keep', 'laboratory', 'smithy', 'observatory', 'graveyard', 'dragon_gate'
  ],
  'districts-marvels': [
    'university', 'library', 'great_wall', 'school_of_magic', 'lighthouse', 'armory',
    'museum', 'imperial_treasury', 'map_room', 'wishing_well', 'quarry', 'poor_house'
  ],
  'districts-landmarks': [
    'bell_tower', 'factory', 'park', 'hospital', 'throne_room', 'ballroom'
  ]
};

const cardArtwork = new Map();
for (const [sheet, ids] of Object.entries(artworkSheets)) {
  const url = new URL(`../art/${sheet}.webp`, import.meta.url).href;
  const height = Math.ceil(ids.length / COLUMNS) * ART_HEIGHT;
  ids.forEach((id, index) => {
    cardArtwork.set(id, {
      url,
      width: COLUMNS * ART_WIDTH,
      height,
      x: index % COLUMNS * ART_WIDTH,
      y: Math.floor(index / COLUMNS) * ART_HEIGHT
    });
  });
}

function renderArt(id, value, color, kind) {
  const art = cardArtwork.get(id);
  const frame = color?.hex ?? '#b09158';
  return `<svg viewBox="0 0 120 94" class="art-svg card-illustration card-illustration--${kind}" aria-hidden="true">
    <rect width="120" height="94" rx="4" fill="#30251a"/>
    <rect x="2" y="2" width="116" height="90" rx="3" fill="${frame}"/>
    <rect x="4" y="4" width="112" height="86" rx="2" fill="#201b14" stroke="#e5c38b" stroke-width=".65"/>
    <svg x="6" y="6" width="108" height="81" overflow="hidden"
      viewBox="${art.x} ${art.y} ${ART_WIDTH} ${ART_HEIGHT}">
      <image href="${art.url}" width="${art.width}" height="${art.height}"/>
    </svg>
    <path d="M6 18V6h12m84 0h12v12M6 75v12h12m84 0h12V75"
      fill="none" stroke="#e7ca92" stroke-width=".9"/>
    <circle cx="15" cy="15" r="10.2" fill="#271e15" stroke="#e7c380" stroke-width="1.3"/>
    <circle cx="15" cy="15" r="8.1" fill="none" stroke="#b28d55" stroke-width=".45"/>
    <text x="15" y="19.5" text-anchor="middle" font-size="13" font-family="Georgia,serif"
      font-weight="700" fill="#ffe7ad">${value}</text>
    ${color ? `<path d="M101 5h13v16l-6.5 4-6.5-4Z" fill="${color.hex}" stroke="#f2d8a0" stroke-width=".8"/>
      <text x="107.5" y="17" text-anchor="middle" font-size="8" font-weight="800" fill="#15120e">${color.badge}</text>` : ''}
  </svg>`;
}

export function renderCharacterSVG(id) {
  const character = CHAR_BY_ID[id];
  return character ? renderArt(id, character.rank, DISTRICT_COLORS[character.color], 'character') : '';
}

export function renderDistrictSVG(id) {
  const district = DIST_BY_ID[id];
  return district ? renderArt(id, district.cost, DISTRICT_COLORS[district.color], 'district') : '';
}
