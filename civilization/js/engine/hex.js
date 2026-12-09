// Pointy-Top Hex Grid Geometry, Axial Coordinates, Tile Placement & Pathfinding

export const HEX_SIZE = 44; // px radius for crisp desktop rendering
export const SQRT3 = Math.sqrt(3);

// 6 axial directions (indexed 0..5, corresponding to Barbarian Direction Die 1..6)
export const HEX_DIRS = [
  { dq: 1,  dr: 0,  label: '東 (1)' },
  { dq: 1,  dr: -1, label: '東北 (2)' },
  { dq: 0,  dr: -1, label: '西北 (3)' },
  { dq: -1, dr: 0,  label: '西 (4)' },
  { dq: -1, dr: 1,  label: '西南 (5)' },
  { dq: 0,  dr: 1,  label: '東南 (6)' },
];

export function hexKey(q, r) {
  return `${q},${r}`;
}

export function parseHexKey(key) {
  const [q, r] = key.split(',').map(Number);
  return { q, r };
}

export function hexAdd(a, b) {
  return { q: a.q + b.q, r: a.r + b.r };
}

export function hexNeighbors(q, r) {
  return HEX_DIRS.map(d => ({ q: q + d.dq, r: r + d.dr, key: hexKey(q + d.dq, r + d.dr) }));
}

export function hexDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export function hexToPixel(q, r, size = HEX_SIZE) {
  const x = size * (SQRT3 * q + (SQRT3 / 2) * r);
  const y = size * (1.5 * r);
  return { x, y };
}

export function hexPolygonPoints(cx, cy, size = HEX_SIZE) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + size * Math.cos(angle)).toFixed(2)},${(cy + size * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

// Rotate axial (q, r) clockwise by `steps` * 60 degrees around (0, 0)
export function rotateAxial(q, r, steps) {
  let x = q;
  let z = r;
  let y = -x - z;
  const n = ((steps % 6) + 6) % 6;
  for (let i = 0; i < n; i++) {
    const nx = -z;
    const ny = -x;
    const nz = -y;
    x = nx; y = ny; z = nz;
  }
  return { q: x, r: z };
}

// Transform a 12-hex template shape by rotation (0..5) and translation (originQ, originR)
export function transformTileCoords(shape, rot, originQ, originR) {
  return shape.map(c => {
    const r = rotateAxial(c.q, c.r, rot);
    return { q: r.q + originQ, r: r.r + originR, key: hexKey(r.q + originQ, r.r + originR) };
  });
}

// Check if a hex is on the outer edge of the current map (fewer than 6 existing neighbors)
export function isMapEdgeHex(mapHexes, key) {
  const hex = mapHexes[key];
  if (!hex) return false;
  return hexNeighbors(hex.q, hex.r).some(n => !mapHexes[n.key]);
}

// Check if a hex is adjacent to water or the edge of the map
export function isAdjacentToWaterOrEdge(mapHexes, key) {
  const hex = mapHexes[key];
  if (!hex) return false;
  return hexNeighbors(hex.q, hex.r).some(n => !mapHexes[n.key] || mapHexes[n.key].terrain === 'water');
}

// Find all valid placements of a 12-hex tile touching >= minContacts existing hexes
// Optionally restricted to touching `requiredContactKey` or `allowedContactFilter(existingHex)`
export function findValidTilePlacements(mapHexes, shapeA, shapeB, {
  minContacts = 4,
  requiredContactKey = null,
  allowedContactKeys = null,
  preferredSide = null, // 'A' | 'B' | null (both)
  maxResults = 40,
} = {}) {
  const existingKeys = new Set(Object.keys(mapHexes));
  if (existingKeys.size === 0) return [];

  // Candidate anchor perimeter empty hexes adjacent to existing map
  const perimeterEmpty = new Set();
  const anchorSources = requiredContactKey
    ? [requiredContactKey]
    : allowedContactKeys
      ? [...allowedContactKeys]
      : [...existingKeys];

  for (const k of anchorSources) {
    const h = mapHexes[k];
    if (!h) continue;
    for (const n of hexNeighbors(h.q, h.r)) {
      if (!existingKeys.has(n.key)) perimeterEmpty.add(n.key);
    }
  }

  const sides = preferredSide === 'A'
    ? [{ side: 'A', shape: shapeA }]
    : preferredSide === 'B'
      ? [{ side: 'B', shape: shapeB }]
      : [{ side: 'A', shape: shapeA }, { side: 'B', shape: shapeB }];

  const seenSignatures = new Set();
  const results = [];

  for (const { side, shape } of sides) {
    for (let rot = 0; rot < 6; rot++) {
      const rotated = shape.map(c => rotateAxial(c.q, c.r, rot));
      // Try aligning each local hex of the tile to each perimeter empty hex
      for (const emptyKey of perimeterEmpty) {
        const target = parseHexKey(emptyKey);
        for (let localIdx = 0; localIdx < rotated.length; localIdx++) {
          const originQ = target.q - rotated[localIdx].q;
          const originR = target.r - rotated[localIdx].r;
          const coords = rotated.map(c => ({
            q: c.q + originQ,
            r: c.r + originR,
            key: hexKey(c.q + originQ, c.r + originR),
          }));

          // No overlap with existing map
          let overlap = false;
          for (const c of coords) {
            if (existingKeys.has(c.key)) { overlap = true; break; }
          }
          if (overlap) continue;

          // Count unique existing map hexes touched by this tile
          const touchedExisting = new Set();
          let touchesRequired = !requiredContactKey;
          for (const c of coords) {
            for (const n of hexNeighbors(c.q, c.r)) {
              if (!existingKeys.has(n.key)) continue;
              if (n.key === requiredContactKey) touchesRequired = true;
              if (!allowedContactKeys || allowedContactKeys.has(n.key)) {
                touchedExisting.add(n.key);
              }
            }
          }
          if (!touchesRequired || touchedExisting.size < minContacts) continue;

          const sig = `${side}|${rot}|${originQ},${originR}`;
          if (seenSignatures.has(sig)) continue;
          seenSignatures.add(sig);

          results.push({
            side,
            rot,
            originQ,
            originR,
            coords,
            contacts: touchedExisting.size,
          });
          if (results.length >= maxResults) return results;
        }
      }
    }
  }

  // Prefer snug placements with more contacts
  results.sort((a, b) => b.contacts - a.contacts);
  return results;
}

// Detect completely enclosed empty holes in the hex map (to auto-fill with Water tokens per official rules!)
export function findEnclosedHoles(mapHexes) {
  const keys = Object.keys(mapHexes);
  if (keys.length === 0) return [];
  let minQ = Infinity, maxQ = -Infinity, minR = Infinity, maxR = -Infinity;
  for (const k of keys) {
    const { q, r } = mapHexes[k];
    if (q < minQ) minQ = q;
    if (q > maxQ) maxQ = q;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
  }
  minQ -= 2; maxQ += 2; minR -= 2; maxR += 2;

  // Flood fill from outside bounding box
  const outside = new Set();
  const startKey = hexKey(minQ, minR);
  const queue = [{ q: minQ, r: minR }];
  outside.add(startKey);

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const n of hexNeighbors(cur.q, cur.r)) {
      if (n.q < minQ || n.q > maxQ || n.r < minR || n.r > maxR) continue;
      if (mapHexes[n.key] || outside.has(n.key)) continue;
      outside.add(n.key);
      queue.push({ q: n.q, r: n.r });
    }
  }

  const holes = [];
  for (let q = minQ + 1; q < maxQ; q++) {
    for (let r = minR + 1; r < maxR; r++) {
      const k = hexKey(q, r);
      if (!mapHexes[k] && !outside.has(k)) {
        holes.push({ q, r, key: k });
      }
    }
  }
  return holes;
}

// Generic BFS shortest path & reachable hex search
// canEnter(key, fromKey, dist) -> boolean
// canPassThrough(key, dist) -> boolean (if false, unit can enter & stop there, e.g., enemy target, but not continue)
// extraNeighbors(key) -> optional extra neighbor keys (e.g., Indonesia coastal wraparound!)
export function bfsReachable(mapHexes, startKeys, maxSteps, {
  canEnter,
  canPassThrough = () => true,
  extraNeighbors = null,
} = {}) {
  const dist = new Map();
  const parent = new Map();
  const queue = [];

  for (const sk of startKeys) {
    dist.set(sk, 0);
    parent.set(sk, null);
    queue.push(sk);
  }

  while (queue.length > 0) {
    const curKey = queue.shift();
    const curDist = dist.get(curKey);
    if (curDist >= maxSteps) continue;
    if (curDist > 0 && !canPassThrough(curKey, curDist)) continue;

    const curHex = mapHexes[curKey];
    if (!curHex) continue;
    const neighborKeys = hexNeighbors(curHex.q, curHex.r)
      .filter(n => !!mapHexes[n.key])
      .map(n => n.key);

    if (extraNeighbors) {
      for (const ek of extraNeighbors(curKey)) {
        if (mapHexes[ek] && !neighborKeys.includes(ek)) neighborKeys.push(ek);
      }
    }

    for (const nk of neighborKeys) {
      const nextDist = curDist + 1;
      if (dist.has(nk) && dist.get(nk) <= nextDist) continue;
      if (!canEnter(nk, curKey, nextDist)) continue;
      dist.set(nk, nextDist);
      parent.set(nk, curKey);
      queue.push(nk);
    }
  }

  return {
    dist,
    parent,
    getPath(targetKey) {
      if (!dist.has(targetKey)) return null;
      const path = [];
      let cur = targetKey;
      while (cur !== null) {
        path.push(cur);
        cur = parent.get(cur) ?? null;
      }
      return path.reverse();
    },
  };
}
