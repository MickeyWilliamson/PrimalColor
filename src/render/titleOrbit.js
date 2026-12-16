const TAU = 2 * Math.PI;

// The title owns a separate canvas. It never advances the match clock.
// Keep the HTML heading and optional replacement brand assets as fallbacks.
export function createTitleOrbit(hero) {
  const canvas = hero.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const load = name => {
    const image = new Image();
    image.src = new URL('../../assets/brand/' + name + '.svg', import.meta.url).href;
    return image;
  };
  const pattern = load('twist-pattern');
  const solid = load('twist-solid');
  let staticFrame = null;
  return ({dpr, backgroundStyle, theme, time}) => {
    if (hero.classList.contains('custom-brand')) return;
    const quiet = backgroundStyle === 'minimal' || backgroundStyle === 'blank';
    const image = quiet ? solid : pattern;
    if (!image.naturalWidth) return;
    if (!hero.classList.contains('orbit-ready')) hero.classList.add('orbit-ready');
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    const still = quiet || reduced.matches;
    const key = still ? theme + backgroundStyle : null;
    if (key && staticFrame === key && canvas.width === width && canvas.height === height) return;
    staticFrame = key;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    const span = Math.min(w * .97, h * 3.7, 1080);
    const rise = Math.min(h, span * .77);
    const titleWidth = Math.min(span * .841, rise * 1.49);
    function wordmark(size) {
      ctx.globalAlpha = 1;
      ctx.drawImage(image, -size / 2, -size * .234375, size, size * .46875);
    }
    if (quiet) return wordmark(titleWidth);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const paper = theme === 'light';
    const colors = paper ? ['#df1b3d','#cf8900','#136be2'] : ['#ff3347','#ffd91a','#1a8cff'];
    drawOrbit(ctx, span, rise, Math.min(span * .033, rise * .066, 27), colors,
      still ? 0 : time, backgroundStyle === 'vibrant', paper, wordmark, titleWidth);
  };
}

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

// Project a tilted ring around the title. The lettering lies in the z=0 plane.
export function drawOrbit(ctx, w, h, r, colors, t, vivid, paper, wordmark, titleWidth) {
  const perspective = .145;
  const angle = t * (vivid ? .24 : .165) + .6;
  // The triangle's furthest corner is 1.31 radii from its center. Allow
  // for its stroke and the small satellites before changing draw order.
  const clearance = r * 1.38 + 2;
  const rx = Math.min(w * .451, titleWidth * .60 + r * .6);
  const fitted = Math.max(0, Math.min(titleWidth, 2 * (rx - clearance)));
  const ry = Math.min(h * .273, fitted * .224);
  const tilt = h * .059 * Math.sin(t * .25 - .9);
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
    const size = r * scale;
    return {color,i,a,x,y,z,size};
  });

  // A tail is shorter than half a turn, so it intersects the title plane
  // at most once. Draw the two arcs with a shared fade, even when the
  // head has already rounded the corner. Never flip an entire ribbon.
  function ribbon({color,a,x,y,size}, front) {
    const length = vivid ? 1.65 : 1.14;
    const start = a - length;
    let lo = start, hi = a;
    const halfTurn = Math.floor(a / Math.PI);
    const cut = halfTurn * Math.PI;
    if ((halfTurn % 2 === 0) === front) lo = Math.max(start, cut);
    else hi = cut;
    if (hi <= lo) return;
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
        ctx.lineTo(point.x + bow * Math.cos(phi), point.y + bow * Math.sin(phi));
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
    const flatten = .68 + .32 * z * z;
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
    // Each travelling dot has its own position along the projected ring.
    for (let j = 0; j < (vivid ? 7 : 4); j++) {
      const delta = (t * .82 + TAU - j * .058 + .85) % TAU;
      const {x,y,z} = project(angle + delta);
      if ((z >= 0) !== front) continue;
      const color = colors[Math.floor(delta * 3 / TAU)];
      dot(ctx, x, y, r * (.16 - .01 * j), color, .95 - j * .09);
    }
    for (const item of bodies) {
      const {x,y,z,size,color} = item;
      ribbon(item, front);
      // The glow extends beyond the silhouette. Transfer it gradually
      // between passes so its light never switches on across a whole letter.
      const near = Math.min(1, Math.max(0, .5 + z * 2));
      const mix = near * near * (3 - 2 * near);
      const weight = front ? mix : 1 - mix;
      if (weight) halo(ctx, x, y, size * 4, color, (vivid ? .33 : .2) * weight);
      if ((z >= 0) === front) body(item);
    }
  }
  pass(false);
  wordmark(fitted);
  pass(true);
}
