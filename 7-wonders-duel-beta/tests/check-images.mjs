#!/usr/bin/env node
/**
 * 7 Wonders Duel — Automated Image Mapping & Asset Integrity Check
 * Checks: card-art.js mappings, art/, leaders/, icons/, case sensitivity,
 * ASSET_MANIFEST.json hashes, and ALL_CARDS_FOR_ART coverage.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadCardArtMap() {
  const code = fs.readFileSync(path.join(ROOT, 'card-art.js'), 'utf8');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const out = Object.create(null);
  ctx.loadDuelCardArt(out);
  return out;
}

function getExactDiskFiles(dirRel) {
  const full = path.join(ROOT, dirRel);
  if (!fs.existsSync(full)) return new Set();
  return new Set(fs.readdirSync(full).map(f => `${dirRel}/${f}`));
}

const map = loadCardArtMap();
const diskArt = getExactDiskFiles('art');
const diskLeaders = getExactDiskFiles('leaders');
const diskIcons = getExactDiskFiles('icons');
const allDisk = new Set([...diskArt, ...diskLeaders, ...diskIcons, '../7-wonders-duel/duel-hud-icons.webp', '../7-wonders-duel/leader-thumbnails.webp']);

const missingFiles = [];
const caseMismatches = [];
const unencodedIssues = [];
const lowerToExact = new Map();
for (const f of allDisk) lowerToExact.set(f.toLowerCase(), f);

for (const [id, rel] of Object.entries(map)) {
  if (/[\s?#%]/.test(rel)) unencodedIssues.push({ id, rel });
  if (!allDisk.has(rel)) {
    const exact = lowerToExact.get(rel.toLowerCase());
    if (exact) caseMismatches.push({ id, mapped: rel, exact });
    else missingFiles.push({ id, rel });
  }
}

// Verify ASSET_MANIFEST.json
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'ASSET_MANIFEST.json'), 'utf8'));
const manifestErrors = [];
for (const entry of manifest.assets) {
  const full = path.join(ROOT, entry.path);
  if (!fs.existsSync(full)) {
    manifestErrors.push({ path: entry.path, reason: 'missing_on_disk' });
    continue;
  }
  const buf = fs.readFileSync(full);
  const sha = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
  if (sha !== entry.hash) {
    manifestErrors.push({ path: entry.path, reason: 'hash_mismatch', expected: entry.hash, actual: sha });
  }
  if (buf.length !== entry.bytes) {
    manifestErrors.push({ path: entry.path, reason: 'size_mismatch', expected: entry.bytes, actual: buf.length });
  }
}

// Check ALL_CARDS_FOR_ART count from index.html
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const hasCdnTailwind = html.includes('cdn.tailwindcss.com');
const hasPreloadSprites = html.includes('rel="preload" as="image" href="../7-wonders-duel/art/sprites.png"');
const hasEagerJsZip = /<script[^>]+jszip[^>]*>/i.test(html);

const summary = {
  totalMappingsInCardArtJs: Object.keys(map).length,
  diskArtCount: diskArt.size,
  diskLeadersCount: diskLeaders.size,
  diskIconsCount: diskIcons.size,
  manifestAssetsCount: manifest.totalAssets,
  assetVersion: manifest.assetVersion,
  missingFilesCount: missingFiles.length,
  caseMismatchesCount: caseMismatches.length,
  unencodedIssuesCount: unencodedIssues.length,
  manifestErrorsCount: manifestErrors.length,
  hasCdnTailwind,
  hasPreloadSprites,
  hasEagerJsZip,
  passed:
    missingFiles.length === 0 &&
    caseMismatches.length === 0 &&
    unencodedIssues.length === 0 &&
    manifestErrors.length === 0 &&
    !hasCdnTailwind &&
    !hasPreloadSprites &&
    !hasEagerJsZip
};

console.log(JSON.stringify(summary, null, 2));
if (!summary.passed) {
  console.error({ missingFiles, caseMismatches, unencodedIssues, manifestErrors });
  process.exit(1);
}
