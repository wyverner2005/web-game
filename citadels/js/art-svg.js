// Original Medieval European City & Heraldry SVG Art Engine
// 100% original procedural vector artwork — zero external image copyright risk, instant offline rendering.

import { DISTRICT_COLORS, CHAR_BY_ID, DIST_BY_ID } from './data.js';

const CHAR_THEMES = {
  assassin:      { bg1: '#231618', bg2: '#4a1d24', accent: '#e06464', motif: 'dagger' },
  witch:         { bg1: '#1d1429', bg2: '#3f225c', accent: '#b784f2', motif: 'orb' },
  thief:         { bg1: '#181e24', bg2: '#2d3b4a', accent: '#9bb6cf', motif: 'key' },
  tax_collector: { bg1: '#211c14', bg2: '#473a22', accent: '#d8b464', motif: 'scroll' },
  magician:      { bg1: '#1c1830', bg2: '#382a6b', accent: '#a890f5', motif: 'star' },
  wizard:        { bg1: '#141e2e', bg2: '#233f63', accent: '#6ec4f0', motif: 'tome' },
  king:          { bg1: '#29200f', bg2: '#5c4518', accent: '#f2cb66', motif: 'crown' },
  emperor:       { bg1: '#2b1b12', bg2: '#63381b', accent: '#f5b856', motif: 'eagle' },
  bishop:        { bg1: '#121d2b', bg2: '#203d61', accent: '#6bb0f0', motif: 'miter' },
  abbot:         { bg1: '#142126', bg2: '#264a54', accent: '#7cd0d6', motif: 'dove' },
  merchant:      { bg1: '#11241a', bg2: '#1f4d36', accent: '#5cd195', motif: 'scales' },
  alchemist:     { bg1: '#17241e', bg2: '#2a5244', accent: '#6be0b8', motif: 'flask' },
  architect:     { bg1: '#241c14', bg2: '#523b23', accent: '#e6a863', motif: 'compass' },
  navigator:     { bg1: '#10212b', bg2: '#1c445c', accent: '#63c5e8', motif: 'helm' },
  warlord:       { bg1: '#291313', bg2: '#5c2020', accent: '#eb6c63', motif: 'swords' },
  diplomat:      { bg1: '#26181c', bg2: '#542834', accent: '#e38196', motif: 'seal' },
  artist:        { bg1: '#241b24', bg2: '#4f334f', accent: '#e89cd4', motif: 'palette' },
  queen:         { bg1: '#291922', bg2: '#5e2c44', accent: '#f09ec4', motif: 'tiara' }
};

function drawMotif(motif, color) {
  switch (motif) {
    case 'dagger':
      return `<path d="M60 22 L66 56 L60 72 L54 56 Z" fill="${color}"/><rect x="46" y="54" width="28" height="5" rx="2" fill="#e8d5a8"/><rect x="57" y="59" width="6" height="18" rx="2" fill="#8c6a3e"/>`;
    case 'orb':
      return `<circle cx="60" cy="48" r="21" fill="none" stroke="${color}" stroke-width="3"/><circle cx="60" cy="48" r="14" fill="${color}" opacity="0.28"/><path d="M44 74 Q60 66 76 74" stroke="#e8d5a8" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="54" cy="42" r="4" fill="#fff" opacity="0.7"/>`;
    case 'key':
      return `<circle cx="48" cy="48" r="12" fill="none" stroke="${color}" stroke-width="4"/><path d="M60 48 H84 M74 48 V58 M82 48 V56" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
    case 'scroll':
      return `<rect x="40" y="28" width="40" height="44" rx="4" fill="#e8d5a8" opacity="0.16" stroke="${color}" stroke-width="2.5"/><path d="M48 40 H72 M48 49 H72 M48 58 H66" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'star':
      return `<polygon points="60,22 67,41 86,41 71,53 76,72 60,60 44,72 49,53 34,41 53,41" fill="${color}" opacity="0.88"/>`;
    case 'tome':
      return `<path d="M34 32 Q47 26 60 34 Q73 26 86 32 V68 Q73 62 60 70 Q47 62 34 68 Z" fill="${color}" opacity="0.24" stroke="${color}" stroke-width="2.8"/><line x1="60" y1="34" x2="60" y2="70" stroke="${color}" stroke-width="2.2"/>`;
    case 'crown':
      return `<path d="M32 64 L36 36 L49 50 L60 28 L71 50 L84 36 L88 64 Z" fill="${color}" stroke="#fff1c4" stroke-width="1.5"/><rect x="32" y="64" width="56" height="7" rx="2" fill="${color}"/>`;
    case 'eagle':
      return `<path d="M60 26 L70 38 L88 34 L76 52 L82 68 L60 60 L38 68 L44 52 L32 34 L50 38 Z" fill="${color}" opacity="0.9"/>`;
    case 'miter':
      return `<path d="M60 22 C46 34 40 48 42 66 H78 C80 48 74 34 60 22 Z" fill="${color}" opacity="0.28" stroke="${color}" stroke-width="2.8"/><path d="M60 36 V58 M51 47 H69" stroke="#f5e7c4" stroke-width="3" stroke-linecap="round"/>`;
    case 'dove':
      return `<path d="M34 56 C44 36 62 30 82 36 C74 44 74 56 64 64 C54 70 40 66 34 56 Z" fill="${color}" opacity="0.85"/><circle cx="71" cy="42" r="2.2" fill="#142126"/>`;
    case 'scales':
      return `<path d="M60 26 V70 M40 38 H80 M48 70 H72" stroke="${color}" stroke-width="3" stroke-linecap="round"/><path d="M40 38 L32 54 H48 Z M80 38 L72 54 H88 Z" fill="${color}" opacity="0.72"/>`;
    case 'flask':
      return `<path d="M52 26 H68 M55 26 V40 L38 68 C36 72 39 74 44 74 H76 C81 74 84 72 82 68 L65 40 V26" fill="${color}" opacity="0.26" stroke="${color}" stroke-width="2.8"/><path d="M44 62 H76 L79 69 H41 Z" fill="${color}" opacity="0.85"/>`;
    case 'compass':
      return `<path d="M60 24 L40 72 M60 24 L80 72 M47 54 H73" stroke="${color}" stroke-width="3.2" stroke-linecap="round"/><circle cx="60" cy="26" r="5" fill="${color}"/>`;
    case 'helm':
      return `<circle cx="60" cy="50" r="18" fill="none" stroke="${color}" stroke-width="3.5"/><circle cx="60" cy="50" r="5" fill="${color}"/><path d="M60 24 V76 M34 50 H86 M42 32 L78 68 M78 32 L42 68" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>`;
    case 'swords':
      return `<path d="M36 28 L84 72 M84 28 L36 72" stroke="${color}" stroke-width="4" stroke-linecap="round"/><path d="M38 58 L50 70 M82 58 L70 70" stroke="#e8d5a8" stroke-width="3.5" stroke-linecap="round"/>`;
    case 'seal':
      return `<circle cx="60" cy="48" r="19" fill="${color}" opacity="0.25" stroke="${color}" stroke-width="3"/><polygon points="60,34 65,44 75,44 67,51 70,61 60,55 50,61 53,51 45,44 55,44" fill="${color}"/>`;
    case 'palette':
      return `<path d="M60 26 C40 26 30 40 34 56 C37 68 50 72 60 72 C68 72 72 66 70 60 C68 55 74 52 80 52 C88 52 88 38 80 32 C74 28 68 26 60 26 Z" fill="${color}" opacity="0.3" stroke="${color}" stroke-width="2.8"/><circle cx="48" cy="44" r="3.5" fill="#f2cb66"/><circle cx="60" cy="38" r="3.5" fill="#6bb0f0"/><circle cx="72" cy="42" r="3.5" fill="#5cd195"/><circle cx="48" cy="56" r="3.5" fill="#eb6c63"/>`;
    case 'tiara':
      return `<path d="M32 62 C40 44 50 38 60 28 C70 38 80 44 88 62 Z" fill="${color}" opacity="0.3" stroke="${color}" stroke-width="2.8"/><circle cx="60" cy="30" r="4" fill="#fff1c4"/><circle cx="44" cy="48" r="3" fill="${color}"/><circle cx="76" cy="48" r="3" fill="${color}"/>`;
    default:
      return `<circle cx="60" cy="48" r="18" fill="${color}" opacity="0.6"/>`;
  }
}

export function renderCharacterSVG(charId) {
  const ch = CHAR_BY_ID[charId];
  if (!ch) return '';
  const th = CHAR_THEMES[charId] || { bg1: '#1d221a', bg2: '#333b2d', accent: '#d8ae58', motif: 'crown' };
  const colBadge = ch.color ? DISTRICT_COLORS[ch.color] : null;
  return `<svg viewBox="0 0 120 96" class="art-svg" aria-hidden="true">
    <defs>
      <linearGradient id="cg_${charId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${th.bg1}"/>
        <stop offset="100%" stop-color="${th.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="96" rx="8" fill="url(#cg_${charId})"/>
    <rect x="4" y="4" width="112" height="88" rx="6" fill="none" stroke="${th.accent}" stroke-opacity="0.45" stroke-width="1.2"/>
    <circle cx="60" cy="48" r="34" fill="${th.accent}" opacity="0.08"/>
    ${drawMotif(th.motif, th.accent)}
    <circle cx="20" cy="20" r="12" fill="#151812" stroke="${th.accent}" stroke-width="1.8"/>
    <text x="20" y="24.5" text-anchor="middle" fill="#f7e7c0" font-size="13" font-weight="800" font-family="Georgia,serif">${ch.rank}</text>
    ${colBadge ? `<circle cx="100" cy="20" r="10" fill="${colBadge.hex}" stroke="#fff3d1" stroke-width="1.2"/><text x="100" y="23.5" text-anchor="middle" fill="#161410" font-size="10" font-weight="800">${colBadge.badge}</text>` : ''}
  </svg>`;
}

export function renderDistrictSVG(districtId) {
  const d = DIST_BY_ID[districtId];
  if (!d) return '';
  const c = DISTRICT_COLORS[d.color] || DISTRICT_COLORS.purple;
  const bgMap = {
    yellow: ['#2a2312', '#52401a'],
    blue:   ['#131e2c', '#223e5e'],
    green:  ['#12241b', '#204a36'],
    red:    ['#2a1515', '#542322'],
    purple: ['#20162b', '#41265c']
  };
  const [b1, b2] = bgMap[d.color] || bgMap.purple;

  // Architectural silhouette varied by category & cost
  let silhouette = '';
  if (d.color === 'yellow') {
    silhouette = `<rect x="26" y="46" width="68" height="36" fill="${c.hex}" opacity="0.28"/><rect x="34" y="34" width="16" height="48" fill="${c.hex}" opacity="0.72"/><rect x="70" y="34" width="16" height="48" fill="${c.hex}" opacity="0.72"/><rect x="48" y="28" width="24" height="54" fill="${c.hex}" opacity="0.92"/><polygon points="60,14 44,28 76,28" fill="#f7e2a8"/><path d="M54 82 V64 A6 6 0 0 1 66 64 V82 Z" fill="${b1}"/>`;
  } else if (d.color === 'blue') {
    silhouette = `<path d="M34 82 V46 L60 22 L86 46 V82 Z" fill="${c.hex}" opacity="0.78"/><rect x="57" y="10" width="6" height="16" fill="#e6f2ff"/><rect x="52" y="14" width="16" height="4" fill="#e6f2ff"/><circle cx="60" cy="48" r="9" fill="${b1}" stroke="#cde4ff" stroke-width="1.5"/><path d="M52 82 V66 A8 8 0 0 1 68 66 V82 Z" fill="${b1}"/>`;
  } else if (d.color === 'green') {
    silhouette = `<rect x="24" y="44" width="72" height="38" fill="${c.hex}" opacity="0.72"/><polygon points="20,44 60,24 100,44" fill="#a8ebd0" opacity="0.85"/><rect x="32" y="54" width="14" height="16" rx="2" fill="${b1}"/><rect x="74" y="54" width="14" height="16" rx="2" fill="${b1}"/><path d="M53 82 V58 A7 7 0 0 1 67 58 V82 Z" fill="${b1}"/>`;
  } else if (d.color === 'red') {
    silhouette = `<rect x="26" y="34" width="68" height="48" fill="${c.hex}" opacity="0.82"/><rect x="26" y="26" width="12" height="10" fill="${c.hex}"/><rect x="44" y="26" width="12" height="10" fill="${c.hex}"/><rect x="64" y="26" width="12" height="10" fill="${c.hex}"/><rect x="82" y="26" width="12" height="10" fill="${c.hex}"/><path d="M51 82 V56 A9 9 0 0 1 69 56 V82 Z" fill="${b1}"/>`;
  } else {
    silhouette = `<polygon points="60,14 90,44 78,82 42,82 30,44" fill="${c.hex}" opacity="0.32" stroke="${c.hex}" stroke-width="2"/><rect x="46" y="34" width="28" height="48" fill="${c.hex}" opacity="0.82"/><polygon points="60,16 44,34 76,34" fill="#e2c8ff"/><circle cx="60" cy="52" r="8" fill="#1d1329" stroke="#e9d4ff" stroke-width="1.6"/><circle cx="60" cy="52" r="3" fill="#f7d77a"/>`;
  }

  return `<svg viewBox="0 0 120 90" class="art-svg" aria-hidden="true">
    <defs>
      <linearGradient id="dg_${districtId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${b1}"/>
        <stop offset="100%" stop-color="${b2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="90" rx="8" fill="url(#dg_${districtId})"/>
    <rect x="3" y="3" width="114" height="84" rx="6" fill="none" stroke="${c.hex}" stroke-opacity="0.5" stroke-width="1.2"/>
    ${silhouette}
    <rect x="0" y="80" width="120" height="10" fill="#11140f" opacity="0.55"/>
    <circle cx="18" cy="18" r="11" fill="#181510" stroke="#e5be67" stroke-width="1.6"/>
    <text x="18" y="22.5" text-anchor="middle" fill="#fce4a6" font-size="12" font-weight="800">${d.cost}</text>
    <rect x="88" y="8" width="24" height="18" rx="5" fill="${c.hex}"/>
    <text x="100" y="20.5" text-anchor="middle" fill="#141412" font-size="10.5" font-weight="800">${c.badge}</text>
  </svg>`;
}

export function renderHeroCitySVG() {
  return `<svg viewBox="0 0 800 220" class="hero-city-svg" aria-hidden="true">
    <defs>
      <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#151b14"/>
        <stop offset="65%" stop-color="#242e20"/>
        <stop offset="100%" stop-color="#353d28"/>
      </linearGradient>
      <radialGradient id="heroMoon" cx="76%" cy="28%" r="24%">
        <stop offset="0%" stop-color="#f7df99" stop-opacity="0.88"/>
        <stop offset="45%" stop-color="#d8ae58" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#d8ae58" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="800" height="220" fill="url(#heroSky)"/>
    <rect width="800" height="220" fill="url(#heroMoon)"/>
    <circle cx="608" cy="60" r="22" fill="#f7e3ab" opacity="0.9"/>
    <!-- Distant hills -->
    <path d="M0 175 Q180 120 380 165 T800 155 V220 H0 Z" fill="#1b2218" opacity="0.8"/>
    <!-- Medieval European Citadel Skyline -->
    <g fill="#121710" stroke="#d8ae58" stroke-opacity="0.28" stroke-width="1">
      <rect x="45" y="135" width="44" height="85"/>
      <polygon points="67,102 42,135 92,135"/>
      <rect x="110" y="120" width="56" height="100"/>
      <rect x="178" y="96" width="46" height="124"/>
      <polygon points="201,62 174,96 228,96"/>
      <rect x="242" y="128" width="70" height="92"/>
      <!-- Grand Central Keep -->
      <rect x="338" y="72" width="124" height="148" fill="#181f15" stroke="#d8ae58" stroke-opacity="0.55" stroke-width="1.5"/>
      <polygon points="400,26 328,72 472,72" fill="#21291c" stroke="#d8ae58" stroke-opacity="0.6"/>
      <rect x="314" y="100" width="32" height="120"/>
      <rect x="454" y="100" width="32" height="120"/>
      <!-- Cathedral & Towers right -->
      <rect x="515" y="110" width="58" height="110"/>
      <polygon points="544,74 510,110 578,110"/>
      <rect x="596" y="132" width="66" height="88"/>
      <rect x="682" y="114" width="48" height="106"/>
      <polygon points="706,82 678,114 734,114"/>
    </g>
    <!-- Warm candlelit city windows -->
    <g fill="#f2c96b" opacity="0.82">
      <rect x="386" y="96" width="8" height="16" rx="4"/>
      <rect x="406" y="96" width="8" height="16" rx="4"/>
      <rect x="396" y="128" width="8" height="14" rx="3"/>
      <rect x="197" y="114" width="7" height="13" rx="3"/>
      <rect x="540" y="128" width="7" height="13" rx="3"/>
      <rect x="622" y="152" width="6" height="10" rx="2"/>
      <rect x="636" y="152" width="6" height="10" rx="2"/>
      <rect x="132" y="144" width="6" height="10" rx="2"/>
    </g>
    <rect x="0" y="202" width="800" height="18" fill="#0e120d"/>
  </svg>`;
}
