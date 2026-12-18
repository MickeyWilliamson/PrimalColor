import { MAPS, CHAPTERS } from '../sim/maps.js';
import { loadCustomMaps, validateCustomMap, buildPlayableCustomMap } from '../sim/customMaps.js';
import { DIFFICULTY_PRESETS } from '../config.js';
import { schedule, summarize } from './balanceEngine.js';
import { selection, preset, alternate } from './towerProfiles.js';
import { loadLabStyle, openWorkshop } from './workshop.js';
import { measures } from './balanceMetrics.js';
import { watchMatch } from './spectator.js';

const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!=null) node.textContent=text;
  if(cls) node.className=cls;
  return node;
};
const button=(label,click)=>{
  const node=el('button',label);
  node.onclick=click;
  return node;
};

export function openLab(onApply) {
  loadLabStyle();
  const dialog=el('dialog',null,'balance-lab');
  dialog.setAttribute('aria-label','Balance Lab');
  dialog.innerHTML=`
    <header><h2>Balance Lab</h2><button aria-label="Close Balance Lab">×</button></header>
    <div class="lab-setup">
      <details><summary></summary><div class="lab-maps"></div></details>
      <div class="lab-controls"></div>
      <div class="lab-pair"><label>Seed <input maxlength="24" value="primal" aria-label="Seed"></label>
        <label>Seeds per arena <input type="number" min="1" max="30" value="3" aria-label="Seeds per arena"></label>
      </div>
      <button class="lab-tune"></button>
      <label class="lab-test-line">Compare against Original<input type="checkbox" class="lab-compare"></label>
      <label class="lab-test-line lab-shift-row">Shift western Prisms · Maze / Solar<input type="checkbox" class="lab-shift"></label>
      <p class="lab-plan"></p>
      <div class="lab-actions"><button>Watch first</button><button class="lab-go">Run batch</button></div>
    </div>
    <section class="lab-report" hidden>
      <div class="lab-actions"><button>Stop</button><button disabled>Export JSON</button></div>
      <progress value="0"></progress>
      <p role="status"></p>
      <div class="lab-stats"></div>
      <div class="lab-breakdown"></div>
      <details><summary>Replay a match</summary><div class="lab-log"></div></details>
    </section>
    <section class="lab-viewer" hidden></section>
    <p class="lab-error" role="alert"></p>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s);
  const setup=$('.lab-setup'),report=$('.lab-report'),viewer=$('.lab-viewer');
  const [watch,run]=setup.querySelectorAll('.lab-actions button');
  const [stop,save]=report.querySelectorAll('.lab-actions button');
  const [seed,count]=setup.querySelectorAll('input');
  let worker=null,stopWatch=null,results=[],jobs=[],config;
  const choices={Mode:2,A:'normal',B:'hard',C:'normal',Personalities:false};
  let maps=[MAPS[0]],label=maps[0].name;
  function show(panel) {
    for(const part of [setup,report,viewer]) part.hidden=panel!==part;
    $('.lab-error').textContent='';
    dialog.scrollTop=0;
  }
  const compare=$('.lab-compare'), shift=$('.lab-shift');
  $('.lab-tune').onclick=()=>openWorkshop(profile=>{onApply?.(profile); update();});
  shift.onchange=compare.onchange=()=>update();
  function options() {
    const profiles=compare.checked?[preset(),selection()]:[selection()];
    return {maps,profiles,shift:shift.checked && !$('.lab-shift-row').hidden,seed:seed.value.trim()||'primal',seeds:count.valueAsNumber,
      bots:[choices.A,choices.B,choices.C].slice(0,choices.Mode),mixed:choices.Personalities};
  }
  function update() {
    $('.lab-shift-row').hidden=!maps.some(m=>alternate(m)!==m);
    const {bots,seeds,profiles}=options();
    $('.lab-tune').textContent='Workshop · '+profiles.at(-1).name;
    watch.textContent=compare.checked?'Watch test':'Watch first';
    $('.lab-c').hidden=bots.length===2;
    run.disabled=watch.disabled=!count.checkValidity()||!Number.isInteger(seeds);
    $('summary').textContent='Arena  /  '+label;
    $('.lab-plan').textContent=run.disabled ? 'Enter 1–30 seeds.' :
      (profiles.length*maps.length*seeds*bots.length)+' matches · Each bot plays every start per seed. 4 min limit per match. No progress saved.';
  }
  function addChoices(name,items) {
    const row=el('div',null,'lab-choice lab-'+name.toLowerCase());
    row.setAttribute('role','group');
    row.setAttribute('aria-label',name);
    row.append(el('strong',name));
    for(const [caption,value] of items) {
      const btn=button(caption,()=>{
        choices[name]=value;
        for(const other of row.querySelectorAll('button')) other.setAttribute('aria-pressed',String(other===btn));
        update();
      });
      btn.setAttribute('aria-pressed',String(choices[name]===value));
      row.append(btn);
    }
    $('.lab-controls').append(row);
  }
  addChoices('Mode',[['Duel',2],['1v1v1',3]]);
  const levels=Object.values(DIFFICULTY_PRESETS).map(d=>[d.label,d.id]);
  for(const id of 'ABC') addChoices(id,levels);
  addChoices('Personalities',[['Balanced',false],['Rotate',true]]);
  const mapList=$('.lab-maps');
  function addMaps(name,list) {
    mapList.append(button(name,()=>{
      label=name;maps=list;$('details').open=false;update();
    }));
  }
  addMaps('All '+MAPS.length+' arenas',MAPS);
  for(const ch of CHAPTERS) {
    const list=MAPS.filter(m=>m.chapter===ch.id);
    addMaps('Chapter '+ch.numeral,list);
    for(const m of list) addMaps(m.name,[m]);
  }
  for(const map of loadCustomMaps()) {
    if(validateCustomMap(map).ok) addMaps('Saved · '+map.name,[buildPlayableCustomMap(map)]);
  }
  count.oninput=update;
  update();

  function cleanup() {
    worker?.terminate();worker=null;
    stopWatch?.();stopWatch=null;
  }
  function back() {
    cleanup();
    show(results.length?report:setup);
  }
  $('header button').onclick=()=>dialog.close();
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.oncancel=e=>{
    if(!viewer.hidden) {e.preventDefault();back();}
  };
  dialog.onclose=()=>{cleanup();dialog.remove();};

  function play(job) {
    show(viewer);
    try { stopWatch=watchMatch(viewer,job,back); }
    catch(error) { back();$('.lab-error').textContent=error.message; }
  }
  watch.onclick=()=>{
    const opt=options();
    play(schedule(opt).find(j=>j.arm===opt.profiles.length-1));
  };

  function paint() {
    const groups=config.profiles.map((_,i)=>results.filter(r=>r.arm===i));
    const current=groups.at(-1);
    const {wins,slots,mean}=summarize(current);
    const ids='ABC'.slice(0,config.bots.length).split('');
    $('progress').value=results.length;
    $('[role=status]').textContent=results.length+' / '+jobs.length+' matches · '+label+
      ' · '+(worker?'Running':results.length===jobs.length?'Complete':'Stopped');
    const stats=$('.lab-stats');
    stats.replaceChildren();
    for(const id of ids) {
      const card=el('div',null,'lab-'+id.toLowerCase());
      card.append(el('strong',id+' · '+DIFFICULTY_PRESETS[config.bots[ids.indexOf(id)]].label),
        el('b',current.length?Math.round(wins[id]*100/current.length)+'%':'—'),el('span',wins[id]+' wins'));
      stats.append(card);
    }
    const panel=$('.lab-breakdown');
    panel.replaceChildren(el('p','Draws '+wins.draw+' · Timeouts '+wins.timeout+' · Mean win '+(mean===null?'—':mean+'s')));
    const testName=config.profiles.at(-1).name+(config.shift?' · Shift':'');
    panel.prepend(el('strong','Test · '+testName));
    if(results.length) {
      const summary=el('table',null,'lab-comparison');
      const add=(tag,label,...values)=>{
        const tr=el('tr');
        for(const v of [label,...values]) tr.append(el(tag,v));
        summary.append(tr);
      };
      add('th','Per group',...groups.map((_,i)=>i===groups.length-1?testName:'Original'));
      const reports=groups.map(g=>({...summarize(g),stats:measures(g)}));
      for(const id of ids) add('td',id+' wins',...reports.map(r=>r.wins[id]));
      add('td','P1 / P2'+(ids.length===3?' / P3':''),...reports.map(r=>r.slots.slice(0,ids.length).join(' / ')));
      add('td','Mean win',...reports.map(r=>r.mean==null?'—':r.mean+'s'));
      add('td','Timeouts',...reports.map(r=>r.wins.timeout));
      for(const key of Object.keys(reports[0].stats)) add('td',key,...reports.map(r=>r.stats[key]));
      panel.append(summary,el('p','First Prism and first pair show wins by the first bot to own one or two Prisms, out of games reaching that milestone. Sender loss and third-party captures use 10s from the first attack on a rival. Cap time counts owned tower-seconds.'));
      if(groups.length===2) panel.append(el('strong','Test arenas'));
      panel.append(el('p','Wins by start   '+ids.map((_,i)=>'P'+(i+1)+' · '+slots[i]).join('   /   ')));
      const table=el('table');
      const row=(tag,values)=>{
        const tr=el('tr');
        for(const value of values) tr.append(el(tag,value));
        table.append(tr);
      };
      row('th',['Arena',...ids,'Draw','Limit']);
      for(const m of maps) {
        const group=current.filter(r=>r.mapId===m.id);
        if(!group.length) continue;
        const w=summarize(group).wins;
        row('td',[m.name,...ids.map(id=>w[id]),w.draw,w.timeout]);
      }
      panel.append(table);
    }
    save.disabled=!results.length;
    stop.textContent=worker?'Stop':'New setup';
    report.querySelector('details').hidden=!!worker || !results.length;
  }

  function finish(message='') {
    worker?.terminate();worker=null;
    paint();
    $('.lab-error').textContent=message;
    const log=$('.lab-log');
    log.replaceChildren();
    let next=0;
    function more() {
      const end=Math.min(results.length,next+20);
      for(;next<end;next++) {
        const i=next,r=results[i];
        log.append(button((config.profiles.length===2?(r.arm?'Test · ':'Original · '):'')+jobs[i].map.name+' · '+r.seed+' · '+r.seats.map(b=>b.id).join('/')+
          ' · '+r.winner+' · '+r.seconds+'s  ▶',()=>play(jobs[i])));
      }
      if(next<results.length) {
        const btn=button('More matches',()=>{btn.remove();more();});
        log.append(btn);
      }
    }
    more();
  }
  stop.onclick=()=>{
    if(worker) finish();
    else {results=[];show(setup);}
  };
  run.onclick=()=>{
    config=options();
    jobs=schedule(config);
    results=[];
    show(report);
    $('progress').max=jobs.length;
    report.querySelector('details').open=false;
    try {
      worker=new Worker(new URL('./balanceWorker.js',import.meta.url),{type:'module'});
      paint();
      worker.onerror=()=>finish('Worker unavailable. Reload to retry.');
      worker.onmessage=({data})=>{
        if(data.error) return finish(data.error);
        for(const result of data.results) {
          const {map,seats,seed,turn,arm}=jobs[results.length];
          results.push({mapId:map.id,seats,seed,turn,arm,...result});
        }
        if(results.length===jobs.length) finish();
        else paint();
      };
      worker.postMessage(config);
    } catch(error) {finish(error.message);}
  };
  save.onclick=()=>{
    const link=el('a');
    const arms=config.profiles.map((profile,i)=>{
      const rows=results.filter(r=>r.arm===i);
      return {name:profile.name,summary:summarize(rows),measures:measures(rows)};
    });
    const file={version:arms.length===1?1:2,limitSeconds:240,config,scheduled:jobs.length,
      ...(config.shift?{testMaps:maps.map(alternate)}:{}),arms,
      summary:arms.length===1?arms[0].summary:undefined,results};
    link.href=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
    link.download='primal-balance.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  };
  dialog.showModal();
}
