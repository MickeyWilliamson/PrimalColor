/**
 * Primal Color 2.3 — 6 Handcrafted Dual-Orientation Arenas (1600 × 960)
 *
 * Designed for pure rigid 90° camera rotation (zero tower relocation or distance distortion):
 *   - Desktop & Landscape Mobile (0°): Slot 0 (Player) on Left-Center advancing right;
 *     Rivals widely split across Top-Right & Bottom-Right.
 *   - Portrait Mobile (-90° rigid rotation): Slot 0 (Player) at Bottom-Center thumb zone
 *     advancing upward; Rivals widely split across Top-Left & Top-Right.
 *
 * Every map guarantees wide 3-faction base separation (>= 670 units), generous pairwise
 * tower spacing (>= 230 units), and snag-free obstacle navigation.
 */

import { SIM_CONFIG } from '../config.js';
import { buildNavGraph } from './steering.js';

const W = SIM_CONFIG.arenaWidth; // 1600
const H = SIM_CONFIG.arenaHeight; // 960

/**
 * Deterministic string-seeded PRNG (FNV-1a hash + Mulberry32).
 * Guarantees identical Daily Challenges and shared Challenge Link arenas across devices.
 */
export function createSeededRng(seedInput = '') {
  const str = String(seedInput || 'primal-color');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let a = h || 0x9e3779b9;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRandomSeedCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getTodayDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const CHAPTERS = [
  {
    id: 'chapter_1',
    index: 0,
    numeral: 'I',
    name: 'Initiate',
    spawnMode: 'fixed',
    unlockRequiredWins: 0,
    prevChapterId: null,
    randomMapId: 'random',
    randomName: 'Random · Initiate',
    subtitle: 'Fixed starts · Balanced arenas',
    briefing: {
      badge: 'CHAPTER I · INITIATE',
      headline: 'Master the Core Shapes',
      bullets: [
        'Fixed starting bases — everyone launches from predictable corners.',
        'Classic Forge (●), Prism (▲), and Bastion (■) arenas with clean lanes.',
        'Beat 4 of 6 arenas to unlock Chapter II · Tactician.',
      ],
    },
  },
  {
    id: 'chapter_2',
    index: 1,
    numeral: 'II',
    name: 'Tactician',
    spawnMode: 'pool',
    unlockRequiredWins: 4,
    prevChapterId: 'chapter_1',
    randomMapId: 'random_chapter_2',
    randomName: 'Random · Tactician',
    subtitle: 'Tagged starts · Mortar landmark & walls',
    briefing: {
      badge: 'CHAPTER II · TACTICIAN',
      headline: 'Tagged Starts & Mortar Siege',
      bullets: [
        'Tagged Starts: dashed gold rings mark possible starting bases — seats shuffle cleanly each match.',
        'New Landmark · Mortar (⬠): slower troop growth, but lobs shells over barrier walls at the strongest enemy towers in range and rotates targets.',
        'Beat 4 of 6 arenas to unlock Chapter III · Crucible.',
      ],
    },
  },
  {
    id: 'chapter_3',
    index: 2,
    numeral: 'III',
    name: 'Crucible',
    spawnMode: 'random',
    unlockRequiredWins: 4,
    prevChapterId: 'chapter_2',
    randomMapId: 'random_chapter_3',
    randomName: 'Random · Crucible',
    subtitle: 'Random starts · Open & maze extremes',
    briefing: {
      badge: 'CHAPTER III · CRUCIBLE',
      headline: 'Random Starts & Extreme Maps',
      bullets: [
        'Random Starts: any well-spaced towers on the map can become your starting base — read the board fast!',
        'Retains the Mortar (⬠) landmark across open blitzes and dense wall mazes.',
        'Test your tactical mastery across all 6 Crucible arenas and Random · Crucible.',
      ],
    },
  },
];

export function isRandomMapId(mapId) {
  return (
    mapId === 'random' ||
    mapId === 'random_chapter_2' ||
    mapId === 'random_chapter_3'
  );
}

export function getChapterIdForRandomMap(mapId) {
  if (mapId === 'random_chapter_2') return 'chapter_2';
  if (mapId === 'random_chapter_3') return 'chapter_3';
  return 'chapter_1';
}

export function getChapterById(chapterId) {
  return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
}

export function getMapsByChapter(chapterId) {
  return MAPS.filter((m) => (m.chapter || 'chapter_1') === chapterId);
}

export function getChapterForMapId(mapId) {
  if (isRandomMapId(mapId)) return getChapterIdForRandomMap(mapId);
  const found = MAPS.find((m) => m.id === mapId);
  return found?.chapter || 'chapter_1';
}

export function getDailyChallengeConfig(dateKey = getTodayDateKey()) {
  const rng = createSeededRng(`primal-daily-v3-${dateKey}`);
  const [yy, mm, dd] = dateKey.split('-').map(Number);
  const utcDay = Date.UTC(yy || 2026, (mm || 1) - 1, dd || 1);
  const epoch = Date.UTC(2026, 11, 1); // Dec 1, 2026
  const dayNumber = Math.max(1, Math.floor((utcDay - epoch) / 86400000) + 1);
  const weekday = new Date(utcDay).getUTCDay(); // 0=Sun, 6=Sat

  // 2 days a week are 1v1 Duel challenges, 5 days are 3-Way FFA
  const mode = weekday === 2 || weekday === 5 ? '1v1' : '3way';
  const difficulty = weekday === 0 || weekday === 6 ? 'hard' : 'normal';

  // Mix all 3 Chapters' handcrafted arenas + chapter-tuned Random generators
  const pool = [
    ...MAPS.map((m) => m.id),
    'random',
    'random_chapter_2',
    'random_chapter_3',
  ];
  const mapId = pool[Math.floor(rng() * pool.length)];
  const seed = `D${dateKey.replace(/-/g, '')}`;
  const labelMap = isRandomMapId(mapId)
    ? `Daily ${getChapterById(getChapterIdForRandomMap(mapId)).name} Arena`
    : getMapById(mapId).name;

  return {
    dateKey,
    dayNumber,
    mode,
    difficulty,
    mapId,
    seed,
    title: `Daily #${dayNumber}`,
    mapLabel: labelMap,
  };
}

/**
 * Builds a capsule obstacle from (ax, ay) to (bx, by) with radius `radius`
 * and precomputed endcap waypoints safely outside obstacle + troop clearance.
 */
function makeCapsule(id, ax, ay, bx, by, radius = 15) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const wpOffset = radius + SIM_CONFIG.troopRadius + 28;
  return {
    id,
    ax: Math.round(ax),
    ay: Math.round(ay),
    bx: Math.round(bx),
    by: Math.round(by),
    radius,
    waypoints: [
      { x: Math.round(ax - ux * wpOffset), y: Math.round(ay - uy * wpOffset) },
      { x: Math.round(bx + ux * wpOffset), y: Math.round(by + uy * wpOffset) },
    ],
  };
}

export const MAPS = [
  {
    id: 'classic_triad',
    chapter: 'chapter_1',
    spawnMode: 'fixed',
    name: 'Classic Triad',
    subtitle: '9 Towers · Open Starter',
    difficultyTag: 'Starter',
    parTimeSec: 140,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 3 widely spaced primary starts (Rivals 700u apart, Player 1030u from both)
      { x: 210, y: 480, slot: 0, archetype: 'forge' },
      { x: 1180, y: 130, slot: 1, archetype: 'forge' },
      { x: 1180, y: 830, slot: 2, archetype: 'forge' },

      // 2 player-side natural expansion Forges
      { x: 470, y: 215, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 470, y: 745, slot: null, archetype: 'forge', startTroops: 10 },

      // 2 outer mid-flank Prisms
      { x: 840, y: 155, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 840, y: 805, slot: null, archetype: 'prism', startTroops: 10 },

      // 1 central fortified Bastion
      { x: 760, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },

      // 1 far-apex contested Forge between both rivals
      { x: 1410, y: 480, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [],
  },

  {
    id: 'prism_nexus',
    chapter: 'chapter_1',
    spawnMode: 'fixed',
    name: 'Prism Nexus',
    subtitle: '11 Towers · Laser Core',
    difficultyTag: 'Dynamic',
    parTimeSec: 160,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 3 widely spaced primary starts (Rivals 680u apart)
      { x: 185, y: 480, slot: 0, archetype: 'forge' },
      { x: 1320, y: 140, slot: 1, archetype: 'forge' },
      { x: 1320, y: 820, slot: 2, archetype: 'forge' },

      // Spacious equilateral Triple-Prism laser core (325u sides)
      { x: 625, y: 480, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 920, y: 315, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 920, y: 645, slot: null, archetype: 'prism', startTroops: 11 },

      // 2 outer flank Bastion anchors
      { x: 740, y: 125, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 740, y: 835, slot: null, archetype: 'bastion', startTroops: 14 },

      // 2 player flank Forges + 1 far-apex Forge
      { x: 405, y: 215, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 405, y: 745, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1425, y: 480, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [],
  },

  {
    id: 'memphis_labyrinth',
    chapter: 'chapter_1',
    spawnMode: 'fixed',
    name: 'Chromatic Maze',
    subtitle: '11 Towers · 4 Barriers',
    difficultyTag: 'Tactical',
    parTimeSec: 175,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 3 widely spaced primary starts (Rivals 690u apart)
      { x: 195, y: 480, slot: 0, archetype: 'forge' },
      { x: 1295, y: 135, slot: 1, archetype: 'forge' },
      { x: 1295, y: 825, slot: 2, archetype: 'forge' },

      // Central Forge + Far-Apex Prism
      { x: 800, y: 480, slot: null, archetype: 'forge', startTroops: 12 },
      { x: 1415, y: 480, slot: null, archetype: 'prism', startTroops: 11 },

      // 2 protected inner-flank Prisms
      { x: 645, y: 225, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 645, y: 735, slot: null, archetype: 'prism', startTroops: 11 },

      // 2 forward Bastions
      { x: 985, y: 155, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 985, y: 805, slot: null, archetype: 'bastion', startTroops: 13 },

      // 2 player-wing Forges
      { x: 375, y: 195, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 375, y: 765, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('lab_ul', 475, 365, 545, 295, 15),
      makeCapsule('lab_ll', 475, 595, 545, 665, 15),
      makeCapsule('lab_ur', 1055, 345, 1135, 275, 15),
      makeCapsule('lab_lr', 1055, 615, 1135, 685, 15),
    ],
  },

  {
    id: 'citadel_crossfire',
    chapter: 'chapter_1',
    spawnMode: 'fixed',
    name: 'Citadel Crossfire',
    subtitle: '10 Towers · Fortified Core',
    difficultyTag: 'Siege',
    parTimeSec: 165,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 3 widely spaced primary starts (Rivals 690u apart)
      { x: 185, y: 480, slot: 0, archetype: 'forge' },
      { x: 1320, y: 135, slot: 1, archetype: 'forge' },
      { x: 1320, y: 825, slot: 2, archetype: 'forge' },

      // Barrier-framed Central Siege Prism
      { x: 800, y: 480, slot: null, archetype: 'prism', startTroops: 12 },

      // 2 outer wing Bastions
      { x: 800, y: 130, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 800, y: 830, slot: null, archetype: 'bastion', startTroops: 13 },

      // 2 player-side support Forges
      { x: 435, y: 245, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 435, y: 715, slot: null, archetype: 'forge', startTroops: 10 },

      // 2 rival-side flank Prisms
      { x: 1145, y: 315, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 1145, y: 645, slot: null, archetype: 'prism', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('cit_l', 610, 415, 610, 545, 16),
      makeCapsule('cit_r', 990, 415, 990, 545, 16),
      makeCapsule('cit_t', 735, 300, 865, 300, 16),
      makeCapsule('cit_b', 735, 660, 865, 660, 16),
    ],
  },

  {
    id: 'solar_orbital',
    chapter: 'chapter_1',
    spawnMode: 'fixed',
    name: 'Solar Orbital',
    subtitle: '12 Towers · Supply Ring',
    difficultyTag: 'Macro',
    parTimeSec: 185,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 3 balanced primary starts on the outer orbital ring (Rivals 670u apart)
      { x: 185, y: 480, slot: 0, archetype: 'forge' },
      { x: 1195, y: 145, slot: 1, archetype: 'forge' },
      { x: 1195, y: 815, slot: 2, archetype: 'forge' },

      // 5 evenly spaced outer ring neutral nodes
      { x: 475, y: 185, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 475, y: 775, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 835, y: 125, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 835, y: 835, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 1425, y: 480, slot: null, archetype: 'forge', startTroops: 11 },

      // 3 inner orbital satellite towers
      { x: 545, y: 480, slot: null, archetype: 'forge', startTroops: 11 },
      { x: 985, y: 315, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 985, y: 645, slot: null, archetype: 'prism', startTroops: 11 },

      // Central orbital core Bastion
      { x: 800, y: 480, slot: null, archetype: 'bastion', startTroops: 15 },
    ],
    obstacles: [
      makeCapsule('orb_l', 365, 420, 365, 540, 15),
      makeCapsule('orb_ur', 1075, 225, 1145, 290, 15),
      makeCapsule('orb_lr', 1075, 735, 1145, 670, 15),
    ],
  },

  {
    id: 'primal_chaos',
    chapter: 'chapter_1',
    spawnMode: 'fixed',
    name: 'Primal Chaos',
    subtitle: '13 Towers · All-Out Clash',
    difficultyTag: 'Epic',
    parTimeSec: 205,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 3 widely spaced primary starts (Rivals 690u apart)
      { x: 175, y: 480, slot: 0, archetype: 'forge' },
      { x: 1345, y: 135, slot: 1, archetype: 'forge' },
      { x: 1345, y: 825, slot: 2, archetype: 'forge' },

      // Center Bastion & Far Apex Prism
      { x: 800, y: 480, slot: null, archetype: 'bastion', startTroops: 15 },
      { x: 1440, y: 480, slot: null, archetype: 'prism', startTroops: 11 },

      // 2 rear-flank Bastions (high-value corner anchors)
      { x: 245, y: 160, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 245, y: 800, slot: null, archetype: 'bastion', startTroops: 13 },

      // 2 early-mid Forges
      { x: 500, y: 315, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 500, y: 645, slot: null, archetype: 'forge', startTroops: 10 },

      // 2 outer-mid Prisms
      { x: 800, y: 140, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 800, y: 820, slot: null, archetype: 'prism', startTroops: 11 },

      // 2 late-mid Forges
      { x: 1100, y: 315, slot: null, archetype: 'forge', startTroops: 11 },
      { x: 1100, y: 645, slot: null, archetype: 'forge', startTroops: 11 },
    ],
    obstacles: [
      makeCapsule('ch_ul', 630, 225, 695, 295, 15),
      makeCapsule('ch_ll', 630, 735, 695, 665, 15),
      makeCapsule('ch_ur', 970, 225, 905, 295, 15),
      makeCapsule('ch_lr', 970, 735, 905, 665, 15),
    ],
  },

  /* =========================================================================
     CHAPTER II · TACTICIAN — Shuffled Spawn Pools, Asymmetric Angles & Walls
     ========================================================================= */
  {
    id: 'split_ridge',
    chapter: 'chapter_2',
    spawnMode: 'pool',
    name: 'Split Ridge',
    subtitle: '10 Towers · Tagged Starts',
    difficultyTag: 'Tagged',
    parTimeSec: 170,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 4 tagged spawn candidates across asymmetric corners/flanks
      { x: 215, y: 205, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 235, y: 785, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1380, y: 185, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1360, y: 775, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },

      // Asymmetric eastern Forge/Mortar cluster vs. western Bastion high ground
      { x: 520, y: 465, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 770, y: 170, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 840, y: 780, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1045, y: 410, slot: null, archetype: 'mortar', startTroops: 13 },
      { x: 1110, y: 660, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 510, y: 155, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('sr_1', 640, 315, 760, 420, 15),
      makeCapsule('sr_2', 835, 540, 945, 645, 15),
    ],
  },

  {
    id: 'amber_crossroads',
    chapter: 'chapter_2',
    spawnMode: 'pool',
    name: 'Crossroads',
    subtitle: '11 Towers · 4 Staggered Walls',
    difficultyTag: 'Tagged',
    parTimeSec: 180,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 5 tagged spawn candidates around an off-center crossroads
      { x: 195, y: 480, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 510, y: 145, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1360, y: 205, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1390, y: 760, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 560, y: 820, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },

      // Central Mortar crossroads + asymmetric wing anchors
      { x: 810, y: 470, slot: null, archetype: 'mortar', startTroops: 13 },
      { x: 470, y: 445, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 1120, y: 495, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 965, y: 175, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 970, y: 785, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 225, y: 185, slot: null, archetype: 'prism', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('ac_1', 645, 290, 745, 290, 15),
      makeCapsule('ac_2', 880, 650, 985, 650, 15),
      makeCapsule('ac_3', 650, 580, 650, 675, 15),
      makeCapsule('ac_4', 975, 285, 975, 385, 15),
    ],
  },

  {
    id: 'twin_gates',
    chapter: 'chapter_2',
    spawnMode: 'pool',
    name: 'Twin Gates',
    subtitle: '11 Towers · Heavy Chokes',
    difficultyTag: 'Tagged',
    parTimeSec: 185,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 4 widely-spaced perimeter pool starts
      { x: 195, y: 215, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 195, y: 745, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1405, y: 215, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1405, y: 745, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },

      // Twin fortified gatekeeper Bastions + central Mortar commanding the walls
      { x: 540, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 1060, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 800, y: 210, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 800, y: 750, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 800, y: 480, slot: null, archetype: 'mortar', startTroops: 14 },
      { x: 470, y: 155, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1130, y: 805, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('tg_l', 370, 355, 370, 605, 16),
      makeCapsule('tg_r', 1230, 355, 1230, 605, 16),
      makeCapsule('tg_m', 715, 345, 885, 345, 15),
    ],
  },

  {
    id: 'offset_crown',
    chapter: 'chapter_2',
    spawnMode: 'pool',
    name: 'Offset Crown',
    subtitle: '10 Towers · Asymmetric Shear',
    difficultyTag: 'Tagged',
    parTimeSec: 170,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 5 pool starts arranged in an asymmetric crown
      { x: 205, y: 495, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 410, y: 155, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1085, y: 145, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1410, y: 525, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 760, y: 825, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },

      // Asymmetric inner core split by shear wall with flanking Mortar
      { x: 645, y: 440, slot: null, archetype: 'bastion', startTroops: 15 },
      { x: 1015, y: 445, slot: null, archetype: 'mortar', startTroops: 13 },
      { x: 1220, y: 760, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 385, y: 780, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 765, y: 195, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('oc_shear', 795, 315, 895, 595, 16),
    ],
  },

  {
    id: 'corner_pocket',
    chapter: 'chapter_2',
    spawnMode: 'pool',
    name: 'Corner Pocket',
    subtitle: '12 Towers · 6 Tagged Starts',
    difficultyTag: 'Tagged',
    parTimeSec: 190,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 6 outer-ring pool candidates
      { x: 190, y: 210, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 800, y: 135, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1410, y: 210, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1410, y: 750, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 800, y: 825, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 190, y: 750, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },

      // Inner pocket bastions, prisms & central Mortar
      { x: 470, y: 315, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1130, y: 315, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 1130, y: 645, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 470, y: 645, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 800, y: 480, slot: null, archetype: 'mortar', startTroops: 14 },
      { x: 205, y: 480, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('cp_1', 330, 145, 425, 195, 15),
      makeCapsule('cp_2', 1270, 145, 1175, 195, 15),
      makeCapsule('cp_3', 1270, 815, 1175, 765, 15),
    ],
  },

  {
    id: 'bastion_drift',
    chapter: 'chapter_2',
    spawnMode: 'pool',
    name: 'Bastion Drift',
    subtitle: '11 Towers · Twin Forts',
    difficultyTag: 'Tagged',
    parTimeSec: 185,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      // 4 staggered pool spawns
      { x: 190, y: 410, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 1395, y: 550, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 645, y: 140, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },
      { x: 955, y: 820, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 },

      // Twin drifted central Bastion + Mortar siege duo
      { x: 625, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 975, y: 480, slot: null, archetype: 'mortar', startTroops: 14 },
      { x: 345, y: 170, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1255, y: 790, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 350, y: 770, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1250, y: 190, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 965, y: 165, slot: null, archetype: 'prism', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('bd_1', 465, 315, 515, 420, 15),
      makeCapsule('bd_2', 1135, 645, 1085, 540, 15),
    ],
  },

  /* =========================================================================
     CHAPTER III · CRUCIBLE — Random Starts, Open Blitz & Dense Maze Extremes
     ========================================================================= */
  {
    id: 'open_field',
    chapter: 'chapter_3',
    spawnMode: 'random',
    name: 'Open Field',
    subtitle: '10 Towers · Zero Walls',
    difficultyTag: 'Random',
    parTimeSec: 155,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      { x: 215, y: 235, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 215, y: 725, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 525, y: 165, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 525, y: 795, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 615, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 985, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 1075, y: 165, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1075, y: 795, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 1385, y: 235, slot: null, archetype: 'prism', startTroops: 10 },
      { x: 1385, y: 725, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [],
  },

  {
    id: 'prism_labyrinth',
    chapter: 'chapter_3',
    spawnMode: 'random',
    name: 'Labyrinth',
    subtitle: '11 Towers · 5 Maze Walls',
    difficultyTag: 'Random',
    parTimeSec: 200,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      { x: 190, y: 185, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 190, y: 775, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 515, y: 480, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 540, y: 160, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 540, y: 800, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 800, y: 300, slot: null, archetype: 'mortar', startTroops: 13 },
      { x: 800, y: 660, slot: null, archetype: 'forge', startTroops: 11 },
      { x: 1065, y: 160, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1065, y: 800, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1405, y: 205, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1405, y: 755, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('pl_1', 355, 290, 355, 455, 15),
      makeCapsule('pl_2', 355, 585, 355, 720, 15),
      makeCapsule('pl_3', 735, 480, 865, 480, 15),
      makeCapsule('pl_4', 1235, 255, 1235, 420, 15),
      makeCapsule('pl_5', 1235, 540, 1235, 705, 15),
    ],
  },

  {
    id: 'scatter_stars',
    chapter: 'chapter_3',
    spawnMode: 'random',
    name: 'Scatter Field',
    subtitle: '12 Towers · Organic Open',
    difficultyTag: 'Random',
    parTimeSec: 175,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      { x: 195, y: 310, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 255, y: 790, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 465, y: 145, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 525, y: 550, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 675, y: 810, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 775, y: 265, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 895, y: 545, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1045, y: 815, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1110, y: 165, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1215, y: 455, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 1415, y: 215, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1390, y: 760, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [],
  },

  {
    id: 'iron_corridor',
    chapter: 'chapter_3',
    spawnMode: 'random',
    name: 'Iron Corridor',
    subtitle: '11 Towers · 4 Lane Walls',
    difficultyTag: 'Random',
    parTimeSec: 195,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      { x: 190, y: 170, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 190, y: 480, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 190, y: 790, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 595, y: 225, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 595, y: 735, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 800, y: 480, slot: null, archetype: 'mortar', startTroops: 14 },
      { x: 1005, y: 225, slot: null, archetype: 'forge', startTroops: 11 },
      { x: 1005, y: 735, slot: null, archetype: 'forge', startTroops: 11 },
      { x: 1410, y: 170, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1410, y: 480, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 1410, y: 790, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('ic_1', 390, 270, 390, 690, 15),
      makeCapsule('ic_2', 1210, 270, 1210, 690, 15),
      makeCapsule('ic_3', 755, 165, 845, 165, 15),
      makeCapsule('ic_4', 755, 795, 845, 795, 15),
    ],
  },

  {
    id: 'broken_ring',
    chapter: 'chapter_3',
    spawnMode: 'random',
    name: 'Broken Ring',
    subtitle: '12 Towers · Arena Baffles',
    difficultyTag: 'Random',
    parTimeSec: 190,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      { x: 205, y: 200, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 205, y: 760, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 560, y: 140, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1040, y: 140, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1395, y: 200, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1395, y: 760, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1040, y: 820, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 560, y: 820, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 475, y: 480, slot: null, archetype: 'mortar', startTroops: 13 },
      { x: 1125, y: 480, slot: null, archetype: 'forge', startTroops: 11 },
      { x: 800, y: 350, slot: null, archetype: 'bastion', startTroops: 14 },
      { x: 800, y: 610, slot: null, archetype: 'bastion', startTroops: 14 },
    ],
    obstacles: [
      makeCapsule('br_1', 355, 315, 425, 255, 15),
      makeCapsule('br_2', 1245, 315, 1175, 255, 15),
      makeCapsule('br_3', 355, 645, 425, 705, 15),
      makeCapsule('br_4', 1245, 645, 1175, 705, 15),
    ],
  },

  {
    id: 'grand_crucible',
    chapter: 'chapter_3',
    spawnMode: 'random',
    name: 'Grand Crucible',
    subtitle: '13 Towers · Random Brawl',
    difficultyTag: 'Random',
    parTimeSec: 210,
    arenaWidth: W,
    arenaHeight: H,
    towers: [
      { x: 185, y: 175, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 185, y: 480, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 185, y: 785, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 500, y: 265, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 500, y: 695, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 800, y: 145, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 800, y: 480, slot: null, archetype: 'mortar', startTroops: 15 },
      { x: 800, y: 815, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1100, y: 265, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1100, y: 695, slot: null, archetype: 'prism', startTroops: 11 },
      { x: 1415, y: 175, slot: null, archetype: 'forge', startTroops: 10 },
      { x: 1415, y: 480, slot: null, archetype: 'bastion', startTroops: 13 },
      { x: 1415, y: 785, slot: null, archetype: 'forge', startTroops: 10 },
    ],
    obstacles: [
      makeCapsule('gc_1', 645, 345, 645, 455, 15),
      makeCapsule('gc_2', 955, 505, 955, 615, 15),
      makeCapsule('gc_3', 345, 325, 345, 425, 15),
      makeCapsule('gc_4', 1255, 535, 1255, 635, 15),
    ],
  },
];

export function getMapById(mapId) {
  return MAPS.find((m) => m.id === mapId) || MAPS[0];
}

/**
 * Deterministically picks `seatCount` (2 or 3) distinct, well-spaced tower indices
 * from `candidateIndices` and assigns them shuffled slots 0..seatCount-1.
 */
function pickWellSpacedSpawns(towers, candidateIndices, seatCount, rng) {
  const n = candidateIndices.length;
  if (n <= seatCount) {
    const out = [...candidateIndices];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  const dist = (a, b) => Math.hypot(towers[a].x - towers[b].x, towers[a].y - towers[b].y);
  const combos = [];

  if (seatCount === 2) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = candidateIndices[i];
        const b = candidateIndices[j];
        const d = dist(a, b);
        combos.push({ idxs: [a, b], minD: d, sumD: d });
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        for (let k = j + 1; k < n; k++) {
          const a = candidateIndices[i];
          const b = candidateIndices[j];
          const c = candidateIndices[k];
          const dab = dist(a, b);
          const dbc = dist(b, c);
          const dca = dist(c, a);
          combos.push({
            idxs: [a, b, c],
            minD: Math.min(dab, dbc, dca),
            sumD: dab + dbc + dca,
          });
        }
      }
    }
  }

  combos.sort((p, q) => q.minD - p.minD || q.sumD - p.sumD);
  const bestMin = combos[0]?.minD || 0;
  const floorMin = Math.max(bestMin * 0.78, seatCount === 2 ? 700 : 540);
  const eligible = combos.filter((c) => c.minD >= floorMin);
  const pool = eligible.length >= 3 ? eligible.slice(0, 14) : combos.slice(0, Math.min(6, combos.length));
  const chosen = [...pool[Math.floor(rng() * pool.length)].idxs];

  // Shuffle which faction seat gets which chosen base so slot 0 isn't biased to one side
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  return chosen;
}

/**
 * Resolves starting tower slots deterministically according to the map's
 * spawnMode ('fixed' | 'pool' | 'random'), match mode ('3way' | '1v1'), and seed.
 */
export function resolveMapSpawns(mapDef, { mode = '3way', seed = 'PRIMAL1' } = {}) {
  if (!mapDef) return mapDef;
  const safeMode = mode === '1v1' ? '1v1' : '3way';
  const spawnMode = mapDef.spawnMode || 'fixed';

  // Fixed spawns: preserve legacy Chapter I exact coordinates & 1v1 mirror adaptation
  if (spawnMode === 'fixed') {
    if (safeMode !== '1v1') return mapDef;
    const hasSlot2 = (mapDef.towers || []).some((t) => t.slot === 2);
    if (!hasSlot2) return mapDef;

    if (mapDef.isCustom) {
      const towers = (mapDef.towers || []).map((t) =>
        t.slot === 2 ? { ...t, slot: null, startTroops: t.startTroops != null ? t.startTroops : 10 } : { ...t }
      );
      return { ...mapDef, towers };
    }

    const towers = (mapDef.towers || []).map((t) => ({ ...t }));
    let apexIdx = -1;
    let bestApexDist = Infinity;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if (t.x >= 1340 && Math.abs(t.y - 480) <= 60) {
        const d = Math.hypot(t.x - 1415, t.y - 480);
        if (d < bestApexDist) {
          bestApexDist = d;
          apexIdx = i;
        }
      }
    }

    for (let i = 0; i < towers.length; i++) {
      if (towers[i].slot === 1 || towers[i].slot === 2) {
        towers[i].slot = null;
        towers[i].startTroops = 10;
      }
    }

    if (apexIdx >= 0) {
      towers[apexIdx].slot = 1;
      towers[apexIdx].archetype = 'forge';
      delete towers[apexIdx].startTroops;
    } else {
      towers.push({ x: 1415, y: 480, slot: 1, archetype: 'forge' });
    }

    return {
      ...mapDef,
      towers,
    };
  }

  // Pool or Random spawn resolution (deterministic from map id + mode + seed)
  const seatCount = safeMode === '1v1' ? 2 : 3;
  const towers = (mapDef.towers || []).map((t) => ({
    ...t,
    slot: null,
    startTroops: t.startTroops != null ? t.startTroops : 10,
  }));

  let candidates = [];
  if (spawnMode === 'pool') {
    towers.forEach((t, idx) => {
      if (t.spawnPool) candidates.push(idx);
    });
  }
  if (candidates.length < seatCount) {
    candidates = towers.map((_, idx) => idx);
  }

  const rng = createSeededRng(`spawns-${spawnMode}-${safeMode}-${mapDef.id}-${seed || 'DEFAULT'}`);
  const picked = pickWellSpacedSpawns(towers, candidates, seatCount, rng);

  picked.forEach((towerIdx, slotIdx) => {
    towers[towerIdx].slot = slotIdx;
    towers[towerIdx].archetype = 'forge';
    delete towers[towerIdx].startTroops;
  });

  return {
    ...mapDef,
    towers,
  };
}

/**
 * Adapts any canonical 1600x960 arena for the active match mode and optional seed.
 */
export function adaptMapForMode(mapDef, mode = '3way', seed = null) {
  if (!mapDef) return mapDef;
  const spawnMode = mapDef.spawnMode || 'fixed';
  if (spawnMode === 'fixed') {
    return resolveMapSpawns(mapDef, { mode, seed: seed || 'FIXED' });
  }
  if (!seed) {
    // Preview mode without a seed: keep slots unset so mini-map can highlight pool/random state
    return mapDef;
  }
  return resolveMapSpawns(mapDef, { mode, seed });
}

function pointToSegDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function verifyNavReachable(towers, obstacles) {
  if (!obstacles.length) return true;
  const towersWithIds = towers.map((t, idx) => ({ ...t, id: idx }));
  const graph = buildNavGraph(obstacles, towersWithIds, W, H);
  for (let i = 0; i < towersWithIds.length; i++) {
    for (let j = i + 1; j < towersWithIds.length; j++) {
      const ni = graph.towerNodeById.get(i);
      const nj = graph.towerNodeById.get(j);
      if (!Number.isFinite(graph.dist[ni][nj])) return false;
    }
  }
  return true;
}

/**
 * Generates a NavGraph-verified dual-orientation procedural arena (1600×960)
 * tuned to the requested chapter ('chapter_1' | 'chapter_2' | 'chapter_3').
 */
export function generateRandomMap(
  seedStr = makeRandomSeedCode(),
  mode = '3way',
  chapterId = 'chapter_1'
) {
  const safeMode = mode === '1v1' ? '1v1' : '3way';
  const safeSeed = String(seedStr || 'PRIMAL1');
  const chapter = getChapterById(chapterId);
  const rng = createSeededRng(`map-${chapter.id}-${safeMode}-${safeSeed}`);

  const minSep = 240;
  const towers = [];
  const isClear = (x, y) => {
    if (x < 175 || x > W - 175 || y < 125 || y > H - 125) return false;
    for (let i = 0; i < towers.length; i++) {
      if (Math.hypot(towers[i].x - x, towers[i].y - y) < minSep) return false;
    }
    return true;
  };

  const pickArch = (prefer = null) => {
    if (prefer && rng() < 0.55) return prefer;
    const r = rng();
    if (r < 0.42) return 'forge';
    if (r < 0.74) return 'prism';
    return 'bastion';
  };
  const troopsFor = (arch, isCenter = false) => {
    if (arch === 'bastion') return isCenter ? 15 : 13;
    if (arch === 'prism') return 10 + (rng() < 0.45 ? 1 : 0);
    return isCenter ? 12 : 10;
  };

  let obstacles = [];

  if (chapter.id === 'chapter_1') {
    // Chapter I: Balanced mirror-symmetric arena with fixed spawns
    if (safeMode === '1v1') {
      towers.push({ x: 185, y: 480, slot: 0, archetype: 'forge' });
      towers.push({ x: 1415, y: 480, slot: 1, archetype: 'forge' });
    } else {
      const rivalX = Math.round(1235 + rng() * 95);
      const rivalYOff = Math.round(335 + rng() * 20);
      towers.push({ x: 190, y: 480, slot: 0, archetype: 'forge' });
      towers.push({ x: rivalX, y: 480 - rivalYOff, slot: 1, archetype: 'forge' });
      towers.push({ x: rivalX, y: 480 + rivalYOff, slot: 2, archetype: 'forge' });
    }

    if (rng() < 0.85) {
      const cArch = pickArch('bastion');
      towers.push({ x: 800, y: 480, slot: null, archetype: cArch, startTroops: troopsFor(cArch, true) });
    }

    if (safeMode === '3way' && rng() < 0.7 && isClear(1425, 480)) {
      const aArch = pickArch('forge');
      towers.push({ x: 1425, y: 480, slot: null, archetype: aArch, startTroops: troopsFor(aArch) });
    }

    const targetPairs = safeMode === '1v1' ? 2 + Math.floor(rng() * 2) : 3 + Math.floor(rng() * 2);
    let pairsAdded = 0;
    for (let attempt = 0; attempt < 90 && pairsAdded < targetPairs; attempt++) {
      const arch = pickArch();
      const startTroops = troopsFor(arch);

      if (safeMode === '1v1') {
        const dx = Math.round(145 + rng() * 440);
        const dy = Math.round(165 + rng() * 190);
        const pts = [
          { x: 800 - dx, y: 480 - dy },
          { x: 800 - dx, y: 480 + dy },
          { x: 800 + dx, y: 480 - dy },
          { x: 800 + dx, y: 480 + dy },
        ];
        let ok = true;
        for (let a = 0; a < pts.length && ok; a++) {
          if (!isClear(pts[a].x, pts[a].y)) ok = false;
          for (let b = a + 1; b < pts.length && ok; b++) {
            if (Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y) < minSep) ok = false;
          }
        }
        if (ok) {
          for (const p of pts) {
            towers.push({ x: p.x, y: p.y, slot: null, archetype: arch, startTroops });
          }
          pairsAdded++;
        }
      } else {
        const x = Math.round(355 + rng() * 880);
        const dy = Math.round(165 + rng() * 195);
        const p1 = { x, y: 480 - dy };
        const p2 = { x, y: 480 + dy };
        if (dy * 2 >= minSep && isClear(p1.x, p1.y) && isClear(p2.x, p2.y)) {
          towers.push({ x: p1.x, y: p1.y, slot: null, archetype: arch, startTroops });
          towers.push({ x: p2.x, y: p2.y, slot: null, archetype: arch, startTroops });
          pairsAdded++;
        }
      }
    }

    if (safeMode === '1v1' && towers.length <= 10) {
      const midOff = Math.round(270 + rng() * 120);
      if (isClear(800 - midOff, 480) && isClear(800 + midOff, 480)) {
        const arch = pickArch('prism');
        const st = troopsFor(arch);
        towers.push({ x: 800 - midOff, y: 480, slot: null, archetype: arch, startTroops: st });
        towers.push({ x: 800 + midOff, y: 480, slot: null, archetype: arch, startTroops: st });
      }
    }

    if (rng() < 0.68) {
      const wantFour = rng() < 0.5;
      const minWallClear = 112;
      const candidates = [];
      for (let attempt = 0; attempt < 36 && candidates.length < (wantFour ? 2 : 1); attempt++) {
        const cx = Math.round(470 + rng() * (safeMode === '1v1' ? 240 : 620));
        const cyOff = Math.round(135 + rng() * 195);
        const halfLen = Math.round(42 + rng() * 24);
        const ang = (rng() - 0.5) * Math.PI * 0.9;
        const dx = Math.cos(ang) * halfLen;
        const dy = Math.sin(ang) * halfLen;

        const pair = [
          makeCapsule(`rnd_a_${candidates.length}`, cx - dx, 480 - cyOff - dy, cx + dx, 480 - cyOff + dy, 15),
          makeCapsule(`rnd_b_${candidates.length}`, cx - dx, 480 + cyOff + dy, cx + dx, 480 + cyOff - dy, 15),
        ];
        if (safeMode === '1v1' && Math.abs(cx - 800) > 130) {
          const mx = 1600 - cx;
          pair.push(
            makeCapsule(`rnd_c_${candidates.length}`, mx + dx, 480 - cyOff - dy, mx - dx, 480 - cyOff + dy, 15),
            makeCapsule(`rnd_d_${candidates.length}`, mx + dx, 480 + cyOff + dy, mx - dx, 480 + cyOff - dy, 15)
          );
        }

        let valid = true;
        for (const wall of pair) {
          if (
            wall.ax < 140 || wall.ax > W - 140 || wall.bx < 140 || wall.bx > W - 140 ||
            wall.ay < 110 || wall.ay > H - 110 || wall.by < 110 || wall.by > H - 110
          ) {
            valid = false;
            break;
          }
          for (const t of towers) {
            if (pointToSegDist(t.x, t.y, wall.ax, wall.ay, wall.bx, wall.by) - wall.radius < minWallClear) {
              valid = false;
              break;
            }
          }
          if (!valid) break;
          for (const existing of obstacles) {
            const dMid = Math.hypot(
              (wall.ax + wall.bx - existing.ax - existing.bx) * 0.5,
              (wall.ay + wall.by - existing.ay - existing.by) * 0.5
            );
            if (dMid < 140) {
              valid = false;
              break;
            }
          }
          if (!valid) break;
        }
        if (valid) {
          candidates.push(pair);
          obstacles.push(...pair);
          if (obstacles.length >= 4) break;
        }
      }
      if (!verifyNavReachable(towers, obstacles)) obstacles = [];
    }

    return {
      id: chapter.randomMapId,
      chapter: chapter.id,
      spawnMode: 'fixed',
      name: `${chapter.randomName} · ${safeSeed}`,
      seed: safeSeed,
      subtitle: `${towers.length} Towers · ${obstacles.length > 0 ? `${obstacles.length} Barriers` : 'Open Arena'}`,
      difficultyTag: 'Seeded',
      parTimeSec: 165,
      arenaWidth: W,
      arenaHeight: H,
      towers,
      obstacles,
    };
  }

  // Chapter II (pool, asymmetric walls) & Chapter III (random starts, open or heavy-wall extremes)
  const targetCount = chapter.id === 'chapter_2' ? 10 + Math.floor(rng() * 3) : 10 + Math.floor(rng() * 4);
  if (chapter.id === 'chapter_2') {
    // Seed 5 well-spread perimeter pool candidates first
    const poolAnchors = [
      { x: 195 + Math.round(rng() * 60), y: 185 + Math.round(rng() * 75) },
      { x: 195 + Math.round(rng() * 60), y: 700 + Math.round(rng() * 75) },
      { x: 1345 + Math.round(rng() * 60), y: 185 + Math.round(rng() * 75) },
      { x: 1345 + Math.round(rng() * 60), y: 700 + Math.round(rng() * 75) },
      { x: 740 + Math.round(rng() * 120), y: rng() < 0.5 ? 145 : 815 },
    ];
    for (const a of poolAnchors) {
      if (isClear(a.x, a.y)) {
        towers.push({ x: a.x, y: a.y, slot: null, spawnPool: true, archetype: 'forge', startTroops: 10 });
      }
    }
  }

  // Fill remaining towers organically across the field
  for (let attempt = 0; attempt < 220 && towers.length < targetCount; attempt++) {
    const x = Math.round(185 + rng() * (W - 370));
    const y = Math.round(135 + rng() * (H - 270));
    if (!isClear(x, y)) continue;
    const arch = pickArch();
    const isCenter = Math.hypot(x - W * 0.5, y - H * 0.5) < 220;
    towers.push({
      x,
      y,
      slot: null,
      archetype: arch,
      startTroops: troopsFor(arch, isCenter),
    });
  }

  // Promote the most central non-pool tower into a Mortar landmark in Chapter II & III
  let bestMortarIdx = -1;
  let bestCenterDist = Infinity;
  for (let i = 0; i < towers.length; i++) {
    if (towers[i].spawnPool) continue;
    const d = Math.hypot(towers[i].x - W * 0.5, towers[i].y - H * 0.5);
    if (d < bestCenterDist) {
      bestCenterDist = d;
      bestMortarIdx = i;
    }
  }
  if (bestMortarIdx >= 0) {
    towers[bestMortarIdx].archetype = 'mortar';
    towers[bestMortarIdx].startTroops = 13;
  }

  // Chapter II: 2–3 asymmetric walls; Chapter III: 45% pure zero-wall blitz, 55% 4–5 wall maze
  const wantWalls =
    chapter.id === 'chapter_2'
      ? 2 + Math.floor(rng() * 2)
      : rng() < 0.45
        ? 0
        : 4 + Math.floor(rng() * 2);

  if (wantWalls > 0) {
    const minWallClear = 108;
    for (let attempt = 0; attempt < 95 && obstacles.length < wantWalls; attempt++) {
      const cx = Math.round(330 + rng() * (W - 660));
      const cy = Math.round(190 + rng() * (H - 380));
      const halfLen = Math.round(52 + rng() * 44);
      const ang = (rng() - 0.5) * Math.PI;
      const dx = Math.cos(ang) * halfLen;
      const dy = Math.sin(ang) * halfLen;
      const wall = makeCapsule(`rnd_${chapter.index}_${obstacles.length}`, cx - dx, cy - dy, cx + dx, cy + dy, 15);

      if (
        wall.ax < 140 || wall.ax > W - 140 || wall.bx < 140 || wall.bx > W - 140 ||
        wall.ay < 110 || wall.ay > H - 110 || wall.by < 110 || wall.by > H - 110
      ) {
        continue;
      }

      let valid = true;
      for (const t of towers) {
        if (pointToSegDist(t.x, t.y, wall.ax, wall.ay, wall.bx, wall.by) - wall.radius < minWallClear) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;
      for (const existing of obstacles) {
        const dMid = Math.hypot(
          (wall.ax + wall.bx - existing.ax - existing.bx) * 0.5,
          (wall.ay + wall.by - existing.ay - existing.by) * 0.5
        );
        if (dMid < 150) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;

      const candidateObs = [...obstacles, wall];
      if (verifyNavReachable(towers, candidateObs)) {
        obstacles = candidateObs;
      }
    }
  }

  const base = {
    id: chapter.randomMapId,
    chapter: chapter.id,
    spawnMode: chapter.spawnMode,
    name: `${chapter.randomName} · ${safeSeed}`,
    seed: safeSeed,
    subtitle: `${towers.length} Towers · ${obstacles.length > 0 ? `${obstacles.length} Barriers` : 'Open Blitz'}`,
    difficultyTag: chapter.spawnMode === 'pool' ? 'Tagged' : 'Random',
    parTimeSec: chapter.id === 'chapter_3' ? 185 : 175,
    arenaWidth: W,
    arenaHeight: H,
    towers,
    obstacles,
  };

  return resolveMapSpawns(base, { mode: safeMode, seed: safeSeed });
}

/**
 * Preserves canonical Euclidean geometry across all orientations; portrait
 * viewports use pure rigid -90° camera rotation so tower relative positions,
 * travel times, and tactical balance never shift when rotating the screen.
 */
export function projectMapForLayout(mapDef) {
  return mapDef;
}

