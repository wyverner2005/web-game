// Local Vector Artwork Generator for Citadels Duel
// Original medieval fantasy illustrations & heraldry — 100% local, zero external image CDN dependencies.

import { DISTRICT_TYPES, CHAR_BY_ID, DISTRICT_BY_ID } from './data.js';

export function getPlayerCrestSVG(playerIdx, size = 22) {
  // Player 0 = Ivory/White Sun-Lion Crest, Player 1 = Obsidian/Black Moon-Raven Crest
  if (playerIdx === 0) {
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" class="crest-svg crest-white">
      <defs>
        <linearGradient id="cw-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff8e8"/>
          <stop offset="100%" stop-color="#d7c49e"/>
        </linearGradient>
      </defs>
      <path d="M16 2 L28 6.5 L26.5 19.5 L16 30 L5.5 19.5 L4 6.5 Z" fill="url(#cw-bg)" stroke="#a67c2e" stroke-width="2"/>
      <circle cx="16" cy="14.5" r="5" fill="#b88424"/>
      <path d="M16 6.5 V9 M16 20 V22.5 M8 14.5 H10.5 M21.5 14.5 H24 M10.4 8.9 L12.2 10.7 M19.8 18.3 L21.6 20.1 M21.6 8.9 L19.8 10.7 M12.2 18.3 L10.4 20.1" stroke="#8b5f14" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" class="crest-svg crest-black">
    <defs>
      <linearGradient id="cb-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c3140"/>
        <stop offset="100%" stop-color="#11141c"/>
      </linearGradient>
    </defs>
    <path d="M16 2 L28 6.5 L26.5 19.5 L16 30 L5.5 19.5 L4 6.5 Z" fill="url(#cb-bg)" stroke="#c7a254" stroke-width="2"/>
    <path d="M19.5 9.2 A6.8 6.8 0 1 0 19.5 20.8 A5.2 5.2 0 1 1 19.5 9.2 Z" fill="#e8c775"/>
    <circle cx="20.5" cy="14.5" r="1.4" fill="#f9e6b3"/>
  </svg>`;
}

export function getGuardSVG(size = 30) {
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true" class="guard-svg">
    <defs>
      <linearGradient id="grd-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffe9a8"/>
        <stop offset="50%" stop-color="#d89d34"/>
        <stop offset="100%" stop-color="#7c5012"/>
      </linearGradient>
    </defs>
    <ellipse cx="20" cy="34.5" rx="12" ry="3.6" fill="rgba(0,0,0,0.52)"/>
    <path d="M11 33 L13.5 16 H26.5 L29 33 Z" fill="url(#grd-gold)" stroke="#2c1907" stroke-width="1.6"/>
    <path d="M20 4 L27 9.5 L25.5 19 H14.5 L13 9.5 Z" fill="#f7dca0" stroke="#2c1907" stroke-width="1.5"/>
    <path d="M15.5 12.5 H24.5" stroke="#2c1907" stroke-width="2" stroke-linecap="round"/>
    <path d="M20 9.5 V17" stroke="#2c1907" stroke-width="1.6"/>
    <path d="M8 24 L20 19 L32 24 L28 31 L20 34 L12 31 Z" fill="#1e3c5c" stroke="#f6d88b" stroke-width="1.5"/>
    <path d="M20 21.5 L23 26.5 L20 31 L17 26.5 Z" fill="#f6d88b"/>
  </svg>`;
}

export function getCoinSVG(size = 18) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" class="coin-svg">
    <circle cx="12" cy="12" r="10" fill="#e5af3c" stroke="#6c450c" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="7.2" fill="#f7d574" stroke="#b37a1c" stroke-width="1"/>
    <path d="M12 7 L14.5 12 L12 17 L9.5 12 Z" fill="#b37a1c"/>
  </svg>`;
}

export function getCouncilSeatSVG(ownerIdx, size = 28) {
  const isWhite = ownerIdx === 0;
  return `<svg viewBox="0 0 36 36" width="${size}" height="${size}" aria-hidden="true" class="seat-svg">
    <circle cx="18" cy="18" r="15.5" fill="${isWhite ? '#f3e9d2' : '#1b1f2a'}" stroke="${isWhite ? '#b88c38' : '#d2a94e'}" stroke-width="2.2"/>
    <circle cx="18" cy="18" r="11" fill="none" stroke="${isWhite ? '#cbb079' : '#4a5268'}" stroke-width="1.1" stroke-dasharray="2.5 2"/>
    <path d="M18 9 C20.5 12 22 14.5 22 17.5 C22 20.5 20.2 22.5 18 24.5 C15.8 22.5 14 20.5 14 17.5 C14 14.5 15.5 12 18 9 Z" fill="${isWhite ? '#b68327' : '#e6c168'}"/>
    <circle cx="18" cy="17.5" r="2.6" fill="${isWhite ? '#fff8e8' : '#1b1f2a'}"/>
  </svg>`;
}

export function getTypeIconSVG(typeId, size = 18) {
  const t = DISTRICT_TYPES[typeId] || DISTRICT_TYPES.unique;
  const shapes = {
    noble: `<path d="M4 18 L5.5 8 L10 12 L12 5 L14 12 L18.5 8 L20 18 Z" fill="${t.borderHex}" stroke="#261808" stroke-width="1.2"/>`,
    religious: `<path d="M7 5 H17 L15 12 C14.5 14 13.5 15 12 15 C10.5 15 9.5 14 9 12 Z M12 15 V19 M8.5 19 H15.5" fill="${t.borderHex}" stroke="#0b1e36" stroke-width="1.3" stroke-linecap="round"/>`,
    commercial: `<path d="M12 4 V19 M6 8 H18 M6 8 L4 14 H8 Z M18 8 L16 14 H20 Z M8 19 H16" fill="${t.borderHex}" stroke="#0a291a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`,
    military: `<path d="M17 5 L19 7 L10 16 L12 18 L10.5 19.5 L8.5 17.5 L6 20 L4 18 L6.5 15.5 L4.5 13.5 L6 12 L8 14 Z" fill="${t.borderHex}" stroke="#300a08" stroke-width="1.1"/>`,
    unique: `<path d="M12 3 L14.6 9.2 L21 9.8 L16.1 14.1 L17.6 20.5 L12 17 L6.4 20.5 L7.9 14.1 L3 9.8 L9.4 9.2 Z" fill="${t.borderHex}" stroke="#260c3b" stroke-width="1.1"/>`
  };
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" class="type-icon-svg">${shapes[typeId] || shapes.unique}</svg>`;
}

// Rich illustrated Character Card SVG (for battlefields, draft, and Card Codex)
export function getCharacterArtSVG(charId) {
  const c = CHAR_BY_ID[charId];
  if (!c) return '';
  const motifs = {
    1: `<path d="M60 36 C74 36 84 48 84 64 L78 102 H42 L36 64 C36 48 46 36 60 36 Z" fill="#1b1419" stroke="#d48d94" stroke-width="1.8"/>
        <path d="M47 64 Q60 54 73 64 Q60 72 47 64 Z" fill="#3a1920"/>
        <path d="M84 42 L58 84 L52 94 L62 88 L90 48 Z" fill="#dfe4ec" stroke="#472026" stroke-width="1.5"/>
        <circle cx="53" cy="63" r="2.2" fill="#f3a6ad"/><circle cx="67" cy="63" r="2.2" fill="#f3a6ad"/>`,
    2: `<path d="M36 52 Q60 34 84 52 L80 98 H40 Z" fill="#232836" stroke="#b6c2d9" stroke-width="1.8"/>
        <rect x="44" y="54" width="32" height="10" rx="5" fill="#10131a" stroke="#9aa8c2" stroke-width="1.2"/>
        <circle cx="52" cy="59" r="2.3" fill="#f4d06f"/><circle cx="68" cy="59" r="2.3" fill="#f4d06f"/>
        <circle cx="48" cy="86" r="8" fill="#e5af3c" stroke="#5c3a0a" stroke-width="1.4"/>
        <circle cx="62" cy="90" r="8" fill="#f2c95c" stroke="#5c3a0a" stroke-width="1.4"/>
        <circle cx="74" cy="84" r="7" fill="#d89b2b" stroke="#5c3a0a" stroke-width="1.4"/>`,
    3: `<path d="M34 52 L42 32 L54 44 L60 26 L66 44 L78 32 L86 52 Z" fill="#f4cf6a" stroke="#593a0c" stroke-width="1.8"/>
        <path d="M38 56 H82 L78 102 H42 Z" fill="#5e3d0f" stroke="#f0c862" stroke-width="1.8"/>
        <circle cx="60" cy="76" r="14" fill="#d9a132" stroke="#fff0be" stroke-width="1.6"/>
        <path d="M60 66 V86 M50 76 H70" stroke="#4f3008" stroke-width="2.4"/>`,
    4: `<path d="M60 28 L80 54 L76 102 H44 L40 54 Z" fill="#173861" stroke="#8cc8f8" stroke-width="1.8"/>
        <path d="M60 36 L68 54 H52 Z" fill="#d9efff"/>
        <path d="M48 64 H72 L67 79 C65.5 83 63 85 60 85 C57 85 54.5 83 53 79 Z" fill="#f3cf70" stroke="#223e5c" stroke-width="1.4"/>
        <path d="M60 85 V96 M52 96 H68" stroke="#f3cf70" stroke-width="2.8" stroke-linecap="round"/>`,
    5: `<path d="M36 50 Q60 32 84 50 L80 102 H40 Z" fill="#15472d" stroke="#78e3a8" stroke-width="1.8"/>
        <path d="M60 40 V92 M40 56 H80" stroke="#f2cf70" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M40 56 L32 74 H48 Z M80 56 L72 74 H88 Z" fill="#e6b647" stroke="#183823" stroke-width="1.3"/>
        <circle cx="60" cy="40" r="4.5" fill="#ffe699"/>`,
    6: `<rect x="34" y="42" width="52" height="58" rx="4" fill="#2c241b" stroke="#e2be86" stroke-width="1.8"/>
        <path d="M42 90 L60 46 L78 90" fill="none" stroke="#f5d590" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M46 74 H74" stroke="#9ec9f2" stroke-width="2"/>
        <circle cx="60" cy="46" r="5" fill="#e5b34c" stroke="#2c1c0c" stroke-width="1.4"/>`,
    7: `<path d="M36 44 H84 V98 H36 Z" fill="#183c3b" stroke="#85d6cf" stroke-width="1.8"/>
        <path d="M44 54 H76 M44 64 H76 M44 74 H66" stroke="#e8dec6" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="72" cy="84" r="10" fill="#c94747" stroke="#f6d58e" stroke-width="1.6"/>
        <path d="M68 84 L71 87 L77 81" fill="none" stroke="#fff3d1" stroke-width="2"/>`,
    8: `<path d="M60 28 L84 44 L80 80 L60 102 L40 80 L36 44 Z" fill="#591816" stroke="#f2978d" stroke-width="2"/>
        <path d="M46 46 L74 84 M74 46 L46 84" stroke="#f4d58d" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="60" cy="65" r="9" fill="#c4453d" stroke="#ffe5a3" stroke-width="1.6"/>`,
    9: `<path d="M34 54 L44 34 L54 46 L60 28 L66 46 L76 34 L86 54 Z" fill="#f7d77a" stroke="#592244" stroke-width="1.8"/>
        <circle cx="60" cy="76" r="21" fill="#5e2148" stroke="#f0a8d1" stroke-width="1.8"/>
        <circle cx="60" cy="65" r="4.5" fill="#f1c763"/><circle cx="70" cy="73" r="4.5" fill="#7cc0f7"/>
        <circle cx="66" cy="85" r="4.5" fill="#6fe0a4"/><circle cx="54" cy="85" r="4.5" fill="#f28b82"/>
        <circle cx="50" cy="73" r="4.5" fill="#cf9cf7"/>`
  };
  return `<svg viewBox="0 0 120 130" class="art-svg char-art-svg" aria-hidden="true">
    <defs>
      <radialGradient id="cg-${charId}" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.58"/>
        <stop offset="100%" stop-color="#140e0a" stop-opacity="0.96"/>
      </radialGradient>
    </defs>
    <rect x="2" y="2" width="116" height="126" rx="10" fill="url(#cg-${charId})" stroke="${c.accent}" stroke-width="2.2"/>
    <rect x="7" y="7" width="106" height="116" rx="7" fill="none" stroke="rgba(244,212,138,0.42)" stroke-width="1.2"/>
    <!-- Portrait bust silhouette for strong character presence -->
    <ellipse cx="60" cy="48" rx="18" ry="20" fill="rgba(255,244,222,0.13)" stroke="rgba(244,212,138,0.28)" stroke-width="1.2"/>
    <path d="M22 122 C24 94 40 84 60 84 C80 84 96 94 98 122 Z" fill="rgba(255,244,222,0.10)" stroke="rgba(244,212,138,0.25)" stroke-width="1.2"/>
    ${motifs[charId] || ''}
    <circle cx="22" cy="22" r="12" fill="#1d140e" stroke="#f0c96e" stroke-width="1.8"/>
    <text x="22" y="26.5" text-anchor="middle" fill="#f7de9a" font-size="13" font-weight="800" font-family="Cinzel, serif">${charId}</text>
  </svg>`;
}

// Architectural illustration SVG for every district tile
export function getDistrictArtSVG(districtId) {
  const d = DISTRICT_BY_ID[districtId];
  if (!d) return '';
  const t = DISTRICT_TYPES[d.type] || DISTRICT_TYPES.unique;
  const cost = d.cost;
  let building = '';

  if (d.type === 'noble') {
    building = cost >= 4
      ? `<path d="M18 76 V42 L26 30 L34 42 V76 M44 76 V28 L60 16 L76 28 V76 M86 76 V42 L94 30 L102 42 V76" fill="#e6b84c" stroke="#362208" stroke-width="2"/>
         <rect x="24" y="48" width="72" height="28" fill="#c9932c" stroke="#362208" stroke-width="2"/>
         <path d="M52 76 V58 A8 8 0 0 1 68 58 V76 Z" fill="#3a230a"/>`
      : `<rect x="28" y="42" width="64" height="34" fill="#d9a438" stroke="#362208" stroke-width="2"/>
         <path d="M22 44 L60 22 L98 44 Z" fill="#f3cd6d" stroke="#362208" stroke-width="2"/>
         <rect x="52" y="54" width="16" height="22" rx="7" fill="#3a230a"/>`;
  } else if (d.type === 'religious') {
    building = cost >= 3
      ? `<path d="M30 76 V44 L60 18 L90 44 V76 Z" fill="#5da4e0" stroke="#0d233d" stroke-width="2"/>
         <path d="M60 10 V24 M54 16 H66" stroke="#f7df94" stroke-width="2.6" stroke-linecap="round"/>
         <circle cx="60" cy="46" r="9" fill="#d8eeff" stroke="#183d66" stroke-width="1.6"/>
         <path d="M51 76 V61 A9 9 0 0 1 69 61 V76 Z" fill="#102742"/>`
      : `<rect x="34" y="42" width="52" height="34" fill="#4f94cf" stroke="#0d233d" stroke-width="2"/>
         <path d="M30 42 L60 20 L90 42 Z" fill="#8cc6f7" stroke="#0d233d" stroke-width="2"/>
         <path d="M60 13 V25 M55 18 H65" stroke="#f7df94" stroke-width="2.2"/>
         <path d="M53 76 V60 A7 7 0 0 1 67 60 V76 Z" fill="#102742"/>`;
  } else if (d.type === 'commercial') {
    building = cost >= 3
      ? `<rect x="22" y="42" width="76" height="34" fill="#3ea872" stroke="#0d2b1b" stroke-width="2"/>
         <path d="M18 42 L34 28 H86 L102 42 Z" fill="#78e0aa" stroke="#0d2b1b" stroke-width="2"/>
         <rect x="32" y="52" width="14" height="14" fill="#e8fff2"/><rect x="74" y="52" width="14" height="14" fill="#e8fff2"/>
         <path d="M52 76 V54 H68 V76 Z" fill="#143824"/>`
      : `<rect x="26" y="46" width="68" height="30" fill="#379e68" stroke="#0d2b1b" stroke-width="2"/>
         <path d="M22 46 Q35 32 48 46 Q60 32 72 46 Q85 32 98 46 Z" fill="#f0c862" stroke="#3b2608" stroke-width="1.6"/>
         <rect x="52" y="56" width="16" height="20" fill="#143824"/>`;
  } else if (d.type === 'military') {
    building = cost >= 3
      ? `<path d="M22 76 V30 H34 V38 H46 V24 H74 V38 H86 V30 H98 V76 Z" fill="#c94b42" stroke="#360e0c" stroke-width="2"/>
         <path d="M50 76 V54 A10 10 0 0 1 70 54 V76 Z" fill="#2e0c0b"/>
         <path d="M52 60 H68 M52 67 H68 M60 52 V76" stroke="#996452" stroke-width="1.4"/>`
      : `<path d="M36 76 V28 H48 V36 H56 V28 H64 V36 H72 V28 H84 V76 Z" fill="#c2463d" stroke="#360e0c" stroke-width="2"/>
         <rect x="56" y="44" width="8" height="14" rx="2" fill="#2e0c0b"/>`;
  } else {
    // Unique purple districts — custom emblem per unique district
    const uShapes = {
      armory: `<path d="M30 76 V38 L60 22 L90 38 V76 Z" fill="#7c42b3" stroke="#220d36" stroke-width="2"/>
               <path d="M60 36 L74 44 L71 62 L60 70 L49 62 L46 44 Z" fill="#f2cc6c" stroke="#2d150a" stroke-width="1.6"/>`,
      capitol: `<path d="M22 76 V48 H98 V76 Z" fill="#8b4cc4" stroke="#220d36" stroke-width="2"/>
                <path d="M36 48 A24 24 0 0 1 84 48 Z" fill="#e5c168" stroke="#2c1808" stroke-width="2"/>
                <path d="M32 54 V72 M46 54 V72 M60 54 V72 M74 54 V72 M88 54 V72" stroke="#f5e7ff" stroke-width="2.4"/>`,
      imperial_treasury: `<rect x="26" y="34" width="68" height="42" rx="5" fill="#7339a8" stroke="#f3cf72" stroke-width="2.2"/>
                <circle cx="48" cy="56" r="9" fill="#f3cf72" stroke="#472a08" stroke-width="1.5"/>
                <circle cx="62" cy="59" r="9" fill="#ffd97d" stroke="#472a08" stroke-width="1.5"/>
                <circle cx="74" cy="54" r="8" fill="#dca132" stroke="#472a08" stroke-width="1.5"/>`,
      ivory_tower: `<path d="M46 76 L50 22 L60 12 L70 22 L74 76 Z" fill="#f3ebd8" stroke="#6c4d8a" stroke-width="2"/>
                <circle cx="60" cy="36" r="5" fill="#6c4d8a"/><path d="M55 76 V60 A5 5 0 0 1 65 60 V76 Z" fill="#6c4d8a"/>`,
      library: `<rect x="24" y="34" width="72" height="42" rx="4" fill="#6f3aa3" stroke="#d9b2fa" stroke-width="2"/>
                <path d="M34 44 Q47 38 60 44 Q73 38 86 44 V68 Q73 62 60 68 Q47 62 34 68 Z" fill="#f6ebd2" stroke="#361c4f" stroke-width="1.6"/>
                <path d="M60 44 V68" stroke="#361c4f" stroke-width="1.6"/>`,
      public_house: `<rect x="26" y="42" width="68" height="34" fill="#8246b8" stroke="#240f38" stroke-width="2"/>
                <path d="M20 42 L60 22 L100 42 Z" fill="#d9a54c" stroke="#240f38" stroke-width="2"/>
                <rect x="44" y="52" width="14" height="16" rx="2" fill="#ffe184"/><rect x="66" y="54" width="12" height="22" fill="#2c150c"/>`,
      school_of_magic: `<path d="M60 14 L70 42 L98 44 L76 62 L83 82 L60 69 L37 82 L44 62 L22 44 L50 42 Z" fill="#b475f0" stroke="#ffe599" stroke-width="2"/>
                <circle cx="60" cy="52" r="9" fill="#ffe599"/>`,
      statue: `<rect x="40" y="64" width="40" height="12" fill="#d8c8ae" stroke="#3a284d" stroke-width="1.8"/>
               <path d="M52 64 L54 36 L60 20 L66 36 L68 64 Z" fill="#f5e6bd" stroke="#5c4212" stroke-width="1.8"/>
               <circle cx="60" cy="24" r="6" fill="#ffe494" stroke="#5c4212" stroke-width="1.4"/>`,
      thieves_den: `<path d="M24 76 V46 Q60 24 96 46 V76 Z" fill="#462266" stroke="#c894f5" stroke-width="2"/>
                <path d="M46 76 V56 A14 14 0 0 1 74 56 V76 Z" fill="#170b24"/>
                <circle cx="55" cy="58" r="2.2" fill="#f4cf6a"/><circle cx="65" cy="58" r="2.2" fill="#f4cf6a"/>`,
      wishing_well: `<rect x="34" y="54" width="52" height="22" rx="4" fill="#8662a8" stroke="#241236" stroke-width="2"/>
                <path d="M38 54 V34 M82 54 V34 M28 34 L60 18 L92 34 Z" fill="#c795f2" stroke="#241236" stroke-width="2"/>
                <circle cx="60" cy="44" r="5" fill="#7be0ff"/>`
    };
    building = uShapes[d.id] || uShapes.school_of_magic;
  }

  return `<svg viewBox="0 0 120 90" class="art-svg district-art-svg" aria-hidden="true">
    <defs>
      <linearGradient id="dg-${d.id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${t.bgHex}"/>
        <stop offset="100%" stop-color="#140e0a"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="118" height="88" rx="8" fill="url(#dg-${d.id})" stroke="${t.borderHex}" stroke-width="2"/>
    <ellipse cx="60" cy="78" rx="42" ry="6" fill="rgba(0,0,0,0.42)"/>
    ${building}
  </svg>`;
}

export function getCardBackSVG(kind = 'character') {
  const isUnique = kind === 'unique';
  return `<svg viewBox="0 0 120 156" class="art-svg card-back-svg" aria-hidden="true">
    <rect x="2" y="2" width="116" height="152" rx="10" fill="${isUnique ? '#2a143d' : '#241810'}" stroke="${isUnique ? '#c792f2' : '#d6a44b'}" stroke-width="2.5"/>
    <rect x="9" y="9" width="102" height="138" rx="6" fill="none" stroke="${isUnique ? 'rgba(207,156,247,0.45)' : 'rgba(241,199,99,0.45)'}" stroke-width="1.2" stroke-dasharray="4 3"/>
    <circle cx="60" cy="78" r="28" fill="rgba(0,0,0,0.32)" stroke="${isUnique ? '#d5a8fa' : '#e6be6a'}" stroke-width="1.8"/>
    <path d="M60 56 L68 78 L60 100 L52 78 Z" fill="${isUnique ? '#c792f2' : '#e5b34c'}"/>
    <circle cx="60" cy="78" r="5" fill="#18100a"/>
  </svg>`;
}
