import { paintTower, drawSpawnTicker } from './pieceStudy.js';

// Opt-in art direction comparison. Keep setup, dialogs and the actual match
// wired to their existing handlers. No preview choices go into saved settings.
export function createKit(screen, hero, renderer, params, chooseTitle) {
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./interfaceStudy.css', import.meta.url).href;
  document.head.append(sheet);
  screen.dataset.paper = 'cut';
  renderer.studyArt = { tower: 'print', troops: 'dots', ticker: 'tape' };
  hero.innerHTML = '<h1 id="game-title">PRIMAL COLOR</h1><canvas aria-hidden="true"></canvas>';
  illustrateGuide(renderer);
  if (params.get('menu') === 'collage') {
    collageReview(hero, params, chooseTitle);
    return;
  }
  const options = {stripe:'Stripe', collage:'Collage', comic:'Comic'};
  const groups = [];
  function setStyle(key) {
    document.body.dataset.kit = key;
    for (const group of groups) {
      for (const button of group.children) {
        button.setAttribute('aria-pressed', String(button.dataset.kitChoice === key));
      }
    }
  }
  function addChoices(container) {
    const group = document.createElement('div');
    group.className = 'kit-choices';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Compare interfaces');
    for (const [i, [key, label]] of Object.entries(options).entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = label;
      button.setAttribute('aria-label', label);
      button.dataset.kitChoice = key;
      button.innerHTML = '<b>' + 'ABC'[i] + '</b><span>' + label + '</span>';
      button.addEventListener('click', () => {
        setStyle(key);
        const url = new URL(location.href);
        url.searchParams.set('ui', key);
        history.replaceState(history.state, '', url);
      });
      group.append(button);
    }
    groups.push(group);
    if (container === hero) container.prepend(group);
    else container.querySelector('.icon-close-btn').before(group);
  }
  addChoices(hero);
  for (const header of document.querySelectorAll('#screen-settings .modal-header, #screen-guide .modal-header')) {
    addChoices(header);
  }
  const key = params.get('ui');
  setStyle(Object.hasOwn(options, key) ? key : 'collage');
}

// Focused Collage review. Each comparison is local to its own surface.
function collageReview(hero, params, chooseTitle) {
  document.body.dataset.kit = 'collage';
  document.body.dataset.collage = '';
  const guide = document.getElementById('screen-guide');
  const settings = document.getElementById('screen-settings');

  paperRail(document.getElementById('map-picker'), 'Arenas', true);
  paperRail(guide.querySelector('.guide-scroll'), 'Field Guide');
  paperRail(settings.querySelector('.settings-list'), 'Settings');
  for (const area of [guide.querySelector('.guide-scroll'), settings.querySelector('.settings-list')]) {
    area.tabIndex = 0;
  }

  // Keep earlier comparison links working. The new spacing study responds
  // to the player's existing background preference without storing a new one.
  const layouts = params.get('layout') === 'original'
    ? ['Original', 'Tuck', 'Lift'] : ['Twist', 'Tuck', 'Lift'];
  const logoGroup = ['solid','pattern'].includes(params.get('logo'))
    ? choices('logo', 'Title artwork', ['Solid', 'Pattern'], chooseTitle)
    : choices('layout', 'Letter spacing', layouts, chooseTitle);
  hero.prepend(logoGroup);
  const guideGroup = choices('cards', 'Guide panels', ['Grid', 'Dots'], value => {
    guide.dataset.cards = value;
  });
  guide.querySelector('.icon-close-btn').before(guideGroup);

  function choices(param, name, labels, change) {
    const group = document.createElement('div');
    group.className = 'kit-choices';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', name);
    const apply = selected => {
      for (const button of group.children) {
        button.setAttribute('aria-pressed', String(button.value === selected));
      }
      change(selected);
    };
    for (const label of labels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.value = label.toLowerCase();
      button.addEventListener('click', () => {
        apply(button.value);
        const url = new URL(location.href);
        url.searchParams.set(param, button.value);
        history.replaceState(history.state, '', url);
      });
      group.append(button);
    }
    const selected = [...group.children].find(button => button.value === params.get(param));
    apply((selected || group.firstElementChild).value);
    return group;
  }
}

// Render the field guide examples with the same patterns and tape as the
// playing pieces. Illustrations are static and preserve the original counts.
function illustrateGuide(renderer) {
  const guide = document.getElementById('screen-guide');
  guide.querySelector('#guide-title').textContent = 'FIELD GUIDE';
  const icons = [...guide.querySelectorAll('.guide-section:first-child .v-card-svg')].map(svg => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 156;
    canvas.className = 'v-card-svg';
    canvas.setAttribute('aria-hidden', 'true');
    const count = svg.querySelector('text').textContent;
    svg.replaceWith(canvas);
    return {canvas, count};
  });
  const draw = () => {
    if (guide.classList.contains('hidden')) return;
    const core = getComputedStyle(guide).getPropertyValue('--accent').trim();
    icons.forEach(({canvas, count}, i) => {
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1.48, 0, 0, 1.48, 78, 74);
      ctx.clearRect(-54, -52, 108, 110);
      paintTower(renderer, ctx, ['forge','prism','bastion'][i], 38, {core}, 'print');
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#080f22';
      ctx.fill();
      ctx.fillStyle = '#fffbed';
      ctx.font = 'bold 22px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(count, 0, 1);
      drawSpawnTicker(ctx, 'tape', 38, .67);
    });
  };
  new MutationObserver(draw).observe(guide, {attributes:true, attributeFilter:['class']});
}

// The content still scrolls natively. The paper track is a sibling, so it
// never scrolls out of view or becomes a card in the arena radio group.
function paperRail(area, label, horizontal = false) {
  const rail = document.createElement('div');
  const thumb = document.createElement('span');
  rail.className = horizontal ? 'paper-rail across' : 'paper-rail down';
  rail.hidden = true;
  rail.tabIndex = 0;
  rail.setAttribute('role', 'scrollbar');
  rail.setAttribute('aria-orientation', horizontal ? 'horizontal' : 'vertical');
  rail.setAttribute('aria-label', label);
  area.id ||= area.classList[0] + '-content';
  rail.setAttribute('aria-controls', area.id);
  rail.setAttribute('aria-valuemin', '0');
  rail.append(thumb);
  area.after(rail);

  const position = horizontal ? 'scrollLeft' : 'scrollTop';
  const dimension = horizontal ? 'width' : 'height';
  const coordinate = horizontal ? 'clientX' : 'clientY';
  const origin = horizontal ? 'left' : 'top';
  let visible = 0, max = 0, travel = 0, drag = null;
  function sync() {
    if (rail.hidden) return;
    const offset = Math.max(0, Math.min(max, area[position]));
    rail.setAttribute('aria-valuenow', String(Math.round(offset)));
    thumb.style[origin] = (offset / max * travel) + 'px';
  }
  function measure() {
    visible = horizontal ? area.clientWidth : area.clientHeight;
    const total = horizontal ? area.scrollWidth : area.scrollHeight;
    max = total - visible;
    rail.hidden = !visible || max <= 1;
    if (rail.hidden) return;
    if (!horizontal) {
      rail.style.top = area.offsetTop + 'px';
      rail.style.height = visible + 'px';
    }
    const length = horizontal ? rail.clientWidth : rail.clientHeight;
    const size = Math.min(length * .88, Math.max(26, length * visible / total));
    travel = length - size;
    thumb.style[dimension] = size + 'px';
    rail.setAttribute('aria-valuemax', String(max));
    sync();
  }
  const resize = new ResizeObserver(measure);
  function observeContent() {
    resize.disconnect();
    resize.observe(area);
    for (const item of area.children) resize.observe(item);
  }
  observeContent();
  new MutationObserver(observeContent).observe(area, {childList:true});
  area.addEventListener('scroll', sync, {passive:true});

  function move(event) {
    if (drag?.id !== event.pointerId || !travel) return;
    const pixel = event[coordinate] - rail.getBoundingClientRect()[origin] - drag.grab;
    area[position] = Math.max(0, Math.min(1, pixel / travel)) * max;
    sync();
  }
  rail.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    const box = thumb.getBoundingClientRect();
    const delta = event[coordinate] - box[origin];
    drag = {id:event.pointerId, grab:delta >= 0 && delta <= box[dimension] ? delta : box[dimension] / 2};
    rail.setPointerCapture(event.pointerId);
    area.classList.add('rail-drag');
    move(event);
  });
  rail.addEventListener('pointermove', move);
  rail.addEventListener('lostpointercapture', () => {
    drag = null;
    area.classList.remove('rail-drag');
  });
  rail.addEventListener('keydown', event => {
    const current = area[position];
    const keys = {Home:0, End:max, PageUp:current-visible, PageDown:current+visible,
      [horizontal ? 'ArrowLeft' : 'ArrowUp']:current-48,
      [horizontal ? 'ArrowRight' : 'ArrowDown']:current+48};
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    area[position] = keys[event.key];
  });
  rail.addEventListener('wheel', event => {
    const change = horizontal && event.deltaX ? event.deltaX : event.deltaY;
    if (!change || event.ctrlKey) return;
    event.preventDefault();
    area[position] += change * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? visible : 1);
  }, {passive:false});
}
