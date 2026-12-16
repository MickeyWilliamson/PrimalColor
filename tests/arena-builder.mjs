/**
 * Automated Node verification for Arena Builder (src/sim/customMaps.js):
 * - Orbit-safe tower spacing (215u min so orbiting troops never clash)
 * - Tower-to-wall clearance (88u min) and NavGraph enclosure detection
 * - Fixed, Pool, and Random spawn rule validation
 * - Horizontal, Vertical, and 3-Way Radial symmetry mirroring
 * - JSON serialization round-trip and live GameSim execution (3-Way & 1v1 Duel)
 */

import assert from 'node:assert/strict';
import {
  BUILDER_LIMITS,
  buildPlayableCustomMap,
  checkTowerPlacement,
  createBlankCustomMap,
  createStarterCustomMap,
  deserializeCustomMap,
  getSymmetricPoints,
  getSymmetricWalls,
  serializeCustomMap,
  validateCustomMap,
} from '../src/sim/customMaps.js';
import { GameSim } from '../src/sim/gameSim.js';

// 1. Starter map passes validation cleanly
const starter = createStarterCustomMap();
const starterVal = validateCustomMap(starter);
assert.equal(starterVal.ok, true, `Starter map must be valid: ${starterVal.errors.join('; ')}`);

// 2. Blank map fails cleanly with clear error
const blankVal = validateCustomMap(createBlankCustomMap());
assert.equal(blankVal.ok, false, 'Blank map should fail validation');
assert.ok(blankVal.errors.length >= 1);

// 3. Orbit-safe tower spacing limit (215u)
const closeMap = createStarterCustomMap();
closeMap.towers.push({ x: 220 + 210, y: 480, slot: null, archetype: 'forge', startTroops: 10 });
const closeVal = validateCustomMap(closeMap);
assert.equal(closeVal.ok, false, 'Towers 210u apart (< 215u) must fail validation');
assert.ok(closeVal.badTowerPairs.length >= 1, 'badTowerPairs should flag clashing towers');

const exactCheckFail = checkTowerPlacement(
  { towers: [{ x: 400, y: 480 }], obstacles: [] },
  400 + BUILDER_LIMITS.minTowerSpacing - 1,
  480
);
assert.equal(exactCheckFail.ok, false, '214u placement must be rejected');

const exactCheckPass = checkTowerPlacement(
  { towers: [{ x: 400, y: 480 }], obstacles: [] },
  400 + BUILDER_LIMITS.minTowerSpacing,
  480
);
assert.equal(exactCheckPass.ok, true, '215u placement must be allowed');

// 4. Tower-to-wall clearance limit (88u)
const wallCloseMap = createStarterCustomMap();
wallCloseMap.obstacles.push({ id: 'w_close', ax: 160, ay: 420, bx: 300, by: 420, radius: 12 });
const wallCloseVal = validateCustomMap(wallCloseMap);
assert.equal(wallCloseVal.ok, false, 'Wall within 88u of tower must fail validation');
assert.ok(wallCloseVal.wallTowerViolations.length >= 1);

// 5. Spawn mode rules (Fixed, Pool, Random)
const missingFixed = createStarterCustomMap();
missingFixed.towers[2].slot = null;
assert.equal(validateCustomMap(missingFixed).ok, false, 'Fixed mode missing P3 must fail');

const poolMap = createStarterCustomMap();
poolMap.spawnMode = 'pool';
poolMap.towers.forEach((t, i) => {
  t.spawnPool = i < 4;
});
assert.equal(validateCustomMap(poolMap).ok, true, 'Pool mode with 4 pool towers should pass');

poolMap.towers.forEach((t, i) => {
  t.spawnPool = i < 2;
});
assert.equal(validateCustomMap(poolMap).ok, false, 'Pool mode with < 3 pool towers must fail');

const randMap = createStarterCustomMap();
randMap.spawnMode = 'random';
assert.equal(validateCustomMap(randMap).ok, true, 'Random mode with 7 towers should pass');

// 6. Symmetry point & wall generation
const hPts = getSymmetricPoints(300, 260, 'horizontal', true);
assert.equal(hPts.length, 2);
assert.equal(hPts[0].x + hPts[1].x, BUILDER_LIMITS.arenaWidth);
assert.equal(hPts[0].y, hPts[1].y);

const vPts = getSymmetricPoints(300, 260, 'vertical', true);
assert.equal(vPts.length, 2);
assert.equal(vPts[0].y + vPts[1].y, BUILDER_LIMITS.arenaHeight);

const r3Pts = getSymmetricPoints(800, 200, 'radial3', false);
assert.equal(r3Pts.length, 3, 'Radial 3-way symmetry should produce 3 equilateral points');
const d01 = Math.hypot(r3Pts[0].x - r3Pts[1].x, r3Pts[0].y - r3Pts[1].y);
const d12 = Math.hypot(r3Pts[1].x - r3Pts[2].x, r3Pts[1].y - r3Pts[2].y);
assert.ok(Math.abs(d01 - d12) < 3, 'Radial 3-way points should be equidistant');

const hWalls = getSymmetricWalls(500, 200, 620, 320, 'horizontal', true);
assert.equal(hWalls.length, 2, 'Horizontal wall symmetry should create 2 mirrored walls');

// 7. JSON serialization round-trip
const json = serializeCustomMap(starter);
const restored = deserializeCustomMap(json);
assert.equal(restored.name, starter.name);
assert.equal(restored.towers.length, starter.towers.length);
assert.equal(restored.obstacles.length, starter.obstacles.length);
assert.equal(validateCustomMap(restored).ok, true);

// 8. Live headless GameSim execution across Fixed, Pool, and Random in 3-Way and 1v1 Duel
for (const spawnMode of ['fixed', 'pool', 'random']) {
  const m = createStarterCustomMap();
  m.spawnMode = spawnMode;
  if (spawnMode === 'pool') {
    m.towers.forEach((t, i) => {
      t.spawnPool = i < 4;
    });
  }
  const playable = buildPlayableCustomMap(m);
  for (const mode of ['3way', '1v1']) {
    const sim = new GameSim({
      mapId: playable.id,
      mapDef: playable,
      mode,
      seed: 'BUILD7',
      difficulty: 'normal',
      playerFaction: 'red',
    });
    const owned = sim.towers.filter((t) => t.owner !== 'neutral');
    assert.equal(
      owned.length,
      mode === '1v1' ? 2 : 3,
      `Custom ${spawnMode} (${mode}) must spawn ${mode === '1v1' ? 2 : 3} starting bases`
    );
    for (let step = 0; step < 60; step++) {
      sim.step(1 / 60);
    }
    assert.ok(sim.elapsed > 0.9, `GameSim should advance cleanly on custom ${spawnMode} (${mode})`);
  }
}

console.log('arena-builder.mjs: ALL CHECKS PASSED');
