import { createKit } from './interfaceStudy.js';
import { drawOrbit, orbitRate } from './menuStudy.js';
import { FACTION_COLORS, getTowerTierConfig } from '../config.js';

const palette = ['red','yellow','blue'];
const towers = ['forge','prism','bastion'];
const marks = ['print','brush','cut'];
const orders = [[0,1,2],[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1]];

function drawPieces(ctx, renderer, w, h, t) {
  // Use the production drawing methods with a separate view, never a GameSim.
  const view = Object.create(renderer);
  view.cameraRot = 0;
  view.time = t;
  view.towerSprings = new Map();
  view.troopTrails = new Map();
  const small = Math.min(renderer.scale, w / 510, h / 170);
  const twoRows = h >= 225 && h > 330 * small;
  const enlarged = Math.min(w / 505, (h - (twoRows ? 180 * small + 14 : 0)) / 164, 1.65);
  const row = (scale, y) => {
    view.scale = scale;
    const scene = {towers: [], troops: [], playerFaction: 'red'};
    ctx.save();
    ctx.translate(w / 2, y);
    ctx.scale(scale, scale);
    const spread = Math.min(w * .31, 260);
    palette.forEach((owner, i) => {
      const x = (i - 1) * spread / scale;
      const garrison = [12, 8, 15][i];
      const color = FACTION_COLORS[owner].core;
      const haze = ctx.createRadialGradient(x, 0, 0, x, 0, 91);
      haze.addColorStop(0, color + '72');
      haze.addColorStop(1, color + '00');
      ctx.fillStyle = haze;
      ctx.fillRect(x - 91, -91, 182, 182);
      const {spawnInterval} = getTowerTierConfig(towers[i], 1);
      const spawnTimer = t === 0 ? spawnInterval * .67 : t % spawnInterval;
      scene.towers.push({id: i, x, y: 0, owner, garrison, archetype: towers[i], spawnInterval, spawnTimer});
      for (let j = 0; j < garrison; j++) {
        const a = Math.PI * 2 * j / garrison + t * .52 + i;
        const radius = 61 + Math.sin(j * 3.4 + t) * 4;
        scene.troops.push({id: 32 * i + j, owner, alive: true, state: 'orbit',
          x: x + Math.cos(a) * radius, y: Math.sin(a) * radius});
      }
    });
    view._drawLayer5Towers(ctx, scene, null, 0);
    view._drawLayer6TroopsAndBeams(ctx, scene);
    ctx.restore();
  };
  if (twoRows) {
    const split = h - 162 * small - 24;
    row(enlarged, split * .52);
    ctx.font = 'bold 10px system-ui';
    ctx.fillStyle = renderer.theme === 'light' ? '#374151' : '#dbe5f5';
    ctx.textAlign = 'center';
    ctx.fillText('MATCH SIZE', w / 2, split + 8);
    row(small, split + 16 + 81 * small);
  } else row(enlarged, h / 2);
}

// The paper review shares the studio canvas and the existing, playable setup.
function paperReview(screen, hero, renderer, params) {
  const styles = {geo: 'Geometric', cut: 'Cut paper', max: 'Maximal'};
  const timers = {original: 'Original', dash: 'Dashes', tape: 'Tape', sweep: 'Sweep'};
  const buttons = (key, choices) => Object.entries(choices).map(([id, label]) =>
    `<button type="button" data-${key}="${id}">${label}</button>`).join('');
  hero.innerHTML = `
    <h1 id="game-title">PRIMAL COLOR</h1>
    <div class="review-tabs" role="group" aria-label="Compare">
      ${buttons('view', {menu: 'Menu', ticker: 'Ticker'})}
    </div>
    <div class="review-options">
      <div data-row="menu" role="group" aria-label="Menu style">${buttons('style', styles)}</div>
      <div data-row="ticker" role="group" aria-label="Spawn ticker">${buttons('ticker', timers)}</div>
    </div>
    <canvas aria-hidden="true"></canvas>`;
  const state = {
    view: params.get('view') === 'ticker' ? 'ticker' : 'menu',
    style: Object.hasOwn(styles, params.get('style')) ? params.get('style') : 'cut',
    ticker: Object.hasOwn(timers, params.get('ticker')) ? params.get('ticker') : 'tape',
  };
  renderer.studyArt = { tower: 'print', troops: 'dots', ticker: state.ticker };
  function apply() {
    screen.dataset.paper = state.style;
    renderer.studyArt.ticker = state.ticker;
    for (const row of hero.querySelectorAll('[data-row]')) row.hidden = row.dataset.row !== state.view;
    for (const button of hero.querySelectorAll('button')) {
      const active = Object.keys(state).some(key => button.dataset[key] === state[key]);
      button.setAttribute('aria-pressed', String(active));
    }
  }
  hero.addEventListener('click', event => {
    const choice = event.target.closest('button');
    if (!choice) return;
    const url = new URL(location.href);
    for (const key of Object.keys(state)) {
      if (choice.dataset[key]) state[key] = choice.dataset[key];
      url.searchParams.set(key, state[key]);
    }
    apply();
    history.replaceState(history.state, '', url);
  });
  apply();
  return () => state.view === 'ticker';
}

function originalReview(hero, renderer, params, setTitle) {
  hero.innerHTML = `
    <h1 id="game-title">PRIMAL COLOR</h1>
    <div class="review-tabs" role="group" aria-label="Preview">
      <button data-view="title">Title</button><button data-view="pieces">Pieces</button>
    </div>
    <canvas aria-hidden="true"></canvas>
    <div class="review-options">
      <div data-row="title" role="group" aria-label="Lettering">
        <button data-title="print">Outline</button><button data-title="brush">Brush</button>
        <button data-title="cut">Cut paper</button>
      </div>
      <div data-row="pieces">
        <label>Tower <select aria-label="Tower style">
          <option value="original">Original</option><option value="offset">Offset</option>
          <option value="tilt">Tilt</option><option value="print">Pattern</option>
        </select></label>
        <label>Troops <select aria-label="Troop shapes">
          <option value="dots">Dots</option><option value="team">Team</option>
          <option value="mixed">Mixed</option>
        </select></label>
      </div>
    </div>`;
  const [tower, troops] = hero.querySelectorAll('select');
  let view = params.get('view') === 'pieces' ? 'pieces' : 'title';
  let title = marks.includes(params.get('title')) ? params.get('title') : 'print';
  tower.value = params.get('tower') || 'offset';
  troops.value = params.get('troops') || 'dots';
  if (!tower.value) tower.value = 'offset';
  if (!troops.value) troops.value = 'dots';
  const art = renderer.studyArt = {order: orders[crypto.getRandomValues(new Uint8Array(1))[0] % 6]};
  const sync = () => {
    setTitle(title);
    art.tower = tower.value;
    art.troops = troops.value;
    for (const row of hero.querySelectorAll('[data-row]')) row.hidden = row.dataset.row !== view;
    for (const button of hero.querySelectorAll('button')) {
      const on = button.dataset.view === view || button.dataset.title === title;
      button.setAttribute('aria-pressed', String(on));
    }
  };
  const update = () => {
    sync();
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({view, title, tower: art.tower, troops: art.troops})) {
      url.searchParams.set(key, value);
    }
    history.replaceState(history.state, '', url);
  };
  hero.addEventListener('click', e => {
    if (e.target.dataset.view) view = e.target.dataset.view;
    else if (e.target.dataset.title) title = e.target.dataset.title;
    else return;
    update();
  });
  hero.addEventListener('change', update);
  sync();
  return () => view === 'pieces';
}

export function createStudio(screen, renderer, params) {
  const hero = screen.querySelector('.title-hero');
  hero.classList.add('art-review');
  let title = 'cut';
  let showPieces = () => false;
  const focused = params.get('menu') === 'collage';
  if (focused || params.get('menu') === 'kit') {
    createKit(screen, hero, renderer, params, mark => { title = mark; });
  } else if (params.get('menu') === 'paper') {
    showPieces = paperReview(screen, hero, renderer, params);
  } else {
    showPieces = originalReview(hero, renderer, params, mark => { title = mark; });
  }
  const canvas = hero.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const images = {};
  const spacing = focused && !['solid', 'pattern'].includes(title);
  const first = params.get('layout') === 'original' ? '' : 'twist-';
  const variants = spacing ? [first+'solid', first+'pattern', 'tuck-solid', 'tuck-pattern', 'lift-solid', 'lift-pattern']
    : focused ? ['solid', 'pattern'] : marks;
  for (const mark of variants) {
    const image = new Image();
    image.src = new URL('../../assets/brand/study-' + mark + '.svg', import.meta.url).href;
    images[mark] = image;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const review = focused && params.get('orbit') === 'review' ? orbitReview(hero, reduced) : null;
  return () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const {dpr, backgroundStyle, theme, time} = renderer;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    const t = reduced.matches ? 0 : time;
    if (showPieces()) {
      drawPieces(ctx, renderer, w, h, t);
      return;
    }
    const quiet = backgroundStyle === 'minimal' || backgroundStyle === 'blank';
    const family = title === 'original' ? '' : title + '-';
    const image = images[spacing ? family + (quiet ? 'solid' : 'pattern') : title];
    const span = Math.min(w * .97, h * 3.7, 1080);
    const height = Math.min(h, span * .77);
    const width = Math.min(span * .841, height * 1.49);
    const wordmark = (span = width) => {
      if (!image.naturalWidth) return;
      ctx.globalAlpha = 1;
      ctx.drawImage(image, -span / 2, -span * .234375, span, span * .46875);
    };
    ctx.translate(w / 2, h / 2);
    const vivid = backgroundStyle === 'vibrant';
    const orbitTime = review ? review(time, vivid, quiet) : t;
    if (quiet) wordmark();
    else {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const paper = theme === 'light';
      const colors = paper ? ['#df1b3d','#cf8900','#136be2'] : ['#ff3347','#ffd91a','#1a8cff'];
      drawOrbit(ctx, span, height, Math.min(span * .033, height * .066, 27),
        colors, orbitTime, vivid, paper, wordmark, width);
    }
  };
}

// Optional art review transport. Use the existing render clock so holding
// or slowing the orbit never affects the backdrop, match timer or simulation.
function orbitReview(hero, reduced) {
  const controls = hero.querySelector('.kit-choices');
  controls.setAttribute('aria-label', 'Orbit playback');
  controls.classList.add('orbit-playback');
  controls.innerHTML = `
    <button type="button" value="1" aria-label="Normal speed">1×</button>
    <button type="button" value="0.25" aria-label="Quarter speed">¼×</button>
    <input type="range" aria-label="Orbit position" min="0" max="360" step="0.5" value="0">`;
  const buttons = controls.querySelectorAll('button');
  const dial = controls.querySelector('input');
  let speed = 0, lastTime, elapsed = 0, lap = 0, period = 0;
  function setSpeed(next) {
    speed = next;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(Number(button.value) === speed));
    }
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const choice = Number(button.value);
      setSpeed(choice === speed ? 0 : choice);
    });
  }
  dial.addEventListener('pointerdown', () => setSpeed(0));
  dial.addEventListener('input', () => {
    setSpeed(0);
    elapsed = period * (lap + dial.valueAsNumber / 360);
  });
  setSpeed(reduced.matches ? 0 : 1);
  reduced.addEventListener('change', () => { if (reduced.matches) setSpeed(0); });
  return (time, vivid, quiet) => {
    if (controls.hidden !== quiet) controls.hidden = quiet;
    const nextPeriod = 2 * Math.PI / orbitRate(vivid);
    if (!period) { dial.value = 72; elapsed = nextPeriod * .20; } // just before blue rounds the right edge
    else if (period !== nextPeriod) elapsed *= nextPeriod / period;
    period = nextPeriod;
    if (lastTime !== undefined && !quiet && speed) elapsed += (time - lastTime) * speed;
    lastTime = time;
    if (speed) {
      lap = Math.floor(elapsed / period);
      dial.value = (elapsed / period - lap) * 360;
    }
    return elapsed;
  };
}
