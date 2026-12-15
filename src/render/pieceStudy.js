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
  if (style === 'tilt') {
    ctx.beginPath();
    ctx.moveTo(-r * .57, -r * .58);
    ctx.lineTo(-r * .20, -r * .82);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.restore();
}

// The same troop keeps its shape as it moves. Team assignments form a
// permutation so the three colors never share a symbol in Team mode.
export function traceTroop(ctx, tr, r, art, rotation) {
  const team = {red: 0, yellow: 1, blue: 2}[tr.owner];
  const hash = Math.imul((tr.id + 1) | 0, 0x9e3779b1) >>> 0;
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
