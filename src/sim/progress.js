/**
 * Primal Color 2.0 — Local Progression & Star Rating Persistence
 * Safe in both browser (localStorage) and headless Node.js environments.
 */

import { MAPS, CHAPTERS, getMapsByChapter, isRandomMapId } from './maps.js';

export const PROGRESS_STORAGE_KEY = 'primal_color_progress_v2';
export const DEV_OVERRIDE_STORAGE_KEY = 'primal_color_dev_override_v1';

// The first three official arenas are always playable, including on older saves.
const STARTER_END = 2;

function createEmptyProgress() {
  return {
    version: 2,
    openThrough: MAPS[STARTER_END].id,
    tutorialCompleted: false,
    onboardingSeen: false,
    maps: {},
    daily: {
      completedDates: {},
      streak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
    },
    totals: {
      matches: 0,
      wins: 0,
      duelWins: 0,
      captures: 0,
      upgrades: 0,
      overdrives: 0,
    },
  };
}

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Storage access blocked (private browsing / sandbox)
  }
  return null;
}

// Session-only chapter testing. Never write the temporary profile to real storage.
let sandbox = null;
export function useTestProgress(enabled) {
  sandbox = null;
  if (enabled) {
    const { daily, tutorialCompleted, onboardingSeen } = loadProgress();
    sandbox = { ...createEmptyProgress(), daily, tutorialCompleted, onboardingSeen };
  }
}
export function loadProgress() {
  if (sandbox) return JSON.parse(JSON.stringify(sandbox));
  const storage = getStorage();
  if (!storage) return createEmptyProgress();
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyProgress();
    const dailyRaw = parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {};
    return {
      version: 2,
      openThrough: MAPS[frontier(parsed)].id,
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      onboardingSeen: Boolean(parsed.onboardingSeen || parsed.tutorialCompleted),
      maps: parsed.maps && typeof parsed.maps === 'object' ? parsed.maps : {},
      daily: {
        completedDates:
          dailyRaw.completedDates && typeof dailyRaw.completedDates === 'object'
            ? dailyRaw.completedDates
            : {},
        streak: Number(dailyRaw.streak) || 0,
        bestStreak: Number(dailyRaw.bestStreak) || 0,
        lastCompletedDate:
          typeof dailyRaw.lastCompletedDate === 'string' ? dailyRaw.lastCompletedDate : null,
      },
      totals: {
        matches: Number(parsed.totals?.matches) || 0,
        wins: Number(parsed.totals?.wins) || 0,
        duelWins: Number(parsed.totals?.duelWins) || 0,
        captures: Number(parsed.totals?.captures) || 0,
        upgrades: Number(parsed.totals?.upgrades) || 0,
        overdrives: Number(parsed.totals?.overdrives) || 0,
      },
    };
  } catch {
    return createEmptyProgress();
  }
}

function saveProgress(progress) {
  if (sandbox) { sandbox = JSON.parse(JSON.stringify(progress)); return; }
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Quota exceeded or disabled
  }
}

export function hasCompletedTutorial() {
  return Boolean(loadProgress().tutorialCompleted);
}

export function hasSeenOnboarding() {
  const p = loadProgress();
  return Boolean(p.onboardingSeen || p.tutorialCompleted || (p.totals?.matches || 0) > 0);
}

export function markOnboardingSeen() {
  const progress = loadProgress();
  if (!progress.onboardingSeen) {
    progress.onboardingSeen = true;
    saveProgress(progress);
  }
  return progress;
}

export function markTutorialCompleted() {
  const progress = loadProgress();
  if (!progress.tutorialCompleted || !progress.onboardingSeen) {
    progress.tutorialCompleted = true;
    progress.onboardingSeen = true;
    saveProgress(progress);
  }
  return progress;
}

function getPreviousDateKey(dateKey) {
  const [y, m, d] = String(dateKey || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  const py = dt.getUTCFullYear();
  const pm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const pd = String(dt.getUTCDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

export function getDailyStatus(dateKey) {
  const progress = loadProgress();
  const daily = progress.daily || {};
  const rec = dateKey ? daily.completedDates?.[dateKey] : null;
  const prevKey = getPreviousDateKey(dateKey);
  const streakActive =
    daily.lastCompletedDate === dateKey || daily.lastCompletedDate === prevKey;
  return {
    completed: Boolean(rec),
    stars: Number(rec?.stars) || 0,
    bestTimeSec: typeof rec?.bestTimeSec === 'number' ? rec.bestTimeSec : null,
    streak: streakActive ? Number(daily.streak) || 0 : 0,
    bestStreak: Number(daily.bestStreak) || 0,
  };
}

export function recordDailyVictory({ dateKey, stars = 1, elapsedSec = 0 } = {}) {
  const progress = loadProgress();
  if (!dateKey) return getDailyStatus(dateKey);
  const daily = progress.daily;
  const safeStars = Math.max(1, Math.min(3, Math.round(stars || 1)));
  const safeElapsed = Number(Math.max(0, Number(elapsedSec) || 0).toFixed(1));
  const prev = daily.completedDates[dateKey];
  const prevKey = getPreviousDateKey(dateKey);

  if (!prev) {
    if (daily.lastCompletedDate === prevKey) {
      daily.streak = (Number(daily.streak) || 0) + 1;
    } else if (daily.lastCompletedDate !== dateKey) {
      daily.streak = 1;
    }
    daily.lastCompletedDate = dateKey;
    if (daily.streak > (Number(daily.bestStreak) || 0)) {
      daily.bestStreak = daily.streak;
    }
    daily.completedDates[dateKey] = {
      stars: safeStars,
      bestTimeSec: safeElapsed,
    };
  } else {
    if (safeStars > (Number(prev.stars) || 0)) prev.stars = safeStars;
    if (prev.bestTimeSec == null || safeElapsed < prev.bestTimeSec) {
      prev.bestTimeSec = safeElapsed;
    }
  }

  saveProgress(progress);
  return getDailyStatus(dateKey);
}

export function getMapBest(progress, mapId) {
  const entry = progress?.maps?.[mapId];
  if (!entry) {
    return { stars: 0, bestTimeSec: null, wins: 0 };
  }
  return {
    stars: Number(entry.bestStars) || 0,
    bestTimeSec: typeof entry.bestTimeSec === 'number' ? entry.bestTimeSec : null,
    wins: Number(entry.wins) || 0,
  };
}

/**
 * Records a completed match result into localStorage and returns summary flags.
 */
export function recordMatchResult({
  mapId,
  mode = '3way',
  difficulty = 'normal',
  victory = false,
  stars = 0,
  elapsedSec = 0,
  captures = 0,
  upgrades = 0,
  overdrives = 0,
} = {}) {
  const progress = loadProgress();
  const safeStars = victory ? Math.max(1, Math.min(3, Math.round(stars || 1))) : 0;
  const safeElapsed = Math.max(0, Number(elapsedSec) || 0);

  progress.onboardingSeen = true;
  progress.totals.matches += 1;
  progress.totals.captures += Math.max(0, Number(captures) || 0);
  progress.totals.upgrades += Math.max(0, Number(upgrades) || 0);
  progress.totals.overdrives += Math.max(0, Number(overdrives) || 0);
  if (victory && mode === '1v1') {
    progress.totals.duelWins = (Number(progress.totals.duelWins) || 0) + 1;
  }

  let isNewBest = false;
  let bestTime = null;

  if (mapId && !isRandomMapId(mapId)) {
    if (!progress.maps[mapId]) {
      progress.maps[mapId] = {
        bestStars: 0,
        bestTimeSec: null,
        wins: 0,
        difficulties: {},
      };
    }
    const mapRec = progress.maps[mapId];
    if (!mapRec.difficulties || typeof mapRec.difficulties !== 'object') {
      mapRec.difficulties = {};
    }
    if (!mapRec.difficulties[difficulty]) {
      mapRec.difficulties[difficulty] = {
        stars: 0,
        bestTimeSec: null,
        wins: 0,
      };
    }
    const diffRec = mapRec.difficulties[difficulty];
    // Lifetime aggregates still drive unlocks. Personal bests belong to a difficulty.

    if (victory) {
      // A Daily or Dev win beyond the frontier still records stats but cannot skip the line.
      const index = MAPS.findIndex(m => m.id === mapId);
      if (index === frontier(progress) && MAPS[index + 1]) {
        progress.openThrough = MAPS[index + 1].id;
      }
      progress.totals.wins += 1;
      mapRec.wins = (Number(mapRec.wins) || 0) + 1;
      diffRec.wins = (Number(diffRec.wins) || 0) + 1;

      if (safeStars > (Number(mapRec.bestStars) || 0)) {
        mapRec.bestStars = safeStars;
      }
      if (safeStars > (Number(diffRec.stars) || 0)) {
        diffRec.stars = safeStars;
        isNewBest = true;
      }

      if (mapRec.bestTimeSec === null || safeElapsed < mapRec.bestTimeSec) {
        mapRec.bestTimeSec = Number(safeElapsed.toFixed(1));
      }
      if (diffRec.bestTimeSec == null || Number(safeElapsed.toFixed(1)) < diffRec.bestTimeSec) {
        isNewBest = true;
        diffRec.bestTimeSec = Number(safeElapsed.toFixed(1));
      }
    }

    bestTime = diffRec.bestTimeSec ?? null;
  } else if (victory) {
    progress.totals.wins += 1;
  }

  saveProgress(progress);

  return {
    isNewBest,
    bestTime,
    stars: safeStars,
    progress,
  };
}

/**
 * Isolated developer override persisted separately from earned progression.
 * Disabling it immediately restores earned chapter access with zero save mutations.
 */
export function loadDevUnlockChapters() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const raw = storage.getItem(DEV_OVERRIDE_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.unlockAllChapters);
  } catch {
    return false;
  }
}

export function saveDevUnlockChapters(enabled) {
  const next = Boolean(enabled);
  const storage = getStorage();
  if (storage) {
    try {
      if (next) {
        storage.setItem(DEV_OVERRIDE_STORAGE_KEY, JSON.stringify({ unlockAllChapters: true }));
      } else {
        storage.removeItem(DEV_OVERRIDE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function getChapterProgress(progress, chapterId) {
  const maps = getMapsByChapter(chapterId);
  let clearedCount = 0;
  let stars = 0;
  for (const m of maps) {
    const rec = progress?.maps?.[m.id];
    const bestStars = Number(rec?.bestStars) || 0;
    const wins = Number(rec?.wins) || 0;
    if (wins > 0 || bestStars > 0) clearedCount += 1;
    stars += Math.max(0, Math.min(3, bestStars));
  }
  return {
    chapterId,
    clearedCount,
    totalCount: maps.length,
    stars,
    maxStars: maps.length * 3,
  };
}

// Old profiles used four wins per chapter. Preserve earned chapters and
// completed arenas within them without treating a distant Daily as a shortcut.
function frontier(progress) {
  const saved = MAPS.findIndex(m => m.id === progress?.openThrough);
  if (saved >= 0) return Math.max(STARTER_END, saved);
  let end = 0;
  for (const chapter of CHAPTERS) {
    if (chapter.prevChapterId && getChapterProgress(progress,chapter.prevChapterId).clearedCount < 4) break;
    const maps = getMapsByChapter(chapter.id);
    const start = MAPS.indexOf(maps[0]);
    end = start;
    for (const [i,map] of maps.entries()) {
      const record = progress?.maps?.[map.id];
      if (record?.wins > 0 || record?.bestStars > 0) end = start + Math.min(i+1,maps.length-1);
    }
  }
  return Math.max(STARTER_END, end);
}

export function isArenaUnlocked(progress, mapId, devOverride = false) {
  const chapter = CHAPTERS.find(ch => ch.randomMapId === mapId);
  const index = chapter ? MAPS.findIndex(m => m.chapter === chapter.id) : MAPS.findIndex(m => m.id === mapId);
  return index >= 0 && (devOverride || index <= frontier(progress));
}

export function getChapterUnlockState(progress, { devOverride = false } = {}) {
  const counts = {};
  for (const ch of CHAPTERS) {
    counts[ch.id] = getChapterProgress(progress, ch.id);
  }

  const byId = {};
  for (const ch of CHAPTERS) {
    const prev = ch.prevChapterId ? CHAPTERS.find((c) => c.id === ch.prevChapterId) : null;
    const prevProg = prev ? counts[prev.id] : null;
    const prevCleared = prevProg ? prevProg.clearedCount : 0;
    const requiredWins = ch.unlockRequiredWins || 0;
    const earnedUnlocked = isArenaUnlocked(progress, ch.randomMapId);
    const unlocked = Boolean(earnedUnlocked || devOverride);

    byId[ch.id] = {
      id: ch.id,
      numeral: ch.numeral,
      name: ch.name,
      unlocked,
      earnedUnlocked,
      unlockedByDev: Boolean(!earnedUnlocked && devOverride),
      requiredWins,
      prevCleared,
      prevChapterName: prev ? prev.name : null,
      progress: counts[ch.id],
    };
  }

  return byId;
}

export function isChapterUnlocked(progress, chapterId, { devOverride = false } = {}) {
  const stateMap = getChapterUnlockState(progress, { devOverride });
  return Boolean(stateMap[chapterId]?.unlocked);
}

export const SETTINGS_STORAGE_KEY = 'primal_color_settings_v2';

const VALID_BG_STYLES = ['blank', 'minimal', 'normal', 'vibrant'];

const DEFAULT_SETTINGS = {
  sfxVolume: 0.55,
  ambientVolume: 0.45,
  hapticsEnabled: true,
  muted: false,
  theme: 'dark', // 'dark' | 'light'
  backgroundStyle: 'normal', // 'blank' | 'minimal' | 'normal' | 'vibrant'
  colorblindMode: false,
  playerName: '',
};

export function loadSettings() {
  const storage = getStorage();
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
    const bgStyle = VALID_BG_STYLES.includes(parsed.backgroundStyle)
      ? parsed.backgroundStyle
      : DEFAULT_SETTINGS.backgroundStyle;
    return {
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      ambientVolume:
        typeof parsed.ambientVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.ambientVolume))
          : DEFAULT_SETTINGS.ambientVolume,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_SETTINGS.hapticsEnabled,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      backgroundStyle: bgStyle,
      colorblindMode: Boolean(parsed.colorblindMode),
      playerName: typeof parsed.playerName === 'string' ? parsed.playerName.slice(0, 14) : '',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial = {}) {
  const prev = loadSettings();
  const next = { ...prev, ...partial };
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

