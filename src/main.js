/**
 * Primal Color 2.0 — Application Entrypoint, Fixed-Timestep Loop & Floating Game UI Glue
 */

import {
  AI_PERSONALITIES,
  APP_VERSION,
  COLORS,
  FACTION_COLORS,
  FACTION_LABELS,
  FEEDBACK_CONFIG,
  MODE_LABELS,
  SIM_CONFIG,
} from './config.js';
import {
  CHAPTERS,
  MAPS,
  adaptMapForMode,
  generateRandomMap,
  getChapterById,
  getChapterForMapId,
  getChapterIdForRandomMap,
  getDailyChallengeConfig,
  getMapsByChapter,
  getTodayDateKey,
  isRandomMapId,
  makeRandomSeedCode,
} from './sim/maps.js';
import { GameSim } from './sim/gameSim.js';
import {
  getChapterUnlockState,
  getDailyStatus,
  hasCompletedTutorial,
  hasSeenOnboarding,
  isChapterUnlocked,
  useTestProgress,
  loadDevUnlockChapters,
  loadProgress,
  loadSettings,
  markOnboardingSeen,
  markTutorialCompleted,
  recordDailyVictory,
  recordMatchResult,
  saveDevUnlockChapters,
  saveSettings,
} from './sim/progress.js';
import { TUTORIAL_MAP, TutorialDirector, createTrainingMap } from './sim/tutorial.js';
import { PointerController } from './input/pointerController.js';
import { ParticleSystem } from './render/particles.js';
import { createTitleOrbit } from './render/titleOrbit.js';
import { setupPaperUI } from './render/paperUI.js';
import { CanvasRenderer } from './render/canvasRenderer.js';
import { SynthAudio } from './audio/synthAudio.js';
import { MultiplayerSession } from './net/mpSession.js';
import { normalizeRoomCode } from './net/transport.js';
import { mountWorkspace, updateSoundIcons } from './ui/builderWorkspace.js';
import { ArenaBuilderUI } from './ui/arenaBuilderUI.js';


const state = {
  playerFaction: 'red',
  chapterId: 'chapter_1',
  mapId: MAPS[0].id,
  matchMode: '3way', // '3way' | '1v1'
  difficulty: 'normal',
  randomSeed: makeRandomSeedCode(),
  activeMatchSeed: null,
  devUnlockChapters: false,
  devUnlockRevealed: false,
  isCustomPlaytest: false,
  customPlaytestMap: null,
  customPlaytestOpts: null,
  isDailyMatch: false,
  dailyConfig: null,
  loadedFromChallengeUrl: false,
  isOnline: false,
  onlineRole: null, // 'host' | 'guest'
  onlineMatchConfig: null,
  onlineSpectating: false,
  pendingJoinCode: null,
  playerName: '',
  sendFraction: 0.5,
  rallyMode: false,
  inputMode: 'mouse',
  screen: 'start', // 'start' | 'playing' | 'paused' | 'gameover' | 'tutorial_done'
  settingsOpenedFrom: 'start',
  guideOpenedFrom: 'start',
  feedbackOpenedFrom: 'start',
  feedbackCategory: 'bug',
  isTutorial: false,
  tutorial: null,
  tutorialState: null,
  lastTutorialStepIndex: -1,
  lastTutorialRenderSig: '',
  tutorialGraduated: false,
  introCountdown: 0,
  introFightAnnounced: false,
  lastWinShareData: null,
  theme: 'dark',
  backgroundStyle: 'normal',
  colorblindMode: false,
  sim: null,
  accumulator: 0,
  lastFrameTime: 0,
  toastTimer: null,
  combatHeat: 0,
  fireworkTimer: 0,
  hintDismissed: false,
};

// DOM References
const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const hudFactionDotEl = document.getElementById('hud-faction-dot');
const hudMapNameEl = document.getElementById('hud-map-name');
const hudTimerEl = document.getElementById('hud-timer');
const hudOnlinePillEl = document.getElementById('hud-online-pill');
const hudOnlineTextEl = document.getElementById('hud-online-text');
const momentumWrapEl = document.getElementById('momentum-wrap');
const momentumFillEl = document.getElementById('momentum-fill');
const momentumLabelEl = document.getElementById('momentum-label');

const barRedEl = document.getElementById('bar-red');
const barYellowEl = document.getElementById('bar-yellow');
const barBlueEl = document.getElementById('bar-blue');
const countRedEl = document.getElementById('count-red');
const countYellowEl = document.getElementById('count-yellow');
const countBlueEl = document.getElementById('count-blue');
const chipRedEl = document.getElementById('chip-red');
const chipYellowEl = document.getElementById('chip-yellow');
const chipBlueEl = document.getElementById('chip-blue');

const controlHintEl = document.getElementById('control-hint');
const eventToastEl = document.getElementById('event-toast');
const introBannerEl = document.getElementById('intro-banner');
const introBannerTextEl = document.getElementById('intro-banner-text');
const introBannerSubEl = document.getElementById('intro-banner-sub');

// Interactive Tutorial DOM References
const tutorialHudEl = document.getElementById('tutorial-hud');
const tutStepBadgeEl = document.getElementById('tut-step-badge');
const tutStepTitleEl = document.getElementById('tut-step-title');
const tutStepInstructionEl = document.getElementById('tut-step-instruction');

const btnTutSkip = document.getElementById('btn-tut-skip');
const screenTutorialDoneEl = document.getElementById('screen-tutorial-done');
const btnTutPlayClassic = document.getElementById('btn-tut-play-classic');
const btnTutBackTitle = document.getElementById('btn-tut-back-title');

// Screens & Modals
const screenStartEl = document.getElementById('screen-start');
const screenGuideEl = document.getElementById('screen-guide');
const screenSettingsEl = document.getElementById('screen-settings');
const screenFeedbackEl = document.getElementById('screen-feedback');
const screenOnboardingEl = document.getElementById('screen-onboarding');
const screenMultiplayerEl = document.getElementById('screen-multiplayer');
const screenHostDroppedEl = document.getElementById('screen-host-dropped');
const screenGameoverEl = document.getElementById('screen-gameover');

// Online Multiplayer DOM References
const btnOnline = document.getElementById('btn-online');
const btnCloseMp = document.getElementById('btn-close-mp');
const mpEntryViewEl = document.getElementById('mp-entry-view');
const mpLobbyViewEl = document.getElementById('mp-lobby-view');
const mpNameInput = document.getElementById('mp-name-input');
const mpCodeInput = document.getElementById('mp-code-input');
const btnMpHost = document.getElementById('btn-mp-host');
const btnMpJoin = document.getElementById('btn-mp-join');
const mpEntryStatusEl = document.getElementById('mp-entry-status');
const mpRoomCodeEl = document.getElementById('mp-room-code');
const btnMpShare = document.getElementById('btn-mp-share');
const btnMpCopy = document.getElementById('btn-mp-copy');
const mpLobbyPingEl = document.getElementById('mp-lobby-ping');
const mpSeatListEl = document.getElementById('mp-seat-list');
const mpColorPickerEl = document.getElementById('mp-color-picker');
const mpHostControlsEl = document.getElementById('mp-host-controls');
const mpModePickerEl = document.getElementById('mp-mode-picker');
const mpMapSelectEl = document.getElementById('mp-map-select');
const btnMpReroll = document.getElementById('btn-mp-reroll');
const mpGuestSummaryEl = document.getElementById('mp-guest-summary');
const mpLobbyStatusEl = document.getElementById('mp-lobby-status');
const btnMpStart = document.getElementById('btn-mp-start');
const btnMpReady = document.getElementById('btn-mp-ready');
const btnMpLeave = document.getElementById('btn-mp-leave');
const btnContinueCpu = document.getElementById('btn-continue-cpu');
const btnDroppedTitle = document.getElementById('btn-dropped-title');
const btnGameoverLobby = document.getElementById('btn-gameover-lobby');

// Field Guide Modal Controls
const guideInputToggleEl = document.getElementById('guide-input-toggle');
const guideControlsMouseEl = document.getElementById('guide-controls-mouse');
const guideControlsTouchEl = document.getElementById('guide-controls-touch');
const btnCloseGuide = document.getElementById('btn-close-guide');
const btnGuideGotit = document.getElementById('btn-guide-gotit');
const btnGuideTutorial = document.getElementById('btn-guide-tutorial');
const btnSettingsGuide = document.getElementById('btn-settings-guide');

// Feedback Modal Controls
const btnSettingsFeedback = document.getElementById('btn-settings-feedback');
const btnCloseFeedback = document.getElementById('btn-close-feedback');
const feedbackFormEl = document.getElementById('feedback-form');
const feedbackCatPickerEl = document.getElementById('feedback-cat-picker');
const feedbackAuthorInput = document.getElementById('feedback-author');
const feedbackMessageInput = document.getElementById('feedback-message');
const feedbackWebsiteInput = document.getElementById('feedback-website');
const feedbackCharCountEl = document.getElementById('feedback-char-count');
const feedbackDiagPreviewEl = document.getElementById('feedback-diag-preview');
const feedbackStatusEl = document.getElementById('feedback-status');
const feedbackFallbackEl = document.getElementById('feedback-fallback');
const btnFeedbackCopy = document.getElementById('btn-feedback-copy');
const btnFeedbackGithub = document.getElementById('btn-feedback-github');
const btnFeedbackSubmit = document.getElementById('btn-feedback-submit');
const btnFeedbackCancel = document.getElementById('btn-feedback-cancel');
const feedbackSuccessEl = document.getElementById('feedback-success');
const feedbackSuccessTextEl = document.getElementById('feedback-success-text');
const btnFeedbackDone = document.getElementById('btn-feedback-done');
const btnFeedbackAnother = document.getElementById('btn-feedback-another');

const colorPickerEl = document.getElementById('color-picker');
const modePickerEl = document.getElementById('mode-picker');
const chapterPickerEl = document.getElementById('chapter-picker');
const btnChapterInfo = document.getElementById('btn-chapter-info');
const screenChapterBriefingEl = document.getElementById('screen-chapter-briefing');
const chapterBriefingBadgeEl = document.getElementById('chapter-briefing-badge');
const chapterBriefingTitleEl = document.getElementById('chapter-briefing-title');
const chapterBriefingListEl = document.getElementById('chapter-briefing-list');
const btnCloseChapterBriefing = document.getElementById('btn-close-chapter-briefing');
const btnChapterBriefingOk = document.getElementById('btn-chapter-briefing-ok');
const mapPickerEl = document.getElementById('map-picker');
const difficultyPickerEl = document.getElementById('difficulty-picker');
const themePickerEl = document.getElementById('theme-picker');
const bgStylePickerEl = document.getElementById('bg-style-picker');
const ratioPickerEl = document.getElementById('ratio-picker');
const settingsTitleEl = document.getElementById('settings-title');
const settingsDevRowEl = document.getElementById('settings-dev-row');
const btnDevUnlockChapters = document.getElementById('btn-dev-unlock-chapters');
const settingsDevBuilderRowEl = document.getElementById('settings-dev-builder-row');
const btnDevOpenBuilder = document.getElementById('btn-dev-open-builder');

const btnPlay = document.getElementById('btn-play');
const btnDaily = document.getElementById('btn-daily');
const dailyBtnLabelEl = document.getElementById('daily-btn-label');
const dailyStreakPillEl = document.getElementById('daily-streak-pill');
const btnTutorial = document.getElementById('btn-tutorial');
const btnOnboardTutorial = document.getElementById('btn-onboard-tutorial');
const btnOnboardSkip = document.getElementById('btn-onboard-skip');
const btnTitleGuide = document.getElementById('btn-title-guide');
const btnHudGuide = document.getElementById('btn-hud-guide');
const btnStartSettings = document.getElementById('btn-start-settings');
const btnTitleMute = document.getElementById('btn-title-mute');
const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');
const btnRally = document.getElementById('btn-rally');
const btnClearRally = document.getElementById('btn-clear-rally');
const btnSelectAll = document.getElementById('btn-select-all');
const btnHapticsToggle = document.getElementById('btn-haptics-toggle');
const btnColorblindToggle = document.getElementById('btn-colorblind-toggle');

const btnCloseSettings = document.getElementById('btn-close-settings');
const btnResume = document.getElementById('btn-resume');
const btnRestartMatch = document.getElementById('btn-restart-match');
const btnBackSetup = document.getElementById('btn-back-setup');
const btnShareResult = document.getElementById('btn-share-result');
const btnNextArena = document.getElementById('btn-next-arena');
const btnRematch = document.getElementById('btn-rematch');
const btnGameoverSetup = document.getElementById('btn-gameover-setup');

const sliderVolume = document.getElementById('slider-volume');
const labelVolume = document.getElementById('label-volume');
const sliderAmbient = document.getElementById('slider-ambient');
const labelAmbient = document.getElementById('label-ambient');

const gameoverBadgeEl = document.getElementById('gameover-badge');
const gameoverNewbestEl = document.getElementById('gameover-newbest');
const gameoverStarsEl = document.getElementById('gameover-stars');
const gameoverTitleEl = document.getElementById('gameover-title');
const gameoverSubEl = document.getElementById('gameover-sub');
const statTimeEl = document.getElementById('stat-time');
const statCapturesEl = document.getElementById('stat-captures');
const statUpgradesEl = document.getElementById('stat-upgrades');
const statClashesEl = document.getElementById('stat-clashes');
const cpuRevealEl = document.getElementById('cpu-reveal');

// Core Engine Systems
const particles = new ParticleSystem();
const renderer = new CanvasRenderer(canvas, particles);
const titleHero = screenStartEl.querySelector('.title-hero');
const drawTitle = createTitleOrbit(titleHero);
setupPaperUI(renderer);
renderer.tutorialCard = tutorialHudEl;
renderer.tutorialControls = ratioPickerEl;

if (tutorialHudEl && window.ResizeObserver) {
  new ResizeObserver(() => renderer.invalidateTutorialLayout()).observe(tutorialHudEl);
}

const audio = new SynthAudio();

const pointer = new PointerController(
  canvas,
  () =>
    state.screen === 'playing' && state.introCountdown <= 0.35 && !state.onlineSpectating
      ? state.sim
      : null,
  (cx, cy) => renderer.screenToArena(cx, cy),
  {
    onSelectAdd: (chainCount, tower) => {
      audio.unlock();
      audio.playSelectTick(chainCount, tower?.x, state.sim?.arenaWidth);
    },
    onCancel: (info) => {
      audio.playCancel();
      if (state.isTutorial && state.tutorial) {
        state.tutorial.notifyAction({ type: 'cancel', ...(info || {}) });
        syncTutorialHud();
      }
    },
    onUpgrade: (towerId) => {
      if (state.isTutorial && state.tutorial) {
        state.tutorial.notifyAction({ type: 'upgrade', towerId });
        syncTutorialHud();
      }
    },
    onRallySet: (sources, targetId) => {
      if (targetId == null) {
        audio.playCancel();
      }
      if (state.rallyMode) {
        state.rallyMode = false;
        pointer.setRallyMode(false);
        updateRallyUI();
      }
      if (state.isTutorial && state.tutorial) {
        state.tutorial.notifyAction({ type: 'rally_set', sources, targetId });
        syncTutorialHud();
      }
    },
    onRatioChange: (frac) => {
      state.sendFraction = frac;
      updateRatioUI();
      audio.playUiClick();
      if (state.isTutorial && state.tutorial) {
        state.tutorial.notifyAction({ type: 'ratio_change', sendFraction: frac });
        syncTutorialHud();
      }
    },
    onWaveDispatched: (info) => {
      if (state.isTutorial && state.tutorial) {
        state.tutorial.notifyAction({ type: 'wave_dispatched', ...(info || {}) });
        syncTutorialHud();
      }
    },
    onInputModeChange: (mode) => {
      state.inputMode = mode === 'touch' ? 'touch' : 'mouse';
      updateControlHintText();
      if (state.isTutorial && state.tutorial) {
        state.tutorial.setInputMode(state.inputMode);
        state.tutorialState = state.tutorial.getState();
        syncTutorialHud();
      }
    },
    getScreenUpVector: () => renderer.getScreenUpVector(),
    getArenaScale: () => renderer.getArenaScale(),
  }
);

state.inputMode = typeof pointer.getInputMode === 'function' ? pointer.getInputMode() : 'mouse';

function setAccentColor(faction) {
  const root = document.documentElement.style;
  const ramp = FACTION_COLORS?.[faction];
  root.setProperty('--accent', COLORS[faction] || COLORS.red);
  root.setProperty(
    '--accent-hi',
    ramp?.hi ||
      (faction === 'yellow'
        ? '#FFF5A8'
        : faction === 'blue'
          ? '#8FD1FF'
          : '#FF8A95')
  );
  root.setProperty(
    '--accent-glow',
    ramp?.glow ||
      (faction === 'yellow'
        ? 'rgba(255, 217, 26, 0.42)'
        : faction === 'blue'
          ? 'rgba(26, 140, 255, 0.45)'
          : 'rgba(255, 51, 71, 0.45)')
  );
  root.setProperty('--accent-fg', faction === 'yellow' ? '#070912' : '#FFFFFF');
  if (hudFactionDotEl) {
    hudFactionDotEl.style.background = COLORS[faction] || COLORS.red;
  }
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function showToast(text, accentColor = COLORS.white) {
  if (!eventToastEl) return;
  eventToastEl.textContent = text;
  eventToastEl.style.borderColor = accentColor;
  eventToastEl.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    eventToastEl.classList.add('hidden');
  }, 2400);
}

function getSavedMapStats(progress, mapId, difficulty) {
  if (!progress) return { stars: 0, bestTime: null };
  const mapRec = progress.maps?.[mapId];
  const byDiff = mapRec?.difficulties?.[difficulty];
  if (byDiff) {
    return {
      stars: Number(byDiff.stars) || 0,
      bestTime: typeof byDiff.bestTimeSec === 'number' ? byDiff.bestTimeSec : null,
    };
  }
  return { stars: 0, bestTime: null };
}

function renderArenaMiniSvg(mapDef, slotColors) {
  const aw = mapDef.arenaWidth || 1600;
  const ah = mapDef.arenaHeight || 960;
  const sx = 160 / aw;
  const sy = 96 / ah;

  const obsSvg = (mapDef.obstacles || [])
    .map(
      (o) =>
        `<line x1="${(o.ax * sx).toFixed(1)}" y1="${(o.ay * sy).toFixed(1)}" x2="${(o.bx * sx).toFixed(1)}" y2="${(o.by * sy).toFixed(1)}" stroke="#6F7D9B" stroke-width="4.2" stroke-linecap="round" opacity="0.82" />`
    )
    .join('');

  const spawnMode = mapDef.spawnMode || 'fixed';
  const towerSvg = (mapDef.towers || [])
    .map((t) => {
      const cx = (t.x * sx).toFixed(1);
      const cy = (t.y * sy).toFixed(1);
      const hasSlot = spawnMode === 'fixed' && t.slot !== null && t.slot !== undefined;
      const isPoolCandidate = spawnMode === 'pool' && Boolean(t.spawnPool);
      const fill = hasSlot ? slotColors[t.slot] : isPoolCandidate ? '#D6DFEE' : '#7B87A0';
      const r = hasSlot ? 5.2 : isPoolCandidate ? 4.4 : 4.1;
      const arch = t.archetype || 'forge';
      const ringSvg = isPoolCandidate
        ? `<circle cx="${cx}" cy="${cy}" r="7.4" fill="none" stroke="#FFDA21" stroke-width="1.35" stroke-dasharray="2.4 2" opacity="0.92" />`
        : '';
      if (arch === 'prism') {
        const x = Number(cx);
        const y = Number(cy);
        return `${ringSvg}<polygon points="${x},${(y - r * 1.15).toFixed(1)} ${(x + r * 1.08).toFixed(1)},${(y + r * 0.85).toFixed(1)} ${(x - r * 1.08).toFixed(1)},${(y + r * 0.85).toFixed(1)}" fill="${fill}" />`;
      }
      if (arch === 'bastion') {
        const x = Number(cx);
        const y = Number(cy);
        return `${ringSvg}<rect x="${(x - r * 0.92).toFixed(1)}" y="${(y - r * 0.92).toFixed(1)}" width="${(r * 1.84).toFixed(1)}" height="${(r * 1.84).toFixed(1)}" rx="1.6" fill="${fill}" />`;
      }
      if (arch === 'mortar') {
        const x = Number(cx);
        const y = Number(cy);
        const pr = r * 1.16;
        const pts = Array.from({ length: 5 }, (_, k) => {
          const a = -Math.PI * 0.5 + (k * Math.PI * 2) / 5;
          return `${(x + Math.cos(a) * pr).toFixed(1)},${(y + Math.sin(a) * pr).toFixed(1)}`;
        }).join(' ');
        return `${ringSvg}<polygon points="${pts}" fill="${fill}" />`;
      }
      return `${ringSvg}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" />`;
    })
    .join('');

  return `<svg class="arena-preview-svg" viewBox="0 0 160 96" aria-hidden="true">${obsSvg}${towerSvg}</svg>`;
}

function ensureValidChapterSelection(progress = loadProgress()) {
  const unlockMap = getChapterUnlockState(progress, { devOverride: state.devUnlockChapters });
  if (!unlockMap[state.chapterId]?.unlocked) {
    const fallback = [...CHAPTERS].reverse().find((c) => unlockMap[c.id]?.unlocked) || CHAPTERS[0];
    state.chapterId = fallback.id;
  }
  const activeChapter = getChapterById(state.chapterId);
  const chapterMaps = getMapsByChapter(activeChapter.id);
  const belongs =
    state.mapId === activeChapter.randomMapId ||
    chapterMaps.some((m) => m.id === state.mapId);
  if (!belongs) {
    state.mapId = chapterMaps[0]?.id || MAPS[0].id;
  }
  return { unlockMap, activeChapter, chapterMaps };
}

const CHAPTER_BRIEFINGS_KEY = 'primal_color_chapter_briefings_v1';

let testProfile = null;
function loadSeenBriefings() {
  if (testProfile) return testProfile.seen;
  try {
    const raw = localStorage.getItem(CHAPTER_BRIEFINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function markBriefingSeen(chapterId) {
  try {
    const seen = loadSeenBriefings();
    seen[chapterId] = true;
    if (testProfile) return;
    localStorage.setItem(CHAPTER_BRIEFINGS_KEY, JSON.stringify(seen));
  } catch {
    // Ignore storage errors
  }
}

function openChapterBriefing(chapterId = state.chapterId) {
  if (!screenChapterBriefingEl) return;
  const ch = getChapterById(chapterId);
  const b = ch?.briefing;
  if (!b) return;
  if (chapterBriefingBadgeEl) chapterBriefingBadgeEl.textContent = b.badge;
  if (chapterBriefingTitleEl) chapterBriefingTitleEl.textContent = b.headline;
  if (chapterBriefingListEl) {
    chapterBriefingListEl.innerHTML = '';
    for (const line of b.bullets || []) {
      const li = document.createElement('li');
      li.textContent = line;
      chapterBriefingListEl.appendChild(li);
    }
  }
  markBriefingSeen(ch.id);
  screenChapterBriefingEl.classList.remove('hidden');
}

function closeChapterBriefing() {
  if (!screenChapterBriefingEl || screenChapterBriefingEl.classList.contains('hidden')) return;
  audio.playUiClick();
  screenChapterBriefingEl.classList.add('hidden');
}

function maybeShowChapterBriefing(chapterId) {
  if (chapterId === 'chapter_1') return;
  const seen = loadSeenBriefings();
  if (!seen[chapterId]) {
    openChapterBriefing(chapterId);
  }
}

if (btnChapterInfo) {
  btnChapterInfo.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    openChapterBriefing(state.chapterId);
  });
}
btnCloseChapterBriefing?.addEventListener('click', closeChapterBriefing);
btnChapterBriefingOk?.addEventListener('click', closeChapterBriefing);
screenChapterBriefingEl?.addEventListener('click', (e) => {
  if (e.target === screenChapterBriefingEl) closeChapterBriefing();
});

function buildChapterPicker(progress = loadProgress()) {
  if (!chapterPickerEl) return;
  const { unlockMap } = ensureValidChapterSelection(progress);
  chapterPickerEl.innerHTML = '';

  CHAPTERS.forEach((ch) => {
    const info = unlockMap[ch.id];
    const active = ch.id === state.chapterId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chapter-chip${active ? ' active' : ''}${info.unlocked ? '' : ' is-locked'}${
      info.unlockedByDev ? ' is-dev-unlocked' : ''
    }`;
    btn.dataset.chapterId = ch.id;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(active));
    btn.setAttribute(
      'aria-label',
      info.unlocked
        ? `Chapter ${ch.numeral} ${ch.name}`
        : `Chapter ${ch.numeral} ${ch.name}, locked, ${info.prevCleared} of ${info.requiredWins} ${info.prevChapterName} arenas cleared`
    );
    btn.title = info.unlocked
      ? `${ch.name} — ${ch.subtitle}`
      : `Locked: Beat ${info.requiredWins} ${info.prevChapterName} arenas (${info.prevCleared}/${info.requiredWins})`;

    const lockSvg =
      '<svg class="chapter-lock-icon" width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">' +
      '<path d="M3.5 5.2V3.8a2.5 2.5 0 0 1 5 0v1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>' +
      '<rect x="2.2" y="5.2" width="7.6" height="5.6" rx="1" fill="currentColor"/>' +
      '</svg>';
    const metaHtml = !info.unlocked
      ? `${lockSvg}<span>${info.prevCleared}/${info.requiredWins}</span>`
      : info.unlockedByDev
        ? 'DEV'
        : `${info.progress.clearedCount}/${info.progress.totalCount}`;

    btn.innerHTML = `
      <span class="chapter-num">${ch.numeral}</span>
      <span class="chapter-name">${ch.name}</span>
      <span class="chapter-meta">${metaHtml}</span>
    `;

    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      if (!info.unlocked) {
        showToast(
          `Beat ${info.requiredWins} ${info.prevChapterName} arenas to unlock ${ch.name} (${info.prevCleared}/${info.requiredWins})`,
          COLORS.yellow
        );
        return;
      }
      if (state.chapterId === ch.id) return;
      state.chapterId = ch.id;
      const maps = getMapsByChapter(ch.id);
      state.mapId = maps[0]?.id || ch.randomMapId;
      state.isDailyMatch = false;
      buildMapPicker();
      if (mapPickerEl) mapPickerEl.scrollLeft = 0;
      maybeShowChapterBriefing(ch.id);
    });

    chapterPickerEl.appendChild(btn);
  });
}

/**
 * Generates sleek widescreen geometric mini-map SVG cards for the active chapter's
 * 6 handcrafted arenas + chapter-tuned Random Arena.
 */
function buildMapPicker() {
  mapPickerEl.innerHTML = '';
  const progress = loadProgress();
  const { activeChapter, chapterMaps } = ensureValidChapterSelection(progress);
  buildChapterPicker(progress);

  const others = ['red', 'yellow', 'blue'].filter((f) => f !== state.playerFaction);
  const slotColors = [COLORS[state.playerFaction], COLORS[others[0]], COLORS[others[1]]];

  chapterMaps.forEach((rawMap) => {
    const m = adaptMapForMode(rawMap, state.matchMode);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `arena-card${rawMap.id === state.mapId ? ' active' : ''}`;
    btn.dataset.mapId = rawMap.id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(rawMap.id === state.mapId));

    const saved = getSavedMapStats(progress, rawMap.id, state.difficulty);
    const starPath = 'M8 1.2l2.1 4.26 4.7.68-3.4 3.31.8 4.68L8 11.92l-4.2 2.21.8-4.68-3.4-3.31 4.7-.68L8 1.2z';
    const starsHtml = [1, 2, 3]
      .map(
        (n) =>
          `<span class="arena-star${n <= saved.stars ? ' lit' : ''}"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="${starPath}"/></svg></span>`
      )
      .join('');
    const metaRight = saved.bestTime != null ? formatTime(saved.bestTime) : '';

    btn.innerHTML = `
      ${renderArenaMiniSvg(m, slotColors)}
      <span class="arena-card-name">${rawMap.name}</span>
      <span class="arena-card-foot">
        <span class="arena-stars" aria-label="${saved.stars} stars">${starsHtml}</span>
        <span class="arena-tag">${metaRight}</span>
      </span>
    `;

    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      state.mapId = rawMap.id;
      state.isDailyMatch = false;
      updateMapSelectionUI();
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    mapPickerEl.appendChild(btn);
  });

  // 7th Card: Chapter-Tuned Seeded Random Arena (tap again while selected to reshuffle!)
  const rndMapId = activeChapter.randomMapId;
  const rndMap = generateRandomMap(state.randomSeed, state.matchMode, activeChapter.id);
  const rndBtn = document.createElement('button');
  rndBtn.type = 'button';
  rndBtn.className = `arena-card arena-card-random${state.mapId === rndMapId ? ' active' : ''}`;
  rndBtn.dataset.mapId = rndMapId;
  rndBtn.setAttribute('role', 'radio');
  rndBtn.setAttribute('aria-checked', String(state.mapId === rndMapId));
  rndBtn.innerHTML = `
    ${renderArenaMiniSvg(rndMap, slotColors)}
    <span class="arena-card-name">Random · ${activeChapter.name}</span>
    <span class="arena-card-foot">
      <span class="arena-tag">↻ ${state.randomSeed}</span>
      <span class="arena-tag">${state.matchMode === '1v1' ? MODE_LABELS['1v1'].short : MODE_LABELS['3way'].short}</span>
    </span>
  `;
  rndBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    if (state.mapId === rndMapId) {
      state.randomSeed = makeRandomSeedCode();
      buildMapPicker();
    } else {
      state.mapId = rndMapId;
      updateMapSelectionUI();
    }
    state.isDailyMatch = false;
    const activeCard = mapPickerEl.querySelector(`.arena-card[data-map-id="${rndMapId}"]`);
    activeCard?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
  mapPickerEl.appendChild(rndBtn);
  updateDifficultyMarks(progress);
}

// A win in either solo mode clears this arena on that difficulty.
function updateDifficultyMarks(progress) {
  for (const chip of difficultyPickerEl.querySelectorAll('.diff-chip')) {
    const record = progress.maps?.[state.mapId]?.difficulties?.[chip.dataset.difficulty];
    const cleared = Boolean(record && (record.wins > 0 || record.stars > 0));
    chip.classList.toggle('cleared', cleared);
    if (cleared) chip.setAttribute('aria-description', 'Cleared on this arena');
    else chip.removeAttribute('aria-description');
  }
}

function updateMapSelectionUI() {
  updateDifficultyMarks(loadProgress());
  mapPickerEl.querySelectorAll('.arena-card').forEach((card) => {
    const active = card.dataset.mapId === state.mapId;
    card.classList.toggle('active', active);
    card.setAttribute('aria-checked', String(active));
  });
}

function updateModeSelectionUI() {
  if (!modePickerEl) return;
  modePickerEl.querySelectorAll('.mode-chip').forEach((btn) => {
    const active = btn.dataset.mode === state.matchMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function updateDailyCtaUI() {
  if (!btnDaily) return;
  const cfg = getDailyChallengeConfig(getTodayDateKey());
  const ds = getDailyStatus(cfg.dateKey);
  btnDaily.classList.toggle('completed', ds.completed);
  btnDaily.title = `${cfg.title}: ${cfg.mapLabel} (${cfg.mode === '1v1' ? MODE_LABELS['1v1'].full : MODE_LABELS['3way'].full} · ${cfg.difficulty})`;
  if (dailyBtnLabelEl) {
    dailyBtnLabelEl.textContent = ds.completed ? `✓ DAILY #${cfg.dayNumber}` : `DAILY #${cfg.dayNumber}`;
  }
  if (dailyStreakPillEl) {
    if (ds.streak > 0) {
      dailyStreakPillEl.textContent = `🔥${ds.streak}`;
      dailyStreakPillEl.classList.remove('hidden');
    } else {
      dailyStreakPillEl.classList.add('hidden');
    }
  }
}

function updateColorSelectionUI() {
  setAccentColor(state.playerFaction);
  colorPickerEl.querySelectorAll('.faction-orb').forEach((btn) => {
    const active = btn.dataset.color === state.playerFaction;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
  // Update player highlight chip in HUD
  chipRedEl.classList.toggle('is-player', state.playerFaction === 'red');
  chipYellowEl.classList.toggle('is-player', state.playerFaction === 'yellow');
  chipBlueEl.classList.toggle('is-player', state.playerFaction === 'blue');
}

function updateDifficultySelectionUI() {
  difficultyPickerEl.querySelectorAll('.diff-chip').forEach((btn) => {
    const active = btn.dataset.difficulty === state.difficulty;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function updateRatioUI() {
  ratioPickerEl.querySelectorAll('.ratio-btn').forEach((btn) => {
    const active = Math.abs(Number(btn.dataset.ratio) - state.sendFraction) < 0.05;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function updateRallyUI() {
  btnRally.classList.toggle('active', state.rallyMode);
  btnRally.setAttribute('aria-pressed', String(state.rallyMode));
}

function updateMuteUI() {
  btnMute.classList.toggle('muted', audio.muted);
  btnTitleMute.classList.toggle('muted', audio.muted);
  updateSoundIcons(audio.muted);
}

// A menu needs only the backdrop and the title canvas, never a match.
function resetMenuScene() {
  particles.clear();
  renderer.clearTransientVisuals();
  renderer.setMode('start');
  state.sim = null;
  state.accumulator = 0;
}

function updateTutorialCtaUI() {
  if (!btnTutorial) return;
  const completed = hasCompletedTutorial();
  btnTutorial.classList.toggle('needs-attention', !completed);
  btnTutorial.classList.toggle('hidden', completed);
  const secondaryRow = btnTutorial.closest('.title-secondary-row');
  if (secondaryRow) {
    secondaryRow.classList.toggle('is-two-col', completed);
  }
}

function updateControlHintText() {
  if (!controlHintEl) return;
  if (state.inputMode === 'touch') {
    controlHintEl.textContent =
      'Drag or tap→tap to launch · Tap glowing ▲ pills to upgrade · Tap ? for Guide';
  } else {
    controlHintEl.textContent =
      'Drag towers to launch · Click glowing ▲ pills to upgrade · Press ? for Guide';
  }
}

function setGuideInputMode(mode) {
  const safeMode = mode === 'touch' ? 'touch' : 'mouse';
  if (guideControlsMouseEl) {
    guideControlsMouseEl.classList.toggle('hidden', safeMode !== 'mouse');
  }
  if (guideControlsTouchEl) {
    guideControlsTouchEl.classList.toggle('hidden', safeMode !== 'touch');
  }
  if (guideInputToggleEl) {
    guideInputToggleEl.querySelectorAll('.mini-seg-btn').forEach((btn) => {
      const active = btn.dataset.inputMode === safeMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }
}

function openGuide(from) {
  audio.unlock();
  audio.playUiClick();
  if (from === 'settings') {
    screenSettingsEl.classList.add('hidden');
    state.guideOpenedFrom = state.settingsOpenedFrom;
  } else {
    state.guideOpenedFrom = from;
    if (from === 'playing' && !state.isOnline) {
      state.screen = 'paused';
      pointer.reset();
      audio.setAmbientActive(false, 0);
    }
  }
  const activeMode =
    typeof pointer.getInputMode === 'function' ? pointer.getInputMode() : state.inputMode;
  state.inputMode = activeMode;
  setGuideInputMode(activeMode);

  if (btnGuideTutorial) {
    btnGuideTutorial.classList.toggle(
      'hidden',
      state.isOnline || (state.isTutorial && state.guideOpenedFrom === 'playing')
    );
  }
  screenGuideEl.classList.remove('hidden');
}

function closeGuide() {
  if (!screenGuideEl || screenGuideEl.classList.contains('hidden')) return;
  audio.playUiClick();
  screenGuideEl.classList.add('hidden');
  if (state.guideOpenedFrom === 'playing' && !state.isOnline) {
    state.screen = 'playing';
    state.lastFrameTime = performance.now();
    audio.setAmbientActive(true, state.combatHeat);
  }
}

function syncTutorialHud() {
  if (!state.isTutorial || !state.tutorial || !tutorialHudEl) {
    if (tutorialHudEl) tutorialHudEl.classList.add('hidden');
    return;
  }

  const ts = state.tutorial.getState();
  state.tutorialState = ts;

  if (!ts || !ts.active || ts.completed) {
    tutorialHudEl.classList.add('hidden');
    if (ts?.completed && !state.tutorialGraduated) {
      showTutorialComplete();
    }
    return;
  }

  // Play a crisp chime whenever player advances to the next step
  if (state.lastTutorialStepIndex >= 0 && ts.stepIndex > state.lastTutorialStepIndex) {
    audio.playTutorialStepComplete();
  }
  state.lastTutorialStepIndex = ts.stepIndex;

  const checksSig = (ts.checks || []).map((c) => `${c.done ? '1' : '0'}:${c.label}`).join('|');
  const sig = `${ts.stepIndex}|${ts.inputMode}|${ts.title}|${ts.instruction}|${checksSig}`;
  if (sig === state.lastTutorialRenderSig && !tutorialHudEl.classList.contains('hidden')) {
    return;
  }
  state.lastTutorialRenderSig = sig;

  tutorialHudEl.classList.remove('hidden');
  if (tutStepBadgeEl) {
    tutStepBadgeEl.setAttribute('aria-label', `Step ${ts.stepIndex + 1} of ${ts.totalSteps}`);
    tutStepBadgeEl.replaceChildren(...Array.from({length: ts.totalSteps}, (_, i) => {
      const dot = document.createElement('i');
      dot.className = i === ts.stepIndex ? 'current' : i < ts.stepIndex ? 'done' : '';
      return dot;
    }));
  }
  if (tutStepTitleEl) {
    tutStepTitleEl.textContent = ts.title || '';
  }
  if (tutStepInstructionEl) {
    tutStepInstructionEl.textContent = ts.instruction || '';
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tutStepInstructionEl?.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 180 });
  }
}

function showTutorialComplete() {
  if (state.tutorialGraduated) return;
  state.tutorialGraduated = true;
  state.screen = 'tutorial_done';
  pointer.reset();
  audio.setAmbientActive(false, 0);
  audio.playVictory();
  markTutorialCompleted();
  updateTutorialCtaUI();

  if (tutorialHudEl) tutorialHudEl.classList.add('hidden');
  controlHintEl.classList.add('hidden');
  eventToastEl.classList.add('hidden');
  renderer.setMode('gameover');

  particles.spawnVictoryFireworks(
    state.sim?.arenaWidth || 1600,
    state.sim?.arenaHeight || 960,
    COLORS[state.playerFaction]
  );

  if (screenTutorialDoneEl) {
    screenTutorialDoneEl.classList.remove('hidden');
  }
}

function startTutorial() {
  audio.unlock();
  audio.playUiClick();
  if (state.isOnline) mpSession.leave();
  state.isOnline = false;
  state.onlineRole = null;
  state.onlineMatchConfig = null;
  state.onlineSpectating = false;
  renderer.setFlipView180(false);
  particles.clear();
  renderer.clearTransientVisuals();
  renderer.randomizeBackdrop();
  pointer.reset();
  state.rallyMode = false;
  pointer.setRallyMode(false);
  state.sendFraction = 0.5;
  pointer.setSendFraction(0.5);

  state.isTutorial = true;
  state.isDailyMatch = false;
  state.dailyConfig = null;
  state.introCountdown = 0;
  state.introFightAnnounced = false;
  if (introBannerEl) introBannerEl.classList.add('hidden');
  state.tutorialGraduated = false;
  state.lastTutorialStepIndex = 0;
  state.lastTutorialRenderSig = '';
  const trainingMap = createTrainingMap(renderer.width, renderer.height);
  renderer.tutorialTowers = trainingMap.towers;
  state.sim = new GameSim({
    mapDef: trainingMap,
    disableAi: true,
    playerFaction: state.playerFaction,
    difficulty: 'normal',
    layout: renderer.getDesiredLayout(),
  });
  const mode =
    typeof pointer.getInputMode === 'function' ? pointer.getInputMode() : state.inputMode;
  state.inputMode = mode;
  state.tutorial = new TutorialDirector(state.sim, { inputMode: mode });
  state.tutorialState = state.tutorial.getState();

  state.accumulator = 0;
  state.combatHeat = 0;
  state.fireworkTimer = 0;
  state.screen = 'playing';

  hudMapNameEl.textContent = TUTORIAL_MAP.name || 'Primal Bootcamp';
  hudEl.classList.remove('hidden');
  if (hudOnlinePillEl) hudOnlinePillEl.classList.add('hidden');
  controlHintEl.classList.add('hidden');
  eventToastEl.classList.add('hidden');
  screenStartEl.classList.add('hidden');
  screenGuideEl.classList.add('hidden');
  screenSettingsEl.classList.add('hidden');
  if (screenOnboardingEl) screenOnboardingEl.classList.add('hidden');
  if (screenMultiplayerEl) screenMultiplayerEl.classList.add('hidden');
  if (screenHostDroppedEl) screenHostDroppedEl.classList.add('hidden');
  screenGameoverEl.classList.add('hidden');
  screenTutorialDoneEl.classList.add('hidden');

  updateColorSelectionUI();
  updateRatioUI();
  updateRallyUI();
  syncTutorialHud();
  renderer.setMode('playing');
  renderer.resize();
  audio.setAmbientActive(true, 0.12);
  syncHud();
  consecutiveFrameErrors = 0;
  ensureAnimationLoop();
}

function startDailyChallenge() {
  const cfg = getDailyChallengeConfig(getTodayDateKey());
  state.isDailyMatch = true;
  state.dailyConfig = cfg;
  state.mapId = cfg.mapId;
  state.matchMode = cfg.mode;
  state.difficulty = cfg.difficulty;
  if (isRandomMapId(cfg.mapId)) {
    state.randomSeed = cfg.seed;
  }
  state.chapterId = getChapterForMapId(cfg.mapId);
  updateModeSelectionUI();
  updateDifficultySelectionUI();
  startMatch({ seedOverride: cfg.seed, isDaily: true, dailyConfig: cfg });
}

function startMatch(opts = {}) {
  audio.unlock();
  audio.playUiClick();
  if (state.isOnline) mpSession.leave();
  state.isOnline = false;
  state.onlineRole = null;
  state.onlineMatchConfig = null;
  state.onlineSpectating = false;
  renderer.setFlipView180(false);
  particles.clear();
  renderer.clearTransientVisuals();
  renderer.randomizeBackdrop();
  pointer.reset();
  state.rallyMode = false;
  state.isTutorial = false;
  state.tutorial = null;
  state.tutorialState = null;
  state.tutorialGraduated = false;
  state.lastTutorialStepIndex = -1;
  state.lastTutorialRenderSig = '';
  state.isDailyMatch = Boolean(opts.isDaily);
  state.dailyConfig = opts.isDaily ? opts.dailyConfig || state.dailyConfig : null;
  state.isCustomPlaytest = Boolean(opts.customMapDef);
  state.customPlaytestMap = opts.customMapDef || null;
  state.customPlaytestOpts = opts.customMapDef
    ? {
        mode: opts.modeOverride || state.matchMode,
        difficulty: opts.difficultyOverride || state.difficulty,
      }
    : null;
  pointer.setRallyMode(false);
  pointer.setSendFraction(state.sendFraction);

  const activeMode = opts.modeOverride || state.matchMode;
  const activeDifficulty = opts.difficultyOverride || state.difficulty;
  const matchSeed =
    opts.seedOverride ||
    (isRandomMapId(state.mapId) && !opts.customMapDef ? state.randomSeed : makeRandomSeedCode());
  state.activeMatchSeed = matchSeed;

  state.sim = new GameSim({
    playerFaction: state.playerFaction,
    mapId: opts.customMapDef ? opts.customMapDef.id : state.mapId,
    mapDef: opts.customMapDef || null,
    tuning: opts.customMapDef ? builderTuning : null,
    mode: activeMode,
    seed: matchSeed,
    difficulty: activeDifficulty,
    layout: renderer.getDesiredLayout(),
  });
  state.accumulator = 0;
  state.combatHeat = 0;
  state.fireworkTimer = 0;
  state.introCountdown = 1.45;
  state.introFightAnnounced = false;
  state.screen = 'playing';

  const modeTag = activeMode === '1v1' ? ' · 1v1' : '';
  hudMapNameEl.textContent = state.isDailyMatch && state.dailyConfig
    ? `${state.dailyConfig.title}${modeTag}`
    : state.isCustomPlaytest
      ? `TEST · ${state.sim.mapDef.name}${modeTag}`
      : `${state.sim.mapDef.name}${modeTag}`;
  hudEl.classList.remove('hidden');
  if (hudOnlinePillEl) hudOnlinePillEl.classList.add('hidden');
  if (tutorialHudEl) tutorialHudEl.classList.add('hidden');
  screenStartEl.classList.add('hidden');
  screenGuideEl.classList.add('hidden');
  screenSettingsEl.classList.add('hidden');
  if (screenOnboardingEl) screenOnboardingEl.classList.add('hidden');
  if (screenMultiplayerEl) screenMultiplayerEl.classList.add('hidden');
  if (screenHostDroppedEl) screenHostDroppedEl.classList.add('hidden');
  screenGameoverEl.classList.add('hidden');
  if (screenTutorialDoneEl) screenTutorialDoneEl.classList.add('hidden');

  if (introBannerEl && introBannerTextEl && introBannerSubEl) {
    introBannerEl.classList.remove('hidden', 'fight-pop');
    introBannerTextEl.textContent = 'READY';
    introBannerSubEl.textContent =
      state.isDailyMatch && state.dailyConfig
        ? `${state.dailyConfig.title} · ${state.dailyConfig.mapLabel}`
        : `${FACTION_LABELS[state.playerFaction]} — Spot Your Base`;
  }

  updateControlHintText();
  if (!state.hintDismissed) {
    controlHintEl.classList.remove('hidden');
    controlHintEl.style.opacity = '1';
  } else {
    controlHintEl.classList.add('hidden');
  }

  updateColorSelectionUI();
  updateRatioUI();
  updateRallyUI();
  renderer.setMode('playing');
  renderer.resize();
  audio.setAmbientActive(true, 0.15);
  syncHud();
  consecutiveFrameErrors = 0;
  ensureAnimationLoop();
}

function updateOnlineHudPill() {
  if (!hudOnlinePillEl || !hudOnlineTextEl) return;
  if (!state.isOnline) {
    hudOnlinePillEl.classList.add('hidden');
    hudOnlinePillEl.classList.remove('spectating');
    return;
  }
  hudOnlinePillEl.classList.remove('hidden');
  hudOnlinePillEl.classList.toggle('spectating', state.onlineSpectating);
  if (state.onlineSpectating) {
    hudOnlineTextEl.textContent = 'SPECTATING';
  } else if (state.onlineRole === 'guest' && mpSession.pingMs != null) {
    hudOnlineTextEl.textContent = `ONLINE · ${mpSession.pingMs}ms`;
  } else {
    hudOnlineTextEl.textContent = `ROOM ${mpSession.roomCode || ''}`.trim();
  }
}

function startOnlineMatch(config, { isHost, myFaction }) {
  audio.unlock();
  audio.playUiClick();
  particles.clear();
  renderer.clearTransientVisuals();
  renderer.randomizeBackdrop(config.backdropSeed || 42);
  pointer.reset();

  state.isOnline = true;
  state.onlineRole = isHost ? 'host' : 'guest';
  state.onlineMatchConfig = config;
  state.onlineSpectating = false;
  state.playerFaction = myFaction;
  state.mapId = config.mapId;
  state.matchMode = config.mode;
  state.activeMatchSeed = config.seed;
  state.rallyMode = false;
  state.isTutorial = false;
  state.isDailyMatch = false;
  state.dailyConfig = null;
  state.tutorial = null;
  state.tutorialState = null;
  state.tutorialGraduated = false;
  pointer.setRallyMode(false);
  pointer.setSendFraction(state.sendFraction);

  // In 1v1 Duel, flip Guest camera 180° so both humans launch forward from home!
  renderer.setFlipView180(!isHost && config.mode === '1v1');

  state.sim = new GameSim({
    playerFaction: myFaction,
    mapId: config.mapId,
    mode: config.mode,
    seed: config.seed,
    difficulty: config.cpuDifficulty || 'normal',
    layout: renderer.getDesiredLayout(),
    slotFactions: config.slotFactions,
    humanFactions: config.humanFactions,
    isMultiplayer: true,
    disableAi: !isHost,
    suppressEndConditions: !isHost,
    remoteCommandHandler: isHost ? null : (cmd) => mpSession.sendGuestCommand(cmd),
  });

  state.accumulator = 0;
  state.combatHeat = 0;
  state.fireworkTimer = 0;
  state.introCountdown = 1.45;
  state.introFightAnnounced = false;
  state.screen = 'playing';

  const modeTag =
    config.mode === '1v1' ? ` · ${MODE_LABELS['1v1'].short}` : ` · ${MODE_LABELS['3way'].short}`;
  hudMapNameEl.textContent = `${state.sim.mapDef.name}${modeTag}`;
  hudEl.classList.remove('hidden');
  updateOnlineHudPill();
  if (tutorialHudEl) tutorialHudEl.classList.add('hidden');
  screenStartEl.classList.add('hidden');
  screenGuideEl.classList.add('hidden');
  screenSettingsEl.classList.add('hidden');
  if (screenOnboardingEl) screenOnboardingEl.classList.add('hidden');
  if (screenMultiplayerEl) screenMultiplayerEl.classList.add('hidden');
  if (screenHostDroppedEl) screenHostDroppedEl.classList.add('hidden');
  screenGameoverEl.classList.add('hidden');
  if (screenTutorialDoneEl) screenTutorialDoneEl.classList.add('hidden');

  if (introBannerEl && introBannerTextEl && introBannerSubEl) {
    introBannerEl.classList.remove('hidden', 'fight-pop');
    introBannerTextEl.textContent = 'READY';
    introBannerSubEl.textContent = `ONLINE · ${FACTION_LABELS[myFaction]} — Spot Your Base`;
  }

  controlHintEl.classList.add('hidden');
  updateColorSelectionUI();
  updateRatioUI();
  updateRallyUI();
  renderer.setMode('playing');
  renderer.resize();
  audio.setAmbientActive(true, 0.15);
  syncHud();

  if (isHost) {
    mpSession.tickHostSync(0, state.sim, true);
  }
  consecutiveFrameErrors = 0;
  ensureAnimationLoop();
}

function openStartScreen() {
  if (state.isOnline || mpSession.isActive) {
    mpSession.leave();
  }
  state.isOnline = false;
  state.onlineRole = null;
  state.onlineMatchConfig = null;
  state.onlineSpectating = false;
  renderer.setFlipView180(false);
  pointer.reset();
  state.rallyMode = false;
  state.isTutorial = false;
  state.isDailyMatch = false;
  state.dailyConfig = null;
  state.isCustomPlaytest = false;
  state.customPlaytestMap = null;
  state.customPlaytestOpts = null;
  arenaBuilder?.close();
  state.introCountdown = 0;
  state.introFightAnnounced = false;
  state.tutorial = null;
  state.tutorialState = null;
  state.tutorialGraduated = false;
  state.lastTutorialStepIndex = -1;
  state.lastTutorialRenderSig = '';
  state.screen = 'start';
  audio.setAmbientActive(false, 0);
  audio.setMenuAmbientActive(true);
  hudEl.classList.add('hidden');
  if (hudOnlinePillEl) hudOnlinePillEl.classList.add('hidden');
  if (introBannerEl) introBannerEl.classList.add('hidden');
  if (tutorialHudEl) tutorialHudEl.classList.add('hidden');
  controlHintEl.classList.add('hidden');
  eventToastEl.classList.add('hidden');
  screenGuideEl.classList.add('hidden');
  screenSettingsEl.classList.add('hidden');
  if (screenFeedbackEl) screenFeedbackEl.classList.add('hidden');
  if (screenOnboardingEl) screenOnboardingEl.classList.add('hidden');
  if (screenMultiplayerEl) screenMultiplayerEl.classList.add('hidden');
  if (screenHostDroppedEl) screenHostDroppedEl.classList.add('hidden');
  screenGameoverEl.classList.add('hidden');
  if (screenTutorialDoneEl) screenTutorialDoneEl.classList.add('hidden');
  screenStartEl.classList.remove('hidden');
  updateTutorialCtaUI();
  updateDailyCtaUI();
  updateModeSelectionUI();
  buildMapPicker();
  resetMenuScene();
  renderer.resize();
  consecutiveFrameErrors = 0;
  ensureAnimationLoop();
}

function openArenaBuilder({ preserveCurrent = true } = {}) {
  audio.unlock();
  if (state.isOnline || mpSession.isActive) {
    mpSession.leave();
  }
  state.isOnline = false;
  state.isTutorial = false;
  state.isDailyMatch = false;
  state.screen = 'builder';
  pointer.reset();
  particles.clear();
  renderer.clearTransientVisuals();
  audio.setAmbientActive(false, 0);
  hudEl.classList.add('hidden');
  if (introBannerEl) introBannerEl.classList.add('hidden');
  if (tutorialHudEl) tutorialHudEl.classList.add('hidden');
  controlHintEl.classList.add('hidden');
  screenStartEl.classList.add('hidden');
  screenSettingsEl.classList.add('hidden');
  screenGuideEl.classList.add('hidden');
  screenGameoverEl.classList.add('hidden');
  arenaBuilder?.open({ preserveCurrent, theme: state.theme });
  consecutiveFrameErrors = 0;
  ensureAnimationLoop();
}

function openSettings(from) {
  audio.unlock();
  audio.playUiClick();
  state.settingsOpenedFrom = from;
  if (from === 'playing' && !state.isOnline) {
    state.screen = 'paused';
    pointer.reset();
    audio.setAmbientActive(false, 0);
  }
  const inMatch = from === 'playing';
  updateDevUnlockUI();
  btnResume.classList.toggle('hidden', !inMatch);
  btnRestartMatch.classList.toggle('hidden', !inMatch || state.isOnline);
  btnBackSetup.classList.toggle('hidden', !inMatch);
  btnBackSetup.textContent = state.isOnline
    ? 'Leave Room'
    : state.isCustomPlaytest
      ? 'Back to Builder'
      : 'Main Menu';
  screenSettingsEl.classList.remove('hidden');
}

function closeSettings() {
  if (screenSettingsEl.classList.contains('hidden')) return;
  audio.playUiClick();
  screenSettingsEl.classList.add('hidden');
  if (state.settingsOpenedFrom === 'playing' && !state.isOnline) {
    state.screen = 'playing';
    state.lastFrameTime = performance.now();
    audio.setAmbientActive(true, state.combatHeat);
  }
}

const FEEDBACK_CATEGORY_META = {
  bug: { prefix: 'Bug', label: 'bug' },
  idea: { prefix: 'Idea', label: 'enhancement' },
  balance: { prefix: 'Balance', label: 'balance' },
};

function buildFeedbackDiagnostics() {
  const w = Math.round(window.innerWidth || 0);
  const h = Math.round(window.innerHeight || 0);
  const orient = h > w ? 'Portrait' : 'Landscape';
  const inputMode =
    typeof pointer.getInputMode === 'function' ? pointer.getInputMode() : state.inputMode;
  const isStandalone =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  const screenName =
    state.feedbackOpenedFrom === 'playing'
      ? state.isOnline
        ? 'Online Match'
        : state.isTutorial
          ? 'Bootcamp Tutorial'
          : state.isDailyMatch
            ? 'Daily Challenge'
            : 'Active Match'
      : 'Main Menu';
  const mapName = state.sim?.mapDef?.name || state.mapId;
  const modeLabel =
    state.matchMode === '1v1' ? MODE_LABELS['1v1'].full : MODE_LABELS['3way'].full;
  const modeSummary = `${modeLabel} · ${mapName} (${state.difficulty})`;

  return {
    version: `v${APP_VERSION}`,
    screen: screenName,
    mode: modeSummary,
    input: inputMode === 'touch' ? 'Touch' : 'Mouse',
    viewport: `${w}×${h} ${orient}`,
    standalone: isStandalone,
    origin: window.location.origin,
  };
}

function formatFeedbackPlainText({ category, author, message, meta }) {
  const catInfo = FEEDBACK_CATEGORY_META[category] || FEEDBACK_CATEGORY_META.bug;
  return [
    `[Primal Color ${catInfo.prefix}]`,
    author ? `From: ${author}` : 'From: Anonymous',
    '',
    message,
    '',
    `Diagnostics: ${meta.version} | ${meta.screen} | ${meta.mode} | ${meta.input} | ${meta.viewport} | PWA: ${meta.standalone ? 'Yes' : 'No'}`,
  ].join('\n');
}

function buildGitHubIssueUrl({ category, author, message, meta }) {
  const catInfo = FEEDBACK_CATEGORY_META[category] || FEEDBACK_CATEGORY_META.bug;
  const firstLine = message.split('\n')[0].replace(/\s+/g, ' ').trim();
  const summary = firstLine.length > 68 ? `${firstLine.slice(0, 65).trimEnd()}...` : firstLine;
  const title = `[${catInfo.prefix}] ${summary || 'Player Feedback'}`;
  const body = [
    `### ${catInfo.prefix} Report`,
    '',
    message,
    '',
    '---',
    `**From:** ${author || 'Anonymous'}`,
    `**Diagnostics:** ${meta.version} · ${meta.screen} · ${meta.mode} · ${meta.input} · ${meta.viewport} · PWA ${meta.standalone ? 'Yes' : 'No'}`,
  ].join('\n');
  const params = new URLSearchParams({
    title,
    body,
    labels: `playtest-feedback,${catInfo.label}`,
  });
  return `https://github.com/${FEEDBACK_CONFIG.githubRepo}/issues/new?${params.toString()}`;
}

function setFeedbackCategory(category) {
  const safe = FEEDBACK_CATEGORY_META[category] ? category : 'bug';
  state.feedbackCategory = safe;
  if (feedbackCatPickerEl) {
    feedbackCatPickerEl.querySelectorAll('.feedback-cat-btn').forEach((btn) => {
      const active = btn.dataset.category === safe;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
}

function updateFeedbackCharCount() {
  if (!feedbackCharCountEl || !feedbackMessageInput) return;
  const len = feedbackMessageInput.value.length;
  feedbackCharCountEl.textContent = `${len} / ${FEEDBACK_CONFIG.maxMessageLength}`;
}

function setFeedbackStatus(text, isError = false) {
  if (!feedbackStatusEl) return;
  if (!text) {
    feedbackStatusEl.textContent = '';
    feedbackStatusEl.classList.add('hidden');
    feedbackStatusEl.classList.remove('is-error');
    return;
  }
  feedbackStatusEl.textContent = text;
  feedbackStatusEl.classList.toggle('is-error', isError);
  feedbackStatusEl.classList.remove('hidden');
}

function resetFeedbackFormView() {
  if (feedbackFormEl) feedbackFormEl.classList.remove('hidden');
  if (feedbackSuccessEl) feedbackSuccessEl.classList.add('hidden');
  if (feedbackFallbackEl) feedbackFallbackEl.classList.add('hidden');
  setFeedbackStatus('');
  if (btnFeedbackSubmit) {
    btnFeedbackSubmit.disabled = false;
    btnFeedbackSubmit.textContent = 'SEND FEEDBACK';
  }
}

function openFeedbackModal(from = 'settings') {
  if (!screenFeedbackEl) return;
  audio.unlock();
  audio.playUiClick();
  if (from === 'settings') {
    screenSettingsEl.classList.add('hidden');
    state.feedbackOpenedFrom = state.settingsOpenedFrom;
  } else {
    state.feedbackOpenedFrom = from;
    if (from === 'playing' && !state.isOnline) {
      state.screen = 'paused';
      pointer.reset();
      audio.setAmbientActive(false, 0);
    }
  }
  resetFeedbackFormView();
  if (feedbackAuthorInput && !feedbackAuthorInput.value && state.playerName) {
    feedbackAuthorInput.value = state.playerName;
  }
  setFeedbackCategory(state.feedbackCategory || 'bug');
  updateFeedbackCharCount();
  const meta = buildFeedbackDiagnostics();
  if (feedbackDiagPreviewEl) {
    feedbackDiagPreviewEl.textContent = `Auto-attached: ${meta.version} · ${meta.screen} · ${meta.input} · ${meta.viewport}`;
  }
  screenFeedbackEl.classList.remove('hidden');
  if (feedbackMessageInput) {
    setTimeout(() => feedbackMessageInput.focus(), 40);
  }
}

function closeFeedbackModal() {
  if (!screenFeedbackEl || screenFeedbackEl.classList.contains('hidden')) return;
  audio.playUiClick();
  screenFeedbackEl.classList.add('hidden');
  if (state.feedbackOpenedFrom === 'playing' && !state.isOnline) {
    state.screen = 'playing';
    state.lastFrameTime = performance.now();
    audio.setAmbientActive(true, state.combatHeat);
  }
}

async function submitFeedback(e) {
  if (e) e.preventDefault();
  if (!feedbackMessageInput) return;
  audio.unlock();

  const message = feedbackMessageInput.value.trim();
  if (message.length < FEEDBACK_CONFIG.minMessageLength) {
    audio.playUiClick();
    setFeedbackStatus(
      `Please write at least ${FEEDBACK_CONFIG.minMessageLength} characters so we have enough detail.`,
      true
    );
    feedbackMessageInput.focus();
    return;
  }

  const author = (feedbackAuthorInput?.value || '').trim().slice(0, 40);
  const website = (feedbackWebsiteInput?.value || '').trim();
  const category = state.feedbackCategory || 'bug';
  const meta = buildFeedbackDiagnostics();

  setFeedbackStatus('');
  if (feedbackFallbackEl) feedbackFallbackEl.classList.add('hidden');
  if (btnFeedbackSubmit) {
    btnFeedbackSubmit.disabled = true;
    btnFeedbackSubmit.textContent = 'SENDING...';
  }

  // Always prepare the fallback GitHub link in case direct Worker relay isn't active
  const issueUrl = buildGitHubIssueUrl({ category, author, message, meta });
  if (btnFeedbackGithub) {
    btnFeedbackGithub.href = issueUrl;
  }

  const endpoint =
    window.location.hostname.endsWith('.github.io') && FEEDBACK_CONFIG.workerApiUrl
      ? FEEDBACK_CONFIG.workerApiUrl
      : FEEDBACK_CONFIG.apiPath;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, author, message, website, meta }),
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data?.ok) {
      audio.playUiClick();
      feedbackMessageInput.value = '';
      updateFeedbackCharCount();
      if (feedbackFormEl) feedbackFormEl.classList.add('hidden');
      if (feedbackSuccessTextEl) {
        feedbackSuccessTextEl.textContent = data.issueNumber
          ? `Logged as Issue #${data.issueNumber}. Thanks for helping improve Primal Color!`
          : 'Thanks for helping improve Primal Color!';
      }
      if (feedbackSuccessEl) feedbackSuccessEl.classList.remove('hidden');
      return;
    }

    // Rate-limit or validation error from live Worker
    if (res.status === 400 || res.status === 413 || res.status === 429) {
      setFeedbackStatus(data?.error || 'Could not send feedback — please check your message.', true);
      if (btnFeedbackSubmit) {
        btnFeedbackSubmit.disabled = false;
        btnFeedbackSubmit.textContent = 'SEND FEEDBACK';
      }
      return;
    }

    // Static host (404/405 on GitHub Pages) or unconfigured secret (503) -> clean 1-tap fallback
    if (feedbackFallbackEl) feedbackFallbackEl.classList.remove('hidden');
    if (btnFeedbackSubmit) {
      btnFeedbackSubmit.disabled = false;
      btnFeedbackSubmit.textContent = 'TRY AGAIN';
    }
  } catch {
    if (feedbackFallbackEl) feedbackFallbackEl.classList.remove('hidden');
    if (btnFeedbackSubmit) {
      btnFeedbackSubmit.disabled = false;
      btnFeedbackSubmit.textContent = 'TRY AGAIN';
    }
  }
}

function buildSharePayload({ isWin, stars, elapsedSec, dailyStatus }) {
  const factionEmoji =
    state.playerFaction === 'red' ? '🔴' : state.playerFaction === 'yellow' ? '🟡' : '🔵';
  const starStr = '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
  const modeLabel =
    state.matchMode === '1v1' ? MODE_LABELS['1v1'].full : MODE_LABELS['3way'].full;
  const diffLabel = state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1);
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  if (state.isDailyMatch && state.dailyConfig) {
    params.set('daily', '1');
  } else {
    params.set('map', state.mapId);
    params.set('mode', state.matchMode);
    params.set('diff', state.difficulty);
    if (state.activeMatchSeed) params.set('seed', state.activeMatchSeed);
  }
  const shareUrl = `${baseUrl}?${params.toString()}`;
  const header =
    state.isDailyMatch && state.dailyConfig
      ? `PRIMAL COLOR · ${state.dailyConfig.title} (${modeLabel}) ${starStr}`
      : `PRIMAL COLOR · ${state.sim.mapDef.name} (${modeLabel}) ${starStr}`;
  const streakPart =
    state.isDailyMatch && dailyStatus?.streak > 0 ? ` · 🔥${dailyStatus.streak} Streak` : '';
  const line2 = `${factionEmoji} ${isWin ? 'Victory' : 'Battle'} in ${formatTime(elapsedSec)} (${diffLabel})${streakPart}`;
  return {
    title: 'Primal Color',
    text: `${header}\n${line2}\nCan you beat my time? ${shareUrl}`,
    url: shareUrl,
  };
}

async function shareVictoryResult() {
  if (!state.lastWinShareData) return;
  audio.unlock();
  audio.playUiClick();
  const payload = state.lastWinShareData;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: payload.title, text: payload.text });
      showToast('Result Shared!', COLORS.green);
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(payload.text);
      showToast('Copied Result & Challenge Link!', COLORS.green);
      return;
    }
  } catch {
    // Fallback prompt below
  }
  showToast('Challenge link ready!', COLORS.yellow);
}

function showGameOver() {
  state.screen = 'gameover';
  state.introCountdown = 0;
  if (introBannerEl) introBannerEl.classList.add('hidden');
  pointer.reset();
  audio.setAmbientActive(false, 0);
  controlHintEl.classList.add('hidden');
  renderer.setMode('gameover');

  const isWin = state.sim.status === 'victory';
  const stars = isWin && typeof state.sim.computeStars === 'function' ? state.sim.computeStars() : 0;

  let rec = null;
  let dailyStatus = null;
  let newlyUnlockedChapter = null;
  if (!state.isOnline && !state.isCustomPlaytest) {
    const beforeUnlocks = getChapterUnlockState(loadProgress(), { devUnlock: false });
    rec = recordMatchResult({
      mapId: state.mapId,
      mode: state.matchMode,
      difficulty: state.difficulty,
      victory: isWin,
      stars,
      elapsedSec: state.sim.elapsed,
      captures: state.sim.stats.capturesByPlayer || 0,
      upgrades: state.sim.stats.upgradesByPlayer || 0,
      overdrives: state.sim.stats.overdrivesByPlayer || 0,
    });
    if (isWin && rec?.progress) {
      const afterUnlocks = getChapterUnlockState(rec.progress, { devUnlock: false });
      for (const ch of CHAPTERS) {
        if (!beforeUnlocks[ch.id]?.unlocked && afterUnlocks[ch.id]?.unlocked) {
          newlyUnlockedChapter = ch;
          break;
        }
      }
    }

    if (isWin && state.isDailyMatch && state.dailyConfig) {
      dailyStatus = recordDailyVictory({
        dateKey: state.dailyConfig.dateKey,
        stars,
        elapsedSec: state.sim.elapsed,
      });
      updateDailyCtaUI();
    }
  }

  if (newlyUnlockedChapter) {
    showToast(
      `Chapter ${newlyUnlockedChapter.numeral} · ${newlyUnlockedChapter.name} Unlocked!`,
      COLORS.yellow
    );
  }

  gameoverBadgeEl.textContent = state.isOnline
    ? isWin
      ? 'ONLINE VICTORY'
      : 'ONLINE MATCH OVER'
    : state.isDailyMatch && state.dailyConfig
      ? isWin
        ? `${state.dailyConfig.title.toUpperCase()} CLEARED`
        : state.dailyConfig.title.toUpperCase()
      : isWin
        ? 'VICTORY'
        : 'DEFEAT';
  gameoverBadgeEl.style.background = isWin ? COLORS[state.playerFaction] : COLORS.neutral;
  gameoverBadgeEl.style.color =
    isWin && state.playerFaction === 'yellow' ? '#070912' : '#FFFFFF';

  const showNewBest =
    !state.isOnline && isWin && (rec?.isNewBest || (state.isDailyMatch && dailyStatus?.streak > 0));
  if (showNewBest) {
    gameoverNewbestEl.textContent =
      state.isDailyMatch && dailyStatus?.streak > 0
        ? `🔥 ${dailyStatus.streak} DAY STREAK`
        : 'NEW BEST';
  }
  gameoverNewbestEl.classList.toggle('hidden', !showNewBest);

  gameoverStarsEl.classList.toggle('hidden', state.isOnline || !isWin);
  gameoverStarsEl.querySelectorAll('.star').forEach((el, idx) => {
    el.classList.toggle('earned', idx < stars);
  });

  if (state.isOnline) {
    const winFac = state.sim.winnerFaction;
    const winnerSeat = (state.onlineMatchConfig?.seatMeta || []).find((s) => s.faction === winFac);
    const winLabel = winFac ? FACTION_LABELS[winFac] : 'DRAW';
    gameoverTitleEl.textContent = isWin
      ? 'YOU WIN!'
      : winnerSeat
        ? `${winLabel} (${winnerSeat.name.toUpperCase()}) WINS`
        : `${winLabel} WINS`;
    gameoverSubEl.textContent = isWin
      ? `You conquered Room ${mpSession.roomCode || ''}!`
      : state.onlineRole === 'host'
        ? 'Hit Rematch to play again or head back to the Lobby.'
        : 'Waiting for the Host to start a Rematch or return to Lobby.';
  } else {
    gameoverTitleEl.textContent = isWin ? 'ARENA CONQUERED' : 'OUTMANEUVERED';
    gameoverSubEl.textContent = isWin
      ? 'All rival towers and active troops have been eliminated.'
      : 'Your last tower and in-flight forces fell.';
  }

  statTimeEl.textContent = formatTime(state.sim.elapsed);
  statCapturesEl.textContent = String(state.sim.stats.capturesByPlayer || 0);
  statUpgradesEl.textContent = String(state.sim.stats.upgradesByPlayer || 0);
  statClashesEl.textContent = String(state.sim.stats.clashes || 0);

  // Reveal active players (online) or CPU personalities (offline)
  cpuRevealEl.innerHTML = '';
  if (state.isOnline && state.onlineMatchConfig?.seatMeta) {
    for (const s of state.onlineMatchConfig.seatMeta) {
      const pill = document.createElement('span');
      pill.className = 'cpu-pill';
      pill.style.borderColor = COLORS[s.faction];
      pill.textContent = `${FACTION_LABELS[s.faction]} · ${s.isCpu ? 'CPU' : s.name}`;
      cpuRevealEl.appendChild(pill);
    }
  } else {
    for (const [fac, persId] of Object.entries(state.sim.cpuPersonalities || {})) {
      const pill = document.createElement('span');
      pill.className = 'cpu-pill';
      pill.style.borderColor = COLORS[fac];
      const pLabel = AI_PERSONALITIES[persId]?.label || persId;
      pill.textContent = `${FACTION_LABELS[fac]} CPU · ${pLabel}`;
      cpuRevealEl.appendChild(pill);
    }
  }

  // Share Result button on offline Victory
  if (btnShareResult) {
    state.lastWinShareData =
      !state.isOnline && !state.isCustomPlaytest && isWin
        ? buildSharePayload({ isWin, stars, elapsedSec: state.sim.elapsed, dailyStatus })
        : null;
    btnShareResult.classList.toggle('hidden', state.isOnline || state.isCustomPlaytest || !isWin);
  }

  if (state.isOnline) {
    const isHost = state.onlineRole === 'host';
    btnNextArena.classList.add('hidden');
    btnRematch.classList.toggle('hidden', !isHost);
    btnRematch.classList.add('modal-primary', 'play-cta');
    btnRematch.classList.remove('glass-btn');
    if (btnGameoverLobby) btnGameoverLobby.classList.toggle('hidden', !isHost);
    btnGameoverSetup.textContent = 'Leave Room';
  } else if (state.isCustomPlaytest) {
    btnRematch.classList.remove('hidden');
    btnRematch.classList.add('modal-primary', 'play-cta');
    btnRematch.classList.remove('glass-btn');
    btnNextArena.classList.add('hidden');
    if (btnGameoverLobby) btnGameoverLobby.classList.add('hidden');
    btnGameoverSetup.textContent = 'Back to Builder';
  } else {
    btnRematch.classList.remove('hidden');
    if (btnGameoverLobby) btnGameoverLobby.classList.add('hidden');
    btnGameoverSetup.textContent = 'Main Menu';
    const progress = loadProgress();
    const curIdx = MAPS.findIndex((m) => m.id === state.mapId);
    const nextMap = curIdx >= 0 && curIdx < MAPS.length - 1 ? MAPS[curIdx + 1] : null;
    const nextUnlocked =
      nextMap &&
      isChapterUnlocked(progress, nextMap.chapter || 'chapter_1', {
        devOverride: state.devUnlockChapters,
      });
    const hasNext = Boolean(isWin && !state.isDailyMatch && nextUnlocked);
    btnNextArena.classList.toggle('hidden', !hasNext);
    btnRematch.classList.toggle('modal-primary', !hasNext);
    btnRematch.classList.toggle('play-cta', !hasNext);
    btnRematch.classList.toggle('glass-btn', hasNext);
  }

  if (isWin) {
    particles.spawnVictoryFireworks(
      state.sim.arenaWidth || 1600,
      state.sim.arenaHeight || 960,
      COLORS[state.playerFaction]
    );
  }

  screenGameoverEl.classList.remove('hidden');
}

function syncHud() {
  if (!state.sim) return;
  hudTimerEl.textContent = formatTime(state.sim.elapsed);

  const activeSet = new Set(state.sim.activeFactions || ['red', 'yellow', 'blue']);
  const summary = state.sim.getFactionSummary();
  const r = activeSet.has('red') ? summary.red.troops : 0;
  const y = activeSet.has('yellow') ? summary.yellow.troops : 0;
  const b = activeSet.has('blue') ? summary.blue.troops : 0;
  const total = Math.max(1, r + y + b);

  barRedEl.style.width = `${(r / total) * 100}%`;
  barYellowEl.style.width = `${(y / total) * 100}%`;
  barBlueEl.style.width = `${(b / total) * 100}%`;

  countRedEl.textContent = `${r}`;
  countYellowEl.textContent = `${y}`;
  countBlueEl.textContent = `${b}`;

  chipRedEl.classList.toggle('hidden', !activeSet.has('red'));
  chipYellowEl.classList.toggle('hidden', !activeSet.has('yellow'));
  chipBlueEl.classList.toggle('hidden', !activeSet.has('blue'));

  chipRedEl.classList.toggle('eliminated', summary.red.towers === 0 && r === 0);
  chipYellowEl.classList.toggle('eliminated', summary.yellow.towers === 0 && y === 0);
  chipBlueEl.classList.toggle('eliminated', summary.blue.towers === 0 && b === 0);

  // Sync Prism Momentum / Overdrive Meter (crystal-clear active buff copy)
  const pm = state.sim.momentum?.[state.playerFaction];
  if (pm) {
    const odDur = SIM_CONFIG.overdriveDuration || 6.5;
    if (pm.overdriveLeft > 0) {
      const pct = Math.max(0, Math.min(100, (pm.overdriveLeft / odDur) * 100));
      momentumFillEl.style.width = `${pct}%`;
      momentumLabelEl.textContent = `OVERDRIVE ${pm.overdriveLeft.toFixed(1)}s · +28% SPAWN`;
      momentumWrapEl.classList.add('overdrive');
    } else {
      const val = Math.max(0, Math.min(100, Math.round(pm.value || 0)));
      momentumFillEl.style.width = `${val}%`;
      momentumLabelEl.textContent = `OVERDRIVE ${val}%`;
      momentumWrapEl.classList.remove('overdrive');
    }
  }

  // Sync contextual STOP RALLY pill whenever 1+ player supply lines are active
  if (btnClearRally) {
    let activeRallies = 0;
    const towers = state.sim.towers || [];
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if (t.owner === state.sim.playerFaction && t.rallyTargetId != null) {
        activeRallies++;
      }
    }
    btnClearRally.classList.toggle('hidden', activeRallies === 0);
    if (activeRallies > 0) {
      btnClearRally.textContent = activeRallies > 1 ? `✕ STOP (${activeRallies})` : '✕ STOP';
    }
  }

  // Auto-dismiss first-wave control hint after first command (outside tutorial)
  if (
    !state.isTutorial &&
    !state.hintDismissed &&
    ((state.sim.stats.wavesSentByPlayer || 0) > 0 || (state.sim.stats.upgradesByPlayer || 0) > 0) &&
    !controlHintEl.classList.contains('hidden')
  ) {
    state.hintDismissed = true;
    controlHintEl.style.opacity = '0';
    setTimeout(() => {
      controlHintEl.classList.add('hidden');
    }, 340);
  }
}

function handleMatchEvents(events) {
  particles.ingestEvents(events, state.playerFaction);
  audio.ingestEvents(events, state.playerFaction, state.sim?.arenaWidth || 1600);

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.type === 'clash') {
      state.combatHeat = Math.min(1, state.combatHeat + 0.035);
    } else if (ev.type === 'mortar_hit') {
      state.combatHeat = Math.min(1, state.combatHeat + 0.09);
      renderer.addShake(ev.owner === state.playerFaction || ev.targetOwner === state.playerFaction ? 0.16 : 0.08);
    } else if (ev.type === 'capture') {
      state.combatHeat = Math.min(1, state.combatHeat + 0.22);
      renderer.addShake(ev.newOwner === state.playerFaction ? 0.36 : 0.18);
    } else if (ev.type === 'upgrade') {
      if (ev.faction === state.playerFaction) renderer.addShake(0.22);
    } else if (ev.type === 'launch') {
      if (ev.faction === state.playerFaction && (ev.chainLength || 1) >= 3) {
        renderer.addShake(0.14);
      }
    } else if (ev.type === 'overdrive_start') {
      renderer.addShake(ev.faction === state.playerFaction ? 0.55 : 0.25);
      if (!state.isTutorial) {
        if (ev.faction === state.playerFaction) {
          showToast('OVERDRIVE · +28% SPAWN!', COLORS[ev.faction]);
        } else {
          showToast(`${FACTION_LABELS[ev.faction]} OVERDRIVE!`, COLORS[ev.faction]);
        }
      }
    } else if (ev.type === 'eliminated') {
      if (ev.faction !== state.playerFaction) {
        renderer.addShake(0.58);
        if (!state.isTutorial) {
          showToast(`${FACTION_LABELS[ev.faction]} Eliminated!`, COLORS[ev.faction]);
        }
      } else if (state.isOnline && state.sim?.status === 'playing' && !state.onlineSpectating) {
        state.onlineSpectating = true;
        pointer.reset();
        updateOnlineHudPill();
        showToast('Eliminated — Spectating Finale', COLORS.yellow);
      }
    } else if (ev.type === 'game_over' && !state.isTutorial) {
      if (state.isOnline && state.onlineRole === 'host') {
        mpSession.queueHostEvents([ev]);
        mpSession.tickHostSync(0, state.sim, true);
      }
      showGameOver();
    }
  }
}

// =========================================================================
// EVENT WIRING
// =========================================================================
colorPickerEl.querySelectorAll('.faction-orb').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    state.playerFaction = btn.dataset.color;
    audio.playOrbSelect(state.playerFaction);
    updateColorSelectionUI();
    buildMapPicker();
  });
});

if (modePickerEl) {
  modePickerEl.querySelectorAll('.mode-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      state.matchMode = btn.dataset.mode === '1v1' ? '1v1' : '3way';
      state.isDailyMatch = false;
      updateModeSelectionUI();
      buildMapPicker();
    });
  });
}

difficultyPickerEl.querySelectorAll('.diff-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    state.difficulty = btn.dataset.difficulty;
    updateDifficultySelectionUI();
    buildMapPicker();
  });
});

ratioPickerEl.querySelectorAll('.ratio-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    state.sendFraction = Number(btn.dataset.ratio) || 0.5;
    pointer.setSendFraction(state.sendFraction);
    updateRatioUI();
    if (state.isTutorial && state.tutorial) {
      state.tutorial.notifyAction({ type: 'ratio_change', sendFraction: state.sendFraction });
      syncTutorialHud();
    }
  });
});

btnRally.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  state.rallyMode = !state.rallyMode;
  pointer.setRallyMode(state.rallyMode);
  updateRallyUI();
});

if (btnClearRally) {
  btnClearRally.addEventListener('click', () => {
    audio.unlock();
    const cleared = pointer.clearActiveRallies();
    if (cleared > 0) {
      syncHud();
    }
  });
}

btnSelectAll.addEventListener('click', () => {
  audio.unlock();
  pointer.selectAllFriendly();
});

btnPlay.addEventListener('click', () => {
  if (!hasSeenOnboarding() && !state.loadedFromChallengeUrl && screenOnboardingEl) {
    audio.unlock();
    audio.playUiClick();
    screenOnboardingEl.classList.remove('hidden');
    return;
  }
  startMatch();
});

if (btnOnboardTutorial) {
  btnOnboardTutorial.addEventListener('click', () => {
    markOnboardingSeen();
    if (screenOnboardingEl) screenOnboardingEl.classList.add('hidden');
    startTutorial();
  });
}

if (btnOnboardSkip) {
  btnOnboardSkip.addEventListener('click', () => {
    markOnboardingSeen();
    if (screenOnboardingEl) screenOnboardingEl.classList.add('hidden');
    startMatch();
  });
}

if (screenOnboardingEl) {
  screenOnboardingEl.addEventListener('click', (e) => {
    if (e.target === screenOnboardingEl) {
      screenOnboardingEl.classList.add('hidden');
    }
  });
}

if (btnDaily) btnDaily.addEventListener('click', startDailyChallenge);
if (btnShareResult) btnShareResult.addEventListener('click', shareVictoryResult);
if (btnTutorial) btnTutorial.addEventListener('click', () => { markOnboardingSeen(); startTutorial(); });
if (btnTitleGuide) btnTitleGuide.addEventListener('click', () => openGuide('start'));
if (btnHudGuide) btnHudGuide.addEventListener('click', () => openGuide('playing'));
if (momentumWrapEl) {
  const showOverdriveTip = () => {
    audio.unlock();
    showToast('Overdrive (100%): +28% spawn, +22% speed & extra shields (6.5s)', 'overdrive', 3200);
  };
  momentumWrapEl.addEventListener('click', showOverdriveTip);
  momentumWrapEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      showOverdriveTip();
    }
  });
}
if (btnSettingsGuide) btnSettingsGuide.addEventListener('click', () => openGuide('settings'));
if (btnCloseGuide) btnCloseGuide.addEventListener('click', closeGuide);
if (btnGuideGotit) btnGuideGotit.addEventListener('click', closeGuide);
if (btnGuideTutorial) btnGuideTutorial.addEventListener('click', startTutorial);

if (guideInputToggleEl) {
  guideInputToggleEl.querySelectorAll('.mini-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      setGuideInputMode(btn.dataset.inputMode);
    });
  });
}

if (screenGuideEl) {
  screenGuideEl.addEventListener('click', (e) => {
    if (e.target === screenGuideEl) {
      closeGuide();
    }
  });
}

if (btnTutSkip) {
  btnTutSkip.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    if (state.tutorial) state.tutorial.skip();
    openStartScreen();
  });
}

if (btnTutPlayClassic) {
  btnTutPlayClassic.addEventListener('click', () => {
    state.mapId = MAPS[0].id;
    startMatch();
  });
}

if (btnTutBackTitle) {
  btnTutBackTitle.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    openStartScreen();
  });
}

btnStartSettings.addEventListener('click', () => openSettings('start'));
btnPause.addEventListener('click', () => openSettings('playing'));
btnCloseSettings.addEventListener('click', closeSettings);
btnResume.addEventListener('click', closeSettings);
btnRestartMatch.addEventListener('click', () => {
  if (state.isTutorial) startTutorial();
  else if (state.isDailyMatch) startDailyChallenge();
  else if (state.isCustomPlaytest && state.customPlaytestMap) {
    startMatch({
      customMapDef: state.customPlaytestMap,
      modeOverride: state.customPlaytestOpts?.mode,
      difficultyOverride: state.customPlaytestOpts?.difficulty,
      seedOverride: state.activeMatchSeed,
    });
  } else startMatch({ seedOverride: state.activeMatchSeed });
});
btnBackSetup.addEventListener('click', () => {
  if (state.isCustomPlaytest) openArenaBuilder({ preserveCurrent: true });
  else openStartScreen();
});
btnRematch.addEventListener('click', () => {
  if (state.isOnline) {
    if (state.onlineRole === 'host') {
      mpSession.hostRematch();
    }
    return;
  }
  if (state.isDailyMatch) startDailyChallenge();
  else if (state.isCustomPlaytest && state.customPlaytestMap) {
    startMatch({
      customMapDef: state.customPlaytestMap,
      modeOverride: state.customPlaytestOpts?.mode,
      difficultyOverride: state.customPlaytestOpts?.difficulty,
    });
  } else startMatch({ seedOverride: isRandomMapId(state.mapId) ? state.randomSeed : null });
});
if (btnGameoverLobby) {
  btnGameoverLobby.addEventListener('click', () => {
    if (state.isOnline && state.onlineRole === 'host') {
      mpSession.hostReturnToLobby();
    }
  });
}
btnGameoverSetup.addEventListener('click', () => {
  if (state.isCustomPlaytest) openArenaBuilder({ preserveCurrent: true });
  else openStartScreen();
});

btnNextArena.addEventListener('click', () => {
  const curIdx = MAPS.findIndex((m) => m.id === state.mapId);
  if (curIdx >= 0 && curIdx < MAPS.length - 1) {
    const nextMap = MAPS[curIdx + 1];
    state.mapId = nextMap.id;
    state.chapterId = nextMap.chapter || 'chapter_1';
  }
  state.isDailyMatch = false;
  startMatch();
});

// Clicking dimmed backdrop outside modal closes Settings cleanly (QA P2 fix)
screenSettingsEl.addEventListener('click', (e) => {
  if (e.target === screenSettingsEl) {
    closeSettings();
  }
});

// Feedback modal event bindings
if (btnSettingsFeedback) {
  btnSettingsFeedback.addEventListener('click', () => openFeedbackModal('settings'));
}
if (btnCloseFeedback) btnCloseFeedback.addEventListener('click', closeFeedbackModal);
if (btnFeedbackCancel) btnFeedbackCancel.addEventListener('click', closeFeedbackModal);
if (btnFeedbackDone) btnFeedbackDone.addEventListener('click', closeFeedbackModal);
if (btnFeedbackAnother) {
  btnFeedbackAnother.addEventListener('click', () => {
    audio.playUiClick();
    resetFeedbackFormView();
    feedbackMessageInput?.focus();
  });
}
if (screenFeedbackEl) {
  screenFeedbackEl.addEventListener('click', (e) => {
    if (e.target === screenFeedbackEl) {
      closeFeedbackModal();
    }
  });
}
if (feedbackCatPickerEl) {
  feedbackCatPickerEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.feedback-cat-btn');
    if (!btn) return;
    audio.unlock();
    audio.playUiClick();
    setFeedbackCategory(btn.dataset.category);
  });
}
if (feedbackMessageInput) {
  feedbackMessageInput.addEventListener('input', () => {
    updateFeedbackCharCount();
    if (feedbackStatusEl && !feedbackStatusEl.classList.contains('hidden')) {
      setFeedbackStatus('');
    }
  });
}
if (feedbackFormEl) {
  feedbackFormEl.addEventListener('submit', submitFeedback);
}
if (btnFeedbackCopy) {
  btnFeedbackCopy.addEventListener('click', async () => {
    audio.unlock();
    audio.playUiClick();
    const message = (feedbackMessageInput?.value || '').trim();
    const author = (feedbackAuthorInput?.value || '').trim().slice(0, 40);
    const meta = buildFeedbackDiagnostics();
    const text = formatFeedbackPlainText({
      category: state.feedbackCategory || 'bug',
      author,
      message,
      meta,
    });
    try {
      await navigator.clipboard.writeText(text);
      btnFeedbackCopy.textContent = 'COPIED!';
      setTimeout(() => {
        if (btnFeedbackCopy) btnFeedbackCopy.textContent = 'COPY REPORT';
      }, 1800);
    } catch {
      setFeedbackStatus('Copy blocked by browser — tap Open on GitHub or select your text manually.', true);
    }
  });
}

function updateHapticsUI(enabled) {
  if (!btnHapticsToggle) return;
  btnHapticsToggle.classList.toggle('active', Boolean(enabled));
  btnHapticsToggle.setAttribute('aria-pressed', String(Boolean(enabled)));
  btnHapticsToggle.textContent = enabled ? 'ON' : 'OFF';
}

function updateThemeUI(theme) {
  const safe = theme === 'light' ? 'light' : 'dark';
  state.theme = safe;
  document.body.dataset.theme = safe;
  renderer.setTheme(safe);
  arenaBuilder?.setTheme(safe);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', safe === 'light' ? '#F4F5F8' : '#05070E');
  }
  if (themePickerEl) {
    themePickerEl.querySelectorAll('.mini-seg-btn').forEach((btn) => {
      const active = btn.dataset.theme === safe;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
}

function updateBackgroundStyleUI(style) {
  const valid = ['blank', 'minimal', 'normal', 'vibrant'];
  const safe = valid.includes(style) ? style : 'normal';
  state.backgroundStyle = safe;
  renderer.setBackgroundStyle(safe);
  if (bgStylePickerEl) {
    bgStylePickerEl.querySelectorAll('.mini-seg-btn').forEach((btn) => {
      const active = btn.dataset.bgStyle === safe;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
}

function updateColorblindUI(enabled) {
  const on = Boolean(enabled);
  state.colorblindMode = on;
  renderer.setColorblindMode(on);
  document.body.classList.toggle('colorblind-mode', on);
  if (btnColorblindToggle) {
    btnColorblindToggle.classList.toggle('active', on);
    btnColorblindToggle.setAttribute('aria-pressed', String(on));
    btnColorblindToggle.textContent = on ? 'ON' : 'OFF';
  }
}

const testButton = document.getElementById('test-progress');
const exitTest = document.getElementById('leave-test');
function toggleTestProfile() {
  if (testProfile) {
    const { chapterId, mapId, devUnlockChapters } = testProfile;
    Object.assign(state, { chapterId, mapId, devUnlockChapters });
    testProfile = null;
  } else {
    const { chapterId, mapId, devUnlockChapters } = state;
    testProfile = { chapterId, mapId, devUnlockChapters, seen: {} };
    state.devUnlockChapters = false;
    state.chapterId = CHAPTERS[0].id;
    state.mapId = MAPS[0].id;
  }
  useTestProgress(!!testProfile);
  exitTest.hidden = !testProfile;
  testButton.textContent = testProfile ? 'EXIT' : 'START';
  testButton.setAttribute('aria-pressed', String(!!testProfile));
  updateDevUnlockUI();
  buildMapPicker();
  updateDailyCtaUI();
  showToast(testProfile ? 'Temporary progress · No saved wins' : 'Your progress restored', COLORS.yellow);
}
testButton.addEventListener('click', toggleTestProfile);
exitTest.addEventListener('click', toggleTestProfile);

function updateDevUnlockUI() {
  const showDev = Boolean(state.devUnlockRevealed || state.devUnlockChapters);
  if (settingsDevRowEl) {
    settingsDevRowEl.classList.toggle('hidden', !showDev);
  }
  document.getElementById('test-progress-row').classList.toggle('hidden', !showDev || state.settingsOpenedFrom !== 'start');
  document.getElementById('settings-workshop-row').classList.toggle('hidden', !showDev || state.settingsOpenedFrom !== 'start');
  document.getElementById('settings-lab-row').classList.toggle('hidden', !showDev || state.settingsOpenedFrom !== 'start');
  if (settingsDevBuilderRowEl) {
    settingsDevBuilderRowEl.classList.toggle('hidden', !showDev);
  }
  if (btnDevUnlockChapters) {
    const on = Boolean(state.devUnlockChapters);
    btnDevUnlockChapters.classList.toggle('active', on);
    btnDevUnlockChapters.setAttribute('aria-pressed', String(on));
    btnDevUnlockChapters.textContent = on ? 'ON' : 'OFF';
  }
}

function applySavedSettings() {
  const saved = loadSettings();
  audio.setSfxVolume(saved.sfxVolume);
  audio.setAmbientVolume(saved.ambientVolume);
  audio.setMuted(saved.muted);
  pointer.setHapticsEnabled(saved.hapticsEnabled);
  updateThemeUI(saved.theme);
  updateBackgroundStyleUI(saved.backgroundStyle);
  updateColorblindUI(saved.colorblindMode);
  state.devUnlockChapters = loadDevUnlockChapters();
  if (state.devUnlockChapters) state.devUnlockRevealed = true;
  updateDevUnlockUI();
  state.playerName = saved.playerName || '';
  if (mpNameInput) mpNameInput.value = state.playerName;

  const sfxPct = Math.round(saved.sfxVolume * 100);
  const ambPct = Math.round(saved.ambientVolume * 100);
  if (sliderVolume) {
    sliderVolume.value = String(sfxPct);
    sliderVolume.style.setProperty('--slider-pct', `${sfxPct}%`);
  }
  if (labelVolume) labelVolume.textContent = `${sfxPct}%`;
  if (sliderAmbient) {
    sliderAmbient.value = String(ambPct);
    sliderAmbient.style.setProperty('--slider-pct', `${ambPct}%`);
  }
  if (labelAmbient) labelAmbient.textContent = `${ambPct}%`;
  updateHapticsUI(saved.hapticsEnabled);
  updateMuteUI();
}

let settingsTitleTaps = 0;
let settingsTitleTapTimer = null;
if (settingsTitleEl) {
  settingsTitleEl.addEventListener('click', () => {
    settingsTitleTaps += 1;
    clearTimeout(settingsTitleTapTimer);
    if (settingsTitleTaps >= 5) {
      settingsTitleTaps = 0;
      state.devUnlockRevealed = true;
      updateDevUnlockUI();
      showToast('Developer options shown in Settings', COLORS.blue);
      return;
    }
    settingsTitleTapTimer = setTimeout(() => {
      settingsTitleTaps = 0;
    }, 3000);
  });
}

if (btnDevUnlockChapters) {
  btnDevUnlockChapters.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    const next = !state.devUnlockChapters;
    state.devUnlockChapters = testProfile ? next : saveDevUnlockChapters(next);
    state.devUnlockRevealed = true;
    updateDevUnlockUI();
    buildMapPicker();
    showToast(
      next ? 'Dev Unlock ON — All Chapters open' : 'Dev Unlock OFF — Earned progress restored',
      next ? COLORS.blue : COLORS.yellow
    );
  });
}

// Keep test controls out of ordinary matches and off the startup path.
document.getElementById('btn-lab').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const { openLab } = await import('./dev/balanceLab.js');
    if (!screenSettingsEl.classList.contains('hidden') && state.settingsOpenedFrom === 'start') openLab(syncProfile);
  } catch {
    showToast('Could not load Balance Lab. Reload to retry.', COLORS.red);
  } finally {
    button.disabled = false;
  }
});

if (btnDevOpenBuilder) {
  btnDevOpenBuilder.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    openArenaBuilder({ preserveCurrent: true });
  });
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  if (!audio.muted) audio.unlock();
  updateMuteUI();
  saveSettings({ muted: audio.muted });
  if (!audio.muted) audio.playUiClick();
}

btnMute.addEventListener('click', toggleMute);
btnTitleMute.addEventListener('click', toggleMute);

if (btnHapticsToggle) {
  btnHapticsToggle.addEventListener('click', () => {
    audio.unlock();
    const next = !pointer.hapticsEnabled;
    pointer.setHapticsEnabled(next);
    updateHapticsUI(next);
    saveSettings({ hapticsEnabled: next });
    if (next) pointer._vibrate?.(12);
    audio.playUiClick();
  });
}

if (themePickerEl) {
  themePickerEl.querySelectorAll('.mini-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      const next = btn.dataset.theme === 'light' ? 'light' : 'dark';
      updateThemeUI(next);
      saveSettings({ theme: next });
    });
  });
}

if (bgStylePickerEl) {
  bgStylePickerEl.querySelectorAll('.mini-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      const valid = ['blank', 'minimal', 'normal', 'vibrant'];
      const next = valid.includes(btn.dataset.bgStyle) ? btn.dataset.bgStyle : 'normal';
      updateBackgroundStyleUI(next);
      saveSettings({ backgroundStyle: next });
    });
  });
}

if (btnColorblindToggle) {
  btnColorblindToggle.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    const next = !state.colorblindMode;
    updateColorblindUI(next);
    saveSettings({ colorblindMode: next });
  });
}

if (sliderVolume) {
  sliderVolume.addEventListener('input', () => {
    const pct = Number(sliderVolume.value);
    sliderVolume.style.setProperty('--slider-pct', `${pct}%`);
    if (labelVolume) labelVolume.textContent = `${pct}%`;
    audio.setSfxVolume(pct / 100);
    if (pct > 0 && audio.muted) {
      audio.setMuted(false);
      updateMuteUI();
    }
    if (!audio.muted && pct > 0) audio.unlock();
    saveSettings({ sfxVolume: pct / 100, muted: audio.muted });
  });
}

if (sliderAmbient) {
  sliderAmbient.addEventListener('input', () => {
    const pct = Number(sliderAmbient.value);
    sliderAmbient.style.setProperty('--slider-pct', `${pct}%`);
    if (labelAmbient) labelAmbient.textContent = `${pct}%`;
    audio.setAmbientVolume(pct / 100);
    if (pct > 0 && audio.muted) {
      audio.setMuted(false);
      updateMuteUI();
    }
    if (!audio.muted && pct > 0) audio.unlock();
    saveSettings({ ambientVolume: pct / 100, muted: audio.muted });
  });
}

window.addEventListener('pointermove', (e) => {
  renderer.setCursorScreen(e.clientX, e.clientY);
});

window.addEventListener('keydown', (e) => {
  // Ignore global gameplay hotkeys while typing inside inputs (e.g. player name / room code / feedback)
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    if (e.key === 'Escape') {
      if (screenFeedbackEl && !screenFeedbackEl.classList.contains('hidden')) {
        closeFeedbackModal();
      } else if (screenMultiplayerEl && !screenMultiplayerEl.classList.contains('hidden')) {
        closeOnlineModal();
      }
    }
    return;
  }

  // Escape ALWAYS closes Feedback, Online, Onboarding, Guide, or Settings modal cleanly
  if (e.key === 'Escape') {
    if (screenFeedbackEl && !screenFeedbackEl.classList.contains('hidden')) {
      closeFeedbackModal();
      return;
    }
    if (screenMultiplayerEl && !screenMultiplayerEl.classList.contains('hidden')) {
      closeOnlineModal();
      return;
    }
    if (screenOnboardingEl && !screenOnboardingEl.classList.contains('hidden')) {
      screenOnboardingEl.classList.add('hidden');
      return;
    }
    if (screenGuideEl && !screenGuideEl.classList.contains('hidden')) {
      closeGuide();
      return;
    }
    if (!screenSettingsEl.classList.contains('hidden')) {
      closeSettings();
      return;
    }
    if (state.screen === 'playing') {
      openSettings('playing');
      return;
    }
  }

  // '?' or 'H' toggles Field Guide cleanly from Title Screen or active match
  if (e.key === '?' || e.key === 'h' || e.key === 'H') {
    if (screenGuideEl && !screenGuideEl.classList.contains('hidden')) {
      closeGuide();
      return;
    }
    if (state.screen === 'start') {
      openGuide('start');
      return;
    }
    if (state.screen === 'playing') {
      openGuide('playing');
      return;
    }
  }

  if (e.key === 'p' || e.key === 'P') {
    if (screenGuideEl && !screenGuideEl.classList.contains('hidden')) {
      closeGuide();
    } else if (!screenSettingsEl.classList.contains('hidden')) {
      closeSettings();
    } else if (state.screen === 'playing') {
      openSettings('playing');
    }
    return;
  }

  if (state.screen !== 'playing') return;

  if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if (e.key === '1') {
    state.sendFraction = 0.5;
    pointer.setSendFraction(0.5);
    updateRatioUI();
    audio.playUiClick();
  } else if (e.key === '2') {
    state.sendFraction = 0.75;
    pointer.setSendFraction(0.75);
    updateRatioUI();
    audio.playUiClick();
    if (state.isTutorial && state.tutorial) {
      state.tutorial.notifyAction({ type: 'ratio_change', sendFraction: 0.75 });
      syncTutorialHud();
    }
  } else if (e.key === '3') {
    state.sendFraction = 1.0;
    pointer.setSendFraction(1.0);
    updateRatioUI();
    audio.playUiClick();
    if (state.isTutorial && state.tutorial) {
      state.tutorial.notifyAction({ type: 'ratio_change', sendFraction: 1.0 });
      syncTutorialHud();
    }
  } else if (e.key === 'a' || e.key === 'A') {
    pointer.selectAllFriendly();
  } else if (e.key === 'u' || e.key === 'U') {
    pointer.upgradeSelectedOrHovered();
  } else if (e.key === 'q' || e.key === 'Q' || e.key === 'Tab') {
    e.preventDefault();
    state.rallyMode = !state.rallyMode;
    pointer.setRallyMode(state.rallyMode);
    updateRallyUI();
    audio.playUiClick();
  } else if (e.key === 'R' && e.shiftKey && !state.isOnline) {
    if (state.isTutorial) startTutorial();
    else if (state.isDailyMatch) startDailyChallenge();
    else startMatch();
  }
});

document.addEventListener('visibilitychange', () => {
  audio.handleVisibilityChange(document.hidden);
});

function handleViewportLayoutChange() {
  renderer.resize();
  const desired = renderer.getDesiredLayout();
  if (state.sim && typeof state.sim.setLayoutMode === 'function' && state.sim.layout !== desired) {
    state.sim.setLayoutMode(desired);
    pointer.reset();
  }
}

window.addEventListener('resize', handleViewportLayoutChange);
window.addEventListener('orientationchange', () => {
  setTimeout(handleViewportLayoutChange, 60);
});

function stepHostOnlineSimulation(rawDt) {
  if (!state.sim || state.screen !== 'playing' || !state.isOnline || state.onlineRole !== 'host') {
    return;
  }
  const safeDt = Math.min(0.08, Math.max(0, rawDt));
  if (state.introCountdown > 0) {
    state.introCountdown = Math.max(0, state.introCountdown - safeDt);
    if (state.introCountdown > 0.35) {
      mpSession.tickHostSync(safeDt, state.sim);
      return;
    }
    if (!state.introFightAnnounced) {
      state.introFightAnnounced = true;
      if (introBannerEl && introBannerTextEl && introBannerSubEl) {
        introBannerEl.classList.add('fight-pop');
        introBannerTextEl.textContent = 'FIGHT!';
        introBannerSubEl.textContent = 'Capture the arena';
      }
      audio.playTutorialStepComplete?.();
    }
    if (state.introCountdown <= 0.001 && introBannerEl) {
      introBannerEl.classList.add('hidden');
    }
  } else if (introBannerEl && !introBannerEl.classList.contains('hidden')) {
    introBannerEl.classList.add('hidden');
  }

  state.accumulator += safeDt;
  const fixedDt = SIM_CONFIG.fixedDt || 1 / 60;
  let substeps = 0;
  while (state.accumulator >= fixedDt && substeps < 6) {
    state.sim.step(fixedDt);
    state.accumulator -= fixedDt;
    substeps++;

    const events = state.sim.drainEvents();
    if (events.length > 0) {
      mpSession.queueHostEvents(events);
      handleMatchEvents(events);
    }
  }
  mpSession.tickHostSync(safeDt, state.sim);
  state.combatHeat = Math.max(0, state.combatHeat - safeDt * 0.22);
  audio.setAmbientActive(state.screen === 'playing', state.combatHeat);
  particles.step(safeDt);
  syncHud();
}

// Keep online Host simulation & 20 Hz snapshots alive even if the Host tab is briefly backgrounded
let lastHostTickMs = 0;
setInterval(() => {
  if (!state.isOnline || state.onlineRole !== 'host' || state.screen !== 'playing' || !state.sim) {
    return;
  }
  const now = performance.now();
  if (now - lastHostTickMs >= 85) {
    const dt = Math.min(0.08, Math.max(0.016, (now - (lastHostTickMs || now - 50)) / 1000));
    lastHostTickMs = now;
    stepHostOnlineSimulation(dt);
  }
}, 50);

// =========================================================================
// MAIN 60Hz FIXED-TIMESTEP LOOP (RESILIENT / SELF-HEALING RAF)
// =========================================================================
let rafId = 0;
let consecutiveFrameErrors = 0;
let lastFrameErrorToastMs = 0;
const FRAME_ERROR_TOAST_COOLDOWN_MS = 15000;

function ensureAnimationLoop() {
  if (!rafId) {
    rafId = requestAnimationFrame(frame);
  }
}

function frame(now) {
  rafId = 0;
  try {
    if (!state.lastFrameTime) state.lastFrameTime = now;
    const rawDt = Math.min(0.05, Math.max(0, (now - state.lastFrameTime) / 1000));
    state.lastFrameTime = now;

    if (state.screen === 'playing' && state.sim) {
      if (state.isOnline && state.onlineRole === 'host') {
        lastHostTickMs = now;
        stepHostOnlineSimulation(rawDt);
      } else {
        let simActive = true;
        if (state.introCountdown > 0) {
          state.introCountdown = Math.max(0, state.introCountdown - rawDt);
          if (state.introCountdown > 0.35) {
            simActive = false;
          } else {
            if (!state.introFightAnnounced) {
              state.introFightAnnounced = true;
              if (introBannerEl && introBannerTextEl && introBannerSubEl) {
                introBannerEl.classList.add('fight-pop');
                introBannerTextEl.textContent = 'FIGHT!';
                introBannerSubEl.textContent = 'Capture the arena';
              }
              audio.playTutorialStepComplete?.();
            }
            if (state.introCountdown <= 0.001 && introBannerEl) {
              introBannerEl.classList.add('hidden');
            }
          }
        } else if (introBannerEl && !introBannerEl.classList.contains('hidden')) {
          introBannerEl.classList.add('hidden');
        }

        if (simActive) {
          if (state.isOnline && state.onlineRole === 'guest') {
            // Guest smoothly interpolates 20 Hz authoritative snapshots at 60fps
            state.sim.stepGuestVisuals(rawDt);
            state.combatHeat = Math.max(0, state.combatHeat - rawDt * 0.22);
            audio.setAmbientActive(state.screen === 'playing', state.combatHeat);
            particles.step(rawDt);
          } else {
            state.accumulator += rawDt;
            const fixedDt = SIM_CONFIG.fixedDt || 1 / 60;

            let substeps = 0;
            while (state.accumulator >= fixedDt && substeps < 6) {
              state.sim.step(fixedDt);
              state.accumulator -= fixedDt;
              substeps++;

              const events = state.sim.drainEvents();
              if (events.length > 0) {
                handleMatchEvents(events);
              }

              if (state.isTutorial && state.tutorial && state.screen === 'playing') {
                state.tutorialState = state.tutorial.step(fixedDt, events);
              }
            }

            if (state.isTutorial && state.tutorial && state.screen === 'playing') {
              syncTutorialHud();
            }

            state.combatHeat = Math.max(0, state.combatHeat - rawDt * 0.22);
            audio.setAmbientActive(state.screen === 'playing', state.combatHeat);
            particles.step(rawDt);
          }
        }
        syncHud();
      }
    } else if (state.screen === 'gameover' || state.screen === 'tutorial_done') {
      particles.step(rawDt);
      if (state.screen === 'tutorial_done' || state.sim?.status === 'victory') {
        state.fireworkTimer += rawDt;
        if (state.fireworkTimer >= 0.78) {
          state.fireworkTimer = 0;
          particles.spawnVictoryFireworks(
            state.sim?.arenaWidth || 1600,
            state.sim?.arenaHeight || 960,
            COLORS[state.playerFaction]
          );
        }
      }
    }

    const inputState =
      state.screen === 'playing' && state.introCountdown <= 0.35 && !state.onlineSpectating
        ? typeof pointer.getInputVisualState === 'function'
          ? pointer.getInputVisualState()
          : pointer.getDragVisualState()
        : null;

    renderer.render(state.sim, inputState, rawDt, {
      tutorialState: state.isTutorial && state.screen === 'playing' ? state.tutorialState : null,
      introCountdown: state.screen === 'playing' ? state.introCountdown : 0,
    });
    if (state.screen === 'start') drawTitle(renderer);
    consecutiveFrameErrors = 0;
  } catch (err) {
    consecutiveFrameErrors++;
    if (consecutiveFrameErrors === 1) {
      console.error('[PrimalColor] Recovered from frame error:', err);
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (
      consecutiveFrameErrors === 1 &&
      nowMs - lastFrameErrorToastMs >= FRAME_ERROR_TOAST_COOLDOWN_MS
    ) {
      lastFrameErrorToastMs = nowMs;
      try {
        showToast('Display hiccup recovered', COLORS.yellow);
      } catch (_) {}
    }
    state.accumulator = 0;
    try {
      renderer.resetContextState?.();
    } catch (_) {}
  } finally {
    ensureAnimationLoop();
  }
}

function applyUrlChallengeParams() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    if (params.get('dev') === '1') {
      state.devUnlockRevealed = true;
      state.devUnlockChapters = saveDevUnlockChapters(true);
      updateDevUnlockUI();
    }
    const joinParam = normalizeRoomCode(params.get('join'));
    if (joinParam.length === 4) {
      state.pendingJoinCode = joinParam;
      return true;
    }
    if (params.get('daily') === '1') {
      const cfg = getDailyChallengeConfig(getTodayDateKey());
      state.mapId = cfg.mapId;
      state.chapterId = getChapterForMapId(cfg.mapId);
      state.matchMode = cfg.mode;
      state.difficulty = cfg.difficulty;
      if (isRandomMapId(cfg.mapId)) state.randomSeed = cfg.seed;
      state.loadedFromChallengeUrl = true;
      showToast(`${cfg.title} Loaded — Tap DAILY to Play!`, COLORS.yellow);
      return true;
    }
    const mapParam = params.get('map');
    const modeParam = params.get('mode');
    const diffParam = params.get('diff');
    const seedParam = params.get('seed');
    let loaded = false;
    if (isRandomMapId(mapParam) || MAPS.some((m) => m.id === mapParam)) {
      state.mapId = mapParam;
      state.chapterId = getChapterForMapId(mapParam);
      loaded = true;
    }
    if (modeParam === '1v1' || modeParam === 'duel') {
      state.matchMode = '1v1';
      loaded = true;
    } else if (modeParam === '3way' || modeParam === '1v1v1') {
      state.matchMode = '3way';
      loaded = true;
    }
    if (['easy', 'normal', 'hard'].includes(diffParam)) {
      state.difficulty = diffParam;
      loaded = true;
    }
    if (seedParam && /^[A-Za-z0-9_-]{2,20}$/.test(seedParam)) {
      state.randomSeed = seedParam.toUpperCase();
      loaded = true;
    }
    if (loaded) {
      state.loadedFromChallengeUrl = true;
      showToast('Friend Challenge Loaded — Tap PLAY!', COLORS.yellow);
    }
    return loaded;
  } catch {
    return false;
  }
}

// =========================================================================
// CUT PAPER ARENA BUILDER CONTROLLER
// =========================================================================

let builderTuning = null;
async function tuneTowers() {
  const { openWorkshop } = await import('./dev/workshop.js');
  openWorkshop(syncProfile);
}
function syncProfile(profile) {
  builderTuning = profile;
  document.getElementById('btn-workshop').textContent = profile.name;
  document.getElementById('draft-workshop').textContent = profile.name;
}
document.getElementById('btn-workshop').onclick=tuneTowers;
const arenaBuilder = new ArenaBuilderUI({
  onClose: () => openStartScreen(),
  onPlaytest: (playableMap, opts = {}) => {
    startMatch({
      customMapDef: playableMap,
      modeOverride: opts.mode || '3way',
      difficultyOverride: opts.difficulty || 'normal',
    });
  },
  showToast: (text, color) => showToast(text, color),
  playClick: () => audio.playUiClick(),
});
mountWorkspace(arenaBuilder);
document.getElementById('draft-workshop').onclick=tuneTowers;

// =========================================================================
// ONLINE MULTIPLAYER SESSION & LOBBY CONTROLLER (Primal Color 3.1)
// =========================================================================

const mpSession = new MultiplayerSession({
  onRoomState: (roomState) => {
    renderMpLobby(roomState);
  },
  onMatchStart: (config, meta) => {
    startOnlineMatch(config, meta);
  },
  onSnapshot: (snap) => {
    if (!state.isOnline || state.onlineRole !== 'guest' || !state.sim) return;
    const events = state.sim.applySnapshot(snap);
    if (events.length > 0) {
      handleMatchEvents(events);
    }
    syncHud();
  },
  onGuestCommand: (faction, cmd) => {
    if (!state.isOnline || state.onlineRole !== 'host' || !state.sim || state.screen !== 'playing') {
      return;
    }
    if (state.introCountdown > 0.35 || !cmd || typeof cmd !== 'object') return;

    if (cmd.type === 'launch' && Array.isArray(cmd.sourceIds)) {
      const targetId = Number(cmd.targetId);
      const frac = Number(cmd.fraction) || SIM_CONFIG.sendFraction;
      if (Number.isInteger(targetId)) {
        state.sim.dispatchWave(faction, cmd.sourceIds.map(Number), targetId, frac);
      }
    } else if (cmd.type === 'rally') {
      const srcId = Number(cmd.sourceId);
      const targetId = cmd.targetId == null ? null : Number(cmd.targetId);
      if (Number.isInteger(srcId)) {
        state.sim.setRally(faction, srcId, targetId);
      }
    } else if (cmd.type === 'clear_rallies') {
      state.sim.clearAllRallies(faction);
    } else if (cmd.type === 'upgrade') {
      const towerId = Number(cmd.towerId);
      if (Number.isInteger(towerId)) {
        state.sim.upgradeTower(faction, towerId);
      }
    }
  },
  onGuestDisconnectedInMatch: ({ faction, notice }) => {
    if (state.sim && state.screen === 'playing') {
      state.sim.handOverFactionToAi(faction);
    }
    showToast(notice, COLORS[faction] || COLORS.yellow);
  },
  onHostDisconnected: ({ wasPlaying }) => {
    if (wasPlaying && state.sim && state.screen === 'playing') {
      state.screen = 'paused';
      pointer.reset();
      audio.setAmbientActive(false, 0);
      if (screenHostDroppedEl) screenHostDroppedEl.classList.remove('hidden');
    } else {
      mpSession.leave();
      state.isOnline = false;
      state.onlineRole = null;
      showMpEntryView('Host closed the room.', true);
      if (screenMultiplayerEl) screenMultiplayerEl.classList.remove('hidden');
      if (state.screen === 'gameover') {
        screenGameoverEl.classList.add('hidden');
        state.screen = 'start';
        screenStartEl.classList.remove('hidden');
        resetMenuScene();
      }
    }
  },
  onReturnToLobby: () => {
    state.screen = 'start';
    state.introCountdown = 0;
    state.onlineSpectating = false;
    renderer.setFlipView180(false);
    pointer.reset();
    audio.setAmbientActive(false, 0);
    hudEl.classList.add('hidden');
    screenGameoverEl.classList.add('hidden');
    screenStartEl.classList.remove('hidden');
    if (screenMultiplayerEl) screenMultiplayerEl.classList.remove('hidden');
    if (mpSession.roomState) renderMpLobby(mpSession.roomState);
    resetMenuScene();
  },
  onJoinRejected: (reason) => {
    showMpEntryView(reason, true);
  },
  onPing: (ms) => {
    if (mpLobbyPingEl) {
      mpLobbyPingEl.textContent = `${ms}ms`;
      mpLobbyPingEl.classList.remove('hidden');
    }
    updateOnlineHudPill();
  },
  onNotice: (text, faction) => {
    showToast(text, faction ? COLORS[faction] : COLORS.blue);
    if (mpLobbyStatusEl) {
      mpLobbyStatusEl.textContent = text;
      mpLobbyStatusEl.classList.remove('error');
    }
  },
});

function populateMpMapSelect() {
  if (!mpMapSelectEl) return;
  mpMapSelectEl.innerHTML = '';
  CHAPTERS.forEach((ch) => {
    const group = document.createElement('optgroup');
    group.label = `Chapter ${ch.numeral} · ${ch.name}`;
    getMapsByChapter(ch.id).forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.name;
      group.appendChild(opt);
    });
    const rndOpt = document.createElement('option');
    rndOpt.value = ch.randomMapId;
    rndOpt.textContent = `${ch.randomName} (Procedural)`;
    group.appendChild(rndOpt);
    mpMapSelectEl.appendChild(group);
  });
}

function getEffectivePlayerName(fallback = 'Commander') {
  const raw = mpNameInput ? mpNameInput.value.trim() : state.playerName;
  const cleaned = raw.slice(0, 14);
  if (cleaned) {
    state.playerName = cleaned;
    saveSettings({ playerName: cleaned });
    return cleaned;
  }
  return fallback;
}

function showMpEntryView(statusText = '', isError = false) {
  if (mpEntryViewEl) mpEntryViewEl.classList.remove('hidden');
  if (mpLobbyViewEl) mpLobbyViewEl.classList.add('hidden');
  if (mpEntryStatusEl) {
    mpEntryStatusEl.textContent =
      statusText || 'Direct encrypted P2P connection — share a 4-letter code or invite link!';
    mpEntryStatusEl.classList.toggle('error', Boolean(isError));
  }
  if (btnMpHost) btnMpHost.disabled = false;
  if (btnMpJoin) btnMpJoin.disabled = false;
}

function openOnlineModal(prefillCode = '') {
  audio.unlock();
  audio.playUiClick();
  if (screenMultiplayerEl) screenMultiplayerEl.classList.remove('hidden');
  if (mpSession.isActive && mpSession.roomState) {
    renderMpLobby(mpSession.roomState);
  } else {
    showMpEntryView();
    if (mpCodeInput && prefillCode) {
      mpCodeInput.value = normalizeRoomCode(prefillCode);
    }
  }
}

function closeOnlineModal() {
  if (!screenMultiplayerEl || screenMultiplayerEl.classList.contains('hidden')) return;
  audio.playUiClick();
  // Leaving the modal from lobby disconnects cleanly so ghost rooms don't linger
  if (mpSession.isActive && state.screen === 'start') {
    mpSession.leave();
    state.isOnline = false;
    state.onlineRole = null;
  }
  screenMultiplayerEl.classList.add('hidden');
}

function buildRoomInviteUrl(code) {
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('join', code);
  if (mpSession.transportKind === 'local') {
    params.set('mp', 'local');
  }
  return `${baseUrl}?${params.toString()}`;
}

function renderMpLobby(roomState) {
  if (!roomState) return;
  if (mpEntryViewEl) mpEntryViewEl.classList.add('hidden');
  if (mpLobbyViewEl) mpLobbyViewEl.classList.remove('hidden');

  const isHost = mpSession.isHost;
  const mySeat = mpSession.mySeat;

  if (mpRoomCodeEl) mpRoomCodeEl.textContent = roomState.roomCode;
  if (mpLobbyPingEl) {
    if (!isHost && mpSession.pingMs != null) {
      mpLobbyPingEl.textContent = `${mpSession.pingMs}ms`;
      mpLobbyPingEl.classList.remove('hidden');
    } else {
      mpLobbyPingEl.classList.add('hidden');
    }
  }

  // Render seats (2 in 1v1, 3 in 3-Way FFA with optional CPU fill)
  if (mpSeatListEl) {
    mpSeatListEl.innerHTML = '';
    const maxSeats = roomState.mode === '3way' ? 3 : 2;
    const seats = roomState.seats || [];
    for (let i = 0; i < maxSeats; i++) {
      const s = seats[i];
      const row = document.createElement('div');
      row.className = `mp-seat-row${s ? '' : ' is-empty'}`;
      if (s) {
        const isMe = s.peerId === mpSession.myPeerId;
        const tags = [];
        if (s.isHost) tags.push('<span class="mp-tag host">HOST</span>');
        if (isMe) tags.push('<span class="mp-tag">YOU</span>');
        if (!s.isHost) {
          tags.push(
            s.ready
              ? '<span class="mp-tag ready">✓ READY</span>'
              : '<span class="mp-tag">WAITING</span>'
          );
        }
        row.innerHTML = `
          <div class="mp-seat-left">
            <span class="mp-seat-dot f-${s.faction}"></span>
            <span class="mp-seat-name"></span>
          </div>
          <div class="mp-seat-tags">${tags.join('')}</div>
        `;
        row.querySelector('.mp-seat-name').textContent = s.name;
      } else {
        const isThirdCpuSlot = roomState.mode === '3way' && i === 2 && seats.length >= 2;
        row.innerHTML = `
          <div class="mp-seat-left">
            <span class="mp-seat-dot f-empty"></span>
            <span class="mp-seat-name">${
              isThirdCpuSlot ? 'Open Slot (Auto CPU Fill)' : 'Waiting for friend...'
            }</span>
          </div>
          <div class="mp-seat-tags">${
            isThirdCpuSlot ? '<span class="mp-tag cpu">CPU FILL</span>' : ''
          }</div>
        `;
      }
      mpSeatListEl.appendChild(row);
    }
  }

  // Render conflict-free color picker
  if (mpColorPickerEl) {
    const takenByOthers = new Set(
      (roomState.seats || [])
        .filter((s) => s.peerId !== mpSession.myPeerId)
        .map((s) => s.faction)
    );
    mpColorPickerEl.querySelectorAll('.mp-color-btn').forEach((btn) => {
      const col = btn.dataset.mpColor;
      const isMine = mySeat?.faction === col;
      const isTaken = takenByOthers.has(col);
      btn.classList.toggle('active', isMine);
      btn.classList.toggle('taken', isTaken);
      btn.disabled = isTaken;
    });
  }

  // Host controls vs Guest summary
  if (mpHostControlsEl) mpHostControlsEl.classList.toggle('hidden', !isHost);
  if (mpGuestSummaryEl) mpGuestSummaryEl.classList.toggle('hidden', isHost);

  if (isHost) {
    if (mpModePickerEl) {
      mpModePickerEl.querySelectorAll('.mp-seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mpMode === roomState.mode);
      });
    }
    if (mpMapSelectEl) {
      mpMapSelectEl.value = roomState.mapId;
    }
    if (btnMpReroll) {
      btnMpReroll.classList.toggle('hidden', !isRandomMapId(roomState.mapId));
    }
  } else if (mpGuestSummaryEl) {
    const mapObj = MAPS.find((m) => m.id === roomState.mapId);
    const mapName = isRandomMapId(roomState.mapId)
      ? `${getChapterById(getChapterIdForRandomMap(roomState.mapId)).randomName} (${roomState.randomSeed})`
      : mapObj?.name || roomState.mapId;
    const modeName =
      roomState.mode === '1v1' ? MODE_LABELS['1v1'].full : MODE_LABELS['3way'].full;
    mpGuestSummaryEl.textContent = `${modeName} · ${mapName}`;
  }

  // Start / Ready footer controls
  if (btnMpStart) {
    btnMpStart.classList.toggle('hidden', !isHost);
    if (isHost) {
      const check = mpSession.canHostStart();
      btnMpStart.disabled = !check.ok;
      if (mpLobbyStatusEl) {
        mpLobbyStatusEl.textContent = check.ok
          ? 'Everyone is ready — launch when you are!'
          : check.reason;
        mpLobbyStatusEl.classList.remove('error');
      }
    }
  }
  if (btnMpReady) {
    btnMpReady.classList.toggle('hidden', isHost);
    if (!isHost && mySeat) {
      btnMpReady.classList.toggle('is-ready', Boolean(mySeat.ready));
      btnMpReady.querySelector('span:last-child').textContent = mySeat.ready
        ? '✓ READY!'
        : 'READY UP';
      if (mpLobbyStatusEl) {
        mpLobbyStatusEl.textContent = mySeat.ready
          ? 'Ready! Waiting for the Host to start...'
          : 'Pick your color and tap Ready Up!';
        mpLobbyStatusEl.classList.remove('error');
      }
    }
  }
}

async function handleHostRoomClick() {
  audio.unlock();
  audio.playUiClick();
  if (btnMpHost) btnMpHost.disabled = true;
  if (btnMpJoin) btnMpJoin.disabled = true;
  if (mpEntryStatusEl) {
    mpEntryStatusEl.textContent = 'Creating room...';
    mpEntryStatusEl.classList.remove('error');
  }
  try {
    await mpSession.hostRoom({
      playerName: getEffectivePlayerName('Host'),
      mode: state.matchMode === '3way' ? '3way' : '1v1',
      mapId: state.mapId,
      randomSeed: state.randomSeed,
      preferredFaction: state.playerFaction,
      cpuDifficulty: state.difficulty,
    });
  } catch (err) {
    showMpEntryView(err?.message || 'Could not create room. Please try again.', true);
  }
}

async function handleJoinRoomClick(codeOverride = null) {
  audio.unlock();
  audio.playUiClick();
  const code = normalizeRoomCode(codeOverride != null ? codeOverride : mpCodeInput?.value);
  if (code.length !== 4) {
    showMpEntryView('Enter a valid 4-character Room Code.', true);
    return;
  }
  if (mpCodeInput) mpCodeInput.value = code;
  if (btnMpHost) btnMpHost.disabled = true;
  if (btnMpJoin) btnMpJoin.disabled = true;
  if (mpEntryStatusEl) {
    mpEntryStatusEl.textContent = `Connecting to Room ${code}...`;
    mpEntryStatusEl.classList.remove('error');
  }
  try {
    await mpSession.joinRoom(code, {
      playerName: getEffectivePlayerName('Player'),
    });
  } catch (err) {
    showMpEntryView(err?.message || `Could not join room ${code}.`, true);
  }
}

if (btnOnline) btnOnline.addEventListener('click', () => openOnlineModal());
if (btnCloseMp) btnCloseMp.addEventListener('click', closeOnlineModal);
if (btnMpHost) btnMpHost.addEventListener('click', handleHostRoomClick);
if (btnMpJoin) btnMpJoin.addEventListener('click', () => handleJoinRoomClick());

if (mpCodeInput) {
  mpCodeInput.addEventListener('input', () => {
    mpCodeInput.value = normalizeRoomCode(mpCodeInput.value);
  });
  mpCodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleJoinRoomClick();
  });
}

if (mpNameInput) {
  mpNameInput.addEventListener('change', () => {
    getEffectivePlayerName('Commander');
  });
}

if (btnMpShare) {
  btnMpShare.addEventListener('click', async () => {
    if (!mpSession.roomCode) return;
    audio.unlock();
    audio.playUiClick();
    const url = buildRoomInviteUrl(mpSession.roomCode);
    const text = `Join my Primal Color match! Room ${mpSession.roomCode}\n${url}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'Primal Color Online', text });
        showToast('Invite Shared!', COLORS.green);
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard?.writeText(url);
      showToast(`Invite Link Copied (${mpSession.roomCode})!`, COLORS.green);
    } catch {
      showToast(`Share code: ${mpSession.roomCode}`, COLORS.yellow);
    }
  });
}

if (btnMpCopy) {
  btnMpCopy.addEventListener('click', async () => {
    if (!mpSession.roomCode) return;
    audio.unlock();
    audio.playUiClick();
    try {
      await navigator.clipboard?.writeText(mpSession.roomCode);
      showToast(`Room Code ${mpSession.roomCode} Copied!`, COLORS.green);
    } catch {
      showToast(`Room Code: ${mpSession.roomCode}`, COLORS.yellow);
    }
  });
}

if (mpColorPickerEl) {
  mpColorPickerEl.querySelectorAll('.mp-color-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      mpSession.pickFaction(btn.dataset.mpColor);
    });
  });
}

if (mpModePickerEl) {
  mpModePickerEl.querySelectorAll('.mp-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      mpSession.hostSetMode(btn.dataset.mpMode);
    });
  });
}

if (mpMapSelectEl) {
  mpMapSelectEl.addEventListener('change', () => {
    audio.unlock();
    audio.playUiClick();
    mpSession.hostSetMap(mpMapSelectEl.value);
  });
}

if (btnMpReroll) {
  btnMpReroll.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    const curId = mpSession.roomState?.mapId;
    mpSession.hostSetMap(isRandomMapId(curId) ? curId : 'random', true);
    showToast(`New Seed: ${mpSession.roomState?.randomSeed || ''}`, COLORS.yellow);
  });
}

if (btnMpStart) {
  btnMpStart.addEventListener('click', () => {
    audio.unlock();
    mpSession.hostStartMatch();
  });
}

if (btnMpReady) {
  btnMpReady.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    mpSession.toggleReady();
  });
}

if (btnMpLeave) {
  btnMpLeave.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    mpSession.leave();
    state.isOnline = false;
    state.onlineRole = null;
    showMpEntryView('Left the room.');
  });
}

if (btnContinueCpu) {
  btnContinueCpu.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    if (screenHostDroppedEl) screenHostDroppedEl.classList.add('hidden');
    mpSession.leave();
    state.isOnline = false;
    state.onlineRole = null;
    state.onlineMatchConfig = null;
    if (state.sim) {
      state.sim.convertToLocalVsAi();
    }
    updateOnlineHudPill();
    state.screen = 'playing';
    state.lastFrameTime = performance.now();
    audio.setAmbientActive(true, state.combatHeat);
    showToast('Continuing locally vs CPU!', COLORS.green);
  });
}

if (btnDroppedTitle) {
  btnDroppedTitle.addEventListener('click', () => {
    if (screenHostDroppedEl) screenHostDroppedEl.classList.add('hidden');
    openStartScreen();
  });
}

window.addEventListener('beforeunload', () => {
  mpSession.leave();
});
window.addEventListener('pagehide', () => {
  mpSession.leave();
});

/**
 * Progressive Web App installation & offline Service Worker registration.
 */
function initPwa() {
  const updateBannerEl = document.getElementById('pwa-update-banner');
  const btnPwaUpdate = document.getElementById('btn-pwa-update');
  const btnPwaUpdateDismiss = document.getElementById('btn-pwa-update-dismiss');
  let waitingWorker = null;
  let userRequestedReload = false;
  let reloadingForUpdate = false;

  const handleWaitingWorker = (worker) => {
    if (!worker || !updateBannerEl || worker === waitingWorker) return;
    waitingWorker = worker;
    if (btnPwaUpdate) {
      btnPwaUpdate.disabled = false;
      btnPwaUpdate.textContent = 'UPDATE';
    }
    updateBannerEl.classList.remove('hidden');
  };

  if (btnPwaUpdate) {
    btnPwaUpdate.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      userRequestedReload = true;
      if (waitingWorker && waitingWorker.state === 'installed') {
        btnPwaUpdate.disabled = true;
        btnPwaUpdate.textContent = 'UPDATING...';
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(() => {
          if (!reloadingForUpdate) {
            reloadingForUpdate = true;
            window.location.reload();
          }
        }, 1500);
      } else {
        reloadingForUpdate = true;
        window.location.reload();
      }
    });
  }

  if (btnPwaUpdateDismiss) {
    btnPwaUpdateDismiss.addEventListener('click', () => {
      audio.playUiClick();
      updateBannerEl?.classList.add('hidden');
    });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadingForUpdate) return;
      if (!userRequestedReload) {
        // Another tab may have activated the worker. Keep this match running.
        waitingWorker = null;
        return;
      }
      reloadingForUpdate = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          if (reg.waiting && navigator.serviceWorker.controller) {
            handleWaitingWorker(reg.waiting);
          }
          const watchInstall = () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                handleWaitingWorker(installing);
              }
            });
          };
          reg.addEventListener('updatefound', watchInstall);
          watchInstall();
          const check = () => {
            if (!reg.installing) reg.update().catch(() => {});
          };
          check();
          window.addEventListener('online', check);
          // Check for genuine updates when returning to a long-lived backgrounded tab/PWA
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              check();
            }
          });
        })
        .catch(() => {
          // Ignore if served from an unsupported origin or restricted context
        });
    });
  }

  const btnInstallApp = document.getElementById('btn-install-app');
  const settingsInstallRow = document.getElementById('settings-install-row');
  const btnSettingsInstall = document.getElementById('btn-settings-install');
  const iosInstallTip = document.getElementById('ios-install-tip');

  const isStandalone =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  if (isStandalone) return;

  // Detect iOS Safari (does not fire beforeinstallprompt) to show clean Add-to-Home-Screen tip in Settings
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos && iosInstallTip) {
    iosInstallTip.classList.remove('hidden');
  }

  let deferredInstallPrompt = null;

  const triggerInstall = async () => {
    if (!deferredInstallPrompt) return;
    audio.playUiClick();
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch {
      // Ignore user dismissal
    }
    deferredInstallPrompt = null;
    btnInstallApp?.classList.add('hidden');
    settingsInstallRow?.classList.add('hidden');
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    btnInstallApp?.classList.remove('hidden');
    settingsInstallRow?.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    btnInstallApp?.classList.add('hidden');
    settingsInstallRow?.classList.add('hidden');
    iosInstallTip?.classList.add('hidden');
    showToast('Primal Color Installed!', COLORS.green);
  });

  btnInstallApp?.addEventListener('click', triggerInstall);
  btnSettingsInstall?.addEventListener('click', triggerInstall);
}

function setupCarouselDesktopScroll() {
  if (!mapPickerEl) return;

  // Vertical mouse-wheel scrolls the arena carousel horizontally when overflowing
  mapPickerEl.addEventListener(
    'wheel',
    (e) => {
      if (mapPickerEl.scrollWidth <= mapPickerEl.clientWidth) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta !== 0) {
        e.preventDefault();
        mapPickerEl.scrollLeft += delta;
      }
    },
    { passive: false }
  );

  // Left-click and drag swipe on desktop mouse without hijacking normal clicks
  let pointerDown = false;
  let dragging = false;
  let suppressClick = false;
  let startX = 0;
  let startScrollLeft = 0;

  mapPickerEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (mapPickerEl.scrollWidth <= mapPickerEl.clientWidth) return;
    pointerDown = true;
    dragging = false;
    suppressClick = false;
    startX = e.clientX;
    startScrollLeft = mapPickerEl.scrollLeft;
  });

  window.addEventListener('pointermove', (e) => {
    if (!pointerDown) return;
    const dx = e.clientX - startX;
    if (!dragging && Math.abs(dx) > 6) {
      dragging = true;
      suppressClick = true;
      mapPickerEl.classList.add('is-dragging');
    }
    if (dragging) {
      e.preventDefault();
      mapPickerEl.scrollLeft = startScrollLeft - dx;
    }
  });

  const endDrag = () => {
    if (!pointerDown) return;
    pointerDown = false;
    if (dragging) {
      dragging = false;
      mapPickerEl.classList.remove('is-dragging');
      // Clear click suppression on the next tick in case pointerup occurred off-carousel
      setTimeout(() => {
        suppressClick = false;
      }, 0);
    }
  };

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);

  mapPickerEl.addEventListener(
    'click',
    (e) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    },
    true
  );
}

/**
 * Hybrid drop-in brand asset loader (assets/brand/manifest.json).
 * Any null entry keeps the built-in HTML/SVG title, emblem, or font untouched;
 * setting a filename swaps it in cleanly once loaded (falling back on error).
 */
async function loadCustomBrandAssets() {
  if (typeof fetch !== 'function') return;
  let manifest;
  try {
    const res = await fetch('./assets/brand/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return;
    manifest = await res.json();
  } catch {
    return;
  }
  if (!manifest || typeof manifest !== 'object') return;

  const resolveBrandUrl = (file, base = './assets/brand/') =>
    /^(https?:)?\/\//.test(file) || file.startsWith('./') || file.startsWith('/')
      ? file
      : `${base}${file}`;

  const useCustomArt = () => {
    titleHero.classList.remove('orbit-ready');
    titleHero.classList.add('custom-brand');
  };

  if (typeof manifest.titleWordmark === 'string' && manifest.titleWordmark.trim()) {
    const titleEl = document.getElementById('game-title');
    if (titleEl) {
      const img = new Image();
      img.className = 'title-wordmark-img';
      img.alt = 'PRIMAL COLOR';
      img.decoding = 'async';
      img.onload = () => {
        useCustomArt();
        titleEl.textContent = '';
        titleEl.classList.add('has-custom-wordmark');
        titleEl.appendChild(img);
      };
      img.src = resolveBrandUrl(manifest.titleWordmark.trim());
    }
  }

  if (typeof manifest.emblem === 'string' && manifest.emblem.trim()) {
    const emblemWrap = document.querySelector('.prism-emblem');
    if (emblemWrap) {
      const img = new Image();
      img.className = 'emblem-custom-img';
      img.alt = '';
      img.decoding = 'async';
      img.onload = () => {
        useCustomArt();
        emblemWrap.classList.add('has-custom-emblem');
        emblemWrap.appendChild(img);
      };
      img.src = resolveBrandUrl(manifest.emblem.trim());
    }
  }

  if (manifest.hideGeoAccent === true) {
    const geoAccent = document.querySelector('.title-geo-accent');
    if (geoAccent) geoAccent.classList.add('hidden');
  }

  if (manifest.customFont && typeof FontFace === 'function') {
    const cf = manifest.customFont;
    if (typeof cf === 'string' && cf.trim()) {
      document.documentElement.style.setProperty(
        '--font-main',
        `'${cf.trim()}', 'Space Grotesk', system-ui, -apple-system, sans-serif`
      );
    } else if (typeof cf === 'object' && typeof cf.family === 'string' && cf.family.trim()) {
      const family = cf.family.trim();
      const loads = [];
      if (typeof cf.regular === 'string' && cf.regular.trim()) {
        const url = resolveBrandUrl(cf.regular.trim(), './assets/fonts/');
        loads.push(new FontFace(family, `url(${url})`, { weight: '500' }).load());
      }
      if (typeof cf.bold === 'string' && cf.bold.trim()) {
        const url = resolveBrandUrl(cf.bold.trim(), './assets/fonts/');
        loads.push(new FontFace(family, `url(${url})`, { weight: '700 800' }).load());
      }
      if (loads.length > 0) {
        Promise.all(loads)
          .then((faces) => {
            faces.forEach((face) => document.fonts.add(face));
            document.documentElement.style.setProperty(
              '--font-main',
              `'${family}', 'Space Grotesk', system-ui, -apple-system, sans-serif`
            );
          })
          .catch(() => {});
      }
    }
  }
}

// Initialize
initPwa();
audio.loadCustomManifest();
loadCustomBrandAssets();
populateMpMapSelect();
setupCarouselDesktopScroll();
renderer.resize();
applySavedSettings();
// Friendly default to Easy (full mechanics!) for brand-new visitors
if (!hasSeenOnboarding()) {
  state.difficulty = 'easy';
}
applyUrlChallengeParams();
buildMapPicker();
updateModeSelectionUI();
updateDailyCtaUI();
updateTutorialCtaUI();
updateControlHintText();
updateColorSelectionUI();
updateDifficultySelectionUI();
updateRatioUI();
updateRallyUI();
resetMenuScene();
audio.setMenuAmbientActive(true);
renderer.resize();
ensureAnimationLoop();

// Auto-open & join room when visiting a ?join=CODE invite link
if (state.pendingJoinCode) {
  const code = state.pendingJoinCode;
  state.pendingJoinCode = null;
  openOnlineModal(code);
  handleJoinRoomClick(code);
}
