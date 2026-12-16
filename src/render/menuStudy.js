// Wave 1A studies. All coordinates are in the gap between the hero and dock.
// No GameSim, combat events, audio, or independent animation loop.
const TAU = Math.PI * 2;
const dark = ['#ff405d', '#ffcf32', '#339cff'];
const light = ['#e61c42', '#d89200', '#1478ed'];

function dot(ctx, x, y, r, color, alpha) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fill();
}

function halo(ctx, x, y, r, color, alpha) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color + '00');
  dot(ctx, x, y, r, glow, alpha);
}

function shape(ctx, i, r) {
  ctx.beginPath();
  if (i === 0) ctx.arc(0, 0, r, 0, TAU);
  if (i === 1) {
    ctx.moveTo(0, -r * 1.17);
    ctx.lineTo(r * 1.06, r * .77);
    ctx.lineTo(-r * 1.06, r * .77);
  }
  if (i === 2) ctx.rect(-r * .84, -r * .84, r * 1.68, r * 1.68);
  ctx.closePath();
}

function outline(ctx, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

// B. A repeating exchange of small waves, without targets or combat UI.
function drawWaves(ctx, w, h, r, colors, t, vivid, paper) {
  const bases = [[-.32 * w, .18 * h], [.035 * w, -.245 * h], [.32 * w, .21 * h]];
  const beat = t / (vivid ? 2.35 : 3.25) + .48;
  for (let i = 0; i < 3; i++) {
    const [x, y] = bases[i];
    const [u, v] = bases[(i + 1) % 3];
    const cx = (x + u) / 2 + (v - y) * .14;
    const cy = (y + v) / 2 - (u - x) * .14;
    const color = colors[i];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, u, v);
    outline(ctx, color, 1, vivid ? .26 : .14);

    const phase = (beat - i + 3) % 3;
    for (let j = 0; j < (vivid ? 8 : 5); j++) {
      const p = (phase - j * .049) / 1.08;
      if (p < 0 || p > 1) continue;
      const q = 1 - p;
      const px = q*q*x + 2*p*q*cx + p*p*u;
      const py = q*q*y + 2*p*q*cy + p*p*v;
      const fade = Math.min(1, p * 7, q * 7);
      halo(ctx, px, py, r * .65, color, fade * .34);
      dot(ctx, px, py, r * (.155 - .008 * j), color, fade);
    }
    if (phase > 1 && phase < 1.85) {
      const pulse = (phase - 1) / .85;
      ctx.beginPath();
      ctx.arc(u, v, r * (1.05 + pulse * 1.3), 0, TAU);
      outline(ctx, color, 1.6, .55 * Math.sin(pulse * Math.PI));
    }
  }

  bases.forEach(([x, y], i) => {
    const color = colors[i];
    ctx.save();
    ctx.translate(x, y);
    halo(ctx, 0, 0, r * 3.7, color, vivid ? .43 : .26);
    shape(ctx, i, r * 1.22);
    outline(ctx, color, 1, .48);
    shape(ctx, i, r);
    const fill = ctx.createLinearGradient(0, -r, 0, r);
    fill.addColorStop(0, color);
    fill.addColorStop(1, paper ? '#fff' : '#101428');
    ctx.globalAlpha = 1;
    ctx.fillStyle = fill;
    ctx.fill();
    outline(ctx, color, r * .11, 1);
    shape(ctx, i, r * .63);
    ctx.fillStyle = paper ? '#ffffff' : '#0c1020';
    ctx.fill();
    outline(ctx, paper ? color : '#ffffff', 1, .62);
    dot(ctx, 0, 0, r * .2, color, .95);
    const count = vivid ? 10 : 6;
    for (let j = 0; j < count; j++) {
      const a = i * 2 + j * TAU / count + t * (.48 + .06 * i);
      const dist = r * (1.65 + .1 * Math.sin(t + j));
      dot(ctx, Math.cos(a)*dist, Math.sin(a)*dist, r * .107, color, .82);
    }
    ctx.restore();
  });
}

// C. Project a tilted ring. The plane of the lettering is z=0.
// Keep the standalone study's original projection when there is no title.
export function drawOrbit(ctx, w, h, r, colors, t, vivid, paper, wordmark = null, titleWidth = 0) {
  const perspective = wordmark ? .145 : 0;
  const angle = t * orbitRate(vivid) + .6;
  // The triangle's furthest corner is 1.31 radii from its center. Allow
  // for its stroke and the small satellites before changing draw order.
  const clearance = r * 1.38 + 2;
  const rx = wordmark ? Math.min(w * .451, titleWidth * .60 + r * .6) : w * .315;
  const fitted = Math.min(titleWidth, 2 * (rx - clearance));
  const ry = wordmark ? Math.min(h * .273, fitted * .224) : h * .26;
  const tilt = h * (wordmark ? .059 : .075) * Math.sin(t * .25 - .9);
  const project = a => {
    const z = Math.sin(a), side = Math.cos(a);
    const scale = 1 / (1 - perspective * z);
    return {x:rx * side * scale, y:(z * ry + side * tilt) * scale, z, scale};
  };
  ctx.beginPath();
  for (let j = 0; j <= 96; j++) {
    const {x,y} = project(TAU * j / 96);
    ctx.lineTo(x,y);
  }
  outline(ctx, paper ? '#45506a' : '#c8ddff', 1, .17);

  const bodies = colors.map((color, i) => {
    const a = angle + i * TAU / 3;
    const {x,y,z,scale} = project(a);
    const size = r * (wordmark ? scale : 1.08 + .16 * z);
    return {color,i,a,x,y,z,size};
  });

  // A tail is shorter than half a turn, so it intersects the title plane
  // at most once. Draw the two arcs with a shared fade, even when the
  // head has already rounded the corner. Never flip an entire ribbon.
  function ribbon({color,a,x,y,size}, front) {
    const length = vivid ? 1.65 : 1.14;
    const start = a - length;
    let lo = start, hi = a;
    if (wordmark) {
      const halfTurn = Math.floor(a / Math.PI);
      const cut = halfTurn * Math.PI;
      if ((halfTurn % 2 === 0) === front) lo = Math.max(start, cut);
      else hi = cut;
      if (hi <= lo) return;
    }
    const from = project(start);
    const trail = ctx.createLinearGradient(from.x, from.y, x, y);
    trail.addColorStop(0, color + '00');
    trail.addColorStop(1, color);
    for (let k = 0; k < (vivid ? 3 : 2); k++) {
      ctx.beginPath();
      const steps = Math.ceil(40 * (hi - lo) / length);
      for (let j = 0; j <= steps; j++) {
        const phi = lo + (hi - lo) * j / steps;
        const point = project(phi);
        const bow = k * Math.sin(Math.PI * (phi - start) / length) * size;
        const normal = wordmark ? phi : a;
        ctx.lineTo(point.x + bow * Math.cos(normal), point.y + bow * Math.sin(normal));
      }
      outline(ctx, trail, k === 0 ? 2 : 1, k === 0 ? .82 : .46);
    }
  }

  function body({color,i,a,x,y,z,size}) {
    ctx.save();
    ctx.translate(x, y);
    const rotation = a * .9 + i * .5;
    // Foreshorten the small rings edge-on so even the outer dots clear
    // the type and the canvas edge as they round each side.
    const flatten = wordmark ? .68 + .32 * z * z : 1;
    const count = vivid ? 5 : 3;
    for (let j = 0; j < count; j++) {
      const phi = j * TAU / count + t * .6 + rotation;
      dot(ctx, size * 1.78 * Math.cos(phi) * flatten, size * 1.78 * Math.sin(phi),
        size * (j === 0 ? .115 : .066), color, j === 0 ? .9 : .62);
    }
    ctx.rotate(rotation);
    shape(ctx, i, size);
    const tint = ctx.createLinearGradient(-size, -size, size, size);
    tint.addColorStop(0, color + 'ea');
    tint.addColorStop(.62, color + '54');
    tint.addColorStop(1, color + '16');
    ctx.fillStyle = tint;
    ctx.globalAlpha = 1;
    ctx.fill();
    outline(ctx, color, Math.max(1.6, size * .1), .95);
    ctx.rotate(.18 * Math.sin(t * .5 + i));
    shape(ctx, i, size * .73);
    outline(ctx, paper ? color : '#ffffff', 1, .5);
    ctx.restore();
  }

  function pass(front) {
    if (wordmark) {
      // Each travelling dot has its own position along the projected ring.
      for (let j = 0; j < (vivid ? 7 : 4); j++) {
        const delta = (t * .82 + TAU - j * .058 + .85) % TAU;
        const {x,y,z} = project(angle + delta);
        if ((z >= 0) !== front) continue;
        const color = colors[Math.floor(delta * 3 / TAU)];
        dot(ctx, x, y, r * (.16 - .01 * j), color, .95 - j * .09);
      }
    }
    for (const item of bodies) {
      const {x,y,z,size,color} = item;
      ribbon(item, front);
      // The glow extends beyond the silhouette. Transfer it gradually
      // between passes so its light never switches on across a whole letter.
      const near = Math.min(1, Math.max(0, .5 + z * 2));
      const mix = near * near * (3 - 2 * near);
      const weight = wordmark ? (front ? mix : 1 - mix) : 1;
      if (weight) halo(ctx, x, y, size * 4, color, (vivid ? .33 : .2) * weight);
      if (!wordmark || (z >= 0) === front) body(item);
    }
  }
  pass(false);
  if (wordmark) {
    wordmark(fitted);
    pass(true);
  }
}

export const orbitRate = vivid => vivid ? .24 : .165;

export function createMenuStudy(mode, screen) {
  if (mode !== 'b' && mode !== 'c') return null;
  const hero = screen.querySelector('.title-hero');
  const dock = screen.querySelector('.title-dock');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const draw = mode === 'b' ? drawWaves : drawOrbit;
  return renderer => {
    const { ctx, width, dpr, theme, backgroundStyle, time } = renderer;
    if (backgroundStyle === 'blank' || backgroundStyle === 'minimal') return;
    const top = hero.getBoundingClientRect().bottom;
    const h = dock.getBoundingClientRect().top - top;
    if (h < 66) return;
    const w = Math.min(width, 1060, h * 4.5);
    const r = Math.min(31, w * .049, h * .092);
    const paper = theme === 'light';
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(width / 2, top + h / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    draw(ctx, w, h, r, paper ? light : dark, reduced.matches ? 0 : time,
      backgroundStyle === 'vibrant', paper);
    ctx.restore();
  };
}
