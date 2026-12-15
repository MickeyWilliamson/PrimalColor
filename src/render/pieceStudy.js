// Optional art review only. No coordinates, troop state or game RNG are modified.
const ink = '#080f22';
const ivory = '#fffdf4';

export function paintTower(renderer, ctx, kind, r, ramp, style) {
  const paper = renderer.theme === 'light';
  const trace = () => renderer._traceArchetypePath(ctx, kind, r);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  // The edge can slip off register while the face and its number stay fixed.
  ctx.save();
  ctx.translate(r * .105, r * .083);
  if (style === 'tilt') ctx.rotate(.16);
  trace();
  ctx.fillStyle = style === 'offset' ? ramp.deep : paper ? ink : ivory;
  ctx.fill();
  ctx.strokeStyle = paper ? ink : ivory;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  trace();
  ctx.fillStyle = ramp.core;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  if (style === 'print') {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.globalAlpha = .72;
    ctx.lineWidth = 2.8;
    if (kind === 'forge') {
      for (let y = -r; y < r; y += 10) {
        for (let x = -r; x < r; x += 10) {
          ctx.beginPath();
          ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      if (kind === 'prism') ctx.rotate(.65);
      ctx.beginPath();
      for (let i = -4; i <= 4; i++) {
        ctx.moveTo(i * 11, -r * 1.3);
        ctx.lineTo(i * 11, r * 1.3);
        if (kind === 'bastion') {
          ctx.moveTo(-r, i * 11);
          ctx.lineTo(r, i * 11);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.translate(style === 'tilt' ? -r * .12 : -r * .075, -r * .08);
  ctx.rotate(style === 'tilt' ? -.14 : .035);
  trace();
  ctx.strokeStyle = paper ? ink : ivory;
  ctx.lineWidth = style === 'tilt' ? 3.8 : 2.4;
  ctx.stroke();
  ctx.restore();
}

// The same troop keeps its shape as it moves. Team assignments form a
// permutation so the three colors never share a symbol in Team mode.
export function traceTroop(ctx, tr, r, art, rotation) {
  const team = {red: 0, yellow: 1, blue: 2}[tr.owner];
  const seed = Math.imul((tr.id + 1) | 0, 0x9e3779b1);
  const hash = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b) >>> 0;
  const form = team == null ? 0 : art.troops === 'mixed'
    ? (hash >>> 16) % 3 : art.order[team];
  const {x, y} = tr;
  if (form === 0) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  } else if (form === 1) {
    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate(-rotation);
    ctx.moveTo(0, -1.35 * r);
    ctx.lineTo(1.22 * r, .91 * r);
    ctx.lineTo(-1.22 * r, .91 * r);
    ctx.closePath();
    ctx.restore();
  } else {
    ctx.rect(x - r * .92, y - r * .92, r * 1.84, r * 1.84);
  }
}

// Draw last, in the tower's upright coordinate system. No part of the
// progress track depends on distinguishing a faction color from the field.
export function drawSpawnTicker(ctx, style, radius, progress) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  const track = '#46516a';
  if (style === 'tape') {
    // Six slanted cells, with a fractional last cell for continuous progress.
    ctx.translate(0, radius * .97);
    ctx.transform(1, -.055, -.32, 1, 0, 0);
    ctx.fillStyle = ink;
    ctx.fillRect(-28, -7, 56, 14);
    for (let i = 0; i < 6; i++) {
      const x = -24 + i * 8.4;
      ctx.fillStyle = track;
      ctx.fillRect(x, -4.2, 6.4, 8.4);
      ctx.fillStyle = ivory;
      ctx.fillRect(x, -4.2, 6.4 * Math.min(1, Math.max(0, progress * 6 - i)), 8.4);
    }
  } else {
    const dial = style === 'dash';
    const r = radius + (dial ? 6 : 7);
    const start = dial ? -Math.PI / 2 : Math.PI * .94;
    const span = dial ? Math.PI * 2 : -Math.PI * .88;
    const end = start + span * progress;
    const arc = (color, width, stop) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.arc(0, 0, r, start, stop, !dial);
      ctx.stroke();
    };
    arc(ink, 10, start + span);
    if (dial) {
      const pitch = r * span / 12;
      ctx.setLineDash([pitch - 4.5, 4.5]);
    }
    arc(track, 5.8, start + span);
    if (progress > 0) arc(ivory, 5.8, end);
    if (!dial) {
      // A moving diamond stays distinct from every circular troop.
      ctx.translate(Math.cos(end) * r, Math.sin(end) * r);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ink;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.fillStyle = ivory;
      ctx.fillRect(-4, -4, 8, 8);
    }
  }
  ctx.restore();
}
