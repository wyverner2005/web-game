// Unified Asset Manifest Loader & Fallback SVG Generator (v3.4.0)
// Fixed: removed broken './data:' URI prefixes and wired all 59 official-style ./assets/* WebP artworks.

import {ASSETS} from './assets-data.js';
const A=p=>ASSETS[p]||p;
export const ASSET_PATHS = {
  cover: A('./assets/art/hero_cover.webp'),
  leader: (civId) => A(`./assets/leaders/${civId}.webp`),
  banner: (civId) => A(`./assets/leaders/${civId}_wide.webp`),
  focus: (focusType) => A(`./assets/art/focus_${focusType}.webp`),
  emblem: (focusType) => A(`./assets/emblems/emblem_${focusType}.webp`),
  wonder: (wonderType) => A(`./assets/art/wonder_${wonderType}.webp`),
  terrain: (terrainId) => A(`./assets/terrain/terrain_${terrainId}.webp`),
};

const INLINE_MANIFEST = {"version": "3.4.0", "basePath": "./assets", "generatedAt": "2026-12-10", "categories": {"cover": {"hero": "./assets/art/hero_cover.webp"}, "leaders": {"america": "./assets/leaders/america.webp", "aztec": "./assets/leaders/aztec.webp", "china": "./assets/leaders/china.webp", "egypt": "./assets/leaders/egypt.webp", "england": "./assets/leaders/england.webp", "france": "./assets/leaders/france.webp", "georgia": "./assets/leaders/georgia.webp", "inca": "./assets/leaders/inca.webp", "indonesia": "./assets/leaders/indonesia.webp", "japan": "./assets/leaders/japan.webp", "netherlands": "./assets/leaders/netherlands.webp", "nubia": "./assets/leaders/nubia.webp", "ottoman": "./assets/leaders/ottoman.webp", "poland": "./assets/leaders/poland.webp", "rome": "./assets/leaders/rome.webp", "scythia": "./assets/leaders/scythia.webp", "sumeria": "./assets/leaders/sumeria.webp", "zulu": "./assets/leaders/zulu.webp"}, "banners": {"america": "./assets/leaders/america_wide.webp", "aztec": "./assets/leaders/aztec_wide.webp", "china": "./assets/leaders/china_wide.webp", "egypt": "./assets/leaders/egypt_wide.webp", "england": "./assets/leaders/england_wide.webp", "france": "./assets/leaders/france_wide.webp", "georgia": "./assets/leaders/georgia_wide.webp", "inca": "./assets/leaders/inca_wide.webp", "indonesia": "./assets/leaders/indonesia_wide.webp", "japan": "./assets/leaders/japan_wide.webp", "netherlands": "./assets/leaders/netherlands_wide.webp", "nubia": "./assets/leaders/nubia_wide.webp", "ottoman": "./assets/leaders/ottoman_wide.webp", "poland": "./assets/leaders/poland_wide.webp", "rome": "./assets/leaders/rome_wide.webp", "scythia": "./assets/leaders/scythia_wide.webp", "sumeria": "./assets/leaders/sumeria_wide.webp", "zulu": "./assets/leaders/zulu_wide.webp"}, "focus": {"culture": "./assets/art/focus_culture.webp", "economy": "./assets/art/focus_economy.webp", "growth": "./assets/art/focus_growth.webp", "industry": "./assets/art/focus_industry.webp", "military": "./assets/art/focus_military.webp", "science": "./assets/art/focus_science.webp"}, "wonders": {"cultural": "./assets/art/wonder_cultural.webp", "economic": "./assets/art/wonder_economic.webp", "military": "./assets/art/wonder_military.webp", "scientific": "./assets/art/wonder_scientific.webp"}, "terrain": {"desert": "./assets/terrain/terrain_desert.webp", "forest": "./assets/terrain/terrain_forest.webp", "grassland": "./assets/terrain/terrain_grassland.webp", "hills": "./assets/terrain/terrain_hills.webp", "mountain": "./assets/terrain/terrain_mountain.webp", "water": "./assets/terrain/terrain_water.webp"}, "emblems": {"culture": "./assets/emblems/emblem_culture.webp", "economy": "./assets/emblems/emblem_economy.webp", "growth": "./assets/emblems/emblem_growth.webp", "industry": "./assets/emblems/emblem_industry.webp", "military": "./assets/emblems/emblem_military.webp", "science": "./assets/emblems/emblem_science.webp"}}, "files": [{"path": "assets/art/focus_culture.webp", "width": 640, "height": 480, "bytes": 85940, "license": "original-generated"}, {"path": "assets/art/focus_economy.webp", "width": 640, "height": 480, "bytes": 88258, "license": "original-generated"}, {"path": "assets/art/focus_growth.webp", "width": 640, "height": 480, "bytes": 109644, "license": "original-generated"}, {"path": "assets/art/focus_industry.webp", "width": 640, "height": 480, "bytes": 87920, "license": "original-generated"}, {"path": "assets/art/focus_military.webp", "width": 640, "height": 480, "bytes": 70916, "license": "original-generated"}, {"path": "assets/art/focus_science.webp", "width": 640, "height": 480, "bytes": 73146, "license": "original-generated"}, {"path": "assets/art/hero_cover.webp", "width": 1440, "height": 810, "bytes": 184966, "license": "original-generated"}, {"path": "assets/art/wonder_cultural.webp", "width": 640, "height": 480, "bytes": 80984, "license": "original-generated"}, {"path": "assets/art/wonder_economic.webp", "width": 640, "height": 480, "bytes": 71178, "license": "original-generated"}, {"path": "assets/art/wonder_military.webp", "width": 640, "height": 480, "bytes": 71708, "license": "original-generated"}, {"path": "assets/art/wonder_scientific.webp", "width": 640, "height": 480, "bytes": 66186, "license": "original-generated"}, {"path": "assets/leaders/america.webp", "width": 280, "height": 280, "bytes": 21218, "license": "original-generated"}, {"path": "assets/leaders/america_wide.webp", "width": 560, "height": 360, "bytes": 47888, "license": "original-generated"}, {"path": "assets/leaders/aztec.webp", "width": 280, "height": 280, "bytes": 29110, "license": "original-generated"}, {"path": "assets/leaders/aztec_wide.webp", "width": 560, "height": 360, "bytes": 62804, "license": "original-generated"}, {"path": "assets/leaders/china.webp", "width": 280, "height": 280, "bytes": 26030, "license": "original-generated"}, {"path": "assets/leaders/china_wide.webp", "width": 560, "height": 360, "bytes": 53944, "license": "original-generated"}, {"path": "assets/leaders/egypt.webp", "width": 280, "height": 280, "bytes": 24282, "license": "original-generated"}, {"path": "assets/leaders/egypt_wide.webp", "width": 560, "height": 360, "bytes": 51106, "license": "original-generated"}, {"path": "assets/leaders/england.webp", "width": 280, "height": 280, "bytes": 20990, "license": "original-generated"}, {"path": "assets/leaders/england_wide.webp", "width": 560, "height": 360, "bytes": 42256, "license": "original-generated"}, {"path": "assets/leaders/france.webp", "width": 280, "height": 280, "bytes": 26066, "license": "original-generated"}, {"path": "assets/leaders/france_wide.webp", "width": 560, "height": 360, "bytes": 52588, "license": "original-generated"}, {"path": "assets/leaders/georgia.webp", "width": 280, "height": 280, "bytes": 25748, "license": "original-generated"}, {"path": "assets/leaders/georgia_wide.webp", "width": 560, "height": 360, "bytes": 52676, "license": "original-generated"}, {"path": "assets/leaders/inca.webp", "width": 280, "height": 280, "bytes": 29800, "license": "original-generated"}, {"path": "assets/leaders/inca_wide.webp", "width": 560, "height": 360, "bytes": 62628, "license": "original-generated"}, {"path": "assets/leaders/indonesia.webp", "width": 280, "height": 280, "bytes": 25436, "license": "original-generated"}, {"path": "assets/leaders/indonesia_wide.webp", "width": 560, "height": 360, "bytes": 49988, "license": "original-generated"}, {"path": "assets/leaders/japan.webp", "width": 280, "height": 280, "bytes": 27178, "license": "original-generated"}, {"path": "assets/leaders/japan_wide.webp", "width": 560, "height": 360, "bytes": 55864, "license": "original-generated"}, {"path": "assets/leaders/netherlands.webp", "width": 280, "height": 280, "bytes": 18976, "license": "original-generated"}, {"path": "assets/leaders/netherlands_wide.webp", "width": 560, "height": 360, "bytes": 41642, "license": "original-generated"}, {"path": "assets/leaders/nubia.webp", "width": 280, "height": 280, "bytes": 21418, "license": "original-generated"}, {"path": "assets/leaders/nubia_wide.webp", "width": 560, "height": 360, "bytes": 42278, "license": "original-generated"}, {"path": "assets/leaders/ottoman.webp", "width": 280, "height": 280, "bytes": 23388, "license": "original-generated"}, {"path": "assets/leaders/ottoman_wide.webp", "width": 560, "height": 360, "bytes": 46618, "license": "original-generated"}, {"path": "assets/leaders/poland.webp", "width": 280, "height": 280, "bytes": 25348, "license": "original-generated"}, {"path": "assets/leaders/poland_wide.webp", "width": 560, "height": 360, "bytes": 54510, "license": "original-generated"}, {"path": "assets/leaders/rome.webp", "width": 280, "height": 280, "bytes": 25710, "license": "original-generated"}, {"path": "assets/leaders/rome_wide.webp", "width": 560, "height": 360, "bytes": 55144, "license": "original-generated"}, {"path": "assets/leaders/scythia.webp", "width": 280, "height": 280, "bytes": 24848, "license": "original-generated"}, {"path": "assets/leaders/scythia_wide.webp", "width": 560, "height": 360, "bytes": 49946, "license": "original-generated"}, {"path": "assets/leaders/sumeria.webp", "width": 280, "height": 280, "bytes": 24928, "license": "original-generated"}, {"path": "assets/leaders/sumeria_wide.webp", "width": 560, "height": 360, "bytes": 52846, "license": "original-generated"}, {"path": "assets/leaders/zulu.webp", "width": 280, "height": 280, "bytes": 25078, "license": "original-generated"}, {"path": "assets/leaders/zulu_wide.webp", "width": 560, "height": 360, "bytes": 50094, "license": "original-generated"}, {"path": "assets/terrain/terrain_desert.webp", "width": 256, "height": 256, "bytes": 13954, "license": "original-generated"}, {"path": "assets/terrain/terrain_forest.webp", "width": 256, "height": 256, "bytes": 25146, "license": "original-generated"}, {"path": "assets/terrain/terrain_grassland.webp", "width": 256, "height": 256, "bytes": 16990, "license": "original-generated"}, {"path": "assets/terrain/terrain_hills.webp", "width": 256, "height": 256, "bytes": 19172, "license": "original-generated"}, {"path": "assets/terrain/terrain_mountain.webp", "width": 256, "height": 256, "bytes": 24474, "license": "original-generated"}, {"path": "assets/terrain/terrain_water.webp", "width": 256, "height": 256, "bytes": 8256, "license": "original-generated"}, {"path": "assets/emblems/emblem_culture.webp", "width": 256, "height": 256, "bytes": 24622, "license": "original-generated"}, {"path": "assets/emblems/emblem_economy.webp", "width": 256, "height": 256, "bytes": 23876, "license": "original-generated"}, {"path": "assets/emblems/emblem_growth.webp", "width": 256, "height": 256, "bytes": 26916, "license": "original-generated"}, {"path": "assets/emblems/emblem_industry.webp", "width": 256, "height": 256, "bytes": 24980, "license": "original-generated"}, {"path": "assets/emblems/emblem_military.webp", "width": 256, "height": 256, "bytes": 25956, "license": "original-generated"}, {"path": "assets/emblems/emblem_science.webp", "width": 256, "height": 256, "bytes": 26034, "license": "original-generated"}]};

let manifestPromise = null;
let loadedManifest = INLINE_MANIFEST;

export function loadAssetManifest() {
  if (!manifestPromise) {
    manifestPromise = (typeof fetch === 'function'
      ? fetch('./assets/manifest.json')
          .then((res) => (res.ok ? res.json() : INLINE_MANIFEST))
          .catch(() => INLINE_MANIFEST)
      : Promise.resolve(INLINE_MANIFEST)
    ).then((data) => {
      loadedManifest = data || INLINE_MANIFEST;
      return loadedManifest;
    });
  }
  return manifestPromise;
}

export function getLoadedManifest() {
  return loadedManifest;
}

// Generate a crisp classical-bronze SVG data URI fallback (NEVER prefixed with ./)
export function buildFallbackSvgUri({ label = 'CIV', accent = '#d8b25a', bg = '#15243b', shape = 'crest' } = {}) {
  const safeLabel = String(label).slice(0, 4).replace(/[<>&"']/g, '');
  const inner = shape === 'banner'
    ? `<rect x="6" y="6" width="148" height="88" rx="8" fill="none" stroke="${accent}" stroke-width="2" opacity="0.7"/>
       <circle cx="80" cy="44" r="24" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="2"/>
       <text x="80" y="51" text-anchor="middle" font-family="Cinzel,serif" font-size="18" font-weight="800" fill="#f8ecd0">${safeLabel}</text>`
    : `<circle cx="50" cy="50" r="44" fill="${bg}" stroke="${accent}" stroke-width="3"/>
       <circle cx="50" cy="50" r="36" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>
       <text x="50" y="58" text-anchor="middle" font-family="Noto Sans TC,sans-serif" font-size="24" font-weight="900" fill="#f8ecd0">${safeLabel}</text>`;
  const vb = shape === 'banner' ? '0 0 160 100' : '0 0 100 100';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><rect width="100%" height="100%" fill="${bg}"/>${inner}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Global capture-phase listener so ANY <img> failure swaps seamlessly to a styled SVG emblem
let fallbackInstalled = false;
export function installGlobalImageFallbacks() {
  if (fallbackInstalled || typeof document === 'undefined') return;
  fallbackInstalled = true;
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || img.dataset.fallbackApplied === '1') return;
    img.dataset.fallbackApplied = '1';
    const label = img.dataset.fallbackLabel || img.alt || 'CIV';
    const accent = img.dataset.fallbackAccent || '#d8b25a';
    const shape = img.dataset.fallbackShape || 'crest';
    img.src = buildFallbackSvgUri({ label, accent, shape });
  }, true);
}
