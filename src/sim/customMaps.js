/**
 * Primal Color — Custom Arena Data Model, Orbit-Safe Validator, Symmetry & Storage
 *
 * Pure ES module (Node-safe, zero DOM dependencies except guarded localStorage).
 * Enforces the same physical spacing & NavGraph reachability guarantees as official
 * arenas so orbiting garrison troops (max orbit radius 70u) never clash between
 * neighboring towers or clip into barrier walls.
 */

import { SIM_CONFIG, TOWER_ARCHETYPES } from '../config.js';
import { buildNavGraph } from './steering.js';

export const CUSTOM_MAPS_STORAGE_KEY = 'primal_color_custom_maps_v1';

export const BUILDER_LIMITS = {
  arenaWidth: SIM_CONFIG.arenaWidth || 1600,
  arenaHeight: SIM_CONFIG.arenaHeight || 960,
  // Keeps max orbiting troops (70u) + visual rim cleanly inside the arena border
  minX: 135,
  maxX: 1465,
  minY: 120,
  maxY: 840,
  // 2 * orbitMaxRadius (140u) + 75u open lane clearance — prevents orbiting troop clash
  minTowerSpacing: 215,
  // orbitMaxRadius (70u) + 18u safety buffer from wall edge
  minWallClearance: 88,
  wallRadius: 12,
  minWallLength: 60,
  wallMargin: 60,
  minTowers: 3,
  maxTowers: 24,
  maxWalls: 12,
  minStartTroops: 4,
  maxStartTroops: 30,
  defaultStartTroops: 10,
  gridStep: 20,
};

export const VALID_ARCHETYPES = Object.keys(TOWER_ARCHETYPES);
export const VALID_SPAWN_MODES = ['fixed', 'pool', 'random'];
export const SYMMETRY_MODES = ['none', 'horizontal', 'vertical', 'radial3'];

function getStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function snapCoord(v, step = BUILDER_LIMITS.gridStep) {
  if (!step || step <= 1) return Math.round(v);
  return Math.round(v / step) * step;
}

export function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/**
 * Generates symmetric point copies (including the primary point at index 0)
 * according to the active symmetry mode. Points that land outside arena bounds
 * or collapse onto an earlier point are omitted cleanly.
 */
export function getSymmetricPoints(x, y, symmetry = 'none', snap = true) {
  const W = BUILDER_LIMITS.arenaWidth;
  const H = BUILDER_LIMITS.arenaHeight;
  const cx = W * 0.5;
  const cy = H * 0.5;

  const prep = (px, py) => ({
    x: clamp(snap ? snapCoord(px) : Math.round(px), BUILDER_LIMITS.minX, BUILDER_LIMITS.maxX),
    y: clamp(snap ? snapCoord(py) : Math.round(py), BUILDER_LIMITS.minY, BUILDER_LIMITS.maxY),
  });

  const primary = prep(x, y);
  const raw = [primary];

  if (symmetry === 'horizontal') {
    raw.push(prep(W - primary.x, primary.y));
  } else if (symmetry === 'vertical') {
    raw.push(prep(primary.x, H - primary.y));
  } else if (symmetry === 'radial3') {
    const dx = primary.x - cx;
    const dy = primary.y - cy;
    for (const deg of [120, 240]) {
      const rad = (deg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = cx + dx * cos - dy * sin;
      const ry = cy + dx * sin + dy * cos;
      if (
        rx >= BUILDER_LIMITS.minX - 10 &&
        rx <= BUILDER_LIMITS.maxX + 10 &&
        ry >= BUILDER_LIMITS.minY - 10 &&
        ry <= BUILDER_LIMITS.maxY + 10
      ) {
        raw.push(prep(rx, ry));
      }
    }
  }

  // Deduplicate points that collapse onto each other (e.g. near symmetry axis/center)
  const out = [];
  for (const pt of raw) {
    if (!out.some((o) => Math.hypot(o.x - pt.x, o.y - pt.y) < 36)) {
      out.push(pt);
    }
  }
  return out;
}

/**
 * Generates symmetric wall segment copies (primary at index 0).
 */
export function getSymmetricWalls(ax, ay, bx, by, symmetry = 'none', snap = true) {
  const W = BUILDER_LIMITS.arenaWidth;
  const H = BUILDER_LIMITS.arenaHeight;
  const cx = W * 0.5;
  const cy = H * 0.5;
  const m = BUILDER_LIMITS.wallMargin;

  const prep = (pAx, pAy, pBx, pBy) => ({
    ax: clamp(snap ? snapCoord(pAx) : Math.round(pAx), m, W - m),
    ay: clamp(snap ? snapCoord(pAy) : Math.round(pAy), m, H - m),
    bx: clamp(snap ? snapCoord(pBx) : Math.round(pBx), m, W - m),
    by: clamp(snap ? snapCoord(pBy) : Math.round(pBy), m, H - m),
    radius: BUILDER_LIMITS.wallRadius,
  });

  const primary = prep(ax, ay, bx, by);
  const raw = [primary];

  if (symmetry === 'horizontal') {
    raw.push(prep(W - primary.ax, primary.ay, W - primary.bx, primary.by));
  } else if (symmetry === 'vertical') {
    raw.push(prep(primary.ax, H - primary.ay, primary.bx, H - primary.by));
  } else if (symmetry === 'radial3') {
    const rot = (px, py, deg) => {
      const rad = (deg * Math.PI) / 180;
      const dx = px - cx;
      const dy = py - cy;
      return {
        x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
        y: cy + dx * Math.sin(rad) + dy * Math.cos(rad),
      };
    };
    for (const deg of [120, 240]) {
      const a = rot(primary.ax, primary.ay, deg);
      const b = rot(primary.bx, primary.by, deg);
      if (
        a.x >= m - 10 &&
        a.x <= W - m + 10 &&
        a.y >= m - 10 &&
        a.y <= H - m + 10 &&
        b.x >= m - 10 &&
        b.x <= W - m + 10 &&
        b.y >= m - 10 &&
        b.y <= H - m + 10
      ) {
        raw.push(prep(a.x, a.y, b.x, b.y));
      }
    }
  }

  const out = [];
  for (const seg of raw) {
    if (Math.hypot(seg.bx - seg.ax, seg.by - seg.ay) < BUILDER_LIMITS.minWallLength) continue;
    const dup = out.some(
      (o) =>
        (Math.hypot(o.ax - seg.ax, o.ay - seg.ay) < 28 &&
          Math.hypot(o.bx - seg.bx, o.by - seg.by) < 28) ||
        (Math.hypot(o.ax - seg.bx, o.ay - seg.by) < 28 &&
          Math.hypot(o.bx - seg.ax, o.by - seg.ay) < 28)
    );
    if (!dup) out.push(seg);
  }
  return out;
}

export function makeCustomMapId(name = 'arena') {
  const slug = String(name || 'arena')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 20);
  const rand = Math.random().toString(36).slice(2, 6);
  return `custom_${slug || 'arena'}_${rand}`;
}

export function createStarterCustomMap() {
  return {
    id: makeCustomMapId('my_arena'),
    name: 'My Custom Arena',
    spawnMode: 'fixed',
    isCustom: true,
    arenaWidth: BUILDER_LIMITS.arenaWidth,
    arenaHeight: BUILDER_LIMITS.arenaHeight,
    parTimeSec: 170,
    updatedAt: Date.now(),
    towers: [
      { x: 220, y: 480, slot: 0, spawnPool: true, archetype: 'forge', startTroops: 14 },
      { x: 1360, y: 220, slot: 1, spawnPool: true, archetype: 'forge', startTroops: 14 },
      { x: 1360, y: 740, slot: 2, spawnPool: true, archetype: 'forge', startTroops: 14 },
      { x: 540, y: 260, slot: null, spawnPool: false, archetype: 'forge', startTroops: 10 },
      { x: 540, y: 700, slot: null, spawnPool: false, archetype: 'forge', startTroops: 10 },
      { x: 820, y: 480, slot: null, spawnPool: false, archetype: 'prism', startTroops: 14 },
      { x: 1060, y: 480, slot: null, spawnPool: false, archetype: 'bastion', startTroops: 16 },
    ],
    obstacles: [
      { id: 'w1', ax: 700, ay: 180, bx: 940, by: 260, radius: BUILDER_LIMITS.wallRadius },
      { id: 'w2', ax: 700, ay: 780, bx: 940, by: 700, radius: BUILDER_LIMITS.wallRadius },
    ],
  };
}

export function createBlankCustomMap() {
  return {
    id: makeCustomMapId('untitled'),
    name: 'Untitled Arena',
    spawnMode: 'fixed',
    isCustom: true,
    arenaWidth: BUILDER_LIMITS.arenaWidth,
    arenaHeight: BUILDER_LIMITS.arenaHeight,
    parTimeSec: 170,
    updatedAt: Date.now(),
    towers: [],
    obstacles: [],
  };
}

/**
 * Sanitizes and normalizes any custom map object into a canonical playable mapDef.
 */
export function normalizeCustomMap(raw) {
  const spawnMode = VALID_SPAWN_MODES.includes(raw?.spawnMode) ? raw.spawnMode : 'fixed';
  const name = String(raw?.name || 'Custom Arena').trim().slice(0, 28) || 'Custom Arena';
  const id =
    typeof raw?.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 48) : makeCustomMapId(name);

  const seenSlots = new Set();
  const towers = (Array.isArray(raw?.towers) ? raw.towers : [])
    .slice(0, BUILDER_LIMITS.maxTowers)
    .map((t) => {
      const archetype = VALID_ARCHETYPES.includes(t?.archetype) ? t.archetype : 'forge';
      let slot = null;
      if (t?.slot === 0 || t?.slot === 1 || t?.slot === 2) {
        if (!seenSlots.has(t.slot)) {
          slot = t.slot;
          seenSlots.add(slot);
        }
      }
      const startTroops = clamp(
        Math.round(Number(t?.startTroops) || BUILDER_LIMITS.defaultStartTroops),
        BUILDER_LIMITS.minStartTroops,
        BUILDER_LIMITS.maxStartTroops
      );
      return {
        x: Math.round(Number(t?.x) || 0),
        y: Math.round(Number(t?.y) || 0),
        slot,
        spawnPool: Boolean(t?.spawnPool),
        archetype,
        startTroops,
      };
    });

  const obstacles = (Array.isArray(raw?.obstacles) ? raw.obstacles : [])
    .slice(0, BUILDER_LIMITS.maxWalls)
    .map((o, idx) => ({
      id: typeof o?.id === 'string' && o.id.trim() ? o.id.trim() : `w${idx + 1}`,
      ax: Math.round(Number(o?.ax) || 0),
      ay: Math.round(Number(o?.ay) || 0),
      bx: Math.round(Number(o?.bx) || 0),
      by: Math.round(Number(o?.by) || 0),
      radius: BUILDER_LIMITS.wallRadius,
    }));

  return {
    id,
    name,
    chapter: 'custom',
    spawnMode,
    isCustom: true,
    subtitle: `${towers.length} Towers · ${obstacles.length} ${obstacles.length === 1 ? 'Wall' : 'Walls'}`,
    difficultyTag: spawnMode === 'pool' ? 'Tagged' : spawnMode === 'random' ? 'Random' : 'Custom',
    parTimeSec: Math.max(90, Math.min(300, Math.round(Number(raw?.parTimeSec) || 170))),
    arenaWidth: BUILDER_LIMITS.arenaWidth,
    arenaHeight: BUILDER_LIMITS.arenaHeight,
    updatedAt: Number(raw?.updatedAt) || Date.now(),
    towers,
    obstacles,
  };
}

/**
 * Prepares a validated custom map for GameSim execution (strips fixed slots in
 * pool/random modes and removes startTroops on fixed starting bases so GameSim
 * uses canonical startingPlayerTroops unless overridden).
 */
export function buildPlayableCustomMap(raw) {
  const norm = normalizeCustomMap(raw);
  const towers = norm.towers.map((t) => {
    if (norm.spawnMode === 'fixed') {
      const copy = {
        x: t.x,
        y: t.y,
        slot: t.slot,
        archetype: t.slot != null ? 'forge' : t.archetype,
      };
      if (t.slot == null) copy.startTroops = t.startTroops;
      return copy;
    }
    if (norm.spawnMode === 'pool') {
      return {
        x: t.x,
        y: t.y,
        slot: null,
        spawnPool: Boolean(t.spawnPool),
        archetype: t.archetype,
        startTroops: t.startTroops,
      };
    }
    return {
      x: t.x,
      y: t.y,
      slot: null,
      archetype: t.archetype,
      startTroops: t.startTroops,
    };
  });
  return {
    ...norm,
    towers,
  };
}

/**
 * Checks whether a single candidate tower position (x, y) respects bounds,
 * orbit-safe tower spacing, and wall clearance (useful for live placement feedback).
 */
export function checkTowerPlacement(mapDef, x, y, ignoreIndices = new Set()) {
  const { minX, maxX, minY, maxY, minTowerSpacing, minWallClearance } = BUILDER_LIMITS;
  if (x < minX || x > maxX || y < minY || y > maxY) {
    return { ok: false, reason: 'Inside border margin required for orbiting troops' };
  }
  const towers = mapDef?.towers || [];
  for (let i = 0; i < towers.length; i++) {
    if (ignoreIndices.has(i)) continue;
    const d = Math.hypot(towers[i].x - x, towers[i].y - y);
    if (d < minTowerSpacing) {
      return {
        ok: false,
        reason: `Too close to Tower #${i + 1} (${Math.round(d)}u < ${minTowerSpacing}u orbit clearance)`,
        conflictTowerIndex: i,
      };
    }
  }
  const obstacles = mapDef?.obstacles || [];
  for (let w = 0; w < obstacles.length; w++) {
    const o = obstacles[w];
    const clear = pointToSegmentDist(x, y, o.ax, o.ay, o.bx, o.by) - (o.radius || BUILDER_LIMITS.wallRadius);
    if (clear < minWallClearance) {
      return {
        ok: false,
        reason: `Too close to Wall #${w + 1} (${Math.round(clear)}u < ${minWallClearance}u clearance)`,
        conflictWallIndex: w,
      };
    }
  }
  return { ok: true, reason: '' };
}

/**
 * Full structural, orbit-safety, reachability, and spawn-rule validation.
 */
export function validateCustomMap(raw) {
  const map = normalizeCustomMap(raw);
  const errors = [];
  const warnings = [];
  const badTowerIndices = new Set();
  const badTowerPairs = [];
  const badWallIndices = new Set();
  const wallTowerViolations = [];

  const {
    arenaWidth,
    arenaHeight,
    minX,
    maxX,
    minY,
    maxY,
    minTowerSpacing,
    minWallClearance,
    minWallLength,
    wallMargin,
    minTowers,
    maxTowers,
    maxWalls,
  } = BUILDER_LIMITS;

  if (map.towers.length < minTowers) {
    errors.push(`Place at least ${minTowers} towers (currently ${map.towers.length}).`);
  }
  if (map.towers.length > maxTowers) {
    errors.push(`Maximum ${maxTowers} towers allowed.`);
  }
  if (map.obstacles.length > maxWalls) {
    errors.push(`Maximum ${maxWalls} walls allowed.`);
  }

  // Bounds check
  map.towers.forEach((t, i) => {
    if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) {
      badTowerIndices.add(i);
      errors.push(`Tower #${i + 1} is too close to the arena edge.`);
    }
  });

  // Orbit-safe pairwise tower spacing (prevents orbiting garrison troops clashing!)
  for (let i = 0; i < map.towers.length; i++) {
    for (let j = i + 1; j < map.towers.length; j++) {
      const d = Math.hypot(map.towers[i].x - map.towers[j].x, map.towers[i].y - map.towers[j].y);
      if (d < minTowerSpacing) {
        badTowerIndices.add(i);
        badTowerIndices.add(j);
        badTowerPairs.push([i, j]);
        errors.push(
          `Towers #${i + 1} & #${j + 1} are too close (${Math.round(d)}u < ${minTowerSpacing}u — orbiting troops would clash).`
        );
      }
    }
  }

  // Wall length, bounds, and tower-to-wall orbit clearance
  map.obstacles.forEach((o, w) => {
    const len = Math.hypot(o.bx - o.ax, o.by - o.ay);
    if (len < minWallLength) {
      badWallIndices.add(w);
      errors.push(`Wall #${w + 1} is too short (minimum ${minWallLength}u).`);
    }
    if (
      o.ax < wallMargin ||
      o.ax > arenaWidth - wallMargin ||
      o.ay < wallMargin ||
      o.ay > arenaHeight - wallMargin ||
      o.bx < wallMargin ||
      o.bx > arenaWidth - wallMargin ||
      o.by < wallMargin ||
      o.by > arenaHeight - wallMargin
    ) {
      badWallIndices.add(w);
      errors.push(`Wall #${w + 1} extends outside the arena boundary.`);
    }
    map.towers.forEach((t, i) => {
      const clearance = pointToSegmentDist(t.x, t.y, o.ax, o.ay, o.bx, o.by) - o.radius;
      if (clearance < minWallClearance) {
        badTowerIndices.add(i);
        badWallIndices.add(w);
        wallTowerViolations.push({ towerIndex: i, wallIndex: w, clearance });
        errors.push(
          `Tower #${i + 1} is too close to Wall #${w + 1} (${Math.round(clearance)}u < ${minWallClearance}u clearance).`
        );
      }
    });
  });

  // Spawn rules validation
  if (map.spawnMode === 'fixed') {
    const has0 = map.towers.some((t) => t.slot === 0);
    const has1 = map.towers.some((t) => t.slot === 1);
    const has2 = map.towers.some((t) => t.slot === 2);
    const missing = [];
    if (!has0) missing.push('P1');
    if (!has1) missing.push('P2');
    if (!has2) missing.push('P3');
    if (missing.length > 0) {
      errors.push(`Fixed spawn mode requires starting bases for ${missing.join(', ')}.`);
    }
  } else if (map.spawnMode === 'pool') {
    const poolCount = map.towers.filter((t) => t.spawnPool).length;
    if (poolCount < 3) {
      errors.push(`Tagged spawn mode needs at least 3 Tagged Start towers (currently ${poolCount}).`);
    } else if (poolCount === 3) {
      warnings.push('Tip: Tag 4–6 Start towers for stronger start variety.');
    }
  } else if (map.spawnMode === 'random') {
    if (map.towers.length >= minTowers && map.towers.length < 6) {
      warnings.push('Tip: Random spawn arenas play best with 6+ towers.');
    }
  }

  // NavGraph full path reachability check
  if (map.towers.length >= 2 && map.obstacles.length > 0) {
    try {
      const tw = map.towers.map((t, id) => ({ ...t, id }));
      const graph = buildNavGraph(map.obstacles, tw, arenaWidth, arenaHeight);
      let blockedPair = null;
      for (let i = 0; i < tw.length && !blockedPair; i++) {
        for (let j = i + 1; j < tw.length; j++) {
          const ni = graph.towerNodeById.get(i);
          const nj = graph.towerNodeById.get(j);
          if (ni == null || nj == null || !Number.isFinite(graph.dist[ni][nj])) {
            blockedPair = [i, j];
            break;
          }
        }
      }
      if (blockedPair) {
        badTowerIndices.add(blockedPair[0]);
        badTowerIndices.add(blockedPair[1]);
        errors.push(
          `Walls seal off Tower #${blockedPair[0] + 1} from Tower #${blockedPair[1] + 1} — leave an open route.`
        );
      }
    } catch {
      errors.push('Could not verify navigation paths around walls.');
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    badTowerIndices,
    badTowerPairs,
    badWallIndices,
    wallTowerViolations,
    map,
  };
}

/**
 * Compact JSON serialization (v1 schema) for storage, sharing, or repo export.
 */
export function serializeCustomMap(raw) {
  const m = normalizeCustomMap(raw);
  const payload = {
    v: 1,
    id: m.id,
    name: m.name,
    spawnMode: m.spawnMode,
    parTimeSec: m.parTimeSec,
    towers: m.towers.map((t) => {
      const row = { x: t.x, y: t.y, archetype: t.archetype, startTroops: t.startTroops };
      if (t.slot != null) row.slot = t.slot;
      if (t.spawnPool) row.spawnPool = true;
      return row;
    }),
    obstacles: m.obstacles.map((o) => ({
      id: o.id,
      ax: o.ax,
      ay: o.ay,
      bx: o.bx,
      by: o.by,
      radius: o.radius,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function deserializeCustomMap(jsonStr) {
  const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.towers)) {
    throw new Error('Invalid custom arena format');
  }
  return normalizeCustomMap(parsed);
}

/**
 * Local storage persistence for saved custom arenas (isolated from player progress).
 */
export function loadCustomMaps() {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_MAPS_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map((m) => normalizeCustomMap(m));
  } catch {
    return [];
  }
}

export function saveCustomMap(mapDef) {
  const norm = normalizeCustomMap({ ...mapDef, updatedAt: Date.now() });
  const list = loadCustomMaps();
  const idx = list.findIndex((m) => m.id === norm.id);
  if (idx >= 0) list[idx] = norm;
  else list.unshift(norm);
  const trimmed = list.slice(0, 24);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota issues
    }
  }
  return { saved: norm, list: trimmed };
}

export function deleteCustomMap(mapId) {
  const list = loadCustomMaps().filter((m) => m.id !== mapId);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore
    }
  }
  return list;
}
