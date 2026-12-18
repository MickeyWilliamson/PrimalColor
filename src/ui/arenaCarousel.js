import { CHAPTERS, MAPS, getMapsByChapter, adaptMapForMode, generateRandomMap } from '../sim/maps.js';
import { isArenaUnlocked } from '../sim/progress.js';

const lock = '<span class="map-lock" aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19"><path d="M6 10V7a6 6 0 0 1 12 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="3" y="9" width="18" height="14" rx="2" fill="currentColor"/><path d="M12 14v4" stroke="white" stroke-width="3"/></svg></span>';

function rating(stars) {
    const starPath = 'M8 1.2l2.1 4.26 4.7.68-3.4 3.31.8 4.68L8 11.92l-4.2 2.21.8-4.68-3.4-3.31 4.7-.68L8 1.2z';
    return [1, 2, 3]
      .map(
        (n) =>
          `<span class="arena-star${n <= stars ? ' lit' : ''}"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="${starPath}"/></svg></span>`
      )
      .join('');
}

// One scroll rail. Random arenas are chapter side activities, never prerequisites.
export function renderCarousel(rail, state, progress, preview, savedStats, choose, hint) {
  const cards = document.createDocumentFragment();
  for (const chapter of CHAPTERS) {
    const maps = getMapsByChapter(chapter.id);
    const random = generateRandomMap(state.randomSeed, state.matchMode, chapter.id);
    for (const raw of [...maps, random]) {
      const shuffle = raw === random;
      const id = shuffle ? chapter.randomMapId : raw.id;
      const name = shuffle ? chapter.randomName : raw.name;
      const idx = MAPS.indexOf(shuffle ? maps[0] : raw);
      const locked = !isArenaUnlocked(progress, id, state.devUnlockChapters);
      const goal = locked ? 'Beat '+MAPS[idx-1].name+' to unlock' : '';
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'arena-card';
      card.classList.toggle('arena-card-random', shuffle);
      card.classList.toggle('is-locked', locked);
      card.classList.toggle('active', id === state.mapId);
      card.dataset.mapId = id;
      card.dataset.chapter = chapter.numeral;
      card.setAttribute('role','radio');
      card.setAttribute('aria-checked',String(id === state.mapId));
      const saved = savedStats(id);
      const stars = saved.stars;
      const footer = shuffle
        ? '<span class="arena-tag">↻ '+state.randomSeed+'</span>'
        : stars ? '<span class="arena-stars">'+rating(stars)+'</span><span class="arena-tag">'+saved.time+'</span>' : '';
      const detail = locked ? 'Locked. '+goal : shuffle ? 'Random seed '+state.randomSeed : stars+' stars '+saved.time;
      card.setAttribute('aria-label',name+', chapter '+chapter.numeral+'. '+detail);
      if (locked) card.title = goal;
      const order = shuffle ? '↻' : String(idx+1).padStart(2,'0');
      card.innerHTML = preview(shuffle ? raw : adaptMapForMode(raw,state.matchMode)) +
        '<span class="map-index" aria-hidden="true">'+chapter.numeral+' · '+order+'</span>'+
        (locked ? lock : '')+'<span class="arena-card-name">'+name+'</span>'+
        '<span class="arena-card-foot">'+(locked ? 'Locked' : footer)+'</span>';
      card.onclick = () => locked ? hint(goal) : choose(id,chapter.id,shuffle);
      cards.append(card);
    }
  }
  rail.replaceChildren(cards);
  rail.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'center'});
}
