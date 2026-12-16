/* ==========================================================================
   GWENT TACTICS — Original Procedural SVG Artwork & Emblem Generator
   100% self-contained, offline-ready, zero external asset dependencies
   ========================================================================== */
(function (global) {
  "use strict";

  const FACTION_PALETTES = {
    ironbound:  { bg1: "#18283B", bg2: "#2C4C6E", accent: "#9EC4EA", gold: "#DFC68B", glyph: "shield" },
    shadow:     { bg1: "#23142B", bg2: "#4B2259", accent: "#D39EE6", gold: "#DFC68B", glyph: "dagger" },
    verdant:    { bg1: "#13291A", bg2: "#295434", accent: "#9AD9A6", gold: "#DFC68B", glyph: "leaf" },
    abyssal:    { bg1: "#0F2426", bg2: "#1F5052", accent: "#7ED6D3", gold: "#DFC68B", glyph: "wave" },
    frostcrown: { bg1: "#2B1412", bg2: "#63221A", accent: "#F09B8C", gold: "#DFC68B", glyph: "axe" },
    astral:     { bg1: "#1E1A2E", bg2: "#463918", accent: "#F2D583", gold: "#F2D583", glyph: "star" },
    neutral:    { bg1: "#221E18", bg2: "#3E3426", accent: "#D4C29A", gold: "#B49A62", glyph: "compass" }
  };

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function glyphPath(glyph, cx, cy, s) {
    switch (glyph) {
      case "shield":
        return `<path d="M${cx} ${cy - s} L${cx + s * 0.85} ${cy - s * 0.55} V${cy + s * 0.15} C${cx + s * 0.85} ${cy + s * 0.65} ${cx} ${cy + s} ${cx} ${cy + s} C${cx} ${cy + s} ${cx - s * 0.85} ${cy + s * 0.65} ${cx - s * 0.85} ${cy + s * 0.15} V${cy - s * 0.55} Z" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M${cx} ${cy - s * 0.72} V${cy + s * 0.72} M${cx - s * 0.55} ${cy - s * 0.1} H${cx + s * 0.55}" stroke="currentColor" stroke-width="2" opacity="0.8"/>`;
      case "dagger":
        return `<path d="M${cx} ${cy - s} L${cx + s * 0.22} ${cy + s * 0.2} L${cx} ${cy + s * 0.4} L${cx - s * 0.22} ${cy + s * 0.2} Z" fill="currentColor" opacity="0.9"/><path d="M${cx - s * 0.55} ${cy + s * 0.25} H${cx + s * 0.55} M${cx} ${cy + s * 0.25} V${cy + s * 0.9}" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`;
      case "leaf":
        return `<path d="M${cx} ${cy - s} C${cx + s * 0.8} ${cy - s * 0.4} ${cx + s * 0.7} ${cy + s * 0.55} ${cx} ${cy + s * 0.85} C${cx - s * 0.7} ${cy + s * 0.55} ${cx - s * 0.8} ${cy - s * 0.4} ${cx} ${cy - s} Z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M${cx} ${cy - s * 0.65} V${cy + s * 0.95} M${cx} ${cy - s * 0.1} L${cx + s * 0.35} ${cy - s * 0.35} M${cx} ${cy + s * 0.25} L${cx - s * 0.35} ${cy}" stroke="currentColor" stroke-width="1.8"/>`;
      case "wave":
        return `<path d="M${cx - s * 0.85} ${cy - s * 0.15} Q${cx - s * 0.4} ${cy - s * 0.75} ${cx} ${cy - s * 0.15} T${cx + s * 0.85} ${cy - s * 0.15}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M${cx - s * 0.85} ${cy + s * 0.35} Q${cx - s * 0.4} ${cy - s * 0.25} ${cx} ${cy + s * 0.35} T${cx + s * 0.85} ${cy + s * 0.35}" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.75" stroke-linecap="round"/>`;
      case "axe":
        return `<path d="M${cx} ${cy - s * 0.9} V${cy + s * 0.95}" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M${cx - s * 0.75} ${cy - s * 0.65} Q${cx} ${cy - s * 0.35} ${cx + s * 0.75} ${cy - s * 0.65} Q${cx + s * 0.85} ${cy} ${cx + s * 0.65} ${cy + s * 0.25} Q${cx} ${cy} ${cx - s * 0.65} ${cy + s * 0.25} Q${cx - s * 0.85} ${cy} ${cx - s * 0.75} ${cy - s * 0.65} Z" fill="currentColor" opacity="0.82"/>`;
      case "star":
        return `<polygon points="${cx},${cy - s} ${cx + s * 0.26},${cy - s * 0.26} ${cx + s},${cy} ${cx + s * 0.26},${cy + s * 0.26} ${cx},${cy + s} ${cx - s * 0.26},${cy + s * 0.26} ${cx - s},${cy} ${cx - s * 0.26},${cy - s * 0.26}" fill="currentColor" opacity="0.88"/><circle cx="${cx}" cy="${cy}" r="${s * 0.55}" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.6"/>`;
      default:
        return `<circle cx="${cx}" cy="${cy}" r="${s * 0.72}" fill="none" stroke="currentColor" stroke-width="2.2"/><polygon points="${cx},${cy - s * 0.95} ${cx + s * 0.2},${cy} ${cx},${cy + s * 0.95} ${cx - s * 0.2},${cy}" fill="currentColor" opacity="0.85"/>`;
    }
  }

  const artCache = new Map();

  function getCardArtUrl(cardOrId) {
    const card = typeof cardOrId === "string"
      ? (global.GwentData ? global.GwentData.getCardById(cardOrId) : null)
      : cardOrId;
    const key = card ? card.id : String(cardOrId || "unknown");
    if (artCache.has(key)) return artCache.get(key);

    const faction = (card && card.faction) || "neutral";
    const pal = FACTION_PALETTES[faction] || FACTION_PALETTES.neutral;
    const h = hashStr(key);
    const angle = (h % 60) + 15;
    const isGold = card && card.tier === "gold";
    const isSpecial = card && (card.type === "special" || card.type === "stratagem");
    const ringColor = isGold ? "#DFC68B" : "#8A7B5C";
    const cx = 100, cy = 72;
    const r1 = 36 + (h % 14);
    const rot = h % 360;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">
      <defs>
        <linearGradient id="bg_${key}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.bg2}"/>
        </linearGradient>
        <radialGradient id="gl_${key}" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${pal.bg1}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="200" height="150" fill="url(#bg_${key})"/>
      <rect width="200" height="150" fill="url(#gl_${key})"/>
      <g opacity="0.16" stroke="${pal.accent}" fill="none">
        <circle cx="${cx}" cy="${cy}" r="${r1 + 18}" stroke-width="1.2" stroke-dasharray="4 4"/>
        <circle cx="${cx}" cy="${cy}" r="${r1}" stroke-width="1.6"/>
        <polygon points="${cx},${cy - r1 - 8} ${cx + r1 + 8},${cy} ${cx},${cy + r1 + 8} ${cx - r1 - 8},${cy}" transform="rotate(${rot} ${cx} ${cy})" stroke-width="1.2"/>
      </g>
      <g color="${isGold ? pal.gold : pal.accent}">
        ${glyphPath(isSpecial ? "star" : pal.glyph, cx, cy, 30)}
      </g>
      <path d="M10 10 H190 V140 H10 Z" fill="none" stroke="${ringColor}" stroke-width="${isGold ? 2.5 : 1.4}" opacity="0.55"/>
      <path d="M16 16 L28 16 M16 16 L16 28 M184 16 L172 16 M184 16 L184 28 M16 134 L28 134 M16 134 L16 122 M184 134 L172 134 M184 134 L184 122" stroke="${ringColor}" stroke-width="2" opacity="0.8"/>
      <line x1="0" y1="${angle}" x2="200" y2="${150 - angle}" stroke="${pal.accent}" stroke-width="0.6" opacity="0.12"/>
    </svg>`;

    const uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    artCache.set(key, uri);
    return uri;
  }

  function getFactionEmblemUrl(factionId) {
    const key = "emblem_" + factionId;
    if (artCache.has(key)) return artCache.get(key);
    const pal = FACTION_PALETTES[factionId] || FACTION_PALETTES.neutral;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 72">
      <path d="M32 3 L60 14 V34 C60 52 46 64 32 69 C18 64 4 52 4 34 V14 Z" fill="${pal.bg1}" stroke="${pal.gold}" stroke-width="3"/>
      <path d="M32 9 L53 18 V33 C53 47 42 57 32 61 C22 57 11 47 11 33 V18 Z" fill="${pal.bg2}" opacity="0.85"/>
      <g color="${pal.accent}">
        ${glyphPath(pal.glyph, 32, 35, 14)}
      </g>
    </svg>`;
    const uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    artCache.set(key, uri);
    return uri;
  }

  function getLeaderArtUrl(leaderOrId) {
    const ldr = typeof leaderOrId === "string"
      ? (global.GwentData ? global.GwentData.getLeaderById(leaderOrId) : null)
      : leaderOrId;
    const key = "ldr_" + (ldr ? ldr.id : String(leaderOrId));
    if (artCache.has(key)) return artCache.get(key);
    const pal = FACTION_PALETTES[(ldr && ldr.faction) || "neutral"] || FACTION_PALETTES.neutral;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150">
      <defs>
        <linearGradient id="lg_${key}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${pal.bg2}"/>
          <stop offset="100%" stop-color="${pal.bg1}"/>
        </linearGradient>
      </defs>
      <rect width="120" height="150" rx="8" fill="url(#lg_${key})"/>
      <circle cx="60" cy="52" r="24" fill="${pal.bg1}" stroke="${pal.gold}" stroke-width="2.5"/>
      <path d="M22 142 C22 106 38 90 60 90 C82 90 98 106 98 142" fill="${pal.bg1}" stroke="${pal.gold}" stroke-width="2.5"/>
      <g color="${pal.accent}">${glyphPath(pal.glyph, 60, 52, 13)}</g>
      <polygon points="60,12 66,22 54,22" fill="${pal.gold}"/>
    </svg>`;
    const uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    artCache.set(key, uri);
    return uri;
  }

  global.GwentAssets = {
    FACTION_PALETTES,
    getCardArtUrl,
    getFactionEmblemUrl,
    getLeaderArtUrl
  };
})(typeof window !== "undefined" ? window : globalThis);
