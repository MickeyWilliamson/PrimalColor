const ink = '#080f22';
const ivory = '#fffdf4';

export function paintTower(renderer, ctx, kind, r, ramp) {
  const paper = renderer.theme === 'light';
  const trace = () => renderer._traceArchetypePath(ctx, kind, r);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  // The edge can slip off register while the face and its number stay fixed.
  ctx.save();
  ctx.translate(r * .105, r * .083);
  trace();
  ctx.fillStyle = paper ? ink : ivory;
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
  ctx.save();
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.globalAlpha = .72;
  ctx.lineWidth = 2.8;
  if (kind === 'forge') {
    const dotR = 2.4;
    const maxDistSq = (r + dotR) * (r + dotR);
    ctx.beginPath();
    for (let y = -r; y < r; y += 10) {
      for (let x = -r; x < r; x += 10) {
        if (x * x + y * y > maxDistSq) continue;
        ctx.moveTo(x + dotR, y);
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  } else if (kind === 'mortar') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.moveTo(r * 0.78, 0);
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56);
      ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
    }
    ctx.stroke();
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
  ctx.translate(-r * .075, -r * .08);
  ctx.rotate(.035);
  trace();
  ctx.strokeStyle = paper ? ink : ivory;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

// Draw last, in the tower's upright coordinate system. No part of the
// progress track depends on distinguishing a faction color from the field.
export function drawSpawnTicker(ctx, radius, progress) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  const track = '#46516a';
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
  ctx.restore();
}
