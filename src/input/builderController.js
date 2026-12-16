/**
 * Primal Color — Arena Builder Pointer & Gesture Controller
 *
 * Pure input handler (src/input) for desktop mouse and mobile touch.
 * Translates screen gestures into clean callbacks for selecting, placing,
 * dragging towers (with live orbit-clearance validation), drawing walls,
 * and erasing elements.
 */

import { BUILDER_LIMITS, clamp, pointToSegmentDist, snapCoord } from '../sim/customMaps.js';

export class BuilderController {
  constructor(canvas, renderer, callbacks = {}) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.cb = callbacks;
    this.activePointerId = null;
    this.dragMode = null; // 'tower' | 'wall' | null
    this.dragTowerIndex = -1;
    this.dragStartWorld = null;
    this.dragMoved = false;
    this.wallStartWorld = null;

    this._onDown = this._handleDown.bind(this);
    this._onMove = this._handleMove.bind(this);
    this._onUp = this._handleUp.bind(this);
    this._onLeave = this._handleLeave.bind(this);
  }

  attach() {
    if (!this.canvas) return;
    this.canvas.addEventListener('pointerdown', this._onDown);
    this.canvas.addEventListener('pointermove', this._onMove);
    this.canvas.addEventListener('pointerup', this._onUp);
    this.canvas.addEventListener('pointercancel', this._onUp);
    this.canvas.addEventListener('pointerleave', this._onLeave);
  }

  detach() {
    if (!this.canvas) return;
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointermove', this._onMove);
    this.canvas.removeEventListener('pointerup', this._onUp);
    this.canvas.removeEventListener('pointercancel', this._onUp);
    this.canvas.removeEventListener('pointerleave', this._onLeave);
  }

  _hitTestTower(map, wx, wy) {
    const towers = map?.towers || [];
    let bestIdx = -1;
    let bestD = 58;
    for (let i = 0; i < towers.length; i++) {
      const d = Math.hypot(towers[i].x - wx, towers[i].y - wy);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  _hitTestWall(map, wx, wy) {
    const obstacles = map?.obstacles || [];
    let bestIdx = -1;
    let bestD = 32;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const d = pointToSegmentDist(wx, wy, o.ax, o.ay, o.bx, o.by);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  _handleDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const state = this.cb.getState?.();
    if (!state) return;

    e.preventDefault();
    this.activePointerId = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors
    }

    const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
    const tool = state.tool;

    if (tool === 'erase') {
      const tIdx = this._hitTestTower(state.map, pt.x, pt.y);
      if (tIdx >= 0) {
        this.cb.onDeleteTower?.(tIdx);
        return;
      }
      const wIdx = this._hitTestWall(state.map, pt.x, pt.y);
      if (wIdx >= 0) {
        this.cb.onDeleteWall?.(wIdx);
      }
      return;
    }

    if (tool === 'tower') {
      // Allow tapping an existing tower in Tower mode to select/drag it smoothly
      const existing = this._hitTestTower(state.map, pt.x, pt.y);
      if (existing >= 0) {
        this.dragMode = 'tower';
        this.dragTowerIndex = existing;
        this.dragStartWorld = pt;
        this.dragMoved = false;
        this.cb.onSelect?.('tower', existing);
        return;
      }
      this.cb.onPlaceTower?.(pt.x, pt.y);
      return;
    }

    if (tool === 'wall') {
      const sx = clamp(
        state.snapGrid ? snapCoord(pt.x) : Math.round(pt.x),
        BUILDER_LIMITS.wallMargin,
        BUILDER_LIMITS.arenaWidth - BUILDER_LIMITS.wallMargin
      );
      const sy = clamp(
        state.snapGrid ? snapCoord(pt.y) : Math.round(pt.y),
        BUILDER_LIMITS.wallMargin,
        BUILDER_LIMITS.arenaHeight - BUILDER_LIMITS.wallMargin
      );
      this.dragMode = 'wall';
      this.wallStartWorld = { x: sx, y: sy };
      this.cb.onWallDragUpdate?.(sx, sy, sx, sy);
      return;
    }

    // Default: 'select' tool
    const tIdx = this._hitTestTower(state.map, pt.x, pt.y);
    if (tIdx >= 0) {
      this.dragMode = 'tower';
      this.dragTowerIndex = tIdx;
      this.dragStartWorld = pt;
      this.dragMoved = false;
      this.cb.onSelect?.('tower', tIdx);
      return;
    }
    const wIdx = this._hitTestWall(state.map, pt.x, pt.y);
    if (wIdx >= 0) {
      this.cb.onSelect?.('wall', wIdx);
      return;
    }
    this.cb.onSelect?.(null, -1);
  }

  _handleMove(e) {
    const state = this.cb.getState?.();
    if (!state) return;
    const pt = this.renderer.screenToWorld(e.clientX, e.clientY);

    if (this.activePointerId === e.pointerId && this.dragMode === 'tower' && this.dragTowerIndex >= 0) {
      if (!this.dragMoved && this.dragStartWorld) {
        if (Math.hypot(pt.x - this.dragStartWorld.x, pt.y - this.dragStartWorld.y) > 8) {
          this.dragMoved = true;
          this.cb.onTowerDragStart?.(this.dragTowerIndex);
        }
      }
      if (this.dragMoved) {
        const nx = clamp(
          state.snapGrid ? snapCoord(pt.x) : Math.round(pt.x),
          BUILDER_LIMITS.minX,
          BUILDER_LIMITS.maxX
        );
        const ny = clamp(
          state.snapGrid ? snapCoord(pt.y) : Math.round(pt.y),
          BUILDER_LIMITS.minY,
          BUILDER_LIMITS.maxY
        );
        this.cb.onTowerDragMove?.(this.dragTowerIndex, nx, ny);
      }
      return;
    }

    if (this.activePointerId === e.pointerId && this.dragMode === 'wall' && this.wallStartWorld) {
      const ex = clamp(
        state.snapGrid ? snapCoord(pt.x) : Math.round(pt.x),
        BUILDER_LIMITS.wallMargin,
        BUILDER_LIMITS.arenaWidth - BUILDER_LIMITS.wallMargin
      );
      const ey = clamp(
        state.snapGrid ? snapCoord(pt.y) : Math.round(pt.y),
        BUILDER_LIMITS.wallMargin,
        BUILDER_LIMITS.arenaHeight - BUILDER_LIMITS.wallMargin
      );
      this.cb.onWallDragUpdate?.(this.wallStartWorld.x, this.wallStartWorld.y, ex, ey);
      return;
    }

    // Desktop hover preview for Tower tool
    if (e.pointerType === 'mouse' && state.tool === 'tower' && this.activePointerId === null) {
      const hoveringExisting = this._hitTestTower(state.map, pt.x, pt.y) >= 0;
      if (hoveringExisting) {
        this.cb.onTowerHover?.(null);
      } else {
        this.cb.onTowerHover?.(pt);
      }
    }
  }

  _handleUp(e) {
    if (this.activePointerId !== e.pointerId) return;
    const state = this.cb.getState?.();
    const pt = this.renderer.screenToWorld(e.clientX, e.clientY);

    if (this.dragMode === 'tower' && this.dragMoved) {
      this.cb.onTowerDragEnd?.(this.dragTowerIndex);
    } else if (this.dragMode === 'wall' && this.wallStartWorld && state) {
      const ex = clamp(
        state.snapGrid ? snapCoord(pt.x) : Math.round(pt.x),
        BUILDER_LIMITS.wallMargin,
        BUILDER_LIMITS.arenaWidth - BUILDER_LIMITS.wallMargin
      );
      const ey = clamp(
        state.snapGrid ? snapCoord(pt.y) : Math.round(pt.y),
        BUILDER_LIMITS.wallMargin,
        BUILDER_LIMITS.arenaHeight - BUILDER_LIMITS.wallMargin
      );
      this.cb.onWallCommit?.(this.wallStartWorld.x, this.wallStartWorld.y, ex, ey);
    }

    this.activePointerId = null;
    this.dragMode = null;
    this.dragTowerIndex = -1;
    this.dragStartWorld = null;
    this.dragMoved = false;
    this.wallStartWorld = null;
    this.cb.onWallDragUpdate?.(null);
  }

  _handleLeave() {
    if (this.activePointerId === null) {
      this.cb.onTowerHover?.(null);
    }
  }
}
