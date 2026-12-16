/**
 * Automated Node verification for the Chapter II Mortar (⬠) Landmark:
 * - Fires arcing shells over barrier walls and chips enemy garrisons
 * - Never solo-captures (always leaves at least 1 enemy defender)
 * - Syncs active shells deterministically in Host -> Guest snapshots (snap.mt)
 * - Present on all 6 Chapter II arenas + Ch II/III random generators; absent on Ch I
 * - Validated and playable inside the Arena Builder
 */

import assert from 'node:assert/strict';
import { TOWER_ARCHETYPES } from '../src/config.js';
import { CHAPTERS, generateRandomMap, getMapsByChapter } from '../src/sim/maps.js';
import { GameSim } from '../src/sim/gameSim.js';
import { buildPlayableCustomMap, createStarterCustomMap, validateCustomMap } from '../src/sim/customMaps.js';

// 1. Archetype & Chapter inventory checks
assert.ok(TOWER_ARCHETYPES.mortar, 'TOWER_ARCHETYPES.mortar must exist');
assert.equal(TOWER_ARCHETYPES.mortar.shape, 'pentagon');
assert.equal(TOWER_ARCHETYPES.mortar.tiers.length, 3);

for (const ch of CHAPTERS) {
  assert.ok(ch.briefing?.headline && ch.briefing?.bullets?.length >= 2, `Missing briefing on ${ch.id}`);
}

const ch1Maps = getMapsByChapter('chapter_1');
for (const m of ch1Maps) {
  assert.equal(
    m.towers.some((t) => t.archetype === 'mortar'),
    false,
    `Chapter I map ${m.id} must remain classic without Mortar`
  );
}

const ch2Maps = getMapsByChapter('chapter_2');
for (const m of ch2Maps) {
  assert.equal(
    m.towers.some((t) => t.archetype === 'mortar'),
    true,
    `Chapter II map ${m.id} should feature a Mortar landmark`
  );
}

for (const chId of ['chapter_2', 'chapter_3']) {
  const rnd = generateRandomMap('MORT7', '3way', chId);
  assert.equal(
    rnd.towers.some((t) => t.archetype === 'mortar'),
    true,
    `Random generator for ${chId} should include a Mortar landmark`
  );
}

// 2. Over-the-wall shelling + never-solo-capture invariant
const mortarDuelMap = {
  id: 'test_mortar_wall',
  name: 'Mortar Test',
  spawnMode: 'fixed',
  isCustom: true,
  arenaWidth: 1600,
  arenaHeight: 960,
  towers: [
    { x: 400, y: 480, slot: 0, archetype: 'mortar' },
    { x: 820, y: 480, slot: 1, archetype: 'forge' },
    { x: 1300, y: 480, slot: null, archetype: 'forge', startTroops: 10 },
  ],
  obstacles: [{ id: 'wall_mid', ax: 610, ay: 180, bx: 610, by: 780, radius: 14 }],
};

const sim = new GameSim({
  mapId: mortarDuelMap.id,
  mapDef: mortarDuelMap,
  mode: '1v1',
  seed: 'MORTAR1',
  difficulty: 'normal',
  playerFaction: 'red',
  disableAi: true,
});

// Force enemy tower down to 2 defenders to verify never-solo-capture
const enemyTower = sim.towers[1];
const enemyDefenders = sim.troops.filter((t) => t.alive && t.state === 'orbiting' && t.towerId === enemyTower.id);
for (let i = 2; i < enemyDefenders.length; i++) enemyDefenders[i].alive = false;
sim._recountGarrisons();
assert.equal(enemyTower.garrison, 2);

let launched = false;
let hitEv = null;
let syncedSnapWithShell = null;

for (let frame = 0; frame < 300; frame++) {
  sim.step(1 / 60);
  const evs = sim.drainEvents();
  for (const ev of evs) {
    if (ev.type === 'mortar_launch') launched = true;
    if (ev.type === 'mortar_hit') hitEv = ev;
  }
  if (sim.mortars.length > 0 && !syncedSnapWithShell) {
    syncedSnapWithShell = sim.exportSnapshot();
  }
}

assert.equal(launched, true, 'Mortar must launch a shell over the wall');
assert.ok(hitEv, 'Mortar shell must land on the enemy tower');
assert.equal(enemyTower.owner, 'yellow', 'Mortar must NEVER solo-capture an enemy tower');
assert.ok(enemyTower.garrison >= 1, 'Enemy tower must retain at least 1 defender after mortar hit');

// 3. Multiplayer Host -> Guest snapshot sync for active Mortar shells
assert.ok(syncedSnapWithShell && Array.isArray(syncedSnapWithShell.mt) && syncedSnapWithShell.mt.length === 1);
const guestSim = new GameSim({
  mapId: mortarDuelMap.id,
  mapDef: mortarDuelMap,
  mode: '1v1',
  seed: 'MORTAR1',
  difficulty: 'normal',
  playerFaction: 'yellow',
  isMultiplayer: true,
});
guestSim.applySnapshot(syncedSnapWithShell);
assert.equal(guestSim.mortars.length, 1, 'Guest must decode active Mortar shells from snapshot');
guestSim.stepGuestVisuals(0.1);
assert.ok(guestSim.mortars[0].elapsed > 0, 'Guest visuals must advance Mortar shell flight');

// 4. Arena Builder supports Mortar towers cleanly
const custom = createStarterCustomMap();
custom.towers[5].archetype = 'mortar';
const val = validateCustomMap(custom);
assert.equal(val.ok, true, `Custom map with Mortar should validate: ${val.errors.join('; ')}`);
const playable = buildPlayableCustomMap(custom);
assert.equal(playable.towers[5].archetype, 'mortar');

console.log('mortar-landmark.mjs: ALL CHECKS PASSED');
