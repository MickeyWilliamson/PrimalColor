import { paintTower, drawSpawnTicker } from './towerArt.js';

export function setupPaperUI(renderer) {
  const guide = document.querySelector('#screen-guide .guide-scroll');
  const settings = document.querySelector('#screen-settings .settings-list');
  guide.tabIndex = settings.tabIndex = 0;
  paperRail(document.getElementById('map-picker'), 'Arenas', true);
  paperRail(guide, 'Field Guide');
  paperRail(settings, 'Settings');
  illustrateGuide(renderer);
}

// Render the field guide examples with the same patterns and tape as the
// playing pieces. Illustrations are static and preserve the original counts.
function illustrateGuide(renderer) {
  const guide = document.getElementById('screen-guide');
  const icons = [...guide.querySelectorAll('.guide-section:first-child .v-card-svg')].map(svg => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 156;
    canvas.className = 'v-card-svg';
    canvas.setAttribute('aria-hidden', 'true');
    const count = svg.querySelector('text').textContent;
    svg.replaceWith(canvas);
    return {canvas, count, kind: null};
  });
  const landmarks = [...guide.querySelectorAll('.v-card-landmark-svg')].map(svg => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 156;
    canvas.className = 'v-card-landmark-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const count = svg.querySelector('text')?.textContent || '13';
    const kind = svg.dataset.landmark || 'mortar';
    svg.replaceWith(canvas);
    return {canvas, count, kind};
  });
  const drawIcon = ({canvas, count, kind}, fallbackKind) => {
    const ctx = canvas.getContext('2d');
    const core = getComputedStyle(guide).getPropertyValue('--accent').trim();
    ctx.setTransform(1.48, 0, 0, 1.48, 78, 74);
    ctx.clearRect(-54, -52, 108, 110);
    paintTower(renderer, ctx, kind || fallbackKind, 38, {core});
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#080f22';
    ctx.fill();
    ctx.fillStyle = '#fffbed';
    ctx.font = 'bold 22px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(count, 0, 1);
    drawSpawnTicker(ctx, 38, .67);
  };
  const draw = () => {
    if (guide.classList.contains('hidden')) return;
    icons.forEach((item, i) => drawIcon(item, ['forge','prism','bastion'][i]));
    landmarks.forEach((item) => drawIcon(item, 'mortar'));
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
