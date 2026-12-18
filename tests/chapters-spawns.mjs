/**
 * Automated Node verification for Wave 1B–1D:
 * - 3 Chapters × 6 handcrafted arenas (18 total) + 3 Chapter Random generators
 * - Pairwise tower spacing, obstacle clearance, and 100% NavGraph reachability
 * - Deterministic fixed / pool / random spawn resolution for 3-Way and 1v1 Duel
 * - Host/Guest GameSim agreement & isolated Developer Unlock override
 */

import assert from 'node:assert/strict';
import {
  CHAPTERS,
  MAPS,
  generateRandomMap,
  getDailyChallengeConfig,
  getMapsByChapter,
  isRandomMapId,
  resolveMapSpawns,
} from '../src/sim/maps.js';
import { buildNavGraph } from '../src/sim/steering.js';
import { GameSim } from '../src/sim/gameSim.js';
import {
  DEV_OVERRIDE_STORAGE_KEY,
  PROGRESS_STORAGE_KEY,
  getChapterUnlockState,
  isChapterUnlocked,
  isArenaUnlocked,
  loadDevUnlockChapters,
  loadProgress,
  recordMatchResult,
  saveDevUnlockChapters,
} from '../src/sim/progress.js';

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// 1. Chapter inventory & backwards-compatible Chapter I IDs
assert.equal(CHAPTERS.length, 3, 'Expected 3 chapters');
assert.equal(MAPS.length, 18, 'Expected 18 handcrafted arenas');
assert.deepEqual(
  getMapsByChapter('chapter_1').map((m) => m.id),
  [
    'classic_triad',
    'prism_nexus',
    'memphis_labyrinth',
    'citadel_crossfire',
    'solar_orbital',
    'primal_chaos',
  ],
  'Chapter I must preserve existing 6 arena IDs'
);
for (const c of CHAPTERS) {
  assert.equal(getMapsByChapter(c.id).length, 6, `Expected 6 arenas in ${c.id}`);
}

// 2. Geometry, wall clearance, NavGraph reachability, and spawn determinism
for (const m of MAPS) {
  for (let i = 0; i < m.towers.length; i++) {
    for (let j = i + 1; j < m.towers.length; j++) {
      const d = Math.hypot(m.towers[i].x - m.towers[j].x, m.towers[i].y - m.towers[j].y);
      assert.ok(d >= 215, `${m.id} towers ${i},${j} too close: ${d.toFixed(1)}`);
    }
    for (const o of m.obstacles) {
      const wd = segDist(m.towers[i].x, m.towers[i].y, o.ax, o.ay, o.bx, o.by) - o.radius;
      assert.ok(wd >= 88, `${m.id} tower ${i} too close to wall ${o.id}: ${wd.toFixed(1)}`);
    }
  }
  const tw = m.towers.map((t, id) => ({ ...t, id }));
  const graph = buildNavGraph(m.obstacles, tw, m.arenaWidth, m.arenaHeight);
  for (let i = 0; i < tw.length; i++) {
    for (let j = i + 1; j < tw.length; j++) {
      const ni = graph.towerNodeById.get(i);
      const nj = graph.towerNodeById.get(j);
      assert.ok(Number.isFinite(graph.dist[ni][nj]), `${m.id} unreachable pair ${i},${j}`);
    }
  }
  for (const mode of ['3way', '1v1']) {
    const r1 = resolveMapSpawns(m, { mode, seed: 'DET99' });
    const r2 = resolveMapSpawns(m, { mode, seed: 'DET99' });
    assert.deepEqual(
      r1.towers.map((t) => t.slot),
      r2.towers.map((t) => t.slot),
      `${m.id} (${mode}) spawn resolution must be deterministic`
    );
    const slots = r1.towers
      .filter((t) => t.slot !== null && t.slot !== undefined)
      .map((t) => t.slot)
      .sort();
    assert.deepEqual(slots, mode === '1v1' ? [0, 1] : [0, 1, 2], `${m.id} (${mode}) invalid slots`);
  }
}

// 3. Chapter-tuned Random generators across 15 seeds per chapter & mode
for (const c of CHAPTERS) {
  assert.equal(isRandomMapId(c.randomMapId), true);
  for (const mode of ['3way', '1v1']) {
    for (let s = 0; s < 15; s++) {
      const seed = `S${c.index}_${s}`;
      const g1 = generateRandomMap(seed, mode, c.id);
      const g2 = generateRandomMap(seed, mode, c.id);
      assert.deepEqual(g1.towers, g2.towers, `${c.id} random map must be deterministic`);
      const slots = g1.towers
        .filter((t) => t.slot !== null && t.slot !== undefined)
        .map((t) => t.slot)
        .sort();
      assert.deepEqual(slots, mode === '1v1' ? [0, 1] : [0, 1, 2]);
    }
  }
}

// 4. Multiplayer Host/Guest GameSim agreement + Daily determinism
for (const id of ['classic_triad', 'split_ridge', 'open_field', 'random_chapter_2', 'random_chapter_3']) {
  const host = new GameSim({ mapId: id, mode: '3way', seed: 'MP777', slotFactions: ['red', 'yellow', 'blue'] });
  const guest = new GameSim({ mapId: id, mode: '3way', seed: 'MP777', slotFactions: ['red', 'yellow', 'blue'] });
  assert.deepEqual(
    host.towers.map((t) => [t.x, t.y, t.owner, t.archetype]),
    guest.towers.map((t) => [t.x, t.y, t.owner, t.archetype]),
    `Host/Guest mismatch on ${id}`
  );
}
const d1 = getDailyChallengeConfig('2026-12-16');
const d2 = getDailyChallengeConfig('2026-12-16');
assert.deepEqual(d1, d2, 'Daily Challenge must be deterministic');

// 5. Chapter progression & isolated Developer Unlock override
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

store.set(
  PROGRESS_STORAGE_KEY,
  JSON.stringify({
    version: 2,
    maps: {
      classic_triad: { bestStars: 3, bestTimeSec: 90, wins: 1 },
      prism_nexus: { bestStars: 2, bestTimeSec: 110, wins: 1 },
      memphis_labyrinth: { bestStars: 1, bestTimeSec: 130, wins: 1 },
    },
    totals: { matches: 3, wins: 3 },
  })
);
const p0 = loadProgress();
assert.equal(isChapterUnlocked(p0, 'chapter_1'), true);
assert.equal(isChapterUnlocked(p0, 'chapter_2'), false);
assert.equal(getChapterUnlockState(p0).chapter_2.prevCleared, 3);

const rawBefore = store.get(PROGRESS_STORAGE_KEY);
saveDevUnlockChapters(true);
assert.equal(loadDevUnlockChapters(), true);
assert.equal(isChapterUnlocked(p0, 'chapter_2', { devOverride: true }), true);
assert.equal(isChapterUnlocked(p0, 'chapter_3', { devOverride: true }), true);
assert.equal(store.get(PROGRESS_STORAGE_KEY), rawBefore, 'Dev override must not mutate earned save');

saveDevUnlockChapters(false);
assert.equal(store.has(DEV_OVERRIDE_STORAGE_KEY), false);
assert.equal(isChapterUnlocked(p0, 'chapter_2', { devOverride: false }), false);

recordMatchResult({ mapId: 'citadel_crossfire', victory: true, stars: 2, elapsedSec: 120 });
const p1 = loadProgress();
assert.equal(isChapterUnlocked(p1, 'chapter_2'), false);
assert.equal(isArenaUnlocked(p1,'solar_orbital'),true);
assert.equal(isArenaUnlocked(p1,'primal_chaos'),false);
recordMatchResult({mapId:'solar_orbital',victory:true});
recordMatchResult({mapId:'primal_chaos',victory:true});
assert.equal(isChapterUnlocked(loadProgress(),'chapter_2'),true);
assert.equal(isArenaUnlocked(loadProgress(),'split_ridge'),true);
assert.equal(isArenaUnlocked(loadProgress(),'amber_crossroads'),false);

// Old four-clear milestones carry forward even before the first new win.
store.set(PROGRESS_STORAGE_KEY,JSON.stringify({version:2,maps:p1.maps}));
assert.equal(isChapterUnlocked(loadProgress(),'chapter_2'),true);
store.clear();
// Both short-lived one-arena saves and legacy saves receive the starter trio.
for (const openThrough of [undefined, MAPS[0].id, MAPS[1].id, MAPS[5].id]) {
  store.set(PROGRESS_STORAGE_KEY,JSON.stringify({version:2,openThrough,maps:{}}));
  assert.equal(loadProgress().openThrough,openThrough===MAPS[5].id ? MAPS[5].id : MAPS[2].id);
}
store.clear();
for (const m of MAPS.slice(0,3)) assert.equal(isArenaUnlocked(loadProgress(),m.id),true);
assert.equal(isArenaUnlocked(loadProgress(),MAPS[3].id),false);
assert.equal(isArenaUnlocked(loadProgress(),'random'),true);
assert.equal(isArenaUnlocked(loadProgress(),'random_chapter_2'),false);
recordMatchResult({mapId:'prism_nexus',victory:true});
recordMatchResult({mapId:'classic_triad',victory:false});
recordMatchResult({mapId:MAPS[4].id,victory:true});
assert.equal(isArenaUnlocked(loadProgress(),MAPS[3].id),false);
for (const [i,m] of MAPS.entries()) {
  assert.equal(isArenaUnlocked(loadProgress(),m.id),true);
  if(i>=2 && MAPS[i+1]) assert.equal(isArenaUnlocked(loadProgress(),MAPS[i+1].id),false);
  recordMatchResult({mapId:m.id,victory:true,difficulty:'easy'});
  recordMatchResult({mapId:m.id,victory:true,difficulty:'hard'});
}
assert.equal(isChapterUnlocked(loadProgress(),'chapter_3'),true);
assert.equal(isChapterUnlocked(p1, 'chapter_3'), false);

console.log('chapters-spawns.mjs: ALL CHECKS PASSED');
