/**
 * Mistborn: The Deckbuilding Game — Original Vector Icon & Metal Symbol System
 * Approved V1 visual system: 8 Allomantic metals + Atium (Normal & Flared),
 * 11 official rule icons, glass metal vials, stained-glass training windows,
 * bespoke gothic crest card art generator, and 8-metal Allomantic wheel card back.
 */

export const METALS = {
  pewter: {
    id: 'pewter',
    zh: '白鑞',
    en: 'PEWTER',
    pair: 'physical_internal',
    pairPartner: 'tin',
    pairMetals: ['pewter', 'tin'],
    keyword: { zh: '守護者', en: 'DEFENDER' },
    descZh: '增強體能、力量與韌性，專精傷害與治療',
    accent: '#A9283B',
    accentBright: '#D64157',
    accentDark: '#5A121D',
    discBg: '#C4C0BA',
    discBg2: '#918C86',
    discRim: '#DDDAD4',
    glyphColor: '#B51F35',
    vialLiquid: '#B82B40',
  },
  tin: {
    id: 'tin',
    zh: '錫',
    en: 'TIN',
    pair: 'physical_internal',
    pairPartner: 'pewter',
    pairMetals: ['pewter', 'tin'],
    keyword: { zh: '感官壓制', en: 'SENSE' },
    descZh: '強化五感與洞察，專精任務點與資訊濾牌',
    accent: '#A9283B',
    accentBright: '#D64157',
    accentDark: '#5A121D',
    discBg: '#BA384B',
    discBg2: '#7F1C2B',
    discRim: '#D65A6C',
    glyphColor: '#2A2C31',
    vialLiquid: '#B82B40',
  },
  bronze: {
    id: 'bronze',
    zh: '青銅',
    en: 'BRONZE',
    pair: 'mental_internal',
    pairPartner: 'copper',
    pairMetals: ['bronze', 'copper'],
    keyword: { zh: '探測', en: 'SEEK' },
    descZh: '感知他人燃燒金屬，擅長任務推進與借用市場牌效果',
    accent: '#B55828',
    accentBright: '#D87A45',
    accentDark: '#5D2B10',
    discBg: '#4DA184',
    discBg2: '#2D6B55',
    discRim: '#76C1A6',
    glyphColor: '#CE6328',
    vialLiquid: '#C9652B',
  },
  copper: {
    id: 'copper',
    zh: '銅',
    en: 'COPPER',
    pair: 'mental_internal',
    pairPartner: 'bronze',
    pairMetals: ['bronze', 'copper'],
    keyword: { zh: '銅雲', en: 'CLOUD' },
    descZh: '遮蔽鎔金波動，擅長回復生命與回合外減傷防禦',
    accent: '#B55828',
    accentBright: '#D87A45',
    accentDark: '#5D2B10',
    discBg: '#D47139',
    discBg2: '#92431B',
    discRim: '#E6935E',
    glyphColor: '#246652',
    vialLiquid: '#C9652B',
  },
  zinc: {
    id: 'zinc',
    zh: '鋅',
    en: 'ZINC',
    pair: 'mental_external',
    pairPartner: 'brass',
    pairMetals: ['zinc', 'brass'],
    keyword: { zh: '煽動', en: 'RIOT' },
    descZh: '激化情緒，擅長產出金幣與免燃燒啟動盟友',
    accent: '#A98A3A',
    accentBright: '#D4B55E',
    accentDark: '#5B491A',
    discBg: '#CBCBC4',
    discBg2: '#95958D',
    discRim: '#E2E2DC',
    glyphColor: '#7F6C2B',
    vialLiquid: '#C4A34A',
  },
  brass: {
    id: 'brass',
    zh: '黃銅',
    en: 'BRASS',
    pair: 'mental_external',
    pairPartner: 'zinc',
    pairMetals: ['zinc', 'brass'],
    keyword: { zh: '撫慰', en: 'SOOTHE' },
    descZh: '平息情緒，擅長精簡移除牌庫與獲取任務／金幣',
    accent: '#A98A3A',
    accentBright: '#D4B55E',
    accentDark: '#5B491A',
    discBg: '#CFB55F',
    discBg2: '#947B2F',
    discRim: '#E5CF82',
    glyphColor: '#F3EEE0',
    vialLiquid: '#C4A34A',
  },
  iron: {
    id: 'iron',
    zh: '鐵',
    en: 'IRON',
    pair: 'physical_external',
    pairPartner: 'steel',
    pairMetals: ['iron', 'steel'],
    keyword: { zh: '拉引', en: 'PULL' },
    descZh: '拉引金屬來源，擅長傷害輸出與將棄牌拉回牌庫頂',
    accent: '#356FA3',
    accentBright: '#589CD8',
    accentDark: '#1A3B5B',
    discBg: '#4C8DC0',
    discBg2: '#275982',
    discRim: '#7DB5E0',
    glyphColor: '#ECF2F8',
    vialLiquid: '#3E82BA',
  },
  steel: {
    id: 'steel',
    zh: '鋼',
    en: 'STEEL',
    pair: 'physical_external',
    pairPartner: 'iron',
    pairMetals: ['iron', 'steel'],
    keyword: { zh: '推擊', en: 'PUSH' },
    descZh: '推射金屬硬幣，擅長爆發傷害、控場與操作移除堆',
    accent: '#356FA3',
    accentBright: '#589CD8',
    accentDark: '#1A3B5B',
    discBg: '#D8E1E9',
    discBg2: '#9EB0C0',
    discRim: '#EDF3F8',
    glyphColor: '#205B8E',
    vialLiquid: '#3E82BA',
  },
  atium: {
    id: 'atium',
    zh: '鉵金',
    en: 'ATIUM',
    pair: 'god_metal',
    pairPartner: null,
    pairMetals: ['atium'],
    keyword: { zh: '萬用神金屬', en: 'WILD' },
    descZh: '神之金屬，單次消耗、不可強燃，可替代任何金屬並啟動終極牌',
    accent: '#6F7D8C',
    accentBright: '#B8C7D6',
    accentDark: '#232930',
    discBg: '#272C33',
    discBg2: '#111418',
    discRim: '#555E68',
    glyphColor: '#DDE6EE',
    vialLiquid: '#546170',
  },
  neutral: {
    id: 'neutral',
    zh: '無金屬',
    en: 'NEUTRAL',
    pair: 'neutral',
    pairPartner: null,
    pairMetals: [],
    keyword: { zh: '中立', en: 'NEUTRAL' },
    descZh: '無特定金屬配對之特殊盟友或資金',
    accent: '#6E7F91',
    accentBright: '#A3B5C7',
    accentDark: '#25303B',
    discBg: '#3A4654',
    discBg2: '#1D242C',
    discRim: '#8296AA',
    glyphColor: '#E8EAF0',
    vialLiquid: '#6E7F91',
  }
};

export const METAL_ORDER = ['pewter', 'tin', 'bronze', 'copper', 'zinc', 'brass', 'iron', 'steel'];

let svgUidCounter = 0;
function nextUid(prefix) {
  svgUidCounter += 1;
  return `${prefix}_${svgUidCounter}`;
}

export function getMetalGlyphPaths(metalId) {
  switch (metalId) {
    case 'pewter':
      return `
        <path d="M 62 22 C 78 30 82 52 72 68 C 60 85 36 86 24 72 C 35 77 52 75 61 62 C 69 50 67 34 57 25 Z"/>
        <path d="M 22 25 L 77 73 L 72 78 L 19 31 Z"/>
        <path d="M 33 43 L 49 27 L 53 31 L 37 47 Z"/>
        <circle cx="44" cy="56" r="4.5"/>
        <circle cx="30" cy="57" r="3.8"/>
      `;
    case 'tin':
      return `
        <circle cx="50" cy="18" r="5"/>
        <rect x="46.5" y="27" width="7" height="39" rx="2"/>
        <path d="M 29 53 C 23 66 32 82 50 82 C 68 82 77 66 71 53 C 71 64 62 73 50 73 C 38 73 29 64 29 53 Z"/>
        <path d="M 37 46 C 32 55 38 66 50 66 C 62 66 68 55 63 46 C 62 54 57 59 50 59 C 43 59 38 54 37 46 Z"/>
      `;
    case 'bronze':
      return `
        <path d="M 20 46 C 22 72 38 82 56 80 C 74 78 83 62 80 43 C 76 58 66 68 52 69 C 38 70 28 60 25 45 Z"/>
        <path d="M 35 20 L 42 20 L 40 62 L 35 60 Z"/>
        <path d="M 48 16 L 54 16 L 53 66 L 47 66 Z"/>
        <path d="M 60 24 L 67 26 L 62 63 L 57 62 Z"/>
        <circle cx="50" cy="40" r="4"/>
      `;
    case 'copper':
      return `
        <path d="M 24 38 C 22 58 34 76 54 78 C 72 80 83 66 80 50 C 74 63 62 69 49 67 C 37 65 29 54 30 41 Z"/>
        <path d="M 30 24 L 68 62 L 62 67 L 25 29 Z"/>
        <path d="M 55 18 C 66 24 72 36 69 49 C 65 38 60 31 50 26 Z"/>
        <circle cx="44" cy="27" r="4.5"/>
      `;
    case 'zinc':
      return `
        <path d="M 26 30 C 20 52 28 76 50 80 C 72 76 80 52 74 30 C 72 48 64 66 50 69 C 36 66 28 48 26 30 Z"/>
        <rect x="40" y="23" width="6.5" height="58" rx="2"/>
        <rect x="53" y="34" width="6.5" height="44" rx="2"/>
        <circle cx="56.2" cy="23" r="4.5"/>
      `;
    case 'brass':
      return `
        <path d="M 50 26 A 24 24 0 1 0 50 74 A 24 24 0 1 0 50 26 Z M 50 34 A 16 16 0 1 1 50 66 A 16 16 0 1 1 50 34 Z"/>
        <rect x="46.5" y="14" width="7" height="72" rx="2"/>
        <path d="M 22 38 L 36 45 L 33 50 L 19 43 Z"/>
        <path d="M 78 38 L 64 45 L 67 50 L 81 43 Z"/>
        <circle cx="31" cy="29" r="4"/>
        <circle cx="69" cy="29" r="4"/>
      `;
    case 'iron':
      return `
        <path d="M 74 28 C 62 18 42 18 30 30 C 18 42 18 62 30 74 C 42 84 62 84 74 72 C 62 76 47 75 38 66 C 29 57 29 43 38 34 C 47 26 62 25 74 28 Z"/>
        <path d="M 50 35 L 74 53 L 69 59 L 46 41 Z"/>
        <path d="M 57 23 L 63 23 L 61 48 L 55 46 Z"/>
        <circle cx="71" cy="40" r="4.2"/>
      `;
    case 'steel':
      return `
        <path d="M 28 32 C 42 20 64 22 74 36 C 84 50 80 70 64 80 C 71 67 72 52 64 41 C 56 32 42 30 32 36 Z"/>
        <path d="M 19 22 L 56 59 L 51 64 L 14 27 Z"/>
        <path d="M 33 17 L 39 19 L 33 44 L 27 42 Z"/>
        <circle cx="48" cy="50" r="4.5"/>
      `;
    case 'atium':
      return `
        <path d="M 76 30 C 66 19 47 18 34 28 C 20 39 19 59 31 72 C 43 84 64 84 76 71 C 63 76 48 75 39 65 C 30 56 31 41 40 33 C 49 26 64 26 76 30 Z"/>
        <path d="M 21 76 L 77 20 L 81 24 L 25 80 Z"/>
        <path d="M 54 14 L 58 29 L 51 28 Z"/>
        <path d="M 85 52 L 70 55 L 71 48 Z"/>
        <circle cx="51" cy="50" r="6"/>
      `;
    default:
      return `<polygon points="50,18 78,50 50,82 22,50"/>`;
  }
}

export function renderMetalToken(metalId, { size = 44, flared = false, burned = false, showLabel = false, className = '' } = {}) {
  const m = METALS[metalId] || METALS.steel;
  const uid = nextUid(`mt_${metalId}`);

  const bg1 = flared ? '#2B2F36' : m.discBg;
  const bg2 = flared ? '#12151A' : m.discBg2;
  const rim = flared ? '#3C424B' : m.discRim;
  const outerRing = burned ? m.accentBright : (flared ? '#0A0C0F' : '#1A1F26');
  const glyphFill = flared ? m.accentBright : m.glyphColor;
  const glyphOpacity = flared ? '0.88' : '1';

  return `
    <svg class="mb-metal-token ${flared ? 'is-flared' : ''} ${burned ? 'is-burned' : ''} ${className}" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${m.zh} (${m.en})${flared ? ' 已強燃' : ''}">
      <defs>
        <radialGradient id="${uid}_bg" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </radialGradient>
        <linearGradient id="${uid}_rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${rim}"/>
          <stop offset="50%" stop-color="${bg2}"/>
          <stop offset="100%" stop-color="${rim}"/>
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="${outerRing}" stroke="${burned ? '#FFFFFF' : '#0E1217'}" stroke-width="${burned ? '2.5' : '2'}"/>
      <circle cx="50" cy="50" r="43.5" fill="url(#${uid}_rim)"/>
      <circle cx="50" cy="50" r="39" fill="url(#${uid}_bg)" stroke="${flared ? m.accentDark : 'rgba(0,0,0,0.35)'}" stroke-width="2"/>
      <circle cx="50" cy="50" r="35" fill="none" stroke="${flared ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.28)'}" stroke-width="1" stroke-dasharray="${flared ? '4 3' : 'none'}"/>
      <g transform="translate(15,15) scale(0.70)" fill="${glyphFill}" opacity="${glyphOpacity}">
        ${getMetalGlyphPaths(metalId)}
      </g>
      ${flared ? `<circle cx="50" cy="50" r="44" fill="none" stroke="${m.accent}" stroke-width="3" stroke-dasharray="10 6" opacity="0.78"/>` : ''}
      ${showLabel ? `<text x="50" y="92" text-anchor="middle" fill="#E8EAF0" font-size="9" font-family="'Cinzel', serif" font-weight="700" letter-spacing="0.8">${m.en}</text>` : ''}
    </svg>
  `;
}

export function renderGameIcon(type, value = '', { size = 34, className = '' } = {}) {
  const valStr = value !== '' && value !== null && value !== undefined ? String(value) : '';
  const uid = nextUid(`gi_${type}`);

  switch (type) {
    case 'combat':
      return `
        <svg class="mb-icon mb-icon-combat ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="傷害 ${valStr}">
          <defs><linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E64A58"/><stop offset="100%" stop-color="#8C1823"/></linearGradient></defs>
          <path d="M 10 12 C 18 16 30 28 52 50 L 56 46 C 46 33 34 21 16 8 Z" fill="url(#${uid})" stroke="#17080A" stroke-width="2.5"/>
          <path d="M 54 12 C 46 16 34 28 12 50 L 8 46 C 18 33 30 21 48 8 Z" fill="url(#${uid})" stroke="#17080A" stroke-width="2.5"/>
          <path d="M 13 44 L 20 51 M 44 51 L 51 44" stroke="#D5DFE7" stroke-width="3.5" stroke-linecap="round"/>
          ${valStr ? `<circle cx="32" cy="33" r="14" fill="rgba(18,10,12,0.88)" stroke="#E64A58" stroke-width="2"/><text x="32" y="39" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="900" font-family="'Cinzel', 'Noto Sans TC', sans-serif">${valStr}</text>` : ''}
        </svg>`;
    case 'mission':
      return `
        <svg class="mb-icon mb-icon-mission ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="任務點 ${valStr}">
          <defs><linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#EFE1BC"/><stop offset="100%" stop-color="#BCA36E"/></linearGradient></defs>
          <rect x="9" y="7" width="46" height="50" rx="5" fill="url(#${uid})" stroke="#4A381C" stroke-width="3"/>
          <rect x="14" y="12" width="36" height="40" rx="2" fill="none" stroke="rgba(74,56,28,0.45)" stroke-width="1.5"/>
          ${valStr ? `<text x="32" y="40" text-anchor="middle" fill="#23190B" font-size="24" font-weight="900" font-family="'Cinzel', 'Noto Sans TC', sans-serif">${valStr}</text>` : ''}
        </svg>`;
    case 'coin':
      return `
        <svg class="mb-icon mb-icon-coin ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="金幣 ${valStr}">
          <defs><radialGradient id="${uid}" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#F5DF9B"/><stop offset="65%" stop-color="#C8A24E"/><stop offset="100%" stop-color="#7B5D20"/></radialGradient></defs>
          <circle cx="32" cy="32" r="26" fill="url(#${uid})" stroke="#3E2D0D" stroke-width="3"/>
          <circle cx="32" cy="32" r="20.5" fill="none" stroke="rgba(255,248,220,0.55)" stroke-width="1.6"/>
          ${valStr ? `<text x="32" y="40" text-anchor="middle" fill="#2A1D06" font-size="24" font-weight="900" font-family="'Cinzel', 'Noto Sans TC', sans-serif">${valStr}</text>` : ''}
        </svg>`;
    case 'heal':
      return `
        <svg class="mb-icon mb-icon-heal ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="治療 ${valStr}">
          <defs><linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6DD25E"/><stop offset="100%" stop-color="#2D7F29"/></linearGradient></defs>
          <path d="M 23 8 H 41 V 23 H 56 V 41 H 41 V 56 H 23 V 41 H 8 V 23 H 23 Z" fill="url(#${uid})" stroke="#102C0F" stroke-width="3" stroke-linejoin="round"/>
          ${valStr ? `<text x="32" y="40" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="900" font-family="'Cinzel', 'Noto Sans TC', sans-serif" stroke="#102C0F" stroke-width="0.9">${valStr}</text>` : ''}
        </svg>`;
    case 'train':
      return `
        <svg class="mb-icon mb-icon-train ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="推進訓練軌">
          <path d="M 24 10 C 28 7 36 7 40 10 L 45 18 L 54 52 L 47 47 L 44 56 L 38 48 L 35 58 L 32 49 L 29 58 L 26 48 L 20 56 L 17 47 L 10 52 L 19 18 Z" fill="#D5DFE7" stroke="#12171F" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M 25 14 Q 32 20 39 14" fill="none" stroke="#12171F" stroke-width="2.5"/>
          <path d="M 27 24 L 23 48 M 32 24 L 32 49 M 37 24 L 41 48" stroke="#506273" stroke-width="1.8"/>
        </svg>`;
    case 'draw':
      return `
        <svg class="mb-icon mb-icon-draw ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="抽牌 ${valStr}">
          <rect x="14" y="18" width="36" height="40" rx="4" fill="#26313D" stroke="#D5DFE7" stroke-width="2.5"/>
          <path d="M 32 7 L 46 23 H 37 V 38 H 27 V 23 H 18 Z" fill="#E8EAF0" stroke="#11171E" stroke-width="2"/>
          ${valStr ? `<text x="32" y="53" text-anchor="middle" fill="#E8EAF0" font-size="16" font-weight="900" font-family="'Cinzel', sans-serif">${valStr}</text>` : ''}
        </svg>`;
    case 'refresh':
      return `
        <svg class="mb-icon mb-icon-refresh ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="刷新強燃金屬">
          <circle cx="21" cy="32" r="14" fill="#D5DFE7" stroke="#11171E" stroke-width="2.5"/>
          <circle cx="45" cy="32" r="14" fill="#1E252D" stroke="#8296AA" stroke-width="2.5"/>
          <path d="M 20 32 H 42 M 36 24 L 44 32 L 36 40" fill="none" stroke="#62CC55" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    case 'eliminate':
      return `
        <svg class="mb-icon mb-icon-eliminate ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="移除卡牌">
          <rect x="14" y="8" width="36" height="48" rx="4" fill="#1D2630" stroke="#D5DFE7" stroke-width="2.5"/>
          <path d="M 21 21 L 43 43 M 43 21 L 21 43" stroke="#E03E4D" stroke-width="6" stroke-linecap="round"/>
        </svg>`;
    case 'burnPlus':
      return `
        <svg class="mb-icon mb-icon-burn ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="額外燃燒金屬 +1">
          <path d="M 33 6 C 42 18 52 26 52 39 C 52 51 43 58 32 58 C 21 58 12 51 12 39 C 12 28 20 22 24 14 C 24 21 28 24 30 22 C 28 15 30 10 33 6 Z" fill="#508AC2" stroke="#D5DFE7" stroke-width="2.5"/>
          <text x="32" y="45" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="900" font-family="'Cinzel', sans-serif">${valStr || '+1'}</text>
        </svg>`;
    case 'dominanceUp':
      return `
        <svg class="mb-icon mb-icon-dom ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="統御值上升">
          <path d="M 32 8 L 54 30 H 41 V 56 H 23 V 30 H 10 Z" fill="#508AC2" stroke="#D5DFE7" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>`;
    case 'shield':
      return `
        <svg class="mb-icon mb-icon-shield ${className}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-label="護盾 ${valStr}">
          <defs><linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#705B45"/><stop offset="50%" stop-color="#3E3228"/><stop offset="100%" stop-color="#211A15"/></linearGradient></defs>
          <path d="M 11 10 H 53 V 32 C 53 45 43 54 32 58 C 21 54 11 45 11 32 Z" fill="url(#${uid})" stroke="#C4A36A" stroke-width="3" stroke-linejoin="round"/>
          <path d="M 16 15 H 48 V 31 C 48 41 40 48 32 52 C 24 48 16 41 16 31 Z" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
          ${valStr ? `<text x="32" y="40" text-anchor="middle" fill="#F2E7D0" font-size="24" font-weight="900" font-family="'Cinzel', sans-serif">${valStr}</text>` : ''}
        </svg>`;
    case 'atium':
      return renderMetalToken('atium', { size });
    default:
      return '';
  }
}

export function renderMetalVial(metalId, savant = null) {
  const m = METALS[metalId] || METALS.steel;
  const pair = m.pairMetals || [];
  if (!pair.length) return '';

  const savantHtml = savant
    ? `<div class="mb-vial-savant" title="專家效果：作為金屬燃燒時額外獲得">
         ${renderGameIcon(savant.type, savant.value, { size: 28 })}
       </div>`
    : '';

  return `
    <div class="mb-vial-wrap" style="--vial-color:${m.vialLiquid}; --vial-bright:${m.accentBright};">
      <div class="mb-vial-cork"></div>
      <div class="mb-vial-neck"></div>
      <div class="mb-vial-body">
        <div class="mb-vial-liquid"></div>
        <div class="mb-vial-gloss"></div>
        <div class="mb-vial-metals">
          ${pair.map(id => `<div class="mb-vial-glyph" title="${METALS[id].zh} (${METALS[id].en})">${renderMetalToken(id, { size: 30 })}</div>`).join('')}
        </div>
      </div>
      ${savantHtml}
    </div>
  `;
}

export function renderTrainingStainedGlass(metalId) {
  const m = METALS[metalId] || METALS.steel;
  const uid = nextUid(`sg_${metalId}`);
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * 22.5 * Math.PI) / 180;
    const x2 = 250 + Math.cos(a) * 240;
    const y2 = 200 + Math.sin(a) * 240;
    return `<line x1="250" y1="200" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#0F141B" stroke-width="5"/>`;
  }).join('');

  return `
    <svg class="mb-stained-glass" viewBox="0 0 500 390" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="${uid}_glow" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stop-color="${m.accentBright}" stop-opacity="0.95"/>
          <stop offset="48%" stop-color="${m.accent}" stop-opacity="0.72"/>
          <stop offset="85%" stop-color="${m.accentDark}" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#0C1117" stop-opacity="1"/>
        </radialGradient>
        <radialGradient id="${uid}_core" cx="45%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#F0F5FA"/>
          <stop offset="65%" stop-color="${m.discBg}"/>
          <stop offset="100%" stop-color="${m.accent}"/>
        </radialGradient>
      </defs>
      <rect width="500" height="390" fill="url(#${uid}_glow)"/>
      <g opacity="0.55">
        <polygon points="0,0 250,200 110,0" fill="${m.accentBright}" opacity="0.35"/>
        <polygon points="500,0 250,200 390,0" fill="${m.accentDark}" opacity="0.45"/>
        <polygon points="0,390 250,200 0,180" fill="#1A2636" opacity="0.5"/>
        <polygon points="500,390 250,200 500,180" fill="#1A2636" opacity="0.5"/>
      </g>
      <path d="M 0 390 L 0 285 L 25 250 L 38 285 L 55 210 L 72 280 L 95 265 L 115 310 L 145 260 L 165 390 Z" fill="#10151D" opacity="0.88"/>
      <path d="M 500 390 L 500 275 L 472 230 L 456 278 L 435 195 L 415 275 L 385 255 L 365 315 L 340 270 L 325 390 Z" fill="#10151D" opacity="0.88"/>
      ${rays}
      <circle cx="250" cy="200" r="185" fill="none" stroke="#0F141B" stroke-width="7"/>
      <circle cx="250" cy="200" r="142" fill="none" stroke="#0F141B" stroke-width="6"/>
      <circle cx="250" cy="200" r="112" fill="url(#${uid}_core)" stroke="#0F141B" stroke-width="8"/>
      <circle cx="250" cy="200" r="100" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
      <g transform="translate(166,116) scale(1.68)" fill="${m.glyphColor}">
        ${getMetalGlyphPaths(metalId)}
      </g>
      <path d="M 0 0 H 500 V 390 H 0 Z M 22 390 V 130 C 22 40 120 18 250 18 C 380 18 478 40 478 130 V 390 Z" fill="#0E1319" fill-rule="evenodd" opacity="0.72"/>
    </svg>
  `;
}

export function renderCardBackSvg() {
  const cx = 250;
  const cy = 350;
  const rOuter = 178;
  const rInner = 64;
  const uid = nextUid('cb');

  const wedges = METAL_ORDER.map((id, idx) => {
    const m = METALS[id];
    const a1 = ((idx * 45 - 112.5) * Math.PI) / 180;
    const a2 = (((idx + 1) * 45 - 112.5) * Math.PI) / 180;
    const aMid = (a1 + a2) / 2;

    const x1o = cx + Math.cos(a1) * rOuter;
    const y1o = cy + Math.sin(a1) * rOuter;
    const x2o = cx + Math.cos(a2) * rOuter;
    const y2o = cy + Math.sin(a2) * rOuter;
    const x2i = cx + Math.cos(a2) * rInner;
    const y2i = cy + Math.sin(a2) * rInner;
    const x1i = cx + Math.cos(a1) * rInner;
    const y1i = cy + Math.sin(a1) * rInner;

    const gx = cx + Math.cos(aMid) * 124 - 24;
    const gy = cy + Math.sin(aMid) * 124 - 24;

    return `
      <path d="M ${x1i.toFixed(1)} ${y1i.toFixed(1)} L ${x1o.toFixed(1)} ${y1o.toFixed(1)} A ${rOuter} ${rOuter} 0 0 1 ${x2o.toFixed(1)} ${y2o.toFixed(1)} L ${x2i.toFixed(1)} ${y2i.toFixed(1)} A ${rInner} ${rInner} 0 0 0 ${x1i.toFixed(1)} ${y1i.toFixed(1)} Z"
            fill="${m.discBg}" stroke="#10151C" stroke-width="5"/>
      <g transform="translate(${gx.toFixed(1)}, ${gy.toFixed(1)}) scale(0.48)" fill="${m.glyphColor}">
        ${getMetalGlyphPaths(id)}
      </g>
    `;
  }).join('');

  return `
    <svg class="mb-card-back-svg" viewBox="0 0 500 700" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${uid}_mist" cx="50%" cy="50%" r="72%">
          <stop offset="0%" stop-color="#334354"/>
          <stop offset="55%" stop-color="#19222C"/>
          <stop offset="100%" stop-color="#0B0F14"/>
        </radialGradient>
        <linearGradient id="${uid}_silver" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#D5DFE7"/>
          <stop offset="50%" stop-color="#6F8296"/>
          <stop offset="100%" stop-color="#C4A36A"/>
        </linearGradient>
      </defs>
      <rect width="500" height="700" rx="26" fill="url(#${uid}_mist)"/>
      <g opacity="0.22" fill="none" stroke="#9EB4C8" stroke-width="2">
        <path d="M 30 110 C 120 40 380 40 470 110"/>
        <path d="M 30 145 C 140 70 360 70 470 145"/>
        <path d="M 30 590 C 120 660 380 660 470 590"/>
        <path d="M 30 555 C 140 630 360 630 470 555"/>
        <circle cx="250" cy="350" r="220" stroke-dasharray="6 6"/>
        <circle cx="250" cy="350" r="245" stroke-dasharray="2 8"/>
      </g>
      <rect x="18" y="18" width="464" height="664" rx="18" fill="none" stroke="url(#${uid}_silver)" stroke-width="3.5"/>
      <rect x="28" y="28" width="444" height="644" rx="12" fill="none" stroke="rgba(213,223,231,0.28)" stroke-width="1.2"/>
      <g fill="#C4A36A" opacity="0.85">
        <polygon points="48,48 56,56 48,64 40,56"/>
        <polygon points="452,48 460,56 452,64 444,56"/>
        <polygon points="48,636 56,644 48,652 40,644"/>
        <polygon points="452,636 460,644 452,652 444,644"/>
      </g>
      <text x="250" y="96" text-anchor="middle" fill="#D5DFE7" font-family="'Cinzel', serif" font-size="26" font-weight="700" letter-spacing="8" opacity="0.85">MISTBORN</text>
      <text x="250" y="124" text-anchor="middle" fill="#C4A36A" font-family="'Noto Serif TC', 'Noto Serif CJK TC', serif" font-size="15" font-weight="700" letter-spacing="6" opacity="0.82">迷霧之子</text>
      <text x="250" y="608" text-anchor="middle" fill="#8296AA" font-family="'Cinzel', serif" font-size="13" letter-spacing="5" opacity="0.72">THE FINAL EMPIRE</text>
      <circle cx="250" cy="350" r="190" fill="#10151C" stroke="url(#${uid}_silver)" stroke-width="4"/>
      ${wedges}
      <circle cx="250" cy="350" r="179" fill="none" stroke="rgba(213,223,231,0.45)" stroke-width="2"/>
      <circle cx="250" cy="350" r="68" fill="#141920" stroke="#D5DFE7" stroke-width="4"/>
      <circle cx="250" cy="350" r="59" fill="#0B0E12" stroke="rgba(196,163,106,0.55)" stroke-width="1.5"/>
      <g transform="translate(205, 305) scale(0.90)" fill="#DCE6F0">
        ${getMetalGlyphPaths('atium')}
      </g>
    </svg>
  `;
}
