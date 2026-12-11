// Unified Classical Civilization SVG Token & Terrain Cartography Library (V3.7 Strategic Clarity)
// Zero map emojis — high-contrast vector SVG inspired by Civ VI Strategic View with colorblind-friendly motifs.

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

// Colorblind-friendly distinct geometric symbols per player slot (0..4)
export function renderPlayerShapeGlyph(playerId = 0, fill = '#fef9e7', scale = 1) {
  const idx = Math.abs(Number(playerId) || 0) % 5;
  const s = scale;
  switch (idx) {
    case 0: // 4-point star
      return `<polygon points="0,${-6.2 * s} ${2 * s},${-2 * s} ${6.2 * s},0 ${2 * s},${2 * s} 0,${6.2 * s} ${-2 * s},${2 * s} ${-6.2 * s},0 ${-2 * s},${-2 * s}" fill="${fill}"/>`;
    case 1: // Diamond
      return `<polygon points="0,${-6 * s} ${5.5 * s},0 0,${6 * s} ${-5.5 * s},0" fill="${fill}"/>`;
    case 2: // Upward triangle
      return `<polygon points="0,${-6 * s} ${5.8 * s},${4.8 * s} ${-5.8 * s},${4.8 * s}" fill="${fill}"/>`;
    case 3: // Cross / Plus
      return `<path d="M${-2 * s},${-5.5 * s} H${2 * s} V${-2 * s} H${5.5 * s} V${2 * s} H${2 * s} V${5.5 * s} H${-2 * s} V${2 * s} H${-5.5 * s} V${-2 * s} H${-2 * s} Z" fill="${fill}"/>`;
    default: // Ring / Circle
      return `<circle cx="0" cy="0" r="${4.8 * s}" fill="none" stroke="${fill}" stroke-width="${2.2 * s}"/><circle cx="0" cy="0" r="${1.7 * s}" fill="${fill}"/>`;
  }
}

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

// 1A. Capital Token (V3.7 Strategic Clarity: large golden crown, waving civ flag, high-contrast double frame, zoom-compensated readability)
export function renderCapitalTokenSvg({ x, y, colorHex, colorLight, colorDark, isHuman, mature, civName, playerId, wonderId, hexKey }) {
  const r = 23.5;
  const labelW = Math.max(76, civName.length * 11 + 42);
  const halfW = labelW / 2;

  return `<g class="map-token map-capital-token ${isHuman ? 'is-human-capital' : 'is-enemy-capital'}" data-hex-key="${hexKey}" transform="translate(${x},${y})">
    <g class="map-capital-scale-box" filter="url(#softShadow)">
      <!-- High-contrast outer beacon halo -->
      <circle cx="0" cy="0" r="${r + 6.5}" fill="${isHuman ? 'rgba(253,224,71,0.16)' : 'rgba(8,14,26,0.34)'}" stroke="${isHuman ? '#fde047' : (colorLight || '#f8fafc')}" stroke-width="${isHuman ? 2.6 : 2}" stroke-dasharray="${mature ? '6 3' : 'none'}"/>
      <!-- Dark contrast border + Civilization color core + Gold rim -->
      <circle cx="0" cy="0" r="${r + 2.2}" fill="#070d19"/>
      <circle cx="0" cy="0" r="${r}" fill="${colorHex}" stroke="#fde047" stroke-width="3.6"/>
      <circle cx="0" cy="0" r="${r - 4.2}" fill="${colorDark || 'rgba(0,0,0,0.28)'}" fill-opacity="0.44" stroke="rgba(255,255,255,0.42)" stroke-width="1.1"/>

      <!-- Waving Civilization Banner Flag (top-left mast) -->
      <g transform="translate(-17,-25)">
        <line x1="0" y1="0" x2="0" y2="23" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="0" cy="-1.5" r="2.2" fill="#fde047"/>
        <path d="M1,0 L16,3 L12.5,7.5 L16,12 L1,10 Z" fill="${colorHex}" stroke="#fef08a" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M1,4 L13,6 L1,8 Z" fill="${colorLight || '#ffffff'}" fill-opacity="0.72"/>
      </g>

      <!-- Large Golden Imperial Crown -->
      <g transform="translate(0, 1) scale(1.22)">
        <path d="M-10,5.5 L-12.5,-6 L-5.5,-0.5 L0,-10 L5.5,-0.5 L12.5,-6 L10,5.5 Z" fill="#fde047" stroke="#3b1d04" stroke-width="1.25" stroke-linejoin="round"/>
        <circle cx="-12.5" cy="-6.8" r="1.5" fill="#fffbeb" stroke="#78350f" stroke-width="0.6"/>
        <circle cx="0" cy="-10.8" r="1.9" fill="#fffbeb" stroke="#78350f" stroke-width="0.6"/>
        <circle cx="12.5" cy="-6.8" r="1.5" fill="#fffbeb" stroke="#78350f" stroke-width="0.6"/>
        <rect x="-10" y="6" width="20" height="3.6" rx="1.2" fill="#f59e0b" stroke="#3b1d04" stroke-width="0.9"/>
        <circle cx="0" cy="1.8" r="1.7" fill="#dc2626"/>
        <circle cx="-5.2" cy="2.2" r="1.2" fill="#38bdf8"/>
        <circle cx="5.2" cy="2.2" r="1.2" fill="#38bdf8"/>
      </g>

      <!-- Colorblind-friendly civilization emblem badge (bottom-right rim) -->
      <g transform="translate(18, 14)">
        <circle r="7.2" fill="#070d19" stroke="${colorLight || '#fde047'}" stroke-width="1.6"/>
        ${renderPlayerShapeGlyph(playerId, '#fef9e7', 0.72)}
      </g>

      ${wonderId ? `<g transform="translate(21,-20)">
        <polygon points="0,-10 9,-3 6,8 -6,8 -9,-3" fill="#4c1d95" stroke="#fde047" stroke-width="1.8"/>
        <path d="M-4,4 L-4,-2 L0,-5 L4,-2 L4,4 Z M-5,4 L5,4" fill="none" stroke="#fef08a" stroke-width="1.3"/>
      </g>` : ''}

      <!-- High-contrast Civilization Name + Capital Tag below -->
      <g class="map-capital-label" transform="translate(0, ${r + 16})">
        <rect x="${-halfW}" y="-10" width="${labelW}" height="19" rx="5.5" fill="rgba(6,11,22,0.95)" stroke="${isHuman ? '#fde047' : (colorLight || '#e2e8f0')}" stroke-width="1.8"/>
        <rect x="${-halfW + 2.5}" y="-7.5" width="24" height="14" rx="3.2" fill="#eab308"/>
        <text x="${-halfW + 14.5}" y="2.8" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1a1204">首都</text>
        <text x="${12}" y="3.5" text-anchor="middle" class="capital-name-lbl">${civName}${mature ? ' ★' : ''}</text>
      </g>
    </g>
  </g>`;
}

// 1B. Normal City Token (Clearly smaller castle/citadel icon vs Capital)
export function renderCityTokenSvg({ x, y, colorHex, colorLight, colorDark, isCapital, isHuman, isFort, mature, label, civName, playerId, wonderId, hexKey }) {
  if (isCapital) {
    return renderCapitalTokenSvg({
      x, y, colorHex, colorLight, colorDark, isHuman, mature,
      civName: civName || label.replace('首都', ''),
      playerId, wonderId, hexKey,
    });
  }
  const r = 14.5;
  const citadelGlyph = isFort
    ? `<path d="M-7,5.5 L-7,-4 L-4.5,-4 L-4.5,-1 L-2,-1 L-2,-5 L2,-5 L2,-1 L4.5,-1 L4.5,-4 L7,-4 L7,5.5 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>
       <rect x="-1.8" y="1" width="3.6" height="4.5" fill="#0f172a"/>`
    : `<path d="M-7.5,5.5 L-7.5,-3 L-5,-3 L-5,-0.8 L-2.5,-0.8 L-2.5,-6 L0,-8 L2.5,-6 L2.5,-0.8 L5,-0.8 L5,-3 L7.5,-3 L7.5,5.5 Z" fill="#fef9e7" stroke="#0f172a" stroke-width="1"/>
       <rect x="-2" y="1" width="4" height="4.5" fill="#0f172a"/>`;

  return `<g class="map-token map-city" data-hex-key="${hexKey}" filter="url(#softShadow)">
    ${mature ? `<circle cx="${x}" cy="${y}" r="${r + 3.8}" fill="none" stroke="#fde047" stroke-width="1.9" stroke-dasharray="4 2.5"/>` : ''}
    <circle cx="${x}" cy="${y}" r="${r + 1.5}" fill="#070d19"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${colorHex}" stroke="${colorLight || '#f8fafc'}" stroke-width="2.2"/>
    <circle cx="${x}" cy="${y}" r="${r - 3.2}" fill="${colorDark || 'rgba(0,0,0,0.22)'}" fill-opacity="0.32" stroke="rgba(255,255,255,0.28)" stroke-width="0.8"/>
    <g transform="translate(${x},${y})">${citadelGlyph}</g>
    ${wonderId ? `<g transform="translate(${x + 15},${y - 14})">
      <polygon points="0,-8.5 7.5,-2.5 5,7 -5,7 -7.5,-2.5" fill="#4c1d95" stroke="#fde047" stroke-width="1.4"/>
      <path d="M-3.2,3 L-3.2,-1.5 L0,-4 L3.2,-1.5 L3.2,3 Z" fill="none" stroke="#fef08a" stroke-width="1.1"/>
    </g>` : ''}
    <g class="map-label-group" transform="translate(${x},${y + r + 10})">
      <rect x="-24" y="-7.5" width="48" height="13.5" rx="3.5" fill="rgba(7,13,25,0.88)" stroke="${colorLight || 'rgba(255,255,255,0.4)'}" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="city-name-lbl">${label}${mature ? ' ★' : ''}</text>
    </g>
  </g>`;
}

// 2. Neutral Fort Bastion
export function renderFortTokenSvg({ x, y, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    <polygon points="${x},${y - 19} ${x + 17},${y - 5} ${x + 11},${y + 15} ${x - 11},${y + 15} ${x - 17},${y - 5}"
      fill="#475569" stroke="#e2e8f0" stroke-width="2.2" stroke-linejoin="round"/>
    <g transform="translate(${x},${y})">
      <path d="M-7.5,5.5 L-7.5,-5 L-4.8,-5 L-4.8,-1.5 L-2,-1.5 L-2,-5.8 L2,-5.8 L2,-1.5 L4.8,-1.5 L4.8,-5 L7.5,-5 L7.5,5.5 Z" fill="#f1f5f9" stroke="#0f172a" stroke-width="1"/>
      <rect x="-2.2" y="1" width="4.4" height="4.5" fill="#0f172a"/>
    </g>
    <g class="map-label-group" transform="translate(${x},${y + 25})">
      <rect x="-24" y="-7.5" width="48" height="13.5" rx="4" fill="rgba(15,23,42,0.92)" stroke="#94a3b8" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl">堡壘 · 6</text>
    </g>
  </g>`;
}

// 3. District Hexagonal Tile Medallion (5 architectural icons + clear shield badge when reinforced)
export function renderDistrictTokenSvg({ x, y, colorHex, colorLight, districtType, districtName, reinforced, hexKey }) {
  let glyph = '';
  switch (districtType) {
    case 'campus':
      glyph = `<circle cx="0" cy="-1" r="6.2" fill="none" stroke="#f8fafc" stroke-width="1.5"/>
        <ellipse cx="0" cy="-1" rx="8.2" ry="3" fill="none" stroke="#93c5fd" stroke-width="1.3" transform="rotate(-28)"/>
        <circle cx="0" cy="-1" r="2.1" fill="#fde047"/>`;
      break;
    case 'commercial':
      glyph = `<path d="M0,-7.5 L0,5.5 M-7,-4.5 L7,-4.5 M-4,5.5 L4,5.5" stroke="#fde047" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M-7,-4.5 L-9,1 L-5,1 Z M7,-4.5 L5,1 L9,1 Z" fill="#fef9c3"/>`;
      break;
    case 'encampment':
      glyph = `<path d="M-6.5,-6.5 L6.5,6.5 M6.5,-6.5 L-6.5,6.5" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>
        <path d="M0,-5 L5,-2 L4,4 L0,7 L-4,4 L-5,-2 Z" fill="#1e293b" stroke="#fde047" stroke-width="1.3"/>`;
      break;
    case 'industrial':
      glyph = `<circle cx="0" cy="0" r="5.2" fill="none" stroke="#fef3c7" stroke-width="2.5" stroke-dasharray="3.2 2.1"/>
        <circle cx="0" cy="0" r="2.4" fill="#0f172a" stroke="#fde047" stroke-width="1.2"/>`;
      break;
    default:
      glyph = `<path d="M-7.5,5.5 L7.5,5.5 M-6.8,-3 L6.8,-3 L0,-7.8 Z M-4.8,-3 L-4.8,5.5 M0,-3 L0,5.5 M4.8,-3 L4.8,5.5" fill="none" stroke="#f8fafc" stroke-width="1.5" stroke-linejoin="round"/>`;
      break;
  }

  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    ${reinforced ? `<polygon points="${hexPolygonPoints(x, y, 20.5)}" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="4 2.5"/>` : ''}
    <polygon points="${hexPolygonPoints(x, y, 16)}" fill="${colorHex}" stroke="${reinforced ? '#ffffff' : (colorLight || '#fde047')}" stroke-width="${reinforced ? 2.8 : 2}"/>
    <g transform="translate(${x},${y})">${glyph}</g>
    ${reinforced ? `<g transform="translate(${x + 13},${y - 12})">
      <path d="M0,-7 L6,-4.5 L5.5,1.5 C5,4.8 2.5,6.8 0,8 C-2.5,6.8 -5,4.8 -5.5,1.5 L-6,-4.5 Z" fill="#0f172a" stroke="#fde047" stroke-width="1.4"/>
      <path d="M-2.5,0 L0,-2.5 L2.5,0 M-2,2.5 L0,0.5 L2,2.5" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
    </g>` : ''}
    <g class="map-label-group" transform="translate(${x},${y + 25})">
      <rect x="-27" y="-7.5" width="54" height="13.5" rx="4" fill="rgba(7,13,25,0.9)" stroke="${reinforced ? '#fde047' : '#d8b25a'}" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl">${districtName}${reinforced ? ' +1' : ''}</text>
    </g>
  </g>`;
}

// 4. Control Token (Colorblind-friendly civ motif) & Reinforced Heraldic Shield Token
export function renderControlTokenSvg({ x, y, colorHex, colorLight, reinforced, playerId = 0, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    ${reinforced
      ? `<g transform="translate(${x},${y})">
          <!-- Classic Heraldic Shield Silhouette for Reinforced Control -->
          <path d="M0,-16.5 L13.5,-11.5 L12.5,2.5 C11.5,9.5 5.5,14.5 0,17.5 C-5.5,14.5 -11.5,9.5 -12.5,2.5 L-13.5,-11.5 Z"
            fill="#070d19" stroke="#fde047" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M0,-14 L11,-9.8 L10.2,2 C9.4,7.8 4.6,12 0,14.5 C-4.6,12 -9.4,7.8 -10.2,2 L-11,-9.8 Z"
            fill="${colorHex}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M-5.5,-3 L0,-8 L5.5,-3 M-5,3 L0,-2 L5,3" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`
      : `<g transform="translate(${x},${y})">
          <circle r="12.5" fill="#070d19"/>
          <circle r="11" fill="${colorHex}" stroke="${colorLight || '#f8fafc'}" stroke-width="1.9"/>
          ${renderPlayerShapeGlyph(playerId, '#fef9e7', 0.92)}
        </g>`
    }
  </g>`;
}

// 5. City-State Acropolis Seal
export function renderCityStateTokenSvg({ x, y, name, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    <polygon points="${x - 8.5},${y - 16} ${x + 8.5},${y - 16} ${x + 16},${y - 8.5} ${x + 16},${y + 8.5} ${x + 8.5},${y + 16} ${x - 8.5},${y + 16} ${x - 16},${y + 8.5} ${x - 16},${y - 8.5}"
      fill="#162238" stroke="#fbbf24" stroke-width="2.2"/>
    <g transform="translate(${x},${y})" stroke="#fef3c7" stroke-width="1.5" fill="none" stroke-linejoin="round">
      <polygon points="-8.5,-3 0,-9.5 8.5,-3" fill="#fbbf24" fill-opacity="0.35"/>
      <line x1="-5.5" y1="-3" x2="-5.5" y2="6.5"/>
      <line x1="0" y1="-3" x2="0" y2="6.5"/>
      <line x1="5.5" y1="-3" x2="5.5" y2="6.5"/>
      <line x1="-8.5" y1="6.5" x2="8.5" y2="6.5" stroke-width="2"/>
    </g>
    <g class="map-label-group" transform="translate(${x},${y + 25})">
      <rect x="-32" y="-7.5" width="64" height="13.5" rx="4" fill="rgba(15,23,42,0.92)" stroke="#fbbf24" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl cs-lbl">${name}</text>
    </g>
  </g>`;
}

// 6. Barbarian Crimson War-Shield Token
export function renderBarbarianTokenSvg({ x, y, letter, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}" filter="url(#softShadow)">
    <circle cx="${x}" cy="${y}" r="14" fill="#991b1b" stroke="#fca5a5" stroke-width="2.2"/>
    <path d="M${x - 7.5},${y - 7.5} L${x + 7.5},${y + 7.5} M${x + 7.5},${y - 7.5} L${x - 7.5},${y + 7.5}" stroke="#450a0a" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y}" r="8" fill="#7f1d1d" stroke="#fecaca" stroke-width="1"/>
    <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="900">${letter}</text>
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
    default:
      glyph = `<polygon points="0,-6 5.5,-1 0,6 -5.5,-1" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/>`;
      break;
  }
  return `<g class="map-token" data-hex-key="${hexKey}">
    <circle cx="${x}" cy="${y}" r="10.2" fill="#0d1729" stroke="${color || '#e2e8f0'}" stroke-width="1.8"/>
    <g transform="translate(${x},${y})">${glyph}</g>
  </g>`;
}

// 8. Natural Wonder Medallion
export function renderNaturalWonderTokenSvg({ x, y, name, resourceColor, hexKey }) {
  return `<g class="map-token" data-hex-key="${hexKey}">
    <circle cx="${x}" cy="${y - 2}" r="16" fill="#0c2640" stroke="#facc15" stroke-width="2.2" filter="url(#goldGlow)"/>
    <polygon points="${x},${y - 12.5} ${x + 3.5},${y - 5} ${x + 10.5},${y - 2} ${x + 3.5},${y + 1.5} ${x},${y + 8.5} ${x - 3.5},${y + 1.5} ${x - 10.5},${y - 2} ${x - 3.5},${y - 5}"
      fill="#fef08a" stroke="#ca8a04" stroke-width="0.9"/>
    <circle cx="${x + 12.5}" cy="${y - 12.5}" r="4.8" fill="${resourceColor || '#38bdf8'}" stroke="#fff" stroke-width="1.2"/>
    <g class="map-label-group" transform="translate(${x},${y + 23})">
      <rect x="-34" y="-7.5" width="68" height="13.5" rx="4" fill="rgba(12,38,64,0.92)" stroke="#facc15" stroke-width="1"/>
      <text y="2.5" text-anchor="middle" class="token-sub-lbl nw-lbl">${name}</text>
    </g>
  </g>`;
}

// 9. Military Army & Economic Caravan Unit Tokens (with stack count badge)
export function renderUnitTokenSvg({ x, y, kind, colorHex, colorLight, moved, count = 1, hexKey }) {
  const isArmy = kind === 'army';
  const body = isArmy
    ? `<path d="M-11,-11 L11,-11 L11,1 L0,12 L-11,1 Z" fill="${colorHex}" stroke="${colorLight || '#ffffff'}" stroke-width="2.1" stroke-linejoin="round"/>
       <path d="M-5,-6 L5,4 M5,-6 L-5,4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
       <circle cx="0" cy="-1" r="2.2" fill="#fde047"/>`
    : `<polygon points="0,-12 12,0 0,12 -12,0" fill="${colorHex}" stroke="#fde047" stroke-width="2.1" stroke-linejoin="round"/>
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
    <circle r="8.5" fill="rgba(7,26,44,0.88)" stroke="#38bdf8" stroke-width="1.5"/>
    <polygon points="0,-5.5 2,-1.5 5.5,0 2,1.5 0,5.5 -2,1.5 -5.5,0 -2,-1.5" fill="#7dd3fc"/>
  </g>`;
}
