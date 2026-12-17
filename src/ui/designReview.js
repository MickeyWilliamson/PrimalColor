import { alignRemixToGrid } from '../sim/remix.js';
import { MAPS } from '../sim/maps.js';
import { BUILDER_LIMITS, normalizeCustomMap, serializeCustomMap, makeCustomMapId } from '../sim/customMaps.js';

const $ = id => document.getElementById(id);
const make = (tag,cls,html) => {
  const el = document.createElement(tag);
  el.className = cls;
  el.innerHTML = html;
  return el;
};
const art = {
  book:'<path d="M3 6q6-3 11 1 5-4 11-1v17q-6-3-11 0-5-3-11 0zM14 7v16M6 10l4 1m-4 3 4 1m8-4 4-1m-4 5 4-1"/>',
  download:'<path d="M14 3v15M7 12l7 7 7-7M4 19v5h20v-5"/>',
  sound:'<path fill="currentColor" d="M3 11v6h5l6 5V6l-6 5z"/><path d="M18 10q4 4 0 8M22 6q8 8 0 16"/>',
  mute:'<path fill="currentColor" d="M3 11v6h5l6 5V6l-6 5z"/><path stroke-width="3.1" d="M18 10l7 8m0-8-7 8"/>',
  settings:'<path d="M3 6h22M3 14h22M3 22h22"/><g fill="#fffbed"><circle cx="9" cy="6" r="3"/><circle cx="19" cy="14" r="3"/><circle cx="11" cy="22" r="3"/></g>',
  select:'<path d="M5 3l18 12-9 1-4 9z" fill="#fffbed"/>',
  forge:'<circle cx="14" cy="14" r="11" fill="#ff5163"/><path stroke-dasharray=".2 4" d="M8 10h13M6 14h16M8 18h13"/>',
  prism:'<path fill="#ffdb23" d="M14 2L26 24H2z"/><path d="M9 13l7-6m-11 14L19 10m-8 14 11-9m-4 9 6-5"/>',
  bastion:'<path fill="#56acff" d="M4 4h20v20H4z"/><path stroke-width="1.5" d="M11 4v20m6-20v20M4 11h20M4 17h20"/>',
  mortar:'<path fill="#fffbed" d="M14 2l12 9-5 14H7L2 11z"/><circle cx="14" cy="15" r="6" fill="#ff5364"/><circle cx="14" cy="15" r="1"/>',
  wall:'<path d="M4 20L20 4l5 5L9 25z" fill="#a2b8d6"/><path d="M10 14l5 5m0-10 5 5"/>',
  erase:'<path d="M3 17L16 4l9 9-11 11h-4z" fill="#ff8996"/><path d="M10 11l9 9M10 24h15"/>'
};
const icon = key => '<svg viewBox="0 0 28 28" stroke="currentColor" fill="none" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+art[key]+'</svg>';

export function mountReview({builder:b,openArenaBuilder,openStartScreen,updateThemeUI}) {
  const params = new URLSearchParams(location.search);
  const root = document.body;
  const screen = $('screen-builder');
  const css = make('link','','');
  css.rel = 'stylesheet';
  css.href = 'studio.css';
  document.head.append(css);
  const review = make('nav','study-strip',
    '<button id="switch-screen">Builder</button><b></b>'+
    ['a','b','c'].map(id=>'<button data-look="'+id+'">'+id.toUpperCase()+'</button>').join('')+
    '<button id="light-switch">Theme</button>');
  review.setAttribute('aria-label','Design preview');
  root.append(review);
  const choices = {menu:['Stickers','Tickets','Ink'],builder:['Cutouts','Workshop','Pocket']};
  const initial = /^[abc]$/.test(params.get('studio')) ? params.get('studio') : 'a';
  const picks = {menu:initial,builder:initial};
  const view = () => b.isOpen ? 'builder' : 'menu';
  function refresh(){
    const key = view(), id = picks[key];
    root.dataset.study = id;
    $('switch-screen').textContent = b.isOpen ? 'Menu' : 'Builder';
    review.querySelector('b').textContent = choices[key][id.charCodeAt(0)-97];
    for (const opt of review.querySelectorAll('[data-look]')) {
      opt.setAttribute('aria-pressed',String(opt.dataset.look===id));
      opt.title = choices[key][opt.dataset.look.charCodeAt(0)-97];
    }
    b.renderer.draft = id;
    b.render();
  }
  review.onclick = e => {
    if (e.target.dataset.look) picks[view()] = e.target.dataset.look;
    if (e.target.id==='switch-screen') b.isOpen ? openStartScreen() : openArenaBuilder();
    if (e.target.id==='light-switch') updateThemeUI(root.dataset.theme==='dark'?'light':'dark');
    refresh();
  };
  new MutationObserver(refresh).observe(screen,{attributes:true,attributeFilter:['class']});

  // Keep the real handlers for Guide, sound and Settings. Give install a
  // sample on browsers without an install prompt so it can always be judged.
  $('btn-title-guide').innerHTML=icon('book');
  $('btn-start-settings').innerHTML=icon('settings');
  const install=$('btn-install-app');
  install.innerHTML=icon('download');
  const sample=make('button','icon-glass-btn sample-install',icon('download'));
  sample.setAttribute('aria-label','Install icon sample');
  sample.title='Install icon preview';
  install.after(sample);
  const caption=make('div','study-notice','Install icon preview • No install prompt is available');
  caption.hidden=true;
  root.append(caption);
  let notice;
  sample.onclick=()=>{
    caption.hidden=false;
    clearTimeout(notice);
    notice=setTimeout(()=>caption.hidden=true,2400);
  };
  for (const id of ['btn-title-mute','btn-mute']) {
    const el=$(id);
    const sync=()=>{
      const muted=el.classList.contains('muted');
      el.innerHTML=icon(muted?'mute':'sound');
      el.setAttribute('aria-pressed',String(muted));
    };
    sync();
    new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['class']});
  }
  setupTable(b);
  if (params.get('view')==='builder') openArenaBuilder();
  refresh();
  new ResizeObserver(()=>b.render()).observe(b.canvasEl);
}

// Keep Pocket's shortcuts in sync with the full Rules panel and undo stack.
// The original buttons remain the single source of truth for each command.
function addPocketRules(screen) {
  const bar=make('section','quick-rules','');
  bar.setAttribute('aria-label','Quick rules');
  const shield=make('div','rule-shield','');
  shield.hidden=true;
  screen.append(shield,bar);
  const rules=[];
  let current=null;

  function close(restore=false) {
    if(!current) return;
    const {menu,trigger}=current;
    current=null;
    menu.hidden=shield.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    if(restore) trigger.focus({preventScroll:true});
  }
  function open(rule) {
    close();
    current=rule;
    rule.trigger.setAttribute('aria-expanded','true');
    rule.menu.hidden=shield.hidden=false;
    const checked=rule.items.find(item=>item.getAttribute('aria-checked')==='true');
    (checked||rule.items[0]).focus({preventScroll:true});
  }
  // Consume the whole tap outside the cards so closing never places a tower.
  shield.onclick=()=>close(true);
  document.addEventListener('focusin',e=>{
    if(current && !bar.contains(e.target)) close();
  });
  bar.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(!current) return;
    if(e.key==='Escape') {
      e.preventDefault();
      close(true);
    } else if(e.key==='Tab') {
      close(true);
    }
  });
  for(const [name,id,attr] of [
    ['Starts','builder-spawn-mode','bspawn'],
    ['Symmetry','builder-symmetry','bsym'],
    ['Mode','builder-play-mode','bmode'],
    ['Difficulty','builder-play-diff','bdiff'],
  ]) {
    const wrap=make('div','rule-choice','');
    const trigger=make('button','rule-trigger','<span>'+name+'</span><b></b>');
    const menu=make('div','rule-menu','<strong aria-hidden="true">'+name+'</strong>');
    menu.hidden=true;
    menu.id='quick-'+attr;
    menu.setAttribute('role','menu');
    menu.setAttribute('aria-label',name);
    trigger.setAttribute('aria-haspopup','menu');
    trigger.setAttribute('aria-controls',menu.id);
    trigger.setAttribute('aria-expanded','false');
    const commands=[...$(id).querySelectorAll('button[data-'+attr+']')];
    const items=commands.map(command=>{
      const item=make('button','rule-option','');
      item.textContent=command.dataset[attr]==='normal'?'Normal':command.textContent.trim();
      item.setAttribute('role','menuitemradio');
      item.tabIndex=-1;
      item.onclick=()=>{
        close(true);
        if(command.getAttribute('aria-pressed')!=='true') command.click();
      };
      menu.append(item);
      return item;
    });
    const rule={trigger,menu,items,commands,attr};
    rules.push(rule);
    trigger.onclick=()=>current===rule ? close(true) : open(rule);
    trigger.onkeydown=e=>{
      if(e.key==='ArrowDown'||e.key==='ArrowUp') {
        e.preventDefault();
        open(rule);
      }
    };
    menu.onkeydown=e=>{
      const i=items.indexOf(e.target), n=items.length;
      const index={ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(Number.isInteger(index)) {
        e.preventDefault();
        items[index].focus();
      }
    };
    wrap.append(trigger,menu);
    bar.append(wrap);
  }
  // Review controls can also change the layout without moving focus on touch.
  document.querySelector('.study-strip').addEventListener('click',()=>close());
  return ()=>{
    for(const {trigger,items,commands,attr} of rules) {
      commands.forEach((command,i)=>{
        const checked=command.getAttribute('aria-pressed')==='true';
        items[i].setAttribute('aria-checked',String(checked));
        if(checked) {
          trigger.lastElementChild.textContent=items[i].textContent;
          trigger.dataset.value=command.dataset[attr];
        }
      });
    }
  };
}

function setupTable(b) {
  const screen=$('screen-builder'), stage=screen.querySelector('.builder-stage');
  const top=make('header','bench-top',
    '<button id="draft-files">Files</button><button id="draft-remix">Remix</button>'+
    '<button id="draft-rules">Rules</button><button id="draft-redo" aria-label="Redo">↷</button>');
  const tray=make('div','pieces','');
  const inspect=make('div','properties','');
  const sheet=make('dialog','draft-sheet','<header><strong></strong><button aria-label="Close panel">×</button></header>');
  screen.append(top,tray,inspect,sheet);
  top.prepend($('builder-name-input'));
  const undo=$('btn-builder-undo');
  undo.textContent='↶';
  undo.setAttribute('aria-label','Undo');
  $('draft-redo').before(undo);
  top.append($('btn-builder-playtest'));
  const folders={};
  for (const key of ['Files','Remix','Rules','Details']) {
    const part=make('section','drawer','');
    folders[key]=part;
    sheet.append(part);
    if (key!=='Details') $('draft-'+key.toLowerCase()).onclick=()=>show(key);
  }
  function show(key){
    for (const [name,el] of Object.entries(folders)) el.hidden=name!==key;
    sheet.querySelector('strong').textContent=key;
    sheet.showModal();
    sheet.scrollTop=0;
  }
  sheet.querySelector('button').onclick=()=>sheet.close();
  sheet.addEventListener('keydown',e=>e.stopPropagation());
  sheet.addEventListener('click',e=>{ if(e.target===sheet) {
    const r=sheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) sheet.close();
  }});
  function group(target,title,...nodes){
    const row=make('div','draft-row','<b>'+title+'</b>');
    row.append(...nodes);
    target.append(row);
  }
  const {Files,Remix,Rules,Details}=folders;
  const action=(title,fn)=>{
    const el=make('button','',title);
    el.onclick=fn;
    return el;
  };
  const original=$('btn-builder-copy');
  original.textContent='Copy JSON';
  $('btn-builder-delete-slot').textContent='Delete saved';
  group(Files,'This browser',$('builder-saved-select'),$('btn-builder-save'),$('btn-builder-new'));
  const input=make('input','','');
  input.type='file';
  input.accept='.json,application/json';
  input.hidden=true;
  const readout=make('p','file-result','');
  readout.setAttribute('role','status');
  const pasted=make('textarea','','');
  pasted.placeholder='Paste arena JSON here';
  pasted.setAttribute('aria-label','Arena JSON');
  group(Files,'Take a copy',original,action('Download JSON',()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([serializeCustomMap(b.map)],{type:'application/json'}));
    link.download=(b.map.name.replace(/[^a-z0-9_-]+/gi,'-')||'arena')+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1500);
  }));
  group(Files,'Import as a new draft',action('Open file',()=>input.click()),input,pasted,action('Load pasted JSON',()=>read(pasted.value)),readout);
  group(Files,'Remove',$('btn-builder-clear'),$('btn-builder-delete-slot'));
  $('builder-saved-select').addEventListener('change',()=>sheet.close());
  for(const id of ['btn-builder-new','btn-builder-save']) $(id).addEventListener('click',()=>sheet.close());
  group(Rules,'Starting positions',$('builder-spawn-mode'));
  group(Rules,'Symmetry',$('builder-symmetry'));
  group(Rules,'Playtest',$('builder-play-mode'),$('builder-play-diff'));
  group(Details,'Change selected piece',$('builder-arch-picker'));
  group(Details,'Garrison',screen.querySelector('.builder-stepper'));
  group(Details,'Start',$('builder-role-fixed'),$('builder-role-pool'),$('builder-role-random'));
  group(Details,'Edit',$('btn-builder-del-tower'),action('Done',()=>sheet.close()));
  function loadDraft(source,name){
    b._pushUndo();
    b.map=normalizeCustomMap({...source,id:makeCustomMapId('copy'),name});
    b.selectedType=null;
    b.selectedIndex=-1;
    b.towerPreview=b.wallPreview=null;
    b._revalidate();
    b._refreshSavedDropdown();
    b._syncUI();
    b.render();
    sheet.close();
  }
  function read(value){
    try {
      if(value.length>65536) throw Error();
      const obj=JSON.parse(value),lim=BUILDER_LIMITS;
      if(obj?.v!==1 || !Array.isArray(obj.towers) || obj.towers.length>lim.maxTowers ||
        !Array.isArray(obj.obstacles) || obj.obstacles.length>lim.maxWalls ||
        !obj.towers.every(t=>Number.isFinite(t?.x)&&Number.isFinite(t?.y)&&['forge','prism','bastion','mortar'].includes(t.archetype)) ||
        !obj.obstacles.every(w=>['ax','ay','bx','by'].every(k=>Number.isFinite(w?.[k])))) throw Error();
      loadDraft(obj,obj.name||'Imported arena');
      pasted.value=readout.textContent='';
    } catch { readout.textContent='Use an arena JSON export (v1, up to 64 KB). Your draft is unchanged.'; }
  }
  input.onchange=async()=>{
    const file=input.files[0];
    if(file) {
      try {read(file.size<=65536 ? await file.text() : '');}
      catch { readout.textContent='Unable to read this file.'; }
    }
    input.value='';
  };
  Remix.append(make('p','','Remix places a copy on the '+BUILDER_LIMITS.gridStep+'-unit grid. Undo returns to your previous draft.'));
  for(const map of MAPS){
    const item=action('',()=>loadDraft(alignRemixToGrid(map),map.name+' remix'));
    item.textContent=map.name;
    item.append(make('small','',({fixed:'Fixed',pool:'Tagged',random:'Random'})[map.spawnMode]));
    Remix.append(item);
  }

  const history=[],redo=$('draft-redo');
  const push=b._pushUndo.bind(b),back=b._undo.bind(b);
  b._pushUndo=()=>{history.length=0;redo.disabled=true;push();};
  b._undo=()=>{
    if(!b.undoStack.length) return;
    history.push(JSON.stringify(b.map));
    back(); b._refreshSavedDropdown();
    redo.disabled=false;
  };
  redo.disabled=true;
  redo.onclick=()=>{
    if(!history.length) return;
    push();
    b.undoStack.push(history.pop());
    back(); b._refreshSavedDropdown();
    redo.disabled=!history.length;
  };
  attachWallHandles(b);
  const tools=['select','forge','prism','bastion','mortar','wall','erase'];
  const pieces=['forge','prism','bastion','mortar'];
  const note=make('span','bench-note','');
  const edit=action('Edit tower',()=>show('Details'));
  $('btn-builder-del-tower').addEventListener('click',()=>sheet.close());
  inspect.append(note,edit,$('btn-builder-del-wall'));
  const choose = key=>{
    b.tool=pieces.includes(key)?'tower':key;
    if(b.tool==='tower') b.placeArchetype=key;
    b.selectedIndex=-1;
    b.selectedType=null;
    b.towerPreview=b.wallPreview=null;
    b._syncUI();
    b.render();
  };
  const active=()=>b.tool==='tower'?b.placeArchetype:b.tool;
  const syncRules=addPocketRules(screen);
  const sync=b._syncUI.bind(b);
  b._syncUI=()=>{
    sync();
    syncRules();
    const sel=b._getSelectedTower();
    const kind=active();
    for(const el of tray.children) el.setAttribute('aria-pressed',String(el.dataset.piece===kind));
    edit.hidden=!sel;
    $('btn-builder-del-wall').hidden=b.selectedType!=='wall';
    note.textContent=sel ? sel.archetype+'  /  '+(sel.slot!=null && b.map.spawnMode==='fixed'?'P'+(sel.slot+1):sel.startTroops+' troops') :
      b.selectedType==='wall'?'Drag either end to resize':
      ({select:'Select a piece or drag a tower',wall:'Drag across the board to draw a wall',erase:'Tap a tower or wall to erase'})[kind] ||
      'Tap to place '+kind+' or drag it from the tray';
    $('draft-rules').title=b.map.spawnMode+' / '+b.symmetry;
  };
  // Tapping a tool arms the brush. Dragging an illustrated piece uses
  // the same placement preview, mirroring and clearance checks as a tap.
  for(const key of tools){
    const label=key==='select'?'Move':key[0].toUpperCase()+key.slice(1);
    const el=action(icon(key)+'<span>'+label+'</span>',()=>choose(key));
    el.dataset.piece=key;
    el.title=label;
    el.setAttribute('aria-label',label);
    tray.append(el);
    if (!pieces.includes(key)) continue;
    let start=null,drag=false;
    const point=e=>b.renderer.screenToWorld(e.clientX,e.clientY);
    el.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      start={x:e.clientX,y:e.clientY,id:e.pointerId}; drag=false;
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove=e=>{
      if(!start||start.id!==e.pointerId)return;
      if(!drag && Math.hypot(e.clientX-start.x,e.clientY-start.y)>7){
        choose(key);drag=true;
      }
      if(drag)b._handleTowerHover(point(e));
    };
    el.onpointerup=e=>{
      if(!start||start.id!==e.pointerId)return;
      start=null;
      if(!drag)return;
      const pos=point(e);
      b.towerPreview=null;
      if(pos.x>=0&&pos.x<=1600&&pos.y>=0&&pos.y<=960)b._handlePlaceTower(pos.x,pos.y);
      b.render();
    };
    el.onpointercancel=()=>{start=null;drag=false;b._handleTowerHover(null);};
    el.onclick=e=>{if(!drag || !e.detail)choose(key);drag=false;};
  }
  $('btn-builder-pool-toggle').addEventListener('click',()=>b.render());
  const showChecks=()=>{
    validation.textContent=[...b.validation.errors,...b.validation.warnings].join(' • ')||'All placement checks passed.';
    show('Rules');
  };
  // Keep the toolbar out of the artboard. Long validation messages expand
  // into the Rules panel instead of getting truncated under a finger.
  const validation=make('p','validation','');
  Rules.prepend(validation);
  const pill=$('builder-status-pill');
  // Let the side rail stack whole counts, even when the phone rotates
  // between renders. Keep error text intact for the placement checks.
  const updateStatus=b._syncStatusOnly.bind(b);
  b._syncStatusOnly=()=>{
    updateStatus();
    if(!b.validation.ok) return;
    const rows=pill.textContent.split(' · ');
    if(rows.length<3) return;
    pill.replaceChildren(...rows.map(text=>{
      const line=document.createElement('span');
      line.textContent=text+' ';
      return line;
    }));
  };
  pill.tabIndex=0;
  pill.title='View placement checks';
  pill.onclick=$('draft-rules').onclick=showChecks;
  pill.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')pill.click();};
  screen.append(top,stage,tray,inspect,sheet);
  b._syncUI();
}

// Use the renderer's inverse transform so an endpoint tracks the pointer
// equally well on a rotated phone. Commit a drag as one undo operation.
function attachWallHandles(b) {
  const canvas=b.canvasEl;
  let handle;
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || b.tool!=='select') return;
    const {x,y}=b.renderer.screenToWorld(e.clientX,e.clientY);
    let best=Math.min(63,Math.max(32,16/b.renderer.scale)),hit=null;
    b.map.obstacles.forEach((wall,i)=>{
      for (const end of ['a','b']) {
        const dist=Math.hypot(wall[end+'x']-x,wall[end+'y']-y);
        if(dist<best) {best=dist;hit={i,end};}
      }
    });
    if(!hit) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
    b._handleSelect('wall',hit.i);
    handle={...hit,id:e.pointerId,x:e.clientX,y:e.clientY,changed:false,
      grab:{x,y},before:{...b.map.obstacles[hit.i]}};
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(handle?.id!==e.pointerId)return;
    e.stopImmediatePropagation();
    if(!handle.changed && Math.hypot(handle.x-e.clientX,handle.y-e.clientY)<4)return;
    const point=b.renderer.screenToWorld(e.clientX,e.clientY);
    const wall=b.map.obstacles[handle.i];
    handle.changed=true;
    const step=b.snapGrid?BUILDER_LIMITS.gridStep:1;
    const margin=BUILDER_LIMITS.wallMargin;
    for(const axis of ['x','y']) {
      const size=axis==='x'?BUILDER_LIMITS.arenaWidth:BUILDER_LIMITS.arenaHeight;
      // Keep the original grab offset, particularly for large touch targets.
      const key=handle.end+axis;
      const target=handle.before[key]+point[axis]-handle.grab[axis];
      wall[key]=Math.max(margin,Math.min(size-margin,Math.round(target/step)*step));
    }
    b._revalidate();
    b._syncStatusOnly();
    b.render();
  },true);
  function finish(e) {
    if(handle?.id!==e.pointerId)return;
    e.stopImmediatePropagation();
    const {i,changed,before}=handle;
    handle=null;
    if(!changed)return;
    const after=b.map.obstacles[i];
    b.map.obstacles[i]=before;
    if(e.type==='pointerup') {
      b._pushUndo();
      b.map.obstacles[i]=after;
    }
    b._revalidate(); b._syncUI(); b.render();
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,finish,true);
}
