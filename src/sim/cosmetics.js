/**
 * Primal Color — Unlockable Cosmetics Registry & Milestone Evaluator
 *
 * Pure data & progression helpers (zero DOM/Canvas dependencies).
 * All unlock thresholds are centralized here so pacing can be tuned easily.
 * Every cosmetic preserves strict Red / Yellow / Blue faction readability.
 */

export const TROOP_SHAPES = [
  {
    id: 'orb',
    name: 'Classic Orb',
    desc: 'Smooth glowing primary orb.',
    unlockText: 'Default',
    check: () => ({ unlocked: true, current: 1, target: 1, unit: '' }),
  },
  {
    id: 'diamond',
    name: 'Prism Shard',
    desc: 'Sharp 4-point diamond aligned to flight.',
    unlockText: 'Earn 3 Arena Stars',
    check: (s) => ({ unlocked: s.totalStars >= 3, current: s.totalStars, target: 3, unit: '★' }),
  },
  {
    id: 'chevron',
    name: 'Vanguard Arrow',
    desc: 'Sleek directional dart pointing forward.',
    unlockText: 'Win 2 Matches',
    check: (s) => ({ unlocked: s.wins >= 2, current: s.wins, target: 2, unit: 'wins' }),
  },
  {
    id: 'ring',
    name: 'Hollow Halo',
    desc: 'Bold geometric ring with luminous core.',
    unlockText: 'Earn 9 Arena Stars',
    check: (s) => ({ unlocked: s.totalStars >= 9, current: s.totalStars, target: 9, unit: '★' }),
  },
  {
    id: 'square',
    name: 'Monolith Cube',
    desc: 'Crisp chamfered square tumbling in flight.',
    unlockText: 'Reach 3-Day Daily Streak',
    check: (s) => ({ unlocked: s.bestStreak >= 3, current: s.bestStreak, target: 3, unit: 'days' }),
  },
  {
    id: 'star',
    name: 'Nova Star',
    desc: 'Luminous 4-point star for arena masters.',
    unlockText: 'Earn 18 Arena Stars',
    check: (s) => ({ unlocked: s.totalStars >= 18, current: s.totalStars, target: 18, unit: '★' }),
  },
];

export const CAPTURE_BURSTS = [
  {
    id: 'classic',
    name: 'Chromatic Bloom',
    desc: 'Twin shockwaves with mixed sparks.',
    unlockText: 'Default',
    check: () => ({ unlocked: true, current: 1, target: 1, unit: '' }),
  },
  {
    id: 'mosaic',
    name: 'Bauhaus Confetti',
    desc: 'Bold geometric shapes with crisp rims.',
    unlockText: 'Earn 6 Arena Stars',
    check: (s) => ({ unlocked: s.totalStars >= 6, current: s.totalStars, target: 6, unit: '★' }),
  },
  {
    id: 'polygon_wave',
    name: 'Prism Echo',
    desc: 'Triple expanding polygon shockwaves.',
    unlockText: 'Capture 25 Towers',
    check: (s) => ({ unlocked: s.captures >= 25, current: s.captures, target: 25, unit: 'captures' }),
  },
  {
    id: 'starburst',
    name: 'Solar Rays',
    desc: '12 crisp radial light spears + flash.',
    unlockText: 'Win 5 Matches',
    check: (s) => ({ unlocked: s.wins >= 5, current: s.wins, target: 5, unit: 'wins' }),
  },
  {
    id: 'spiral',
    name: 'Vortex Swirl',
    desc: 'Spinning orbital shards spiraling outward.',
    unlockText: 'Trigger 10 Overdrives',
    check: (s) => ({ unlocked: s.overdrives >= 10, current: s.overdrives, target: 10, unit: 'overdrives' }),
  },
  {
    id: 'supernova',
    name: 'Primal Nova',
    desc: 'Triple shockwave + 3-color halo flash.',
    unlockText: '3-Star Any 3 Arenas',
    check: (s) => ({ unlocked: s.threeStarArenas >= 3, current: s.threeStarArenas, target: 3, unit: 'arenas' }),
  },
];

export const PLAYER_TITLES = [
  {
    id: 'none',
    name: 'No Title',
    tag: '',
    desc: 'Clean display name only.',
    unlockText: 'Default',
    check: () => ({ unlocked: true, current: 1, target: 1, unit: '' }),
  },
  {
    id: 'recruit',
    name: 'Bootcamp Grad',
    tag: 'BOOTCAMP GRAD',
    desc: 'Graduated the 6-step Bootcamp.',
    unlockText: 'Complete Bootcamp',
    check: (s) => ({ unlocked: s.tutorialCompleted, current: s.tutorialCompleted ? 1 : 0, target: 1, unit: '' }),
  },
  {
    id: 'duelist',
    name: 'Duelist',
    tag: 'DUELIST',
    desc: 'Sharpened in head-to-head Duels.',
    unlockText: 'Win 3 DUEL Matches',
    check: (s) => ({ unlocked: s.duelWins >= 3, current: s.duelWins, target: 3, unit: 'duels' }),
  },
  {
    id: 'tactician',
    name: 'Tactician',
    tag: 'TACTICIAN',
    desc: 'Proven battlefield commander.',
    unlockText: 'Win 5 Matches',
    check: (s) => ({ unlocked: s.wins >= 5, current: s.wins, target: 5, unit: 'wins' }),
  },
  {
    id: 'architect',
    name: 'Architect',
    tag: 'ARCHITECT',
    desc: 'Master of tower evolution.',
    unlockText: 'Complete 25 Upgrades',
    check: (s) => ({ unlocked: s.upgrades >= 25, current: s.upgrades, target: 25, unit: 'upgrades' }),
  },
  {
    id: 'streaker',
    name: 'Daily Spark',
    tag: 'DAILY SPARK',
    desc: 'Consistent Daily Challenge victor.',
    unlockText: 'Reach 3-Day Daily Streak',
    check: (s) => ({ unlocked: s.bestStreak >= 3, current: s.bestStreak, target: 3, unit: 'days' }),
  },
  {
    id: 'overdriver',
    name: 'Overdrive',
    tag: 'OVERDRIVE',
    desc: 'Unstoppable momentum engine.',
    unlockText: 'Trigger 15 Overdrives',
    check: (s) => ({ unlocked: s.overdrives >= 15, current: s.overdrives, target: 15, unit: 'overdrives' }),
  },
  {
    id: 'triad_master',
    name: 'Primal Master',
    tag: 'PRIMAL MASTER',
    desc: '3-starred every handcrafted arena.',
    unlockText: 'Earn 18 Arena Stars',
    check: (s) => ({ unlocked: s.totalStars >= 18, current: s.totalStars, target: 18, unit: '★' }),
  },
];

export const DEFAULT_EQUIPPED_COSMETICS = {
  troopShape: 'orb',
  captureBurst: 'classic',
  title: 'none',
};

export function summarizeProgressStats(progress = {}) {
  const maps = progress?.maps && typeof progress.maps === 'object' ? progress.maps : {};
  let totalStars = 0;
  let threeStarArenas = 0;
  for (const entry of Object.values(maps)) {
    const stars = Math.max(0, Math.min(3, Number(entry?.bestStars) || 0));
    totalStars += stars;
    if (stars >= 3) threeStarArenas += 1;
  }
  const totals = progress?.totals || {};
  const daily = progress?.daily || {};
  const dailyWins = daily.completedDates ? Object.keys(daily.completedDates).length : 0;

  return {
    tutorialCompleted: Boolean(progress?.tutorialCompleted),
    totalStars,
    threeStarArenas,
    wins: Number(totals.wins) || 0,
    duelWins: Number(totals.duelWins) || 0,
    captures: Number(totals.captures) || 0,
    upgrades: Number(totals.upgrades) || 0,
    overdrives: Number(totals.overdrives) || 0,
    bestStreak: Math.max(Number(daily.bestStreak) || 0, Number(daily.streak) || 0, dailyWins >= 3 ? 3 : 0),
  };
}

export function getUnlockSnapshot(progress) {
  const stats = summarizeProgressStats(progress);
  const evaluate = (list, slot) =>
    list.map((item) => {
      const res = item.check(stats);
      return {
        ...item,
        slot,
        key: `${slot}:${item.id}`,
        unlocked: Boolean(res.unlocked),
        current: Math.min(res.target, Math.max(0, Number(res.current) || 0)),
        target: Math.max(1, Number(res.target) || 1),
        unit: res.unit || '',
      };
    });

  return {
    stats,
    troopShape: evaluate(TROOP_SHAPES, 'troopShape'),
    captureBurst: evaluate(CAPTURE_BURSTS, 'captureBurst'),
    title: evaluate(PLAYER_TITLES, 'title'),
  };
}

export function getUnlockedKeys(progress) {
  const snap = getUnlockSnapshot(progress);
  const keys = new Set();
  for (const group of [snap.troopShape, snap.captureBurst, snap.title]) {
    for (const item of group) {
      if (item.unlocked) keys.add(item.key);
    }
  }
  return keys;
}

export function getNewlyUnlockedItems(beforeProgress, afterProgress) {
  const before = getUnlockedKeys(beforeProgress);
  const afterSnap = getUnlockSnapshot(afterProgress);
  const newly = [];
  for (const group of [afterSnap.troopShape, afterSnap.captureBurst, afterSnap.title]) {
    for (const item of group) {
      if (item.unlocked && !before.has(item.key)) {
        newly.push(item);
      }
    }
  }
  return newly;
}

export function getTitleTagById(titleId) {
  const found = PLAYER_TITLES.find((t) => t.id === titleId);
  return found?.tag || '';
}

export function sanitizeEquippedCosmetics(equipped = {}, progress = null) {
  const safe = {
    troopShape: TROOP_SHAPES.some((x) => x.id === equipped?.troopShape)
      ? equipped.troopShape
      : DEFAULT_EQUIPPED_COSMETICS.troopShape,
    captureBurst: CAPTURE_BURSTS.some((x) => x.id === equipped?.captureBurst)
      ? equipped.captureBurst
      : DEFAULT_EQUIPPED_COSMETICS.captureBurst,
    title: PLAYER_TITLES.some((x) => x.id === equipped?.title)
      ? equipped.title
      : DEFAULT_EQUIPPED_COSMETICS.title,
  };
  if (progress) {
    const unlocked = getUnlockedKeys(progress);
    if (!unlocked.has(`troopShape:${safe.troopShape}`)) safe.troopShape = 'orb';
    if (!unlocked.has(`captureBurst:${safe.captureBurst}`)) safe.captureBurst = 'classic';
    if (!unlocked.has(`title:${safe.title}`)) safe.title = 'none';
  }
  return safe;
}
