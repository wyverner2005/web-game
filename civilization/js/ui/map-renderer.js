// Interactive SVG World Map Renderer — V3.7 Strategic Clarity (Civ VI Strategic View × Terra Incognita)
// Strict Layer Priority:
//   1. Fog -> 2. Terrain -> 3. Territory Fill (Hybrid 30% default) -> 4. Continuous Double-Layer Borders
//   -> 5. Action Dim -> 6. Legal Targets & Attack Warnings -> 7. Cities & Tokens -> 8. Units
//   -> 9. Capitals & Important Labels (always on top!) -> 10. Selection, Path & Explore Tile Preview -> 11. Effects

import { RESOURCES, NATURAL_WONDER_MAP, DISTRICT_MAP, CITY_STATE_MAP } from '../data/cards-extra.js';
import { CIV_MAP } from '../data/civilizations.js';
import { HEX_SIZE, hexToPixel, hexPolygonPoints, hexNeighbors, hexKey } from '../engine/hex.js';
import { isCityMature, canExploreFromHex, getEffectiveTerrainDifficulty } from '../engine/rules.js';
import { ASSET_PATHS } from '../services/assets.js';
import {
  STRATEGIC_TERRAINS, renderTerrainFeatureSvg,
  renderCityTokenSvg, renderCapitalTokenSvg, renderFortTokenSvg, renderDistrictTokenSvg,
  renderControlTokenSvg, renderCityStateTokenSvg, renderBarbarianTokenSvg,
  renderResourceTokenSvg, renderNaturalWonderTokenSvg, renderUnitTokenSvg,
  renderExploreBeaconSvg,
} from './map-tokens.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Exact correspondence between pointy-top hex edge i (vertex i -> vertex (i+1)%6) and axial neighbor
const EDGE_NEIGHBORS = [
  { dq: 1, dr: 0 },
  { dq: 0, dr: 1 },
  { dq: -1, dr: 1 },
  { dq: -1, dr: 0 },
  { dq: 0, dr: -1 },
  { dq: 1, dr: -1 },
];

function hexVertices(cx, cy, size = HEX_SIZE) {
  const verts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    verts.push({ x: cx + size * Math.cos(a), y: cy + size * Math.sin(a) });
  }
  return verts;
}

export class WorldMapRenderer {
  constructor(containerEl, minimapCanvasEl, callbacks) {
    this.container = containerEl;
    this.minimap = minimapCanvasEl;
    this.cb = callbacks; // { onHexClick, onHexDoubleClick, onHexHover, onHexLeave, onHexLongPress, getBottomObstacleHeight, onExplorePreviewClick }
    this.state = null;
    this.mapMode = 'terrain'; // 'terrain' (hybrid terrain + territory default) | 'territory' | 'action'
    this.overlay = {
      legalKeys: new Set(),
      attackKeys: new Set(),
      exploreKeys: new Set(),
      selectedKey: null,
      previewPath: null,
      multiSelected: new Set(),
      explorePreview: null, // { hexes: [{q,r,terrain}], valid: boolean, index, total }
    };

    // Device-local visual display settings (never synced to Firebase)
    this.showCoords = false;
    this.animSpeed = 1;
    this.enableEffects = true;
    this.territoryOpacity = 0.30; // Default 30% hybrid visibility
    this.highContrast = false;
    this.markerScale = 1.0;

    // Camera transform (pan + zoom) — preserved across turns, AI actions, fullscreen & re-renders
    this.cam = { x: 0, y: 0, scale: 1 };
    this.dragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.bounds = { minX: -400, maxX: 400, minY: -300, maxY: 300 };
    this._camRafId = null;
    this._longPressTimer = null;
    this._longPressFired = false;
    this._lastGestureEndAt = 0;
    this._tapCandidate = null;
    this._lastTap = { time: 0, x: 0, y: 0, hexKey: null };
    this._minimapBaseCanvas = null;
    this._minimapMeta = null;

    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('class', 'world-map-svg');
    this.svg.innerHTML = `
      <defs>
        <radialGradient id="oceanGlow" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stop-color="#193354"/>
          <stop offset="65%" stop-color="#102138"/>
          <stop offset="100%" stop-color="#091322"/>
        </radialGradient>
        <pattern id="tex-grassland" patternUnits="userSpaceOnUse" width="160" height="160">
          <image href="${ASSET_PATHS.terrain('grassland')}" width="160" height="160" preserveAspectRatio="xMidYMid slice"/>
        </pattern>
        <pattern id="tex-hills" patternUnits="userSpaceOnUse" width="160" height="160">
          <image href="${ASSET_PATHS.terrain('hills')}" width="160" height="160" preserveAspectRatio="xMidYMid slice"/>
        </pattern>
        <pattern id="tex-forest" patternUnits="userSpaceOnUse" width="160" height="160">
          <image href="${ASSET_PATHS.terrain('forest')}" width="160" height="160" preserveAspectRatio="xMidYMid slice"/>
        </pattern>
        <pattern id="tex-desert" patternUnits="userSpaceOnUse" width="160" height="160">
          <image href="${ASSET_PATHS.terrain('desert')}" width="160" height="160" preserveAspectRatio="xMidYMid slice"/>
        </pattern>
        <pattern id="tex-mountain" patternUnits="userSpaceOnUse" width="160" height="160">
          <image href="${ASSET_PATHS.terrain('mountain')}" width="160" height="160" preserveAspectRatio="xMidYMid slice"/>
        </pattern>
        <pattern id="tex-water" patternUnits="userSpaceOnUse" width="160" height="160">
          <image href="${ASSET_PATHS.terrain('water')}" width="160" height="160" preserveAspectRatio="xMidYMid slice"/>
        </pattern>

        <!-- Colorblind-friendly subtle territory patterns (enabled in High Contrast mode) -->
        <pattern id="cb-pat-0" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="12" stroke="#ffffff" stroke-opacity="0.34" stroke-width="2.2"/>
        </pattern>
        <pattern id="cb-pat-1" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="12" stroke="#ffffff" stroke-opacity="0.34" stroke-width="2.2"/>
        </pattern>
        <pattern id="cb-pat-2" patternUnits="userSpaceOnUse" width="11" height="11">
          <circle cx="5.5" cy="5.5" r="1.8" fill="#ffffff" fill-opacity="0.36"/>
        </pattern>
        <pattern id="cb-pat-3" patternUnits="userSpaceOnUse" width="12" height="12">
          <path d="M0,6 H12 M6,0 V12" stroke="#ffffff" stroke-opacity="0.28" stroke-width="1.5"/>
        </pattern>
        <pattern id="cb-pat-4" patternUnits="userSpaceOnUse" width="10" height="10">
          <line x1="0" y1="5" x2="10" y2="5" stroke="#ffffff" stroke-opacity="0.32" stroke-width="2"/>
        </pattern>

        <!-- Enemy Attack Target Warning Hazard Pattern -->
        <pattern id="attackHazard" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="rgba(239,68,68,0.16)"/>
          <line x1="0" y1="0" x2="0" y2="10" stroke="#fb923c" stroke-opacity="0.55" stroke-width="2.6"/>
        </pattern>

        <filter id="goldGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.2" flood-color="#f5c969" flood-opacity="0.9"/>
        </filter>
        <filter id="softShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.8" stdDeviation="1.8" flood-color="#000" flood-opacity="0.68"/>
        </filter>
        <marker id="pathArrow" viewBox="0 0 12 12" refX="8" refY="6" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M2,2 L10,6 L2,10 Z" fill="#fde047"/>
        </marker>
      </defs>
      <rect class="map-ocean-bg" x="-6000" y="-6000" width="12000" height="12000" fill="url(#oceanGlow)"/>
      <g class="map-camera">
        <g class="layer-fog"></g>
        <g class="layer-hexes"></g>
        <g class="layer-territory-fill"></g>
        <g class="layer-borders"></g>
        <g class="layer-action-dim"></g>
        <g class="layer-legal-targets"></g>
        <g class="layer-tokens"></g>
        <g class="layer-units"></g>
        <g class="layer-capitals"></g>
        <g class="layer-selection"></g>
        <g class="layer-effects"></g>
      </g>
    `;
    this.container.innerHTML = '';
    this.container.appendChild(this.svg);

    this.cameraG = this.svg.querySelector('.map-camera');
    this.layers = {
      fog: this.svg.querySelector('.layer-fog'),
      hexes: this.svg.querySelector('.layer-hexes'),
      territoryFill: this.svg.querySelector('.layer-territory-fill'),
      borders: this.svg.querySelector('.layer-borders'),
      actionDim: this.svg.querySelector('.layer-action-dim'),
      legalTargets: this.svg.querySelector('.layer-legal-targets'),
      tokens: this.svg.querySelector('.layer-tokens'),
      units: this.svg.querySelector('.layer-units'),
      capitals: this.svg.querySelector('.layer-capitals'),
      selection: this.svg.querySelector('.layer-selection'),
      effects: this.svg.querySelector('.layer-effects'),
    };

    this.bindEvents();
  }

  setDisplayPrefs({ showCoords, animSpeed, enableEffects, territoryOpacity, highContrast, markerScale } = {}) {
    if (typeof showCoords === 'boolean') this.showCoords = showCoords;
    if (Number.isFinite(animSpeed)) this.animSpeed = animSpeed;
    if (typeof enableEffects === 'boolean') this.enableEffects = enableEffects;
    if (Number.isFinite(territoryOpacity)) this.territoryOpacity = Math.max(0.15, Math.min(0.55, territoryOpacity));
    if (typeof highContrast === 'boolean') this.highContrast = highContrast;
    if (Number.isFinite(markerScale)) this.markerScale = Math.max(0.8, Math.min(1.4, markerScale));
    this.svg.classList.toggle('no-map-fx', !this.enableEffects || this.animSpeed === 0);
    this.svg.classList.toggle('high-contrast-map', this.highContrast);
    if (this.state) {
      this.render(this.state);
    }
  }

  setMapMode(mode) {
    if (!['terrain', 'territory', 'action'].includes(mode)) return;
    if (this.mapMode === mode) return;
    this.mapMode = mode;
    if (this.state) this.render(this.state);
  }

  clearLongPress() {
    if (this._longPressTimer) {
      clearTimeout(this._longPressTimer);
      this._longPressTimer = null;
    }
  }

  scheduleCameraApply() {
    if (this._camRafId) return;
    this._camRafId = requestAnimationFrame(() => {
      this._camRafId = null;
      this.applyCamera();
    });
  }

  resetPointerState() {
    this.clearLongPress();
    this.activePointers?.clear();
    this.pinchLastDist = null;
    this.pinchLastMid = null;
    this._tapCandidate = null;
    this.dragging = false;
    this.dragMoved = false;
    this.svg.classList.remove('dragging');
  }

  getBottomObstacleHeight() {
    const h = this.cb.getBottomObstacleHeight?.();
    return Number.isFinite(h) && h > 0 ? h : 0;
  }

  getDynamicMinScale() {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return 0.35;
    const bottomObs = Math.min(rect.height * 0.55, this.getBottomObstacleHeight());
    const availW = Math.max(180, rect.width * 0.94);
    const availH = Math.max(140, (rect.height - bottomObs) * 0.92);
    const worldW = Math.max(120, this.bounds.maxX - this.bounds.minX);
    const worldH = Math.max(120, this.bounds.maxY - this.bounds.minY);
    const fitScale = Math.min(availW / worldW, availH / worldH);
    return Math.max(0.22, Math.min(0.62, fitScale * 0.88));
  }

  clampCamera() {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const minScale = this.getDynamicMinScale();
    this.cam.scale = Math.max(minScale, Math.min(2.35, this.cam.scale));

    const bottomObs = Math.min(rect.height * 0.55, this.getBottomObstacleHeight());
    const visH = Math.max(120, rect.height - bottomObs);
    const s = this.cam.scale;
    const padX = Math.max(70, rect.width * 0.28);
    const padY = Math.max(70, visH * 0.28);

    const minCamX = padX - this.bounds.maxX * s;
    const maxCamX = rect.width - padX - this.bounds.minX * s;
    const minCamY = padY - this.bounds.maxY * s;
    const maxCamY = visH - padY - this.bounds.minY * s;

    if (minCamX <= maxCamX) {
      this.cam.x = Math.max(minCamX, Math.min(maxCamX, this.cam.x));
    } else {
      const cx = (this.bounds.minX + this.bounds.maxX) / 2;
      this.cam.x = rect.width / 2 - cx * s;
    }

    if (minCamY <= maxCamY) {
      this.cam.y = Math.max(minCamY, Math.min(maxCamY, this.cam.y));
    } else {
      const cy = (this.bounds.minY + this.bounds.maxY) / 2;
      this.cam.y = visH / 2 - cy * s;
    }
  }

  bindEvents() {
    this.activePointers = new Map();
    this.pinchLastDist = null;
    this.pinchLastMid = null;

    this.svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.clearLongPress();
      this._longPressFired = false;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      try { this.svg.setPointerCapture?.(e.pointerId); } catch {}

      if (this.activePointers.size === 1) {
        const exploreEl = e.target.closest?.('[data-explore-preview]');
        const hexEl = e.target.closest?.('[data-hex-key]');
        const hexKeyVal = hexEl?.dataset?.hexKey || null;
        this.dragging = true;
        this.dragMoved = false;
        this.pinchLastDist = null;
        this.pinchLastMid = null;
        this.dragStart = { x: e.clientX, y: e.clientY, camX: this.cam.x, camY: this.cam.y };
        this._tapCandidate = {
          pointerId: e.pointerId,
          hexKey: hexKeyVal,
          isExplorePreview: !!exploreEl,
          x: e.clientX,
          y: e.clientY,
          time: Date.now(),
          pointerType: e.pointerType,
        };
        this.svg.classList.add('dragging');

        // Long-press detection (460ms stationary) for touch/pen to inspect hex without committing action
        if (hexKeyVal && e.pointerType !== 'mouse') {
          this._longPressTimer = setTimeout(() => {
            this._longPressTimer = null;
            if (!this.dragMoved && this.activePointers.size === 1) {
              this._longPressFired = true;
              this._tapCandidate = null;
              this.cb.onHexLongPress?.(hexKeyVal);
            }
          }, 460);
        }
      } else if (this.activePointers.size >= 2) {
        // Multi-touch pinch zoom anchored at midpoint of the two fingers
        this.dragging = false;
        this.dragMoved = true;
        this._tapCandidate = null;
        this.clearLongPress();
        const pts = [...this.activePointers.values()];
        const rect = this.svg.getBoundingClientRect();
        this.pinchLastDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        this.pinchLastMid = {
          x: (pts[0].x + pts[1].x) / 2 - rect.left,
          y: (pts[0].y + pts[1].y) / 2 - rect.top,
        };
        this.cb.onHexLeave?.();
      }
    });

    this._onPointerMove = (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      }
      if (this.activePointers.size >= 2) {
        const pts = [...this.activePointers.values()];
        const rect = this.svg.getBoundingClientRect();
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;

        if (this.pinchLastMid) {
          this.cam.x += midX - this.pinchLastMid.x;
          this.cam.y += midY - this.pinchLastMid.y;
        }
        if (this.pinchLastDist && dist > 12) {
          const factor = Math.max(0.84, Math.min(1.2, dist / this.pinchLastDist));
          const minScale = this.getDynamicMinScale();
          const newScale = Math.max(minScale, Math.min(2.35, this.cam.scale * factor));
          const ratio = newScale / this.cam.scale;
          this.cam.x = midX - (midX - this.cam.x) * ratio;
          this.cam.y = midY - (midY - this.cam.y) * ratio;
          this.cam.scale = newScale;
          this.pinchLastDist = dist;
        }
        this.pinchLastMid = { x: midX, y: midY };
        this.dragMoved = true;
        this._tapCandidate = null;
        this.scheduleCameraApply();
        return;
      }
      if (!this.dragging) return;
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      const threshold = e.pointerType === 'touch' ? 9 : 6;
      if (Math.hypot(dx, dy) > threshold) {
        this.dragMoved = true;
        this._tapCandidate = null;
        this.clearLongPress();
      }
      if (this.dragMoved) {
        this.cam.x = this.dragStart.camX + dx;
        this.cam.y = this.dragStart.camY + dy;
        this.scheduleCameraApply();
      }
    };

    const finishPointer = (e, isCancelled) => {
      const wasActive = this.activePointers.has(e.pointerId);
      if (!wasActive) return;
      this.clearLongPress();
      this.activePointers.delete(e.pointerId);
      try {
        if (this.svg.hasPointerCapture?.(e.pointerId)) {
          this.svg.releasePointerCapture(e.pointerId);
        }
      } catch {}

      if (this.activePointers.size < 2) {
        if (this.pinchLastDist !== null) {
          // Suppress accidental hex tap right after pinch-zoom finishes
          this._lastGestureEndAt = Date.now();
        }
        this.pinchLastDist = null;
        this.pinchLastMid = null;
      }
      // Seamless 2-finger -> 1-finger handoff without camera jump or accidental tap
      if (this.activePointers.size === 1) {
        const [rem] = this.activePointers.values();
        this.dragging = true;
        this.dragMoved = true;
        this._tapCandidate = null;
        this.dragStart = { x: rem.x, y: rem.y, camX: this.cam.x, camY: this.cam.y };
        return;
      }

      const cand = this._tapCandidate;
      this._tapCandidate = null;
      const wasMoved = this.dragMoved;
      const wasLongPress = this._longPressFired;

      if (wasMoved) {
        this._lastGestureEndAt = Date.now();
      }
      this.dragging = false;
      this.dragMoved = false;
      this._longPressFired = false;
      this.svg.classList.remove('dragging');

      // Unified hex tap handling on pointerup (immune to pointer-capture retargeting & post-pinch misfires)
      if (
        !isCancelled &&
        cand &&
        cand.pointerId === e.pointerId &&
        !wasMoved &&
        !wasLongPress &&
        (Date.now() - this._lastGestureEndAt) >= 220
      ) {
        const moveDist = Math.hypot(e.clientX - cand.x, e.clientY - cand.y);
        const duration = Date.now() - cand.time;
        if (moveDist <= 11 && duration < 500) {
          if (cand.isExplorePreview) {
            this.cb.onExplorePreviewClick?.();
            return;
          }
          let key = cand.hexKey;
          if (!key && document.elementFromPoint) {
            const elAtPt = document.elementFromPoint(e.clientX, e.clientY);
            key = elAtPt?.closest?.('[data-hex-key]')?.dataset?.hexKey || null;
          }
          if (!key) return;

          const now = Date.now();
          const isDoubleTap = (
            this._lastTap.hexKey === key &&
            (now - this._lastTap.time) < 280 &&
            Math.hypot(e.clientX - this._lastTap.x, e.clientY - this._lastTap.y) < 28
          );
          if (isDoubleTap) {
            this._lastTap = { time: 0, x: 0, y: 0, hexKey: null };
            this.focusOnHex(key, Math.max(1.22, this.cam.scale));
            this.cb.onHexDoubleClick?.(key);
            return;
          }
          this._lastTap = { time: now, x: e.clientX, y: e.clientY, hexKey: key };
          this.cb.onHexClick?.(key);
        }
      }
    };

    this._onPointerUp = (e) => finishPointer(e, false);
    this._onPointerCancel = (e) => finishPointer(e, true);
    this._onWindowBlur = () => this.resetPointerState();
    this._onLostPointerCapture = (e) => {
      if (this.activePointers.has(e.pointerId)) {
        finishPointer(e, true);
      }
    };

    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    window.addEventListener('blur', this._onWindowBlur);
    this.svg.addEventListener('lostpointercapture', this._onLostPointerCapture);

    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.svg.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.13 : 0.885;
      this.zoomAt(mx, my, factor);
    }, { passive: false });

    this.svg.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (this.dragging || this.activePointers.size > 0) {
        this.cb.onHexLeave?.();
        return;
      }
      const hexEl = e.target.closest?.('[data-hex-key]');
      if (hexEl) {
        this.cb.onHexHover?.(hexEl.dataset.hexKey, e.clientX, e.clientY);
      } else {
        this.cb.onHexLeave?.();
      }
    });

    this.svg.addEventListener('pointerleave', () => {
      this.cb.onHexLeave?.();
    });

    if (this.minimap) {
      const panFromMinimap = (e) => {
        if (!this.state) return;
        const rect = this.minimap.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;
        const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const wx = this.bounds.minX + nx * (this.bounds.maxX - this.bounds.minX);
        const wy = this.bounds.minY + ny * (this.bounds.maxY - this.bounds.minY);
        const vp = this.svg.getBoundingClientRect();
        const bottomObs = Math.min(vp.height * 0.55, this.getBottomObstacleHeight());
        this.cam.x = vp.width / 2 - wx * this.cam.scale;
        this.cam.y = (vp.height - bottomObs) / 2 - wy * this.cam.scale;
        this.applyCamera();
      };
      this.minimap.addEventListener('click', panFromMinimap);
    }
  }

  destroy() {
    this.clearLongPress();
    if (this._camRafId) {
      cancelAnimationFrame(this._camRafId);
      this._camRafId = null;
    }
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    window.removeEventListener('blur', this._onWindowBlur);
    this.svg.removeEventListener('lostpointercapture', this._onLostPointerCapture);
  }

  zoomAt(mx, my, factor) {
    const minScale = this.getDynamicMinScale();
    const newScale = Math.max(minScale, Math.min(2.35, this.cam.scale * factor));
    const ratio = newScale / this.cam.scale;
    this.cam.x = mx - (mx - this.cam.x) * ratio;
    this.cam.y = my - (my - this.cam.y) * ratio;
    this.cam.scale = newScale;
    this.applyCamera();
  }

  zoomBy(factor) {
    const rect = this.svg.getBoundingClientRect();
    const bottomObs = Math.min(rect.height * 0.55, this.getBottomObstacleHeight());
    this.zoomAt(rect.width / 2, (rect.height - bottomObs) / 2, factor);
  }

  focusOnHex(key, targetScale = 1.12) {
    const h = this.state?.map.hexes[key];
    if (!h) return;
    const { x, y } = hexToPixel(h.q, h.r);
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const minScale = this.getDynamicMinScale();
    const clampedScale = Math.max(minScale, Math.min(2.1, targetScale));
    const bottomObs = Math.min(rect.height * 0.55, this.getBottomObstacleHeight());
    this.cam.scale = clampedScale;
    this.cam.x = rect.width / 2 - x * clampedScale;
    this.cam.y = (rect.height - bottomObs) / 2 - y * clampedScale;
    this.applyCamera();
  }

  focusOnWorldPoint(wx, wy, targetScale = null) {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const minScale = this.getDynamicMinScale();
    if (targetScale !== null) {
      this.cam.scale = Math.max(minScale, Math.min(2.1, targetScale));
    }
    const bottomObs = Math.min(rect.height * 0.55, this.getBottomObstacleHeight());
    this.cam.x = rect.width / 2 - wx * this.cam.scale;
    this.cam.y = (rect.height - bottomObs) / 2 - wy * this.cam.scale;
    this.applyCamera();
  }

  ensureHexVisible(key) {
    const h = this.state?.map.hexes[key];
    if (!h) return;
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const bottomObs = Math.min(rect.height * 0.6, this.getBottomObstacleHeight());
    if (bottomObs <= 0) return;
    const { x, y } = hexToPixel(h.q, h.r);
    const screenY = y * this.cam.scale + this.cam.y;
    const safeBottom = rect.height - bottomObs - 44;
    if (screenY > safeBottom) {
      this.cam.y -= (screenY - safeBottom);
      this.applyCamera();
    } else if (screenY < 52) {
      this.cam.y += (52 - screenY);
      this.applyCamera();
    }
  }

  fitAll() {
    if (!this.state) return;
    const hexes = Object.values(this.state.map.hexes);
    if (hexes.length === 0) return;
    this.computeBounds(hexes);
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const bottomObs = Math.min(rect.height * 0.55, this.getBottomObstacleHeight());
    const visH = Math.max(140, rect.height - bottomObs);
    const worldW = Math.max(120, this.bounds.maxX - this.bounds.minX);
    const worldH = Math.max(120, this.bounds.maxY - this.bounds.minY);
    const minScale = this.getDynamicMinScale();
    const fitScale = Math.min((rect.width * 0.94) / worldW, (visH * 0.92) / worldH);
    const scale = Math.max(minScale, Math.min(1.42, fitScale));
    this.cam.scale = scale;
    const cx = (this.bounds.minX + this.bounds.maxX) / 2;
    const cy = (this.bounds.minY + this.bounds.maxY) / 2;
    this.cam.x = rect.width / 2 - cx * scale;
    this.cam.y = visH / 2 - cy * scale;
    this.applyCamera();
  }

  computeBounds(hexes) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const h of hexes) {
      const { x, y } = hexToPixel(h.q, h.r);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const pad = HEX_SIZE * 1.45;
    this.bounds = { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
  }

  preserveCenterOnResize() {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    if (this._lastVp && this._lastVp.w > 40 && this._lastVp.h > 40) {
      const dx = (rect.width - this._lastVp.w) / 2;
      const dy = (rect.height - this._lastVp.h) / 2;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        this.cam.x += dx;
        this.cam.y += dy;
      }
    }
    this.applyCamera();
  }

  applyCamera() {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width > 40 && rect.height > 40) {
      this._lastVp = { w: rect.width, h: rect.height };
      this.clampCamera();
    }
    this.cameraG.setAttribute(
      'transform',
      `translate(${this.cam.x.toFixed(1)}, ${this.cam.y.toFixed(1)}) scale(${this.cam.scale.toFixed(3)})`
    );
    // Zoom-compensated minimum readable sizes for capitals & labels when zoomed out!
    const mScale = this.markerScale || 1.0;
    const invLabelScale = Math.max(0.95, Math.min(1.65, (1 / Math.pow(this.cam.scale, 0.48)) * mScale));
    const invCapScale = Math.max(0.94, Math.min(1.75, (1 / Math.pow(this.cam.scale, 0.54)) * mScale));
    this.svg.style.setProperty('--map-label-scale', invLabelScale.toFixed(3));
    this.svg.style.setProperty('--map-capital-scale', invCapScale.toFixed(3));
    this.renderMinimap();
  }

  setOverlay(overlay) {
    this.overlay = {
      legalKeys: new Set(overlay.legalKeys || []),
      attackKeys: new Set(overlay.attackKeys || []),
      exploreKeys: new Set(overlay.exploreKeys || []),
      multiSelected: new Set(overlay.multiSelected || []),
      selectedKey: overlay.selectedKey || null,
      previewPath: overlay.previewPath || null,
      explorePreview: overlay.explorePreview || null,
    };
    if (this.state) {
      this.renderActionDimming();
      this.renderHighlights();
    }
  }

  getHexOwner(h) {
    if (!h) return null;
    if (h.cityOwner !== null) return h.cityOwner;
    if (h.controlOwner !== null) return h.controlOwner;
    return null;
  }

  render(state, { autoFit = false, focusHexKey = null, focusScale = 1.08 } = {}) {
    this.state = state;
    const hexes = Object.values(state.map.hexes);
    this.computeBounds(hexes);

    const isTerritoryMode = this.mapMode === 'territory';
    const texOpacity = isTerritoryMode ? 0.45 : (this.highContrast ? 0.62 : 0.80);
    const featureOpacity = isTerritoryMode ? 0.22 : 0.30;
    const activePlayerId = state.activePlayerIndex ?? 0;

    // 1. Unexplored Terra Incognita Fog Halo around frontier edges
    const fogSet = new Set();
    let fogHtml = '';
    if (state.ruleset === 'terra-incognita' && state.map.tileStack.length > 0) {
      for (const h of hexes) {
        for (const n of hexNeighbors(h.q, h.r)) {
          if (state.map.hexes[n.key] || fogSet.has(n.key)) continue;
          fogSet.add(n.key);
          const { x, y } = hexToPixel(n.q, n.r);
          fogHtml += `<polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 1)}" fill="#0e1e34" fill-opacity="0.52" stroke="#c9a24b" stroke-opacity="0.22" stroke-dasharray="4 4" stroke-width="1"/>`;
        }
      }
    }
    this.layers.fog.innerHTML = fogHtml;

    // 2. Terrain Hexes, 3. Territory Fill (Hybrid 30% default), 4. Continuous Borders, 7. Tokens, 9. Capitals
    let hexHtml = '';
    let terrFillHtml = '';
    let tokenHtml = '';
    let capitalHtml = '';
    const borderSegmentsByPlayer = new Map();

    // Base fill opacity: default Hybrid mode uses user's territoryOpacity (0.30 default), Territory mode boosts it
    const baseFillAlpha = isTerritoryMode
      ? Math.min(0.58, this.territoryOpacity + 0.16)
      : this.territoryOpacity;

    for (const h of hexes) {
      const { x, y } = hexToPixel(h.q, h.r);
      const tKey = STRATEGIC_TERRAINS[h.terrain] ? h.terrain : 'grassland';
      const st = STRATEGIC_TERRAINS[tKey];
      const pts = hexPolygonPoints(x, y, HEX_SIZE - 0.5);
      const isExplorable = canExploreFromHex(state, h.key);
      const effDiff = getEffectiveTerrainDifficulty(state, activePlayerId, h.key);
      const baseDiff = h.naturalWonderId ? 5 : h.isFort ? 3 : st.difficulty;
      const isModifiedDiff = !st.isWater && effDiff !== baseDiff;

      const baseFill = isTerritoryMode ? st.mutedFill : st.fill;
      const innerPts = hexPolygonPoints(x, y, HEX_SIZE - 2.6);
      hexHtml += `<g class="map-hex" data-hex-key="${h.key}">
        <polygon points="${pts}" fill="${baseFill}" stroke="rgba(12, 20, 34, 0.62)" stroke-width="1.25"/>
        <polygon points="${pts}" fill="url(#tex-${tKey})" fill-opacity="${texOpacity}" pointer-events="none"/>
        <polygon points="${innerPts}" fill="none" stroke="rgba(255, 245, 215, 0.16)" stroke-width="0.9" pointer-events="none"/>
        ${renderTerrainFeatureSvg(tKey, x, y, featureOpacity)}
        ${st.isWater ? '' : `<g class="hex-diff-pill" pointer-events="none" transform="translate(${x - 22},${y - 19})">
          <circle r="9.2" fill="${h.naturalWonderId ? '#1e1b4b' : isModifiedDiff ? '#064e3b' : 'rgba(9, 16, 29, 0.88)'}" stroke="${h.naturalWonderId ? '#fde047' : isModifiedDiff ? '#4ade80' : '#e2c275'}" stroke-width="1.35"/>
          <text y="3.8" text-anchor="middle" class="hex-diff-badge">${effDiff}</text>
        </g>`}
        ${isExplorable ? renderExploreBeaconSvg(x + 20, y - 18) : ''}
        ${this.showCoords ? `<text x="${x}" y="${y + 33}" text-anchor="middle" class="hex-coord-lbl">${h.q},${h.r}</text>` : ''}
      </g>`;

      // Board-Game Map Tile Seam
      if (h.tileId) {
        const seamVerts = hexVertices(x, y, HEX_SIZE - 0.6);
        for (let edgeIdx = 0; edgeIdx < 6; edgeIdx++) {
          const d = EDGE_NEIGHBORS[edgeIdx];
          const nHex = state.map.hexes[hexKey(h.q + d.dq, h.r + d.dr)];
          if (nHex && nHex.tileId && nHex.tileId !== h.tileId) {
            const p1 = seamVerts[edgeIdx];
            const p2 = seamVerts[(edgeIdx + 1) % 6];
            hexHtml += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="rgba(218, 180, 96, 0.42)" stroke-width="1.9" stroke-linecap="round" pointer-events="none"/>`;
          }
        }
      }

      // Layer 3 & 4: Territory Fill + Exterior-Only Continuous Double-Layer Perimeter Segments
      const ownerId = this.getHexOwner(h);
      if (ownerId !== null) {
        const owner = state.players[ownerId];
        // Slight terrain-aware contrast boost on darker forest/mountain hexes so territory stays readable
        const terrainBoost = (tKey === 'forest' || tKey === 'mountain') ? 0.05 : 0;
        const fillAlpha = Math.min(0.62, baseFillAlpha + terrainBoost);
        const polyPts = hexPolygonPoints(x, y, HEX_SIZE - 0.8);
        terrFillHtml += `<polygon points="${polyPts}" fill="${owner.colorHex}" fill-opacity="${fillAlpha.toFixed(2)}" pointer-events="none"/>`;
        if (this.highContrast || isTerritoryMode) {
          terrFillHtml += `<polygon points="${polyPts}" fill="url(#cb-pat-${ownerId % 5})" fill-opacity="${this.highContrast ? 0.72 : 0.35}" pointer-events="none"/>`;
        }

        const verts = hexVertices(x, y, HEX_SIZE - 1.5);
        let segs = borderSegmentsByPlayer.get(ownerId);
        if (!segs) {
          segs = [];
          borderSegmentsByPlayer.set(ownerId, segs);
        }
        for (let edgeIdx = 0; edgeIdx < 6; edgeIdx++) {
          const d = EDGE_NEIGHBORS[edgeIdx];
          const nKey = hexKey(h.q + d.dq, h.r + d.dr);
          const nHex = state.map.hexes[nKey];
          const nOwner = this.getHexOwner(nHex);
          if (nOwner !== ownerId) {
            const p1 = verts[edgeIdx];
            const p2 = verts[(edgeIdx + 1) % 6];
            segs.push(`M${p1.x.toFixed(1)},${p1.y.toFixed(1)} L${p2.x.toFixed(1)},${p2.y.toFixed(1)}`);
          }
        }
      }

      // Layer 7: Tokens & Normal Cities (Capitals routed to Layer 9!)
      if (h.isFort && h.cityOwner === null) {
        tokenHtml += renderFortTokenSvg({ x, y, hexKey: h.key });
      }

      if (h.naturalWonderId) {
        const nw = NATURAL_WONDER_MAP[h.naturalWonderId];
        const res = RESOURCES[nw.resource];
        tokenHtml += renderNaturalWonderTokenSvg({
          x, y, name: nw.name, resourceColor: res?.color, hexKey: h.key,
        });
      } else if (h.resource) {
        const res = RESOURCES[h.resource];
        tokenHtml += renderResourceTokenSvg({
          x: x + 19, y: y + 14, resourceId: h.resource, color: res?.color, hexKey: h.key,
        });
      }

      if (h.cityStateId) {
        const cs = CITY_STATE_MAP[h.cityStateId];
        tokenHtml += renderCityStateTokenSvg({ x, y, name: cs.name, hexKey: h.key });
      }

      if (h.controlOwner !== null) {
        const owner = state.players[h.controlOwner];
        if (h.district) {
          const dist = DISTRICT_MAP[h.district.type];
          tokenHtml += renderDistrictTokenSvg({
            x, y, colorHex: owner.colorHex, colorLight: owner.colorLight, districtType: h.district.type,
            districtName: dist.name, reinforced: !!h.reinforced, hexKey: h.key,
          });
        } else {
          tokenHtml += renderControlTokenSvg({
            x, y, colorHex: owner.colorHex, colorLight: owner.colorLight,
            reinforced: !!h.reinforced, playerId: owner.id, hexKey: h.key,
          });
        }
      }

      if (h.cityOwner !== null) {
        const owner = state.players[h.cityOwner];
        const isCap = h.capitalOwner === h.cityOwner;
        const mature = isCityMature(state, h.key);
        const civName = CIV_MAP[owner.civId]?.name || owner.name;
        if (isCap) {
          capitalHtml += renderCapitalTokenSvg({
            x, y, colorHex: owner.colorHex, colorLight: owner.colorLight, colorDark: owner.colorDark,
            isHuman: !!owner.isHuman, mature, civName, playerId: owner.id,
            wonderId: h.wonderId, hexKey: h.key,
          });
        } else {
          tokenHtml += renderCityTokenSvg({
            x, y, colorHex: owner.colorHex, colorLight: owner.colorLight, colorDark: owner.colorDark,
            isCapital: false, isHuman: !!owner.isHuman, isFort: !!h.isFort, mature,
            label: h.isFort ? '堡壘城' : '城市', civName, playerId: owner.id,
            wonderId: h.wonderId, hexKey: h.key,
          });
        }
      }

      if (h.barbarianLetter) {
        tokenHtml += renderBarbarianTokenSvg({ x, y, letter: h.barbarianLetter, hexKey: h.key });
      }
    }

    // Continuous double-layer exterior borders: Outer dark contrast stroke + Inner bright civ color
    let borderHtml = '';
    const hcBonus = this.highContrast ? 1.5 : 0;
    const haloW = (isTerritoryMode ? 8.2 : 6.4) + hcBonus;
    const innerW = (isTerritoryMode ? 4.6 : 3.5) + hcBonus * 0.6;
    for (const [ownerId, segs] of borderSegmentsByPlayer.entries()) {
      if (segs.length === 0) continue;
      const owner = state.players[ownerId];
      const d = segs.join(' ');
      borderHtml += `<g class="empire-border" pointer-events="none">
        <path d="${d}" fill="none" stroke="#060c18" stroke-opacity="0.94" stroke-width="${haloW.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="${owner.colorLight}" stroke-width="${innerW.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`;
    }

    this.layers.hexes.innerHTML = hexHtml;
    this.layers.territoryFill.innerHTML = terrFillHtml;
    this.layers.borders.innerHTML = borderHtml;
    this.layers.tokens.innerHTML = tokenHtml;
    this.layers.capitals.innerHTML = capitalHtml;

    // Layer 8: Units Layer (Grouped per hex/player/kind)
    let unitHtml = '';
    const unitBuckets = new Map();
    for (const p of state.players) {
      for (const a of p.armies) {
        if (!a.hexKey) continue;
        const bKey = `${a.hexKey}|${p.id}|army`;
        const cur = unitBuckets.get(bKey) || { hexKey: a.hexKey, player: p, kind: 'army', count: 0, allMoved: true };
        cur.count += 1;
        if (!a.movedThisTurn) cur.allMoved = false;
        unitBuckets.set(bKey, cur);
      }
      for (const c of p.caravans) {
        if (!c.hexKey) continue;
        const bKey = `${c.hexKey}|${p.id}|caravan`;
        const cur = unitBuckets.get(bKey) || { hexKey: c.hexKey, player: p, kind: 'caravan', count: 0, allMoved: true };
        cur.count += 1;
        if (!c.movedThisTurn) cur.allMoved = false;
        unitBuckets.set(bKey, cur);
      }
    }

    const byHex = new Map();
    for (const entry of unitBuckets.values()) {
      if (!byHex.has(entry.hexKey)) byHex.set(entry.hexKey, []);
      byHex.get(entry.hexKey).push(entry);
    }

    for (const [k, groups] of byHex.entries()) {
      const h = state.map.hexes[k];
      if (!h) continue;
      const { x, y } = hexToPixel(h.q, h.r);
      const isCapHex = h.capitalOwner !== null && h.capitalOwner === h.cityOwner;
      const hasCenterToken = h.cityOwner !== null || h.controlOwner !== null || h.cityStateId || h.isFort || h.naturalWonderId || h.barbarianLetter;
      // Offset units cleanly above capital/center token so capital crown & label remain 100% unobstructed
      const baseOy = isCapHex ? -30 : hasCenterToken ? -21 : -4;
      groups.forEach((g, idx) => {
        const ox = (idx - (groups.length - 1) / 2) * 24;
        unitHtml += renderUnitTokenSvg({
          x: x + ox, y: y + baseOy,
          kind: g.kind, colorHex: g.player.colorHex, colorLight: g.player.colorLight,
          moved: g.allMoved, count: g.count, hexKey: k,
        });
      });
    }
    this.layers.units.innerHTML = unitHtml;

    this.renderActionDimming();
    this.renderHighlights();
    this.renderMinimapBase();

    if (focusHexKey) {
      this.focusOnHex(focusHexKey, focusScale);
    } else if (autoFit) {
      this.fitAll();
    } else {
      this.applyCamera();
    }
  }

  renderActionDimming() {
    if (!this.state) return;
    const hasLegal = this.overlay.legalKeys.size > 0 || this.overlay.attackKeys.size > 0 || this.overlay.exploreKeys.size > 0;
    if (this.mapMode !== 'action' || !hasLegal) {
      this.layers.actionDim.innerHTML = '';
      return;
    }
    let dimHtml = '';
    for (const h of Object.values(this.state.map.hexes)) {
      if (
        this.overlay.legalKeys.has(h.key) ||
        this.overlay.attackKeys.has(h.key) ||
        this.overlay.exploreKeys.has(h.key) ||
        this.overlay.multiSelected.has(h.key) ||
        this.overlay.selectedKey === h.key
      ) continue;
      const { x, y } = hexToPixel(h.q, h.r);
      dimHtml += `<polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 0.4)}" fill="#060c18" fill-opacity="0.34" pointer-events="none"/>`;
    }
    this.layers.actionDim.innerHTML = dimHtml;
  }

  // Layer 6 (Legal Targets & Attack Warnings) + Layer 10 (Selection, Path Preview & Explore Tile Preview)
  renderHighlights() {
    if (!this.state) return;
    let legalHtml = '';
    let selHtml = '';

    for (const key of this.overlay.legalKeys) {
      const h = this.state.map.hexes[key];
      if (!h) continue;
      const { x, y } = hexToPixel(h.q, h.r);
      const isAtk = this.overlay.attackKeys.has(key);
      const isExp = this.overlay.exploreKeys.has(key);

      if (isAtk) {
        // Distinct enemy attack warning target (never confused with normal enemy territory)
        legalHtml += `<g class="hex-highlight-ring atk" data-hex-key="${key}">
          <polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 3.2)}" fill="url(#attackHazard)" stroke="#ff4d4f" stroke-width="3.8"/>
          <polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 6.8)}" fill="none" stroke="#fb923c" stroke-width="1.6" stroke-dasharray="5 3" pointer-events="none"/>
          <g pointer-events="none" transform="translate(${x + 21},${y - 18})">
            <circle r="9.2" fill="#7f1d1d" stroke="#fde047" stroke-width="1.6"/>
            <path d="M-4.2,-4.2 L4.2,4.2 M4.2,-4.2 L-4.2,4.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
          </g>
        </g>`;
      } else if (isExp) {
        // Explore frontier highlight
        legalHtml += `<g class="hex-highlight-ring exp" data-hex-key="${key}">
          <polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 3.4)}" fill="#38bdf8" fill-opacity="0.24" stroke="#38bdf8" stroke-width="3.6" stroke-dasharray="7 4"/>
        </g>`;
      } else {
        // Standard legal action target: green dashed hex + checkmark badge + pulse
        legalHtml += `<g class="hex-highlight-ring ok" data-hex-key="${key}">
          <polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 3.4)}" fill="#22c55e" fill-opacity="0.22" stroke="#22c55e" stroke-width="3.6" stroke-dasharray="7 4"/>
          <g pointer-events="none" transform="translate(${x + 21},${y - 18})">
            <circle r="8" fill="#14532d" stroke="#86efac" stroke-width="1.5"/>
            <path d="M-3.5,0 L-1,2.8 L4,-2.8" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        </g>`;
      }
    }

    // Multi-selected hexes (e.g. Culture / Reinforce)
    for (const key of this.overlay.multiSelected) {
      const h = this.state.map.hexes[key];
      if (!h) continue;
      const { x, y } = hexToPixel(h.q, h.r);
      selHtml += `<polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 5.2)}" fill="#facc15" fill-opacity="0.34" stroke="#fde047" stroke-width="4" pointer-events="none"/>`;
    }

    // Active selected hex ring (topmost selection highlight)
    if (this.overlay.selectedKey && this.state.map.hexes[this.overlay.selectedKey]) {
      const h = this.state.map.hexes[this.overlay.selectedKey];
      const { x, y } = hexToPixel(h.q, h.r);
      selHtml += `<polygon class="hex-selected-ring" points="${hexPolygonPoints(x, y, HEX_SIZE - 1.5)}" fill="none" stroke="#fde047" stroke-width="4.4" filter="url(#goldGlow)" pointer-events="none"/>`;
    }

    // Movement preview path
    if (Array.isArray(this.overlay.previewPath) && this.overlay.previewPath.length >= 2) {
      const pts = this.overlay.previewPath
        .map((k) => this.state.map.hexes[k])
        .filter(Boolean)
        .map((h) => {
          const p = hexToPixel(h.q, h.r);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(' ');
      selHtml += `<polyline points="${pts}" fill="none" stroke="#fde047" stroke-width="4.5" stroke-dasharray="9 6" stroke-linecap="round" marker-end="url(#pathArrow)" pointer-events="none" filter="url(#goldGlow)"/>`;
    }

    // Interactive Semi-Transparent Explore Tile Preview (Mobile tap-rotate & Desktop click-cycle)
    if (this.overlay.explorePreview && Array.isArray(this.overlay.explorePreview.hexes)) {
      const ep = this.overlay.explorePreview;
      let epHtml = `<g class="explore-tile-preview" data-explore-preview="1">`;
      for (const ph of ep.hexes) {
        const { x, y } = hexToPixel(ph.q, ph.r);
        const st = STRATEGIC_TERRAINS[ph.terrain] || STRATEGIC_TERRAINS.grassland;
        const pts = hexPolygonPoints(x, y, HEX_SIZE - 1.2);
        epHtml += `<polygon points="${pts}" fill="${st.fill}" fill-opacity="0.58" stroke="#38bdf8" stroke-width="2.6" stroke-dasharray="6 3"/>`;
        epHtml += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff" stroke="#07101f" stroke-width="2.6" paint-order="stroke" pointer-events="none">${st.name}</text>`;
      }
      epHtml += `</g>`;
      selHtml += epHtml;
    }

    this.layers.legalTargets.innerHTML = legalHtml;
    this.layers.selection.innerHTML = selHtml;
  }

  triggerEffect(type, keys = [], labelOverride = null) {
    if (!this.enableEffects || this.animSpeed === 0) return;
    const specMap = {
      explore:        { col: '#38bdf8', label: '🧭 探索新大陸' },
      city:           { col: '#facc15', label: '🏙️ 建立城市' },
      build_city:     { col: '#facc15', label: '🏙️ 建立城市' },
      expand:         { col: '#4ade80', label: '✦ 領土擴張' },
      reinforce:      { col: '#93c5fd', label: '🛡️ 防禦強化' },
      trade:          { col: '#fbbf24', label: '💰 商隊貿易' },
      combat:         { col: '#ef4444', label: '⚔️ 交戰結算' },
      district:       { col: '#c084fc', label: '⚙️ 行政區落成' },
      build_district: { col: '#c084fc', label: '⚙️ 行政區落成' },
      wonder:         { col: '#fde047', label: '🏛️ 世界奇觀落成' },
      build_wonder:   { col: '#fde047', label: '🏛️ 世界奇觀落成' },
      tech:           { col: '#60a5fa', label: '⚗️ 科技突破' },
    };
    const spec = specMap[type] || { col: '#facc15', label: '' };
    const col = spec.col;
    const durMs = Math.round(1050 / Math.max(0.5, this.animSpeed || 1));
    let labeled = false;

    for (const key of keys) {
      const h = this.state?.map.hexes[key];
      if (!h) continue;
      const { x, y } = hexToPixel(h.q, h.r);

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('pointer-events', 'none');

      const c1 = document.createElementNS(SVG_NS, 'circle');
      c1.setAttribute('cx', x);
      c1.setAttribute('cy', y);
      c1.setAttribute('r', '10');
      c1.setAttribute('fill', col);
      c1.setAttribute('fill-opacity', '0.18');
      c1.setAttribute('stroke', col);
      c1.setAttribute('stroke-width', '4');
      c1.setAttribute('class', 'fx-ripple');
      g.appendChild(c1);

      const c2 = document.createElementNS(SVG_NS, 'circle');
      c2.setAttribute('cx', x);
      c2.setAttribute('cy', y);
      c2.setAttribute('r', '6');
      c2.setAttribute('fill', 'none');
      c2.setAttribute('stroke', '#ffffff');
      c2.setAttribute('stroke-width', '2');
      c2.setAttribute('class', 'fx-ripple-inner');
      g.appendChild(c2);

      const lblText = labelOverride || spec.label;
      if (!labeled && lblText) {
        labeled = true;
        const t = document.createElementNS(SVG_NS, 'text');
        t.setAttribute('x', x);
        t.setAttribute('y', y - 16);
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('fill', '#fff9e6');
        t.setAttribute('stroke', '#07101f');
        t.setAttribute('stroke-width', '3.6');
        t.setAttribute('paint-order', 'stroke');
        t.setAttribute('class', 'fx-float-label');
        t.textContent = lblText;
        g.appendChild(t);
      }

      this.layers.effects.appendChild(g);
      setTimeout(() => g.remove(), durMs);
    }
  }

  renderMinimapBase() {
    if (!this.minimap || !this.state) return;
    const w = this.minimap.width;
    const h = this.minimap.height;
    if (!this._minimapBaseCanvas) {
      this._minimapBaseCanvas = document.createElement('canvas');
    }
    if (this._minimapBaseCanvas.width !== w || this._minimapBaseCanvas.height !== h) {
      this._minimapBaseCanvas.width = w;
      this._minimapBaseCanvas.height = h;
    }
    const ctx = this._minimapBaseCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#091526';
    ctx.fillRect(0, 0, w, h);

    const spanX = Math.max(1, this.bounds.maxX - this.bounds.minX);
    const spanY = Math.max(1, this.bounds.maxY - this.bounds.minY);
    const pad = 6;
    const sx = (w - pad * 2) / spanX;
    const sy = (h - pad * 2) / spanY;
    const s = Math.min(sx, sy);
    const ox = (w - spanX * s) / 2;
    const oy = (h - spanY * s) / 2;
    this._minimapMeta = { s, ox, oy };

    for (const hex of Object.values(this.state.map.hexes)) {
      const p = hexToPixel(hex.q, hex.r);
      const mx = ox + (p.x - this.bounds.minX) * s;
      const my = oy + (p.y - this.bounds.minY) * s;
      const ownerId = this.getHexOwner(hex);
      const st = STRATEGIC_TERRAINS[hex.terrain] || STRATEGIC_TERRAINS.grassland;
      ctx.fillStyle = ownerId !== null ? this.state.players[ownerId].colorHex : st.fill;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(2.6, HEX_SIZE * s * 0.72), 0, Math.PI * 2);
      ctx.fill();
      if (hex.cityOwner !== null) {
        const isCap = hex.capitalOwner === hex.cityOwner;
        ctx.strokeStyle = isCap ? '#fde047' : '#ffffff';
        ctx.lineWidth = isCap ? 2.2 : 1.1;
        ctx.stroke();
      }
    }
  }

  renderMinimap() {
    if (!this.minimap || !this.state) return;
    if (!this._minimapBaseCanvas || !this._minimapMeta) {
      this.renderMinimapBase();
    }
    const ctx = this.minimap.getContext('2d');
    const w = this.minimap.width;
    const h = this.minimap.height;
    ctx.clearRect(0, 0, w, h);
    if (this._minimapBaseCanvas) {
      ctx.drawImage(this._minimapBaseCanvas, 0, 0);
    }

    const vp = this.svg.getBoundingClientRect();
    const meta = this._minimapMeta;
    if (vp.width > 0 && vp.height > 0 && meta) {
      const { s, ox, oy } = meta;
      const vx0 = (0 - this.cam.x) / this.cam.scale;
      const vy0 = (0 - this.cam.y) / this.cam.scale;
      const vx1 = (vp.width - this.cam.x) / this.cam.scale;
      const vy1 = (vp.height - this.cam.y) / this.cam.scale;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(
        ox + (vx0 - this.bounds.minX) * s,
        oy + (vy0 - this.bounds.minY) * s,
        (vx1 - vx0) * s,
        (vy1 - vy0) * s
      );
    }
  }
}
