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

  // Hidden native scrollbars still need keyboard access to both reading areas.
  for (const area of [guide.querySelector('.guide-scroll'), settings.querySelector('.settings-list')]) {
    area.tabIndex = 0;
  }

  const logoGroup = choices('logo', 'Title artwork', ['Solid', 'Pattern'], chooseTitle);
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
