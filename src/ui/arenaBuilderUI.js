/**
 * Primal Color — Arena Builder UI Coordinator
 *
 * Bridges the pure custom map model (src/sim/customMaps.js), Cut Paper canvas
 * renderer (src/render/builderRenderer.js), and gesture controller
 * (src/input/builderController.js) with the Arena Builder DOM overlay.
 */

import { COLORS } from '../config.js';
import {
  BUILDER_LIMITS,
  buildPlayableCustomMap,
  checkTowerPlacement,
  createBlankCustomMap,
  createStarterCustomMap,
  deleteCustomMap,
  getSymmetricPoints,
  getSymmetricWalls,
  loadCustomMaps,
  makeCustomMapId,
  normalizeCustomMap,
  pointToSegmentDist,
  saveCustomMap,
  serializeCustomMap,
  validateCustomMap,
} from '../sim/customMaps.js';
import { BuilderRenderer } from '../render/builderRenderer.js';
import { BuilderController } from '../input/builderController.js';

export class ArenaBuilderUI {
  constructor(options = {}) {
    this.onClose = options.onClose || (() => {});
    this.onPlaytest = options.onPlaytest || (() => {});
    this.showToast = options.showToast || (() => {});
    this.playClick = options.playClick || (() => {});

    this.screenEl = document.getElementById('screen-builder');
    this.canvasEl = document.getElementById('builder-canvas');
    this.nameInputEl = document.getElementById('builder-name-input');
    this.savedSelectEl = document.getElementById('builder-saved-select');
    this.statusPillEl = document.getElementById('builder-status-pill');

    this.btnClose = document.getElementById('btn-builder-close');
    this.btnNew = document.getElementById('btn-builder-new');
    this.btnSave = document.getElementById('btn-builder-save');
    this.btnDeleteSlot = document.getElementById('btn-builder-delete-slot');
    this.btnCopyJson = document.getElementById('btn-builder-copy');
    this.btnPlaytest = document.getElementById('btn-builder-playtest');
    this.btnUndo = document.getElementById('btn-builder-undo');
    this.btnClear = document.getElementById('btn-builder-clear');

    this.modePickerEl = document.getElementById('builder-play-mode');
    this.diffPickerEl = document.getElementById('builder-play-diff');
    this.toolBarEl = document.getElementById('builder-tool-bar');
    this.spawnModeEl = document.getElementById('builder-spawn-mode');
    this.symmetryEl = document.getElementById('builder-symmetry');

    // Contextual bottom inspector strip
    this.inspectorTowerEl = document.getElementById('builder-inspector-tower');
    this.inspectorWallEl = document.getElementById('builder-inspector-wall');
    this.inspectorTipEl = document.getElementById('builder-inspector-tip');
    this.archPickerEl = document.getElementById('builder-arch-picker');
    this.troopsMinusBtn = document.getElementById('btn-builder-troops-minus');
    this.troopsValEl = document.getElementById('builder-troops-val');
    this.troopsPlusBtn = document.getElementById('btn-builder-troops-plus');
    this.fixedRoleWrapEl = document.getElementById('builder-role-fixed');
    this.poolRoleWrapEl = document.getElementById('builder-role-pool');
    this.btnPoolToggle = document.getElementById('btn-builder-pool-toggle');
    this.randomRoleNoteEl = document.getElementById('builder-role-random');
    this.btnDeleteSelectedTower = document.getElementById('btn-builder-del-tower');
    this.btnDeleteSelectedWall = document.getElementById('btn-builder-del-wall');

    this.isOpen = false;
    this.map = createStarterCustomMap();
    this.undoStack = [];
    this.tool = 'tower'; // 'select' | 'tower' | 'wall' | 'erase'
    this.symmetry = 'none'; // 'none' | 'horizontal' | 'vertical' | 'radial3'
    this.snapGrid = true;
    this.placeArchetype = 'forge';
    this.placeTroops = 10;
    this.placeAsPool = false;
    this.selectedType = null; // null | 'tower' | 'wall'
    this.selectedIndex = -1;
    this.draggingTower = false;
    this.towerPreview = null;
    this.wallPreview = null;
    this.playMode = '3way';
    this.playDifficulty = 'normal';
    this.validation = validateCustomMap(this.map);

    this.renderer = this.canvasEl ? new BuilderRenderer(this.canvasEl) : null;
    this.controller =
      this.canvasEl && this.renderer
        ? new BuilderController(this.canvasEl, this.renderer, {
            getState: () => this._getRenderState(),
            onSelect: (type, idx) => this._handleSelect(type, idx),
            onPlaceTower: (x, y) => this._handlePlaceTower(x, y),
            onTowerHover: (pt) => this._handleTowerHover(pt),
            onTowerDragStart: () => this._handleTowerDragStart(),
            onTowerDragMove: (idx, x, y) => this._handleTowerDragMove(idx, x, y),
            onTowerDragEnd: () => this._handleTowerDragEnd(),
            onWallDragUpdate: (ax, ay, bx, by) => this._handleWallDragUpdate(ax, ay, bx, by),
            onWallCommit: (ax, ay, bx, by) => this._handleWallCommit(ax, ay, bx, by),
            onDeleteTower: (idx) => this._handleDeleteTower(idx),
            onDeleteWall: (idx) => this._handleDeleteWall(idx),
          })
        : null;

    this._onResize = () => {
      if (this.isOpen) this.render();
    };
    this._onKeyDown = (e) => this._handleKeyDown(e);

    if (this.screenEl) {
      this._bindEvents();
      const saved = loadCustomMaps();
      if (saved.length > 0) {
        this.map = normalizeCustomMap(saved[0]);
      }
      this._revalidate();
    }
  }

  setTheme(theme) {
    this.renderer?.setTheme(theme);
    if (this.isOpen) this.render();
  }

  open({ preserveCurrent = true, theme = 'dark' } = {}) {
    if (!this.screenEl) return;
    this.isOpen = true;
    this.renderer?.setTheme(theme);
    if (!preserveCurrent) {
      const saved = loadCustomMaps();
      this.map = saved.length > 0 ? normalizeCustomMap(saved[0]) : createStarterCustomMap();
      this.undoStack = [];
      this.selectedType = null;
      this.selectedIndex = -1;
    }
    this.screenEl.classList.remove('hidden');
    this.controller?.attach();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    this._refreshSavedDropdown();
    this._revalidate();
    this._syncUI();
    requestAnimationFrame(() => this.render());
  }

  close() {
    if (!this.screenEl) return;
    this.isOpen = false;
    this.towerPreview = null;
    this.wallPreview = null;
    this.draggingTower = false;
    this.screenEl.classList.add('hidden');
    this.controller?.detach();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  _bindEvents() {
    this.btnClose?.addEventListener('click', () => {
      this.playClick();
      this.close();
      this.onClose();
    });

    this.nameInputEl?.addEventListener('input', () => {
      this.map.name = this.nameInputEl.value.slice(0, 28);
    });

    this.savedSelectEl?.addEventListener('change', () => {
      const id = this.savedSelectEl.value;
      if (!id) return;
      const found = loadCustomMaps().find((m) => m.id === id);
      if (found) {
        this.playClick();
        this._pushUndo();
        this.map = normalizeCustomMap(found);
        this.selectedType = null;
        this.selectedIndex = -1;
        this._revalidate();
        this._syncUI();
        this.render();
        this.showToast(`Loaded "${this.map.name}"`, COLORS.blue);
      }
    });

    this.btnNew?.addEventListener('click', () => {
      this.playClick();
      this._pushUndo();
      this.map = createStarterCustomMap();
      this.selectedType = null;
      this.selectedIndex = -1;
      this._revalidate();
      this._syncUI();
      this.render();
      this.showToast('Started new starter arena', COLORS.blue);
    });

    this.btnSave?.addEventListener('click', () => {
      this.playClick();
      this.map.name = (this.nameInputEl?.value || '').trim().slice(0, 28) || 'Custom Arena';
      const { saved } = saveCustomMap(this.map);
      this.map = normalizeCustomMap(saved);
      this._refreshSavedDropdown();
      this._syncUI();
      this.showToast(`Saved "${this.map.name}"`, COLORS.yellow);
    });

    this.btnDeleteSlot?.addEventListener('click', () => {
      const existing = loadCustomMaps().find((m) => m.id === this.map.id);
      if (!existing) {
        this.showToast('Arena is not saved yet', COLORS.yellow);
        return;
      }
      this.playClick();
      const remaining = deleteCustomMap(this.map.id);
      this.map = remaining.length > 0 ? normalizeCustomMap(remaining[0]) : createStarterCustomMap();
      this.selectedType = null;
      this.selectedIndex = -1;
      this._refreshSavedDropdown();
      this._revalidate();
      this._syncUI();
      this.render();
      this.showToast('Deleted saved arena', COLORS.red);
    });

    this.btnCopyJson?.addEventListener('click', async () => {
      this.playClick();
      const json = serializeCustomMap(this.map);
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(json);
          this.showToast('Copied arena JSON to clipboard!', COLORS.yellow);
          return;
        }
      } catch {
        // Fallback below
      }
      window.prompt('Copy Arena JSON:', json);
    });

    this.btnUndo?.addEventListener('click', () => {
      this.playClick();
      this._undo();
    });

    this._clearArmed = false;
    this._clearArmTimer = null;
    const resetClearArm = () => {
      this._clearArmed = false;
      clearTimeout(this._clearArmTimer);
      if (this.btnClear) {
        this.btnClear.textContent = 'Clear';
        this.btnClear.classList.remove('is-confirm');
      }
    };

    this.btnClear?.addEventListener('click', () => {
      this.playClick();
      if (!this._clearArmed) {
        this._clearArmed = true;
        this.btnClear.textContent = 'Clear?';
        this.btnClear.classList.add('is-confirm');
        clearTimeout(this._clearArmTimer);
        this._clearArmTimer = setTimeout(resetClearArm, 3000);
        this.showToast('Tap Clear? again to wipe arena', COLORS.red);
        return;
      }
      resetClearArm();
      this._pushUndo();
      const keptId = this.map.id || makeCustomMapId('untitled');
      const keptName = this.map.name || 'Untitled Arena';
      const keptMode = this.map.spawnMode || 'fixed';
      this.map = createBlankCustomMap();
      this.map.id = keptId;
      this.map.name = keptName;
      this.map.spawnMode = keptMode;
      this.selectedType = null;
      this.selectedIndex = -1;
      this._revalidate();
      this._syncUI();
      this.render();
      this.showToast('Arena cleared (tap Undo to restore)', COLORS.yellow);
    });

    this.btnPlaytest?.addEventListener('click', () => {
      this.playClick();
      this._revalidate();
      if (!this.validation.ok) {
        this.showToast(this.validation.errors[0] || 'Fix arena errors before testing', COLORS.red);
        this.render();
        return;
      }
      this.map.name = (this.nameInputEl?.value || '').trim().slice(0, 28) || 'Custom Arena';
      const playable = buildPlayableCustomMap(this.map);
      this.close();
      this.onPlaytest(playable, {
        mode: this.playMode,
        difficulty: this.playDifficulty,
      });
    });

    // Playtest mode & difficulty pills
    this.modePickerEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bmode]');
      if (!btn) return;
      this.playClick();
      this.playMode = btn.dataset.bmode === '1v1' ? '1v1' : '3way';
      this._syncUI();
    });

    this.diffPickerEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bdiff]');
      if (!btn) return;
      this.playClick();
      this.playDifficulty = btn.dataset.bdiff || 'normal';
      this._syncUI();
    });

    // Tools
    this.toolBarEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-btool]');
      if (!btn) return;
      this.playClick();
      this.tool = btn.dataset.btool;
      this.towerPreview = null;
      this.wallPreview = null;
      this._syncUI();
      this.render();
    });

    // Spawn mode
    this.spawnModeEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bspawn]');
      if (!btn) return;
      const next = btn.dataset.bspawn;
      if (next === this.map.spawnMode) return;
      this.playClick();
      this._pushUndo();
      this.map.spawnMode = next;
      // Helpful auto-assist: if switching to Pool and fewer than 3 towers are tagged,
      // preserve any existing Fixed starts as initial Pool candidates.
      if (next === 'pool' && this.map.towers.filter((t) => t.spawnPool).length < 3) {
        this.map.towers.forEach((t) => {
          if (t.slot != null) t.spawnPool = true;
        });
      }
      this._revalidate();
      this._syncUI();
      this.render();
    });

    // Symmetry
    this.symmetryEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bsym]');
      if (!btn) return;
      this.playClick();
      this.symmetry = btn.dataset.bsym;
      this._syncUI();
      this.render();
    });

    // Archetype selector (affects selected tower OR next placed tower)
    this.archPickerEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-barch]');
      if (!btn) return;
      this.playClick();
      const arch = btn.dataset.barch;
      this.placeArchetype = arch;
      const sel = this._getSelectedTower();
      if (sel) {
        this._pushUndo();
        sel.archetype = arch;
        this._revalidate();
      }
      this._syncUI();
      this.render();
    });

    // Starting troops stepper
    const bumpTroops = (delta) => {
      this.playClick();
      const sel = this._getSelectedTower();
      if (sel) {
        this._pushUndo();
        sel.startTroops = Math.max(
          BUILDER_LIMITS.minStartTroops,
          Math.min(BUILDER_LIMITS.maxStartTroops, (sel.startTroops || 10) + delta)
        );
        this.placeTroops = sel.startTroops;
        this._revalidate();
      } else {
        this.placeTroops = Math.max(
          BUILDER_LIMITS.minStartTroops,
          Math.min(BUILDER_LIMITS.maxStartTroops, this.placeTroops + delta)
        );
      }
      this._syncUI();
      this.render();
    };
    this.troopsMinusBtn?.addEventListener('click', () => bumpTroops(-2));
    this.troopsPlusBtn?.addEventListener('click', () => bumpTroops(2));

    // Fixed spawn role buttons (Neutral / P1 / P2 / P3)
    this.fixedRoleWrapEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bslot]');
      if (!btn) return;
      const sel = this._getSelectedTower();
      if (!sel) {
        this.showToast('Tap a tower on the board first to assign P1 / P2 / P3', COLORS.yellow);
        return;
      }
      this.playClick();
      this._pushUndo();
      const raw = btn.dataset.bslot;
      const slot = raw === 'null' ? null : Number(raw);
      if (slot !== null) {
        this.map.towers.forEach((t) => {
          if (t.slot === slot) t.slot = null;
        });
        sel.slot = slot;
        sel.archetype = 'forge';
      } else {
        sel.slot = null;
      }
      this._revalidate();
      this._syncUI();
      this.render();
    });

    // Pool candidate toggle
    this.btnPoolToggle?.addEventListener('click', () => {
      this.playClick();
      const sel = this._getSelectedTower();
      if (sel) {
        this._pushUndo();
        sel.spawnPool = !sel.spawnPool;
        this._revalidate();
      } else {
        this.placeAsPool = !this.placeAsPool;
      }
      this._syncUI();
      this.render();
    });

    // Delete selected tower / wall
    this.btnDeleteSelectedTower?.addEventListener('click', () => {
      if (this.selectedType === 'tower' && this.selectedIndex >= 0) {
        this.playClick();
        this._handleDeleteTower(this.selectedIndex);
      }
    });
    this.btnDeleteSelectedWall?.addEventListener('click', () => {
      if (this.selectedType === 'wall' && this.selectedIndex >= 0) {
        this.playClick();
        this._handleDeleteWall(this.selectedIndex);
      }
    });
  }

  _handleKeyDown(e) {
    if (!this.isOpen) return;
    if (document.activeElement === this.nameInputEl) return;

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this._undo();
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (this.selectedType === 'tower' && this.selectedIndex >= 0) {
        e.preventDefault();
        this._handleDeleteTower(this.selectedIndex);
      } else if (this.selectedType === 'wall' && this.selectedIndex >= 0) {
        e.preventDefault();
        this._handleDeleteWall(this.selectedIndex);
      }
      return;
    }
    if (e.key === '1') {
      this.tool = 'select';
      this._syncUI();
      this.render();
    } else if (e.key === '2') {
      this.tool = 'tower';
      this._syncUI();
      this.render();
    } else if (e.key === '3') {
      this.tool = 'wall';
      this._syncUI();
      this.render();
    } else if (e.key === '4') {
      this.tool = 'erase';
      this._syncUI();
      this.render();
    } else if (e.key === 'Escape') {
      this.selectedType = null;
      this.selectedIndex = -1;
      this._syncUI();
      this.render();
    }
  }

  _getSelectedTower() {
    if (this.selectedType !== 'tower') return null;
    return this.map.towers[this.selectedIndex] || null;
  }

  _pushUndo() {
    this.undoStack.push(JSON.stringify(this.map));
    if (this.undoStack.length > 40) this.undoStack.shift();
  }

  _undo() {
    if (this.undoStack.length === 0) return;
    try {
      this.map = normalizeCustomMap(JSON.parse(this.undoStack.pop()));
      this.selectedType = null;
      this.selectedIndex = -1;
      this._revalidate();
      this._syncUI();
      this.render();
    } catch {
      // Ignore corrupt undo frame
    }
  }

  _checkSymmetricTowerBatch(wx, wy) {
    const pts = getSymmetricPoints(wx, wy, this.symmetry, this.snapGrid);
    if (this.map.towers.length + pts.length > BUILDER_LIMITS.maxTowers) {
      return { ok: false, points: pts, reason: `Maximum ${BUILDER_LIMITS.maxTowers} towers allowed` };
    }
    // Check symmetric copies against each other (orbit-safe 215u spacing!)
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < BUILDER_LIMITS.minTowerSpacing) {
          return {
            ok: false,
            points: pts,
            reason: `Mirrored towers too close (${Math.round(d)}u < ${BUILDER_LIMITS.minTowerSpacing}u orbit clearance)`,
          };
        }
      }
    }
    // Check each point against existing towers, walls, and edges
    for (const pt of pts) {
      const check = checkTowerPlacement(this.map, pt.x, pt.y);
      if (!check.ok) {
        return { ok: false, points: pts, reason: check.reason };
      }
    }
    return { ok: true, points: pts, reason: '' };
  }

  _checkSymmetricWallBatch(ax, ay, bx, by) {
    const segments = getSymmetricWalls(ax, ay, bx, by, this.symmetry, this.snapGrid);
    if (segments.length === 0) {
      return { ok: false, segments: [], reason: `Drag at least ${BUILDER_LIMITS.minWallLength}u to place a wall` };
    }
    if (this.map.obstacles.length + segments.length > BUILDER_LIMITS.maxWalls) {
      return { ok: false, segments, reason: `Maximum ${BUILDER_LIMITS.maxWalls} walls allowed` };
    }
    for (const seg of segments) {
      for (let i = 0; i < this.map.towers.length; i++) {
        const t = this.map.towers[i];
        const clear = pointToSegmentDist(t.x, t.y, seg.ax, seg.ay, seg.bx, seg.by) - seg.radius;
        if (clear < BUILDER_LIMITS.minWallClearance) {
          return {
            ok: false,
            segments,
            reason: `Wall too close to Tower #${i + 1} (${Math.round(clear)}u < ${BUILDER_LIMITS.minWallClearance}u orbit clearance)`,
          };
        }
      }
    }
    return { ok: true, segments, reason: '' };
  }

  _handleSelect(type, idx) {
    this.selectedType = type;
    this.selectedIndex = idx;
    this._syncUI();
    this.render();
  }

  _handleTowerHover(pt) {
    if (!pt || this.tool !== 'tower') {
      if (this.towerPreview) {
        this.towerPreview = null;
        this.render();
      }
      return;
    }
    this.towerPreview = this._checkSymmetricTowerBatch(pt.x, pt.y);
    this.render();
  }

  _handlePlaceTower(wx, wy) {
    const check = this._checkSymmetricTowerBatch(wx, wy);
    if (!check.ok) {
      this.showToast(check.reason, COLORS.red);
      return;
    }
    this.playClick();
    this._pushUndo();
    let lastIdx = -1;
    for (const pt of check.points) {
      this.map.towers.push({
        x: pt.x,
        y: pt.y,
        slot: null,
        spawnPool: this.map.spawnMode === 'pool' && this.placeAsPool,
        archetype: this.placeArchetype,
        startTroops: this.placeTroops,
      });
      lastIdx = this.map.towers.length - 1;
    }
    this.selectedType = 'tower';
    this.selectedIndex = lastIdx;
    this.towerPreview = null;
    this._revalidate();
    this._syncUI();
    this.render();
  }

  _handleTowerDragStart() {
    this._pushUndo();
    this.draggingTower = true;
    this.render();
  }

  _handleTowerDragMove(idx, x, y) {
    const t = this.map.towers[idx];
    if (!t) return;
    t.x = x;
    t.y = y;
    this._revalidate();
    this._syncStatusOnly();
    this.render();
  }

  _handleTowerDragEnd() {
    this.draggingTower = false;
    this._revalidate();
    this._syncUI();
    this.render();
  }

  _handleWallDragUpdate(ax, ay, bx, by) {
    if (ax == null) {
      this.wallPreview = null;
      this.render();
      return;
    }
    this.wallPreview = this._checkSymmetricWallBatch(ax, ay, bx, by);
    this.render();
  }

  _handleWallCommit(ax, ay, bx, by) {
    const check = this._checkSymmetricWallBatch(ax, ay, bx, by);
    this.wallPreview = null;
    if (!check.ok) {
      if (Math.hypot(bx - ax, by - ay) >= 24) {
        this.showToast(check.reason, COLORS.red);
      }
      this.render();
      return;
    }
    this.playClick();
    this._pushUndo();
    let lastIdx = -1;
    for (const seg of check.segments) {
      this.map.obstacles.push({
        id: `w_${Date.now().toString(36)}_${this.map.obstacles.length + 1}`,
        ax: seg.ax,
        ay: seg.ay,
        bx: seg.bx,
        by: seg.by,
        radius: BUILDER_LIMITS.wallRadius,
      });
      lastIdx = this.map.obstacles.length - 1;
    }
    this.selectedType = 'wall';
    this.selectedIndex = lastIdx;
    this._revalidate();
    this._syncUI();
    this.render();
  }

  _handleDeleteTower(idx) {
    if (idx < 0 || idx >= this.map.towers.length) return;
    this._pushUndo();
    this.map.towers.splice(idx, 1);
    this.selectedType = null;
    this.selectedIndex = -1;
    this._revalidate();
    this._syncUI();
    this.render();
  }

  _handleDeleteWall(idx) {
    if (idx < 0 || idx >= this.map.obstacles.length) return;
    this._pushUndo();
    this.map.obstacles.splice(idx, 1);
    this.selectedType = null;
    this.selectedIndex = -1;
    this._revalidate();
    this._syncUI();
    this.render();
  }

  _revalidate() {
    this.validation = validateCustomMap(this.map);
  }

  _refreshSavedDropdown() {
    if (!this.savedSelectEl) return;
    const saved = loadCustomMaps();
    this.savedSelectEl.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = saved.length > 0 ? `Saved (${saved.length})` : 'No Saved Arenas';
    this.savedSelectEl.appendChild(placeholder);
    for (const m of saved) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.name} (${m.towers.length}T)`;
      if (m.id === this.map.id) opt.selected = true;
      this.savedSelectEl.appendChild(opt);
    }
  }

  _syncStatusOnly() {
    if (!this.statusPillEl) return;
    const v = this.validation;
    if (v.ok) {
      this.statusPillEl.classList.remove('is-error');
      this.statusPillEl.classList.add('is-valid');
      const warnSuffix = v.warnings[0] ? ` · ${v.warnings[0]}` : '';
      this.statusPillEl.textContent = `✓ READY · ${this.map.towers.length} TOWERS · ${this.map.obstacles.length} WALLS${warnSuffix}`;
    } else {
      this.statusPillEl.classList.remove('is-valid');
      this.statusPillEl.classList.add('is-error');
      this.statusPillEl.textContent = `✕ ${v.errors[0]}`;
    }
    if (this.btnPlaytest) {
      this.btnPlaytest.classList.toggle('is-invalid', !v.ok);
    }
  }

  _syncUI() {
    if (this.nameInputEl && document.activeElement !== this.nameInputEl) {
      this.nameInputEl.value = this.map.name || '';
    }
    this._syncStatusOnly();

    if (this.btnUndo) {
      this.btnUndo.disabled = this.undoStack.length === 0;
    }

    this.modePickerEl?.querySelectorAll('button[data-bmode]').forEach((btn) => {
      const active = btn.dataset.bmode === this.playMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    this.diffPickerEl?.querySelectorAll('button[data-bdiff]').forEach((btn) => {
      const active = btn.dataset.bdiff === this.playDifficulty;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    this.toolBarEl?.querySelectorAll('button[data-btool]').forEach((btn) => {
      const active = btn.dataset.btool === this.tool;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    this.spawnModeEl?.querySelectorAll('button[data-bspawn]').forEach((btn) => {
      const active = btn.dataset.bspawn === this.map.spawnMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    this.symmetryEl?.querySelectorAll('button[data-bsym]').forEach((btn) => {
      const active = btn.dataset.bsym === this.symmetry;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    // Contextual bottom inspector strip
    const selTower = this._getSelectedTower();
    const showTowerInspector = Boolean(selTower) || this.tool === 'tower';
    const showWallInspector = !showTowerInspector && this.selectedType === 'wall';

    this.inspectorTowerEl?.classList.toggle('hidden', !showTowerInspector);
    this.inspectorWallEl?.classList.toggle('hidden', !showWallInspector);
    this.inspectorTipEl?.classList.toggle('hidden', showTowerInspector || showWallInspector);

    if (showTowerInspector) {
      const activeArch = selTower ? selTower.archetype : this.placeArchetype;
      const activeTroops = selTower ? selTower.startTroops : this.placeTroops;
      this.archPickerEl?.querySelectorAll('button[data-barch]').forEach((btn) => {
        const active = btn.dataset.barch === activeArch;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      if (this.troopsValEl) this.troopsValEl.textContent = String(activeTroops);

      const mode = this.map.spawnMode || 'fixed';
      this.fixedRoleWrapEl?.classList.toggle('hidden', mode !== 'fixed');
      this.poolRoleWrapEl?.classList.toggle('hidden', mode !== 'pool');
      this.randomRoleNoteEl?.classList.toggle('hidden', mode !== 'random');

      if (mode === 'fixed') {
        const curSlot = selTower ? (selTower.slot == null ? 'null' : String(selTower.slot)) : null;
        this.fixedRoleWrapEl?.querySelectorAll('button[data-bslot]').forEach((btn) => {
          const active = selTower != null && btn.dataset.bslot === curSlot;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      } else if (mode === 'pool' && this.btnPoolToggle) {
        const isPool = selTower ? Boolean(selTower.spawnPool) : Boolean(this.placeAsPool);
        this.btnPoolToggle.classList.toggle('active', isPool);
        this.btnPoolToggle.setAttribute('aria-pressed', String(isPool));
        this.btnPoolToggle.textContent = isPool ? 'TAGGED: ON' : 'TAGGED: OFF';
      }

      this.btnDeleteSelectedTower?.classList.toggle('hidden', !selTower);
    } else if (!showWallInspector && this.inspectorTipEl) {
      if (this.tool === 'wall') {
        this.inspectorTipEl.textContent =
          'Drag across the arena to draw a barrier wall (88u clearance from towers).';
      } else if (this.tool === 'erase') {
        this.inspectorTipEl.textContent = 'Tap any tower or wall to remove it.';
      } else {
        this.inspectorTipEl.textContent =
          'Tap a tower or wall to inspect · Drag towers to move (215u safe orbit halos).';
      }
    }
  }

  _getRenderState() {
    return {
      map: this.map,
      validation: this.validation,
      tool: this.tool,
      symmetry: this.symmetry,
      snapGrid: this.snapGrid,
      placeArchetype: this.placeArchetype,
      placeTroops: this.placeTroops,
      placeAsPool: this.placeAsPool,
      selectedType: this.selectedType,
      selectedIndex: this.selectedIndex,
      draggingTower: this.draggingTower,
      towerPreview: this.towerPreview,
      wallPreview: this.wallPreview,
      showOrbitGuides: false,
    };
  }

  render() {
    if (!this.isOpen || !this.renderer) return;
    this.renderer.render(this._getRenderState());
  }
}
