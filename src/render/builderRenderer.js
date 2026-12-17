/**
 * Primal Color — Cut Paper Arena Builder Canvas Renderer
 *
 * Pure drawing module (src/render) decoupled from DOM controls and gesture logic.
 * Renders the 1600×960 playfield in Dark or Light mode with:
 * - Subtle snapping grid & safe orbit boundary inset
 * - Symmetry axis guides (Horizontal / Vertical / 3-Way Radial)
 * - Orbit-clearance safety halos (radius = 107.5u; touching halos = 215u min spacing)
 * - Live green/red validity feedback, wall-draft rubber-band, and tower silhouettes
 */

import { COLORS, SIM_CONFIG } from '../config.js';
import { BUILDER_LIMITS } from '../sim/customMaps.js';

const SLOT_COLORS = [COLORS.red, COLORS.blue, COLORS.yellow];
const SLOT_LABELS = ['P1', 'P2', 'P3'];

export class BuilderRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.theme = 'dark';
    this.dpr = 1;
    this.cssWidth = 800;
    this.cssHeight = 500;
    this.scale = 0.5;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  setTheme(theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssWidth = rect.width;
    this.cssHeight = rect.height;
    const targetW = Math.round(rect.width * this.dpr);
    const targetH = Math.round(rect.height * this.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    // In landscape Pocket the status lives in the rail, outside the canvas.
    // Only leave room for the ink border and its offset paper shadow.
    const rail = this.draft === 'c' && window.matchMedia('(orientation:landscape) and (max-height:540px)').matches;
    const padX = rail ? 8 : Math.max(12, Math.min(24, rect.width * 0.025));
    const topPad = rail ? 6 : rect.height < 320 ? 30 : 38;
    const bottomPad = rail ? 9 : Math.max(12, Math.min(20, rect.height * 0.025));
    const availW = Math.max(40, rect.width - padX * 2);
    const availH = Math.max(40, rect.height - topPad - bottomPad);
    this.upright = Boolean(this.draft && rect.height > rect.width);
    if (this.upright) {
      this.scale = Math.min(availW / BUILDER_LIMITS.arenaHeight, availH / BUILDER_LIMITS.arenaWidth);
      this.offsetX = (rect.width - BUILDER_LIMITS.arenaHeight * this.scale) / 2;
      this.offsetY = topPad + (availH + BUILDER_LIMITS.arenaWidth * this.scale) / 2;
      return;
    }
    this.scale = Math.min(availW / BUILDER_LIMITS.arenaWidth, availH / BUILDER_LIMITS.arenaHeight);
    this.offsetX = (rect.width - BUILDER_LIMITS.arenaWidth * this.scale) * 0.5;
    this.offsetY = topPad + (availH - BUILDER_LIMITS.arenaHeight * this.scale) * 0.5;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    if (this.upright) return { x:(this.offsetY-sy)/this.scale, y:(sx-this.offsetX)/this.scale };
    return {
      x: (sx - this.offsetX) / (this.scale || 1),
      y: (sy - this.offsetY) / (this.scale || 1),
    };
  }

  worldToScreen(wx, wy) {
    if (this.upright) return { x:this.offsetX+wy*this.scale, y:this.offsetY-wx*this.scale };
    return {
      x: this.offsetX + wx * this.scale,
      y: this.offsetY + wy * this.scale,
    };
  }

  render(editorState) {
    if (!this.ctx || !this.canvas) return;
    this.resize();
    const ctx = this.ctx;
    const isLight = this.theme === 'light';
    const W = BUILDER_LIMITS.arenaWidth;
    const H = BUILDER_LIMITS.arenaHeight;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Outer drafting table backdrop
    ctx.fillStyle = isLight ? '#E7E3D5' : '#080C17';
    if (this.draft) ctx.fillStyle = isLight ? '#f3eddb' : '#11182d';
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);

    if (this.draft) {
      ctx.fillStyle = isLight ? '#1f427331' : '#abc3ff30';
      for (let x=6; x<this.cssWidth; x+=14)
        for (let y=6; y<this.cssHeight; y+=14) ctx.fillRect(x,y,1.4,1.4);
    }

    // Enter canonical 1600×960 world coordinates
    ctx.translate(this.offsetX, this.offsetY);
    if (this.upright) ctx.rotate(-Math.PI/2);
    ctx.scale(this.scale, this.scale);

    // Cut Paper offset sheet shadow
    ctx.fillStyle = isLight ? '#080F22' : '#03050B';
    if (this.draft) ctx.fillStyle = {a:'#ffcb19',b:'#418fff',c:'#ff5364'}[this.draft];
    ctx.fillRect(this.upright ? -14 : 14, 14, W, H);

    // Arena playfield paper surface
    ctx.fillStyle = isLight ? '#FBF8EE' : '#0F1526';
    ctx.fillRect(0, 0, W, H);

    // Blueprint grid (80u major, 40u subtle)
    ctx.strokeStyle = isLight ? 'rgba(8, 15, 34, 0.08)' : 'rgba(255, 251, 237, 0.06)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 80; x < W; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 80; y < H; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();

    // Safe orbit placement boundary inset
    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(8, 15, 34, 0.22)' : 'rgba(255, 251, 237, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(
      BUILDER_LIMITS.minX,
      BUILDER_LIMITS.minY,
      BUILDER_LIMITS.maxX - BUILDER_LIMITS.minX,
      BUILDER_LIMITS.maxY - BUILDER_LIMITS.minY
    );
    ctx.restore();

    // Symmetry guides
    this._drawSymmetryGuides(ctx, editorState.symmetry, isLight);

    // Arena crisp ink frame
    ctx.strokeStyle = isLight ? '#080F22' : '#FFFBED';
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, W, H);

    const map = editorState.map;
    const validation = editorState.validation;
    const selectedType = editorState.selectedType;
    const selectedIndex = editorState.selectedIndex;
    const showAllClearance =
      editorState.tool === 'tower' ||
      editorState.tool === 'wall' ||
      editorState.draggingTower ||
      editorState.showOrbitGuides;

    // 1. Orbit-clearance safety halos (radius = 107.5u; touching halos = exact 215u safe distance)
    const halfSpacing = BUILDER_LIMITS.minTowerSpacing * 0.5;
    (map.towers || []).forEach((t, idx) => {
      const isSelected = selectedType === 'tower' && selectedIndex === idx;
      const isBad = validation?.badTowerIndices?.has(idx);
      if (!showAllClearance && !isSelected && !isBad) return;

      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, halfSpacing, 0, Math.PI * 2);
      if (isBad) {
        ctx.fillStyle = 'rgba(255, 56, 79, 0.14)';
        ctx.strokeStyle = 'rgba(255, 56, 79, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 7]);
      } else if (isSelected) {
        ctx.fillStyle = isLight ? 'rgba(36, 140, 255, 0.09)' : 'rgba(255, 218, 33, 0.08)';
        ctx.strokeStyle = isLight ? 'rgba(36, 140, 255, 0.6)' : 'rgba(255, 218, 33, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 8]);
      } else {
        ctx.fillStyle = isLight ? 'rgba(8, 15, 34, 0.035)' : 'rgba(255, 251, 237, 0.035)';
        ctx.strokeStyle = isLight ? 'rgba(8, 15, 34, 0.22)' : 'rgba(255, 251, 237, 0.18)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 9]);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // 2. Clash warning connectors between pairs of too-close towers
    if (validation?.badTowerPairs?.length) {
      ctx.save();
      ctx.strokeStyle = '#FF384F';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      for (const [i, j] of validation.badTowerPairs) {
        const a = map.towers[i];
        const b = map.towers[j];
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Barrier walls
    (map.obstacles || []).forEach((o, idx) => {
      const isSelected = selectedType === 'wall' && selectedIndex === idx;
      const isBad = validation?.badWallIndices?.has(idx);
      this._drawWall(ctx, o, { isSelected, isBad, isLight });
    });

    // 4. Draft wall preview (while dragging in 'wall' tool)
    if (editorState.wallPreview?.segments?.length) {
      for (const seg of editorState.wallPreview.segments) {
        this._drawWall(ctx, seg, {
          isPreview: true,
          isBad: !editorState.wallPreview.ok,
          isLight,
        });
      }
    }

    // 5. Placed towers
    const spawnMode = map.spawnMode || 'fixed';
    (map.towers || []).forEach((t, idx) => {
      const isSelected = selectedType === 'tower' && selectedIndex === idx;
      const isBad = validation?.badTowerIndices?.has(idx);
      this._drawTower(ctx, t, {
        index: idx,
        spawnMode,
        isSelected,
        isBad,
        isLight,
      });
    });

    // 6. Tower placement ghost preview (when hovering with 'tower' tool)
    if (editorState.towerPreview?.points?.length) {
      const ok = editorState.towerPreview.ok;
      for (const pt of editorState.towerPreview.points) {
        // Orbit safety halo on ghost
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, halfSpacing, 0, Math.PI * 2);
        ctx.fillStyle = ok ? 'rgba(34, 197, 94, 0.10)' : 'rgba(255, 56, 79, 0.16)';
        ctx.strokeStyle = ok ? 'rgba(34, 197, 94, 0.8)' : 'rgba(255, 56, 79, 0.9)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 7]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        this._drawTower(
          ctx,
          {
            x: pt.x,
            y: pt.y,
            slot: null,
            spawnPool: spawnMode === 'pool' && editorState.placeAsPool,
            archetype: editorState.placeArchetype || 'forge',
            startTroops: editorState.placeTroops || 10,
          },
          {
            index: -1,
            spawnMode,
            isPreview: true,
            isBad: !ok,
            isLight,
          }
        );
      }
    }

    ctx.restore();
  }

  _drawSymmetryGuides(ctx, symmetry, isLight) {
    if (!symmetry || symmetry === 'none') return;
    const W = BUILDER_LIMITS.arenaWidth;
    const H = BUILDER_LIMITS.arenaHeight;
    const cx = W * 0.5;
    const cy = H * 0.5;

    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(36, 140, 255, 0.48)' : 'rgba(36, 140, 255, 0.52)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([14, 10]);

    if (symmetry === 'horizontal') {
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, H);
      ctx.stroke();
    } else if (symmetry === 'vertical') {
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(W, cy);
      ctx.stroke();
    } else if (symmetry === 'radial3') {
      const len = 580;
      for (const deg of [-90, 30, 150]) {
        const rad = (deg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * len, cy + Math.sin(rad) * len);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawWall(ctx, wall, { isSelected = false, isBad = false, isPreview = false, isLight = false }) {
    const r = wall.radius || BUILDER_LIMITS.wallRadius;
    ctx.save();
    ctx.lineCap = 'round';

    if (isPreview) ctx.globalAlpha = 0.72;

    // A level wall gets a fine registration line along its actual axis.
    // The canvas rotation keeps this guide correct in either orientation.
    if (this.draft && (isSelected || isPreview) &&
        (wall.ax === wall.bx || wall.ay === wall.by)) {
      ctx.save();
      ctx.strokeStyle = isLight ? '#1656ac' : '#62c9ff';
      ctx.lineWidth = 1.3 / this.scale;
      ctx.setLineDash([5 / this.scale, 4 / this.scale]);
      ctx.beginPath();
      if (wall.ax === wall.bx) {
        ctx.moveTo(wall.ax, 0);
        ctx.lineTo(wall.ax, BUILDER_LIMITS.arenaHeight);
      } else {
        ctx.moveTo(0, wall.ay);
        ctx.lineTo(BUILDER_LIMITS.arenaWidth, wall.ay);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Cut Paper offset shadow
    if (!isPreview) {
      ctx.strokeStyle = isLight ? 'rgba(8, 15, 34, 0.35)' : 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = r * 2 + 6;
      ctx.beginPath();
      ctx.moveTo(wall.ax + 5, wall.ay + 6);
      ctx.lineTo(wall.bx + 5, wall.by + 6);
      ctx.stroke();
    }

    // Ink outline
    ctx.strokeStyle = isBad
      ? '#FF384F'
      : isSelected
        ? '#FFDA21'
        : isPreview
          ? '#22C55E'
          : '#080F22';
    ctx.lineWidth = r * 2 + (isSelected || isBad ? 10 : 6);
    ctx.beginPath();
    ctx.moveTo(wall.ax, wall.ay);
    ctx.lineTo(wall.bx, wall.by);
    ctx.stroke();

    // Inner fill
    ctx.strokeStyle = isBad
      ? '#FF8594'
      : isPreview
        ? '#86EFAC'
        : isLight
          ? '#4D5870'
          : '#6E7D9E';
    ctx.lineWidth = r * 2 - 2;
    ctx.beginPath();
    ctx.moveTo(wall.ax, wall.ay);
    ctx.lineTo(wall.bx, wall.by);
    ctx.stroke();

    // Endpoint handles when selected
    if (isSelected && !isPreview) {
      ctx.fillStyle = '#FFDA21';
      ctx.strokeStyle = '#080F22';
      ctx.lineWidth = 3;
      for (const [px, py] of [
        [wall.ax, wall.ay],
        [wall.bx, wall.by],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, this.draft ? 20 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawTower(ctx, t, { spawnMode = 'fixed', isSelected = false, isBad = false, isPreview = false, isLight = false }) {
    const r = SIM_CONFIG.towerRadius || 38;
    const arch = t.archetype || 'forge';
    const hasFixedSlot = spawnMode === 'fixed' && t.slot !== null && t.slot !== undefined;
    const isPool = spawnMode === 'pool' && Boolean(t.spawnPool);

    const fill = isPreview
      ? isBad
        ? '#FF384F'
        : '#22C55E'
      : hasFixedSlot
        ? SLOT_COLORS[t.slot] || COLORS.neutral
        : isPool
          ? isLight
            ? '#DCE4F2'
            : '#C4D0E5'
          : isLight
            ? '#9AA5BC'
            : '#687694';

    ctx.save();
    if (isPreview) ctx.globalAlpha = 0.72;

    // Orbit track hint (actual max orbit radius = 70u) + Mortar bombardment range preview
    if (isSelected || isPreview) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, SIM_CONFIG.orbitMaxRadius || 70, 0, Math.PI * 2);
      ctx.strokeStyle = isBad
        ? 'rgba(255, 56, 79, 0.7)'
        : isLight
          ? 'rgba(8, 15, 34, 0.35)'
          : 'rgba(255, 251, 237, 0.32)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      if (arch === 'mortar') {
        ctx.beginPath();
        ctx.arc(t.x, t.y, 560, 0, Math.PI * 2);
        ctx.strokeStyle = isLight ? 'rgba(8, 15, 34, 0.28)' : 'rgba(255, 218, 33, 0.32)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([14, 12]);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pool candidate dashed gold halo
    if (isPool) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, r + 15, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFDA21';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.restore();
    }

    // Selected / error ring
    if (isSelected || isBad) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, r + 11, 0, Math.PI * 2);
      ctx.strokeStyle = isBad ? '#FF384F' : '#FFDA21';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    // Cut Paper drop shadow + shape silhouette
    ctx.save();
    ctx.translate(t.x, t.y);
    if (this.upright) ctx.rotate(Math.PI/2);

    const traceShape = (ox = 0, oy = 0) => {
      ctx.beginPath();
      if (arch === 'prism') {
        const s = r * 1.18;
        ctx.moveTo(ox, oy - s);
        ctx.lineTo(ox + s * 0.96, oy + s * 0.76);
        ctx.lineTo(ox - s * 0.96, oy + s * 0.76);
        ctx.closePath();
      } else if (arch === 'bastion') {
        const s = r * 0.94;
        const cr = 10;
        ctx.roundRect(ox - s, oy - s, s * 2, s * 2, cr);
      } else if (arch === 'mortar') {
        const pr = r * 1.13;
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI * 0.5 + (k * Math.PI * 2) / 5;
          const vx = ox + Math.cos(a) * pr;
          const vy = oy + Math.sin(a) * pr;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
      } else {
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
      }
    };

    if (!isPreview) {
      traceShape(5, 6);
      ctx.fillStyle = isLight ? 'rgba(8, 15, 34, 0.42)' : 'rgba(0, 0, 0, 0.65)';
      ctx.fill();
    }

    traceShape(0, 0);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#080F22';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    if (this.draft) {
      ctx.save();
      traceShape(0,0);
      ctx.clip();
      ctx.strokeStyle = ctx.fillStyle = '#071328';
      ctx.globalAlpha *= .68;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (arch === 'forge') {
        for(let x=-r;x<=r;x+=10) for(let y=-r;y<=r;y+=10) ctx.rect(x,y,4,4);
        ctx.fill();
      } else if (arch === 'mortar') {
        ctx.arc(0,0,r*.76,0,Math.PI*2); ctx.stroke();
      } else {
        if(arch==='prism') ctx.rotate(.65);
        for(let x=-2*r;x<2*r;x+=11) {
          ctx.moveTo(x,-2*r); ctx.lineTo(x,2*r);
          if(arch==='bastion'){ctx.moveTo(-r,x);ctx.lineTo(r,x);}
        }
        ctx.stroke();
      }
      ctx.restore();
      traceShape(-4,-4);
      ctx.strokeStyle = isLight ? '#08112b' : '#fffbed';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#08112b';
      ctx.beginPath();
      ctx.arc(0,arch==='prism'?8:0,21,0,Math.PI*2);
      ctx.fill();
    }

    // Crisp center label (P1/P2/P3 for Fixed starts, else starting troops)
    const darkText =
      (hasFixedSlot && t.slot === 2) ||
      (!hasFixedSlot && !isPreview && (isPool || isLight));
    ctx.fillStyle = !this.draft && darkText ? '#080F22' : '#FFFBED';
    ctx.font = '900 24px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = hasFixedSlot
      ? SLOT_LABELS[t.slot]
      : String(t.startTroops != null ? t.startTroops : 10);
    ctx.fillText(label, 0, arch === 'prism' ? 8 : 1);

    ctx.restore();
    ctx.restore();
  }
}
