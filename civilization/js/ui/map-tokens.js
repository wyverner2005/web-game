// Unified Classical Civilization SVG Token & Terrain Cartography Library
// Zero map emojis — every terrain motif, structure, unit, resource, and action marker
// is rendered in crisp, high-contrast vector SVG inspired by Civ VI Strategic View.

import { hexPolygonPoints } from '../engine/hex.js';

// High-legibility Civ VI Strategic View terrain palette (readable even without WebP textures)
export const STRATEGIC_TERRAINS = {
  grassland: {
    id: 'grassland', name: '草原', difficulty: 1,
    fill: '#7ec855', mutedFill: '#5d7b4f', stroke: '#4c7e34', accent: '#c9f29b',
  },
  hills: {
    id: 'hills', name: '丘陵', difficulty: 2,
    fill: '#cfa74e', mutedFill: '#8b7a52', stroke: '#876724', accent: '#f7e09b',
  },
  forest: {
    id: 'forest', name: '森林', difficulty: 3,
    fill: '#2f7a47', mutedFill: '#3b5c46', stroke: '#1b4d2c', accent: '#7cd998',
  },
  desert: {
    id: 'desert', name: '沙漠', difficulty: 4,
    fill: '#e3b562', mutedFill: '#9a845b', stroke: '#9f7028', accent: '#ffebc2',
  },
  mountain: {
    id: 'mountain', name: '山脈', difficulty: 5,
    fill: '#7a8494', mutedFill: '#58606d', stroke: '#464f5e', accent: '#e2e8f0',
  },
  water: {
    id: 'water', name: '水域', difficulty: 99, isWater: true,
    fill: '#2b7db6', mutedFill: '#244f72', stroke: '#195078', accent: '#93dcfb',
  },
};

// Distinctive SVG terrain feature motifs (visible on top of base color + subtle WebP texture)
export function renderTerrainFeatureSvg(terrain, cx, cy, opacity = 0.85) {
  switch (terrain) {
    case 'grassland':
      return `<g opacity="${opacity}" pointer-events="none" stroke="#eef9d6" stroke-linecap="round" fill="none">
        <path d="M${cx - 18},${cy + 14} q5,-5 10,0 m8,-4 q5,-5 10,0" stroke-width="1.5" opacity="0.65"/>
        <path d="M${cx - 6},${cy + 20} q5,-4 11,0" stroke-width="1.3" opacity="0.5"/>
        <circle cx="${cx - 14}" cy="${cy + 3}" r="1.4" fill="#eef9d6" opacity="0.55" stroke="none"/>
        <circle cx="${cx + 15}" cy="${cy + 4}" r="1.4" fill="#eef9d6" opacity="0.55" stroke="none"/>
      </g>`;
    case 'hills':
      return `<g opacity="${opacity}" pointer-events="none">
        <path d="M${cx - 22},${cy + 16} Q${cx - 10},${cy - 4} ${cx + 2},${cy + 16}" fill="#b38832" fill-opacity="0.45" stroke="#fff3c4" stroke-width="1.7"/>
        <path d="M${cx - 5},${cy + 18} Q${cx + 9},${cy - 1} ${cx + 22},${cy + 18}" fill="#9c7224" fill-opacity="0.42" stroke="#fff3c4" stroke-width="1.6"/>
        <path d="M${cx - 15},${cy + 12} Q${cx - 10},${cy + 4} ${cx - 5},${cy + 12}" fill="none" stroke="#6c4d14" stroke-width="1.1" opacity="0.55"/>
      </g>`;
    case 'forest':
      return `<g opacity="${opacity}" pointer-events="none">
        <g transform="translate(${cx - 13},${cy + 4})">
          <polygon points="0,-13 8,4 -8,4" fill="#174d2a" stroke="#9be8b1" stroke-width="1"/>
          <polygon points="0,-18 6,-5 -6,-5" fill="#1f6336" stroke="#9be8b1" stroke-width="0.9"/>
          <rect x="-1.5" y="4" width="3" height="4" fill="#593a1e"/>
        </g>
        <g transform="translate(${cx + 11},${cy + 6})">
          <polygon points="0,-12 7.5,4 -7.5,4" fill="#154726" stroke="#9be8b1" stroke-width="1"/>
          <polygon points="0,-17 5.5,-5 -5.5,-5" fill="#1d5d33" stroke="#9be8b1" stroke-width="0.9"/>
          <rect x="-1.4" y="4" width="2.8" height="4" fill="#593a1e"/>
        </g>
        <g transform="translate(${cx - 1},${cy + 11})">
          <polygon points="0,-11 7,3 -7,3" fill="#1b5930" stroke="#a7f3bd" stroke-width="0.95"/>
          <rect x="-1.3" y="3" width="2.6" height="3.5" fill="#593a1e"/>
        </g>
      </g>`;
    case 'desert':
      return `<g opacity="${opacity}" pointer-events="none" fill="none" stroke-linecap="round">
        <path d="M${cx - 22},${cy + 7} Q${cx - 10},${cy - 2} ${cx + 2},${cy + 7} T${cx + 23},${cy + 6}" stroke="#fff4d2" stroke-width="2"/>
        <path d="M${cx - 18},${cy + 15} Q${cx - 6},${cy + 8} ${cx + 6},${cy + 15} T${cx + 20},${cy + 14}" stroke="#9b661a" stroke-width="1.6" opacity="0.65"/>
        <path d="M${cx - 11},${cy - 3} Q${cx},${cy - 9} ${cx + 12},${cy - 3}" stroke="#fff4d2" stroke-width="1.4" opacity="0.7"/>
      </g>`;
    case 'mountain':
      return `<g opacity="${Math.min(1, opacity + 0.1)}" pointer-events="none">
        <polygon points="${cx - 24},${cy + 18} ${cx - 6},${cy - 18} ${cx + 12},${cy + 18}" fill="#4b5566" stroke="#e2e8f0" stroke-width="1.2"/>
        <polygon points="${cx - 6},${cy - 18} ${cx + 12},${cy + 18} ${cx - 1},${cy + 18}" fill="#2b3342" opacity="0.68"/>
        <polygon points="${cx - 12},${cy - 5} ${cx - 6},${cy - 18} ${cx + 1},${cy - 4} ${cx - 4},${cy - 8} ${cx - 8},${cy - 3}" fill="#f8fafc"/>
        <polygon points="${cx - 3},${cy + 19} ${cx + 12},${cy - 10} ${cx + 25},${cy + 19}" fill="#606b7f" stroke="#e2e8f0" stroke-width="1.1"/>
        <polygon points="${cx + 12},${cy - 10} ${cx + 25},${cy + 19} ${cx + 15},${cy + 19}" fill="#2f3747" opacity="0.62"/>
        <polygon points="${cx + 7},${cy + 1} ${cx + 12},${cy - 10} ${cx + 17},${cy + 1} ${cx + 12},${cy - 2}" fill="#f1f5f9"/>
      </g>`;
    case 'water':
      return `<g opacity="${opacity}" pointer-events="none" fill="none" stroke="#bae6fd" stroke-linecap="round">
        <path d="M${cx - 18},${cy - 2} q6,-4 12,0 t12,0 t12,0" stroke-width="1.5" opacity="0.72"/>
        <path d="M${cx - 14},${cy + 9} q7,-4 14,0 t14,0" stroke-width="1.4" opacity="0.58"/>
        <path d="M${cx - 8},${cy + 18} q5,-3 10,0 t10,0" stroke-width="1.2" opacity="0.45"/>
      </g>`;
    default:
      return '';
  }
}

// Mini SVG swatch icon for Fixed Terrain Legend
export function renderLegendTerrainSvg(terrain) {
  const t = STRATEGIC_TERRAINS[terrain] || STRATEGIC_TERRAINS.grassland;
  const pts = hexPolygonPoints(16, 16, 14);
  let glyph = '';
  if (terrain === 'grassland') {
    glyph = `<path d="M9,19 q3,-4 6,0 m2,-2 q3,-4 6,0" fill="none" stroke="#eef9d6" stroke-width="1.4" stroke-linecap="round"/>`;
  } else if (terrain === 'hills') {
    glyph = `<path d="M7,21 Q13,11 19,21 M13,21 Q19,13 25,21" fill="none" stroke="#fff3c4" stroke-width="1.6"/>`;
  } else if (terrain === 'forest') {
    glyph = `<polygon points="13,9 18,21 8,21" fill="#144525" stroke="#9be8b1" stroke-width="1"/><polygon points="20,12 24,22 16,22" fill="#19572e" stroke="#9be8b1" stroke-width="0.9"/>`;
  } else if (terrain === 'desert') {
    glyph = `<path d="M7,18 Q12,13 17,18 T25,17" fill="none" stroke="#fff4d2" stroke-width="1.7" stroke-linecap="round"/>`;
  } else if (terrain === 'mountain') {
    glyph = `<polygon points="7,23 15,8 23,23" fill="#475061" stroke="#e2e8f0" stroke-width="1"/><polygon points="12,14 15,8 18,14" fill="#f8fafc"/>`;
  } else if (terrain === 'water') {
    glyph = `<path d="M8,15 q4,-3 8,0 t8,0 M9,20 q4,-3 8,0 t7,0" fill="none" stroke="#bae6fd" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  return `<svg class="legend-hex-svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
    <polygon points="${pts}" fill="${t.fill}" stroke="${t.stroke}" stroke-width="1.6"/>
    ${glyph}
  </svg>`;
}

// === CLASSICAL CIVILIZATION SVG TOKENS (ZERO EMOJI) ===

// 1. Capital & City Medallion
export function renderCityTokenSvg({ x, y, colorHex, colorDark, isCapital, isFort, mature, label, wonderId, hexKey }) {
  const r = isCapital ? 20 : 16.5;
  const crownGlyph = `<path d="M-9,5 L-11,-5 L-5,0 L0,-8 L5,0 L11,-5 L9,5 Z" fill="#fde047" stroke="#422006" stroke-width="1.1" stroke-linejoin="round"/>
    <rect x="-9" y="5.5" width="18" height="3" rx="1" fill="#f59e0b" stroke="#422006" stroke-width="0.8"/>`;
  const citadelGlyph = isFort
    ? `<path d="M-8,6 L-8,-4 L-5,-4 L-5,-1 L-2,-1 L-2,-5 L2,-5 L2,-1 L5,-1 L5,-4 L8,-4 L8,6 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1"/>
       <rect x="-2" y="1" width="4" height="5" fill="#1e293b"/>`
    : `<path d="M-8,6 L-8,-2 L-4,-2 L-4,-7 L0,-9 L4,-7 L4,-2 L8,-2 L8,6 Z" fill="#fef9e7" stroke="#1e293b" stroke-width="1"/>
       <rect x="-2" y="1" width="4" height="5" fill="#1e293b"/>`;

  return `<g class="map-token map-city" data-hex-key="${hexKey}" filter="url(#softShadow)">
    ${mature ? `<circle cx="${x}" cy="${y}" r="${r + 4.5}" fill="none" stroke="#fde047" stroke-width="2.2" stroke-dasharray="5 3"/>` : ''}
    <circle cx="${x}" cy="${y}" r="${r}" fill="${colorHex}" stroke="${isCapital ? '#fde047' : '#f8fafc'}" stroke-width="${isCapital ? 3 : 2.2}"/>
    <circle cx="${x}" cy="${y}" r="${r - 3.5}" fill="${colorDark || 'rgba(0,0,0,0.22)'}" fill-opacity="0.35" stroke="rgba(255,255,255,0.28)" stroke-width="0.9"/>
    <g transform="translate(${x},${y})">${isCapital ? crownGlyph : citadelGlyph}</g>
    ${wonderId ? `<g transform="translate(${x + 19},${y - 17})">
      <polygon points="0,-10 9,-3 6,8 -6,8 -9,-3" fill="#4c1d95" stroke="#fde047" stroke-width="1.6"/>
      <path d="M-4,4 L-4,-2 L0,-5 L4,-2 L4,4 Z M-5,4 L5,4" fill="none" stroke="#fef08a" stroke-width="1.2"/>
    </g>` : ''}
    <g class="map-label-group" transform="translate(${x},${y + r + 11})">
      <rect x="-34" y="-8.5" width="68" height="15" rx="4" fill="rgba(7,13,25,0.88)" stroke="${isCapital ? '#eab308' : 'rgba(255,255,255,0.38)'}" stroke-width="1"/>
      <text y="3" text-anchor="middle" class="city-name-lbl">${label}${mature ? ' ★' : ''}</text>
    </g>
  </g>`;
}

// 2. Neutral Fort Bastion
export function renderFortTokenSvg({ x, y, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    <polygon points="${x},${y - 20} ${x + 18},${y - 6} ${x + 12},${y + 16} ${x - 12},${y + 16} ${x - 18},${y - 6}"
      fill="#475569" stroke="#e2e8f0" stroke-width="2.2" stroke-linejoin="round"/>
    <g transform="translate(${x},${y})">
      <path d="M-8,6 L-8,-5 L-5,-5 L-5,-1.5 L-2,-1.5 L-2,-6 L2,-6 L2,-1.5 L5,-1.5 L5,-5 L8,-5 L8,6 Z" fill="#f1f5f9" stroke="#0f172a" stroke-width="1"/>
      <rect x="-2.2" y="1" width="4.4" height="5" fill="#0f172a"/>
    </g>
    <g class="map-label-group" transform="translate(${x},${y + 27})">
      <rect x="-24" y="-8" width="48" height="14" rx="4" fill="rgba(15,23,42,0.9)" stroke="#94a3b8" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl">堡壘 · 6</text>
    </g>
  </g>`;
}

// 3. District Hexagonal Tile Medallion (5 architectural icons)
export function renderDistrictTokenSvg({ x, y, colorHex, districtType, districtName, reinforced, hexKey }) {
  let glyph = '';
  switch (districtType) {
    case 'campus': // Observatory dome / astrolabe
      glyph = `<circle cx="0" cy="-1" r="6.5" fill="none" stroke="#f8fafc" stroke-width="1.5"/>
        <ellipse cx="0" cy="-1" rx="8.5" ry="3.2" fill="none" stroke="#93c5fd" stroke-width="1.3" transform="rotate(-28)"/>
        <circle cx="0" cy="-1" r="2.2" fill="#fde047"/>`;
      break;
    case 'commercial': // Balanced merchant scales
      glyph = `<path d="M0,-8 L0,6 M-7,-5 L7,-5 M-4,6 L4,6" stroke="#fde047" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M-7,-5 L-9,1 L-5,1 Z M7,-5 L5,1 L9,1 Z" fill="#fef9c3"/>`;
      break;
    case 'encampment': // Crossed blades & shield
      glyph = `<path d="M-7,-7 L7,7 M7,-7 L-7,7" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>
        <path d="M0,-5 L5,-2 L4,4 L0,7 L-4,4 L-5,-2 Z" fill="#1e293b" stroke="#fde047" stroke-width="1.3"/>`;
      break;
    case 'industrial': // Precision gear
      glyph = `<circle cx="0" cy="0" r="5.5" fill="none" stroke="#fef3c7" stroke-width="2.6" stroke-dasharray="3.2 2.2"/>
        <circle cx="0" cy="0" r="2.6" fill="#0f172a" stroke="#fde047" stroke-width="1.2"/>`;
      break;
    default: // theater: Classical temple arch / mask
      glyph = `<path d="M-8,6 L8,6 M-7,-3 L7,-3 L0,-8 Z M-5,-3 L-5,6 M0,-3 L0,6 M5,-3 L5,6" fill="none" stroke="#f8fafc" stroke-width="1.5" stroke-linejoin="round"/>`;
      break;
  }

  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    ${reinforced ? `<polygon points="${hexPolygonPoints(x, y, 21)}" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-dasharray="4 2.5"/>` : ''}
    <polygon points="${hexPolygonPoints(x, y, 16.5)}" fill="${colorHex}" stroke="${reinforced ? '#ffffff' : '#fde047'}" stroke-width="${reinforced ? 2.8 : 2}"/>
    <g transform="translate(${x},${y})">${glyph}</g>
    <g class="map-label-group" transform="translate(${x},${y + 26})">
      <rect x="-26" y="-8" width="52" height="14" rx="4" fill="rgba(7,13,25,0.88)" stroke="${reinforced ? '#f8fafc' : '#d8b25a'}" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl">${districtName}${reinforced ? ' ⛨' : ''}</text>
    </g>
  </g>`;
}

// 4. Control Token & Reinforced Shield Token
export function renderControlTokenSvg({ x, y, colorHex, reinforced, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    ${reinforced
      ? `<polygon points="${x},${y - 16} ${x + 13},${y - 9} ${x + 13},${y + 5} ${x},${y + 16} ${x - 13},${y + 5} ${x - 13},${y - 9}"
          fill="${colorHex}" stroke="#ffffff" stroke-width="2.8" stroke-linejoin="round"/>
         <path d="M${x - 6},${y - 2} L${x},${y - 8} L${x + 6},${y - 2} M${x - 5},${y + 4} L${x},${y - 1} L${x + 5},${y + 4}" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<circle cx="${x}" cy="${y}" r="12" fill="${colorHex}" stroke="#f8fafc" stroke-width="1.8"/>
         <polygon points="${x},${y - 6} ${x + 5.5},${y} ${x},${y + 6} ${x - 5.5},${y}" fill="#fef9e7" fill-opacity="0.92"/>`
    }
  </g>`;
}

// 5. City-State Acropolis Seal
export function renderCityStateTokenSvg({ x, y, name, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    <polygon points="${x - 9},${y - 17} ${x + 9},${y - 17} ${x + 17},${y - 9} ${x + 17},${y + 9} ${x + 9},${y + 17} ${x - 9},${y + 17} ${x - 17},${y + 9} ${x - 17},${y - 9}"
      fill="#162238" stroke="#fbbf24" stroke-width="2.2"/>
    <g transform="translate(${x},${y})" stroke="#fef3c7" stroke-width="1.5" fill="none" stroke-linejoin="round">
      <polygon points="-9,-3 0,-10 9,-3" fill="#fbbf24" fill-opacity="0.35"/>
      <line x1="-6" y1="-3" x2="-6" y2="7"/>
      <line x1="0" y1="-3" x2="0" y2="7"/>
      <line x1="6" y1="-3" x2="6" y2="7"/>
      <line x1="-9" y1="7" x2="9" y2="7" stroke-width="2"/>
    </g>
    <g class="map-label-group" transform="translate(${x},${y + 27})">
      <rect x="-32" y="-8" width="64" height="14" rx="4" fill="rgba(15,23,42,0.92)" stroke="#fbbf24" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl cs-lbl">${name}</text>
    </g>
  </g>`;
}

// 6. Barbarian Crimson War-Shield Token
export function renderBarbarianTokenSvg({ x, y, letter, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    <circle cx="${x}" cy="${y}" r="14.5" fill="#991b1b" stroke="#fca5a5" stroke-width="2.2"/>
    <path d="M${x - 8},${y - 8} L${x + 8},${y + 8} M${x + 8},${y - 8} L${x - 8},${y + 8}" stroke="#450a0a" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y}" r="8.5" fill="#7f1d1d" stroke="#fecaca" stroke-width="1"/>
    <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11.5" fill="#ffffff" font-weight="900">${letter}</text>
  </g>`;
}

// 7. Resource Medallion (4 bespoke icons: marble, oil, mercury, diamond)
export function renderResourceTokenSvg({ x, y, resourceId, color, hexKey }) {
  let glyph = '';
  switch (resourceId) {
    case 'marble':
      glyph = `<path d="M-4,-5 L4,-5 M-4,5 L4,5 M-2.5,-5 L-2.5,5 M2.5,-5 L2.5,5" stroke="#f8fafc" stroke-width="1.5" stroke-linecap="round"/>`;
      break;
    case 'oil':
      glyph = `<path d="M0,-6 C3,-1 5,1 5,3 A5,5 0 1,1 -5,3 C-5,1 -3,-1 0,-6 Z" fill="#1e293b" stroke="#f59e0b" stroke-width="1.3"/>`;
      break;
    case 'mercury':
      glyph = `<circle cx="0" cy="1.5" r="4.5" fill="#cbd5e1" stroke="#38bdf8" stroke-width="1.3"/>
        <path d="M0,-6 L0,-3 M-2.5,-6 L2.5,-6" stroke="#e2e8f0" stroke-width="1.4" stroke-linecap="round"/>`;
      break;
    default: // diamond
      glyph = `<polygon points="0,-6 5.5,-1 0,6 -5.5,-1" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/>`;
      break;
  }
  return `<g class="map-token" data-hex-key="${hexKey}">
    <circle cx="${x}" cy="${y}" r="10.5" fill="#0d1729" stroke="${color || '#e2e8f0'}" stroke-width="1.8"/>
    <g transform="translate(${x},${y})">${glyph}</g>
  </g>`;
}

// 8. Natural Wonder Medallion
export function renderNaturalWonderTokenSvg({ x, y, name, resourceColor, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}">
    <circle cx="${x}" cy="${y - 2}" r="16.5" fill="#0c2640" stroke="#facc15" stroke-width="2.2" filter="url(#goldGlow)"/>
    <polygon points="${x},${y - 13} ${x + 3.5},${y - 5} ${x + 11},${y - 2} ${x + 3.5},${y + 1.5} ${x},${y + 9} ${x - 3.5},${y + 1.5} ${x - 11},${y - 2} ${x - 3.5},${y - 5}"
      fill="#fef08a" stroke="#ca8a04" stroke-width="0.9"/>
    <circle cx="${x + 13}" cy="${y - 13}" r="5" fill="${resourceColor || '#38bdf8'}" stroke="#fff" stroke-width="1.2"/>
    <g class="map-label-group" transform="translate(${x},${y + 24})">
      <rect x="-34" y="-8" width="68" height="14" rx="4" fill="rgba(12,38,64,0.92)" stroke="#facc15" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl nw-lbl">${name}</text>
    </g>
  </g>`;
}

// 9. Military Army & Economic Caravan Unit Tokens (with stack count badge)
export function renderUnitTokenSvg({ x, y, kind, colorHex, moved, count = 1, hexKey }) {
  const isArmy = kind === 'army';
  const body = isArmy
    ? // Kite war-shield with crossed spear/sword
      `<path d="M-11,-11 L11,-11 L11,1 L0,12 L-11,1 Z" fill="${colorHex}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
       <path d="M-5,-6 L5,4 M5,-6 L-5,4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
       <circle cx="0" cy="-1" r="2.2" fill="#fde047"/>`
    : // Merchant caravan diamond seal with wagon wheel / trade sail
      `<polygon points="0,-12 12,0 0,12 -12,0" fill="${colorHex}" stroke="#fde047" stroke-width="2" stroke-linejoin="round"/>
       <circle cx="0" cy="0" r="4.8" fill="none" stroke="#ffffff" stroke-width="1.6"/>
       <path d="M-4.5,0 L4.5,0 M0,-4.5 L0,4.5" stroke="#ffffff" stroke-width="1.2"/>`;

  return `<g class="map-unit ${moved ? 'moved' : ''}" data-hex-key="${hexKey}" filter="url(#softShadow)" transform="translate(${x},${y})">
    ${body}
    ${count > 1 ? `<g transform="translate(10,-10)">
      <circle r="7" fill="#0f172a" stroke="#fde047" stroke-width="1.3"/>
      <text y="3.5" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fde047">×${count}</text>
    </g>` : ''}
  </g>`;
}

// 10. Explore Frontier Compass Pin
export function renderExploreBeaconSvg(x, y) {
  return `<g pointer-events="none" transform="translate(${x},${y})">
    <circle r="8.5" fill="rgba(7,26,44,0.88)" stroke="#38bdf8" stroke-width="1.4"/>
    <polygon points="0,-5.5 2,-1.5 5.5,0 2,1.5 0,5.5 -2,1.5 -5.5,0 -2,-1.5" fill="#7dd3fc"/>
  </g>`;
}
