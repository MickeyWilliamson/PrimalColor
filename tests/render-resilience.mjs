/**
 * Automated Node regression tests for Canvas2D render resilience & PC GPU stability:
 * 1. Throwing mid-render() cleanly unwinds ctx save/clip state (with & without ctx.reset)
 *    and the very next render() succeeds with balanced save/restore.
 * 2. towerArt.js Forge halftone dots are batched into a single path fill call,
 *    obstacle hatch stripes are batched, and maxClipDepth <= 1 globally.
 * 3. Backing canvas pixel budget caps 1080p DPR-2 PCs <= 2.6M px while preserving DPR 2 on Retina phones.
 * 4. contextlost / contextrestored recover cleanly without throwing.
 * 5. Zero NaN / Infinity / negative radii across Mortar + Chapter I–III renders
 *    (dark & light, landscape & portrait, including MAX pill & negative troop age edge cases)
 *    plus titleOrbit drawOrbit on ultra-narrow canvases.
 */

import assert from 'node:assert/strict';
import { GameSim } from '../src/sim/gameSim.js';
import { getMapsByChapter } from '../src/sim/maps.js';
import { ParticleSystem } from '../src/render/particles.js';
import { CanvasRenderer } from '../src/render/canvasRenderer.js';
import { paintTower } from '../src/render/towerArt.js';
import { drawOrbit } from '../src/render/titleOrbit.js';
import { SynthAudio } from '../src/audio/synthAudio.js';

function assertFinite(val, label) {
  assert.equal(
    typeof val === 'number' && Number.isFinite(val),
    true,
    `Expected finite number for ${label}, got ${val}`
  );
}

function createValidatingContext({ supportReset = true } = {}) {
  const stateStack = [];
  let clipDepth = 0;
  const stats = {
    saves: 0,
    restores: 0,
    clips: 0,
    maxClipDepth: 0,
    beginPaths: 0,
    fills: 0,
    strokes: 0,
    arcs: 0,
    resets: 0,
    activeSaveDepth: 0,
    activeClipDepth: 0,
  };

  let cur = { clipped: false, globalAlpha: 1, globalCompositeOperation: 'source-over' };

  const makeGrad = () => ({
    addColorStop(stop, color) {
      assertFinite(stop, 'gradient stop');
      assert.ok(stop >= 0 && stop <= 1, `gradient stop out of range: ${stop}`);
      assert.equal(typeof color, 'string');
    },
  });

  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowBlur: 0,
    shadowColor: 'transparent',
    save() {
      stats.saves++;
      stateStack.push({ clipped: cur.clipped });
      cur = { clipped: false };
      stats.activeSaveDepth = stateStack.length;
    },
    restore() {
      stats.restores++;
      if (stateStack.length === 0) {
        throw new Error('ctx.restore() called with empty save stack');
      }
      if (cur.clipped) clipDepth--;
      cur = stateStack.pop();
      stats.activeSaveDepth = stateStack.length;
      stats.activeClipDepth = clipDepth;
    },
    clip() {
      stats.clips++;
      if (!cur.clipped) {
        cur.clipped = true;
        clipDepth++;
        if (clipDepth > stats.maxClipDepth) stats.maxClipDepth = clipDepth;
        stats.activeClipDepth = clipDepth;
      }
    },
    beginPath() {
      stats.beginPaths++;
    },
    closePath() {},
    moveTo(x, y) {
      assertFinite(x, 'moveTo.x');
      assertFinite(y, 'moveTo.y');
    },
    lineTo(x, y) {
      assertFinite(x, 'lineTo.x');
      assertFinite(y, 'lineTo.y');
    },
    quadraticCurveTo(cpx, cpy, x, y) {
      assertFinite(cpx, 'quadraticCurveTo.cpx');
      assertFinite(cpy, 'quadraticCurveTo.cpy');
      assertFinite(x, 'quadraticCurveTo.x');
      assertFinite(y, 'quadraticCurveTo.y');
    },
    bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
      assertFinite(cp1x, 'bezierCurveTo.cp1x');
      assertFinite(cp1y, 'bezierCurveTo.cp1y');
      assertFinite(cp2x, 'bezierCurveTo.cp2x');
      assertFinite(cp2y, 'bezierCurveTo.cp2y');
      assertFinite(x, 'bezierCurveTo.x');
      assertFinite(y, 'bezierCurveTo.y');
    },
    arc(x, y, r, s, e) {
      stats.arcs++;
      assertFinite(x, 'arc.x');
      assertFinite(y, 'arc.y');
      assertFinite(r, 'arc.r');
      assert.ok(r >= 0, `Negative arc radius: ${r}`);
      assertFinite(s, 'arc.startAngle');
      assertFinite(e, 'arc.endAngle');
    },
    arcTo(x1, y1, x2, y2, r) {
      assertFinite(x1, 'arcTo.x1');
      assertFinite(y1, 'arcTo.y1');
      assertFinite(x2, 'arcTo.x2');
      assertFinite(y2, 'arcTo.y2');
      assertFinite(r, 'arcTo.r');
      assert.ok(r >= 0, `Negative arcTo radius: ${r}`);
    },
    ellipse(x, y, rx, ry, rot, s, e) {
      assertFinite(x, 'ellipse.x');
      assertFinite(y, 'ellipse.y');
      assertFinite(rx, 'ellipse.rx');
      assertFinite(ry, 'ellipse.ry');
      assert.ok(rx >= 0 && ry >= 0, `Negative ellipse radius: ${rx}, ${ry}`);
      assertFinite(rot, 'ellipse.rot');
      assertFinite(s, 'ellipse.s');
      assertFinite(e, 'ellipse.e');
    },
    rect(x, y, w, h) {
      assertFinite(x, 'rect.x');
      assertFinite(y, 'rect.y');
      assertFinite(w, 'rect.w');
      assertFinite(h, 'rect.h');
    },
    roundRect(x, y, w, h, r) {
      assertFinite(x, 'roundRect.x');
      assertFinite(y, 'roundRect.y');
      assertFinite(w, 'roundRect.w');
      assertFinite(h, 'roundRect.h');
      if (typeof r === 'number') assert.ok(Number.isFinite(r) && r >= 0);
    },
    fill() {
      stats.fills++;
    },
    stroke() {
      stats.strokes++;
    },
    fillRect(x, y, w, h) {
      assertFinite(x, 'fillRect.x');
      assertFinite(y, 'fillRect.y');
      assertFinite(w, 'fillRect.w');
      assertFinite(h, 'fillRect.h');
    },
    strokeRect(x, y, w, h) {
      assertFinite(x, 'strokeRect.x');
      assertFinite(y, 'strokeRect.y');
      assertFinite(w, 'strokeRect.w');
      assertFinite(h, 'strokeRect.h');
    },
    clearRect(x, y, w, h) {
      assertFinite(x, 'clearRect.x');
      assertFinite(y, 'clearRect.y');
      assertFinite(w, 'clearRect.w');
      assertFinite(h, 'clearRect.h');
    },
    fillText(_text, x, y) {
      assertFinite(x, 'fillText.x');
      assertFinite(y, 'fillText.y');
    },
    strokeText(_text, x, y) {
      assertFinite(x, 'strokeText.x');
      assertFinite(y, 'strokeText.y');
    },
    measureText(text) {
      return { width: String(text || '').length * 8 };
    },
    drawImage(_img, x, y, w, h) {
      assertFinite(x, 'drawImage.x');
      assertFinite(y, 'drawImage.y');
      if (w !== undefined) assertFinite(w, 'drawImage.w');
      if (h !== undefined) assertFinite(h, 'drawImage.h');
    },
    translate(x, y) {
      assertFinite(x, 'translate.x');
      assertFinite(y, 'translate.y');
    },
    rotate(a) {
      assertFinite(a, 'rotate.angle');
    },
    scale(x, y) {
      assertFinite(x, 'scale.x');
      assertFinite(y, 'scale.y');
    },
    transform(a, b, c, d, e, f) {
      [a, b, c, d, e, f].forEach((v, i) => assertFinite(v, `transform[${i}]`));
    },
    setTransform(a, b, c, d, e, f) {
      [a, b, c, d, e, f].forEach((v, i) => assertFinite(v, `setTransform[${i}]`));
    },
    setLineDash(arr) {
      assert.ok(Array.isArray(arr));
    },
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      assertFinite(x0, 'radial.x0');
      assertFinite(y0, 'radial.y0');
      assertFinite(r0, 'radial.r0');
      assertFinite(x1, 'radial.x1');
      assertFinite(y1, 'radial.y1');
      assertFinite(r1, 'radial.r1');
      assert.ok(r0 >= 0 && r1 >= 0, `Negative radial gradient radius: ${r0}, ${r1}`);
      return makeGrad();
    },
    createLinearGradient(x0, y0, x1, y1) {
      assertFinite(x0, 'linear.x0');
      assertFinite(y0, 'linear.y0');
      assertFinite(x1, 'linear.x1');
      assertFinite(y1, 'linear.y1');
      return makeGrad();
    },
    isContextLost() {
      return false;
    },
  };

  if (supportReset) {
    ctx.reset = () => {
      stats.resets++;
      stateStack.length = 0;
      clipDepth = 0;
      cur = { clipped: false };
      stats.activeSaveDepth = 0;
      stats.activeClipDepth = 0;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
    };
  }

  return { ctx, stats };
}

function createMockCanvas({ width = 1280, height = 720, supportReset = true } = {}) {
  const { ctx, stats } = createValidatingContext({ supportReset });
  const listeners = new Map();
  let cssW = width;
  let cssH = height;

  const canvas = {
    width: 0,
    height: 0,
    getContext() {
      return ctx;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: cssW, height: cssH, right: cssW, bottom: cssH };
    },
    setViewport(w, h) {
      cssW = w;
      cssH = h;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(type, event = {}) {
      const list = listeners.get(type) || [];
      for (const fn of list) fn(event);
    },
  };

  return { canvas, ctx, stats };
}

// Install minimal browser globals for CanvasRenderer in Node
globalThis.window = {
  devicePixelRatio: 2,
  innerWidth: 1920,
  innerHeight: 1080,
};
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');
    return createMockCanvas({ width: 128, height: 128 }).canvas;
  },
};

// =========================================================================
// 1. Mid-frame throw cleanly unwinds ctx save/clip stack (with & without ctx.reset)
// =========================================================================
for (const supportReset of [true, false]) {
  const { canvas, stats } = createMockCanvas({ width: 1280, height: 720, supportReset });
  const particles = new ParticleSystem();
  const renderer = new CanvasRenderer(canvas, particles);
  renderer.setMode('playing');

  const sim = new GameSim({
    mapId: 'split_ridge',
    mode: '3way',
    seed: 'RESIL1',
    difficulty: 'normal',
    playerFaction: 'red',
  });
  for (let i = 0; i < 60; i++) sim.step(1 / 60);

  // Inject a throw deep inside _drawLayer5Towers AFTER pushing nested save() + clip()
  const origDrawTowers = renderer._drawLayer5Towers.bind(renderer);
  let shouldThrow = true;
  renderer._drawLayer5Towers = (ctx, ...rest) => {
    if (shouldThrow) {
      shouldThrow = false;
      ctx.save();
      ctx.beginPath();
      ctx.arc(400, 400, 50, 0, Math.PI * 2);
      ctx.clip();
      ctx.save();
      ctx.globalAlpha = 0.25;
      throw new Error('Injected mid-frame render fault');
    }
    return origDrawTowers(ctx, ...rest);
  };

  assert.throws(
    () => renderer.render(sim, null, 1 / 60),
    /Injected mid-frame render fault/,
    `render() should rethrow injected fault (supportReset=${supportReset})`
  );
  assert.equal(
    stats.activeSaveDepth,
    0,
    `save stack must unwind to 0 after throw (supportReset=${supportReset})`
  );
  assert.equal(
    stats.activeClipDepth,
    0,
    `clip stack must unwind to 0 after throw (supportReset=${supportReset})`
  );
  assert.equal(
    stats.saves,
    stats.restores,
    `save/restore counts must balance after throw (supportReset=${supportReset})`
  );

  // Very next frame must render cleanly with balanced save/restore & zero leaked clips
  renderer.render(sim, null, 1 / 60);
  assert.equal(stats.activeSaveDepth, 0);
  assert.equal(stats.activeClipDepth, 0);
  assert.equal(stats.saves, stats.restores);
}

// =========================================================================
// 2. towerArt.js Forge dots are batched into 1 fill call (not 64!)
// =========================================================================
{
  const { canvas } = createMockCanvas({ width: 800, height: 600 });
  const particles = new ParticleSystem();
  const renderer = new CanvasRenderer(canvas, particles);
  const { ctx, stats } = createValidatingContext();
  paintTower(renderer, ctx, 'forge', 42, { core: '#ff384f', hi: '#ff9ca8', glow: '#ff384f' });
  // 1 offset shadow fill + 1 body fill + 1 batched halftone dot fill = 3 fills total!
  assert.equal(
    stats.fills,
    3,
    `Forge paintTower must batch halftone dots into 1 fill (expected 3 total fills, got ${stats.fills})`
  );
  assert.ok(stats.arcs >= 30, `Forge halftone should still draw circular dots (got ${stats.arcs})`);
  assert.equal(stats.activeSaveDepth, 0);
  assert.equal(stats.activeClipDepth, 0);

  // Obstacle hatch stripes must also be batched into a single stroke call per obstacle
  const obsCtx = createValidatingContext();
  renderer._drawLayer3Obstacles(obsCtx.ctx, [{ ax: 400, ay: 300, bx: 700, by: 300, radius: 14 }]);
  // 1 shadow stroke + 1 batched hatch stroke + 1 outline stroke + 2 endcap stud strokes = 5
  assert.equal(
    obsCtx.stats.strokes,
    5,
    `Obstacle hatch stripes must be batched into 1 stroke (expected 5 total strokes, got ${obsCtx.stats.strokes})`
  );
  assert.equal(obsCtx.stats.activeSaveDepth, 0);
  assert.equal(obsCtx.stats.activeClipDepth, 0);
}

// =========================================================================
// 3. Pixel budget caps 1080p DPR-2 PCs <= 2.6M px while preserving DPR 2 on phones
// =========================================================================
{
  globalThis.window.devicePixelRatio = 2;
  const { canvas } = createMockCanvas({ width: 1920, height: 1080 });
  const renderer = new CanvasRenderer(canvas, new ParticleSystem());
  assert.ok(
    canvas.width * canvas.height <= 2_605_000,
    `1080p DPR-2 PC backing buffer should stay within 2.6M px budget (got ${canvas.width}x${canvas.height} = ${canvas.width * canvas.height})`
  );
  assert.ok(canvas.width >= 1920, `1080p PC should remain crisp (got width ${canvas.width})`);

  // Retina phone portrait (390x844 @ DPR 2) keeps full 2x sharpness
  canvas.setViewport(390, 844);
  renderer.resize();
  assert.equal(renderer.dpr, 2, `Retina phone should retain full DPR 2 (got ${renderer.dpr})`);
  assert.equal(canvas.width, 780);
  assert.equal(canvas.height, 1688);
}

// =========================================================================
// 4. contextlost / contextrestored recovery & clearTransientVisuals cleanup
// =========================================================================
{
  const { canvas, stats } = createMockCanvas({ width: 1280, height: 720 });
  const renderer = new CanvasRenderer(canvas, new ParticleSystem());
  renderer.setMode('playing');
  renderer.tutorialTowers = [{ x: 100, y: 100 }];

  let prevented = false;
  canvas.dispatchEvent('contextlost', {
    preventDefault() {
      prevented = true;
    },
  });
  assert.equal(prevented, true, 'contextlost handler must call preventDefault()');
  assert.equal(renderer.contextLost, true);

  const sim = new GameSim({ mapId: 'split_ridge', mode: '3way', seed: 'LOST1', playerFaction: 'red' });
  const savesBefore = stats.saves;
  renderer.render(sim, null, 1 / 60);
  assert.equal(stats.saves, savesBefore, 'render() must skip drawing while contextLost is true');

  const oldSprites = renderer.glowSprites;
  canvas.dispatchEvent('contextrestored', {});
  assert.equal(renderer.contextLost, false);
  assert.notEqual(renderer.glowSprites, oldSprites, 'contextrestored must rebuild glowSprites');

  renderer.render(sim, null, 1 / 60);
  assert.ok(stats.saves > savesBefore, 'render() must resume drawing after contextrestored');
  assert.equal(stats.activeSaveDepth, 0);

  renderer.clearTransientVisuals();
  assert.equal(renderer.tutorialTowers, null, 'clearTransientVisuals() must clear stale tutorialTowers');
}

// =========================================================================
// 5. Full Chapter I–III + Mortar render sweep: zero NaN/negative radii, maxClipDepth <= 1
// =========================================================================
{
  const mapsToTest = [
    getMapsByChapter('chapter_1')[0],
    getMapsByChapter('chapter_2').find((m) => m.id === 'split_ridge') || getMapsByChapter('chapter_2')[0],
    getMapsByChapter('chapter_2').find((m) => m.id === 'twin_gates') || getMapsByChapter('chapter_2')[1],
    getMapsByChapter('chapter_3').find((m) => m.id === 'grand_crucible') || getMapsByChapter('chapter_3')[0],
  ].filter(Boolean);

  for (const mapDef of mapsToTest) {
    for (const [vw, vh] of [
      [1280, 720],
      [390, 844], // portrait (-90 deg camera)
    ]) {
      for (const theme of ['dark', 'light']) {
        const { canvas, stats } = createMockCanvas({ width: vw, height: vh });
        const particles = new ParticleSystem();
        const renderer = new CanvasRenderer(canvas, particles);
        renderer.setMode('playing');
        renderer.setTheme(theme);

        const sim = new GameSim({
          mapId: mapDef.id,
          mode: '3way',
          seed: 'SWEEP7',
          difficulty: 'hard',
          playerFaction: 'red',
        });

        // Advance simulation so troops, clashes, zones, and Mortar shells are live
        for (let step = 0; step < 320; step++) sim.step(1 / 60);

        // Edge cases: negative troop age (spawn pop clamp) & capped tower (MAX pill in portrait)
        if (sim.troops.length > 0) {
          sim.troops[0].age = -0.5;
        }
        const ownedTower = sim.towers.find((t) => t.owner === 'red') || sim.towers[0];
        if (ownedTower) {
          ownedTower.garrison = (ownedTower.softCap || 50) + 5;
        }

        const mortarTower = sim.towers.find((t) => t.archetype === 'mortar');
        const hoverId = mortarTower ? mortarTower.id : ownedTower?.id ?? null;
        if (mortarTower) mortarTower.owner = 'red';

        const inputState = {
          isDragging: false,
          hoverTowerId: hoverId,
          selectedTowerIds: hoverId != null ? [hoverId] : [],
          selectedTowerId: hoverId,
          sendFraction: 0.5,
          rallyMode: false,
        };

        renderer.render(sim, inputState, 1 / 60);

        assert.equal(stats.activeSaveDepth, 0, `${mapDef.id} (${vw}x${vh} ${theme}) unbalanced save stack`);
        assert.equal(stats.activeClipDepth, 0, `${mapDef.id} (${vw}x${vh} ${theme}) leaked clip`);
        assert.equal(stats.saves, stats.restores, `${mapDef.id} (${vw}x${vh} ${theme}) save/restore mismatch`);
        assert.ok(
          stats.maxClipDepth <= 1,
          `${mapDef.id} (${vw}x${vh} ${theme}) exceeded maxClipDepth <= 1 (got ${stats.maxClipDepth})`
        );
      }
    }
  }
}

// =========================================================================
// 6. titleOrbit drawOrbit handles ultra-narrow canvases without negative radii/width
// =========================================================================
{
  const { ctx } = createValidatingContext();
  let wordmarkWidth = -1;
  drawOrbit(
    ctx,
    24,
    24,
    18,
    ['#ff3347', '#ffd91a', '#1a8cff'],
    1.25,
    true,
    false,
    (size) => {
      wordmarkWidth = size;
    },
    20
  );
  assert.ok(wordmarkWidth >= 0, `drawOrbit fitted width must be >= 0 (got ${wordmarkWidth})`);
}

// =========================================================================
// 7. SynthAudio: no suspended-context voice pileup, onended node cleanup, voice cap
// =========================================================================
{
  let oscCreated = 0;
  let nodesDisconnected = 0;
  let targetCalls = 0;
  const endedCallbacks = [];

  class MockAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.destination = { connect() {}, disconnect() {} };
    }
    resume() {
      return Promise.resolve();
    }
    _param() {
      return {
        value: 0,
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
        setTargetAtTime() {
          targetCalls++;
        },
      };
    }
    _node(extra = {}) {
      return {
        connect() {},
        disconnect() {
          nodesDisconnected++;
        },
        ...extra,
      };
    }
    createGain() {
      return this._node({ gain: this._param() });
    }
    createDelay() {
      return this._node({ delayTime: this._param() });
    }
    createDynamicsCompressor() {
      return this._node({
        threshold: this._param(),
        knee: this._param(),
        ratio: this._param(),
        attack: this._param(),
        release: this._param(),
      });
    }
    createBiquadFilter() {
      return this._node({ type: 'lowpass', frequency: this._param(), Q: this._param() });
    }
    createStereoPanner() {
      return this._node({ pan: this._param() });
    }
    createBuffer(ch, len) {
      return { getChannelData: () => new Float32Array(len) };
    }
    createOscillator() {
      oscCreated++;
      const n = this._node({
        type: 'sine',
        frequency: this._param(),
        start() {},
        stop() {
          if (typeof n.onended === 'function') endedCallbacks.push(n.onended);
        },
      });
      return n;
    }
    createBufferSource() {
      const n = this._node({
        buffer: null,
        playbackRate: this._param(),
        start() {},
        stop() {
          if (typeof n.onended === 'function') endedCallbacks.push(n.onended);
        },
      });
      return n;
    }
  }

  globalThis.window.AudioContext = MockAudioContext;
  const audio = new SynthAudio();
  // Passive calls before unlock must not even create an AudioContext
  audio.playClash(false, 400, 1600);
  assert.equal(audio.ctx, null, 'Passive SFX must not auto-create AudioContext before unlock()');

  // Muted-on-load stays silent on unlock(), then unmuting + unlock() creates AudioContext
  const mutedAudio = new SynthAudio();
  mutedAudio.setMuted(true);
  mutedAudio.unlock();
  assert.equal(mutedAudio.ctx, null, 'Muted unlock() must not allocate AudioContext');
  mutedAudio.setMuted(false);
  mutedAudio.unlock();
  assert.ok(mutedAudio.ctx, 'Unmuting then calling unlock() must allocate AudioContext');

  // Unlock creates suspended context; passive SFX while suspended must NOT pile up voices
  audio.unlock();
  assert.ok(audio.ctx);
  for (let i = 0; i < 20; i++) {
    audio._voice({ freq: 440, duration: 0.1 });
  }
  assert.equal(oscCreated, 0, 'Suspended AudioContext must not accumulate scheduled oscillators');
  assert.equal(targetCalls, 0, '_ensureGraph must not spam setTargetAtTime on every voice');

  // Once running, voice cap (24) is enforced and onended disconnects all voice nodes
  audio.ctx.state = 'running';
  for (let i = 0; i < 40; i++) {
    audio._voice({ freq: 440, duration: 0.1, pan: 0.4, sendWet: 0.2 });
  }
  assert.equal(oscCreated, 24, `Active voices must be capped at 24 (got ${oscCreated})`);
  assert.equal(audio._activeVoices, 24);
  for (const cb of endedCallbacks) cb();
  assert.equal(audio._activeVoices, 0, 'Active voice count must return to 0 after onended');
  assert.ok(nodesDisconnected >= 24 * 3, `Voice nodes must disconnect onended (got ${nodesDisconnected})`);
  assert.equal(audio._panFromX(NaN, 1600), 0, '_panFromX must guard NaN');
}

// =========================================================================
// 8. Multiplayer Prism beam snapshot preserves fromX/fromY/toX/toY & color
// =========================================================================
{
  const hostSim = new GameSim({ mapId: 'split_ridge', mode: '1v1', seed: 'BEAM1', playerFaction: 'red' });
  hostSim.beams.push({
    id: 7,
    owner: 'red',
    fromX: 300,
    fromY: 400,
    toX: 520,
    toY: 410,
    color: '#FF384F',
    life: 0.2,
    maxLife: 0.22,
  });
  const snap = hostSim.exportSnapshot();
  const guestSim = new GameSim({
    mapId: 'split_ridge',
    mode: '1v1',
    seed: 'BEAM1',
    playerFaction: 'yellow',
    isMultiplayer: true,
  });
  guestSim.applySnapshot(snap);
  assert.equal(guestSim.beams.length, 1);
  assert.equal(guestSim.beams[0].fromX, 300);
  assert.equal(guestSim.beams[0].fromY, 400);
  assert.equal(guestSim.beams[0].toX, 520);
  assert.equal(guestSim.beams[0].toY, 410);
  assert.ok(guestSim.beams[0].color);

  // Ensure guest beam renders with zero NaN
  const { canvas } = createMockCanvas({ width: 1280, height: 720 });
  const renderer = new CanvasRenderer(canvas, new ParticleSystem());
  renderer.setMode('playing');
  renderer.render(guestSim, null, 1 / 60);
}

console.log('render-resilience.mjs: ALL PASS');
