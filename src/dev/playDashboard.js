import {enabled,records,status,setRecording,clearLog,cloud,share,stopSharing} from './playLog.js';
import {loadLabStyle} from './workshop.js';
import {MAPS,CHAPTERS} from '../sim/maps.js';
import {kinds} from './matchStats.js';

const names=new Map([...MAPS.map(m=>[m.id,m.name]),...CHAPTERS.map(c=>[c.randomMapId,c.randomName]),['builder','Builder']]);
const rules={open:'Unlimited',rallies:'Cap rallies',strict:'Cap both',reserve:'Reserve'};
const label=id=>names.get(id)||rules[id]||id;
const quantity=(n,single,plural=single+'s')=>n+' '+(n===1?single:plural);
const duration=s=>Math.floor(s/60)+'∶'+String(Math.floor(s%60)).padStart(2,'0');
const rate=(n,d)=>d?Math.round(n/d*100)+'%':'—';
const shareOfTime=(n,d)=>n>0&&n<d/100?'<1%':rate(n,d);
const node=(tag,text,cls='')=>{
  const el=document.createElement(tag); el.textContent=text; el.className=cls; return el;
};
function territory(match){
  const chart=node('figure','','territory');
  chart.append(node('figcaption','Tower control  ·  You / strongest rival'));
  const strip=node('div','','samples');
  const max=Math.max(1, ...match.history.map(([,a,b])=>Math.max(a,b)));
  // Keep both endpoints even on a narrow phone. JSON retains every sample.
  const step=Math.max(1,Math.ceil((match.history.length-1)/63));
  for(const [sec,own,other] of match.history.filter((_,i)=>i%step===0||i===match.history.length-1)){
    const pair=node('span','');
    pair.title=duration(sec)+' · '+own+' vs '+other;
    for(const value of [own,other]){
      const bar=node('i','');
      bar.style.height=rate(value,max);
      pair.append(bar);
    }
    strip.append(pair);
  }
  const [end,own,rival]=match.history.at(-1);
  chart.append(strip,node('small','Blue = you · Pink = rival · '+own+' vs '+rival+' at '+duration(end)));
  return chart;
}
function insights(results){
  const stats=results.filter(m=>m.source!=='online');
  const box=node('section','','log-insights');
  if(!stats.length)return box;
  const sum=(group,k)=>group.reduce((n,m)=>n+m.stats[k],0);
  const openings=stats.filter(m=>m.stats.firstAttack>=0);
  const pairs=stats.filter(m=>m.stats.firstPair>=0&&m.stats.firstPair<=60);
  const wins=group=>group.filter(m=>m.outcome==='victory').length;
  const resultsFor=group=>group.length?'Won '+wins(group)+' of '+group.length:'No examples yet';
  const comebacks=stats.filter(m=>m.stats.worstDeficit>=2);
  box.append(node('strong','Solo patterns · '+stats.length+' finished'),
    node('p','First attack '+(openings.length?duration(sum(openings,'firstAttack')/openings.length)+' avg':'—')+
      ' · Peak stack '+Math.max(...stats.map(m=>m.stats.peak))+
      ' · Over cap '+shareOfTime(sum(stats,'overCapSeconds'),sum(stats,'ownedSeconds'))+' of tower time'),
    node('p','Two Prisms by 60s · '+resultsFor(pairs)),
    node('p','Trailed by 2+ towers · '+resultsFor(comebacks)));
  return box;
}
function comparison(done){
  const box=node('details','','transfer-comparison');
  const groups=new Map();
  for(const m of done){
    if(m.source!=='workshop')continue;
    // The rule and preset name may change independently of the actual tower numbers.
    const key=JSON.stringify([m.map,m.mode,m.difficulty,m.layout,m.build,m.tuning]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(m);
  }
  if(!groups.size)return document.createDocumentFragment();
  box.append(node('summary','Compare transfer rules'));
  const select=node('select','');
  select.setAttribute('aria-label','Workshop comparison group');
  const rows=node('div','','rule-rows');
  const sets=[...groups.values()];
  sets.forEach(([m],i)=>{
    select.add(new Option((i+1)+' · '+label(m.map)+' · '+m.difficulty+' · '+m.mode+' · '+m.layout+' · v'+m.build,i));
  });
  function render(){
    const set=sets[select.selectedIndex], m=set[0];
    const caps=[3,30,57,84].map(i=>m.tuning[i]);
    rows.replaceChildren(node('p','Tier I · Forge '+caps[0]+' · Prism '+caps[1]+' · Bastion '+caps[2]+' · Mortar '+caps[3]+
      ' · Laser minimum '+m.tuning[0]));
    for(const [rule,title] of Object.entries(rules)){
      const matches=set.filter(x=>x.rule===rule);
      if(!matches.length)continue;
      const mean=fn=>matches.reduce((n,x)=>n+fn(x),0)/matches.length;
      const card=node('section','','rule-card');
      const wins=matches.filter(x=>x.outcome==='victory').length;
      card.append(node('strong',title+' · Won '+wins+' of '+matches.length),
        node('div',duration(mean(x=>x.seconds))+' avg · Peak '+Math.round(mean(x=>x.stats.peak))+' avg'));
      if(matches.every(x=>x.stats.manualLimited!=null)){
        card.append(node('div','Limited per game · Manual '+mean(x=>x.stats.manualLimited).toFixed(1)+
          ' · Rally '+mean(x=>x.stats.rallyStops).toFixed(1)));
      }
      rows.append(card);
    }
  }
  box.append(node('p','Finished Workshop games with identical tower settings, arena, difficulty, mode, layout and version. Filters apply. Seeds can differ.'));
  if(sets.length>1)box.append(select);
  box.append(rows);
  select.onchange=render;
  render();
  return box;
}

function eventPages(m){
  const trail=node('details','','event-trail');
  trail.append(node('summary','Event timeline · '+m.timeline.length+(m.omitted?' saved · '+m.omitted+' omitted':'')));
  const size=40, last=Math.max(0,Math.ceil(m.timeline.length/size)-1);
  const controls=node('div','','event-controls'), list=node('div','','event-lines');
  const prev=node('button','Earlier'), next=node('button','Later'), position=node('span','');
  position.setAttribute('aria-live','polite');
  let page=last;
  const split=m.omitted && m.build!=='3.48'?m.timeline.length/2:-1;
  function render(){
    list.replaceChildren();
    position.textContent=(page+1)+' / '+(last+1);
    prev.disabled=!page;
    next.disabled=page===last;
    const end=m.timeline.length-(last-page)*size;
    const start=Math.max(0,end-size);
    m.timeline.slice(start,end).forEach(([sec,verb,id,to,n],i)=>{
      if(start+i===split) list.append(node('strong',m.omitted+' events omitted here'));
      const action=({'auto':'rally send','auto-limit':'rally held','limit':'manual held'})[verb]||verb;
      const msg=verb==='zone'?['Solar Surge','Verdant Ward','Void Vortex'][n]||'Zone':action+(id>=0?' #'+(id+1):'')+(to>=0?' → #'+(to+1):'')+(n?' × '+n:'');
      list.append(node('div',duration(sec)+'  '+msg));
    });
  }
  prev.onclick=()=>{page--;render();};
  next.onclick=()=>{page++;render();};
  controls.append(prev,position,next);
  if(last)trail.append(controls);
  if(m.omitted)trail.append(node('p',m.omitted+(split<0?' later':' middle')+' events omitted. Totals cover the full match.'));
  trail.append(list);
  trail.ontoggle=()=>{if(trail.open&&!list.childElementCount)render();};
  return trail;
}

function rerun(record,launch){
  const {match:m,seed,settings}=record;
  const panel=node('section','','repeat-trial');
  const choice=node('select','');
  choice.setAttribute('aria-label','Replay transfer rule');
  for(const [id,name] of Object.entries(rules))choice.add(new Option(name,id));
  choice.value=m.rule;
  const play=node('button','Play same seed','lab-go');
  const note=node('p',enabled()?'A fresh game with the same start and tower stats. No saved wins.':'Recording is off. This test will not be logged.');
  note.setAttribute('role','status');
  play.onclick=()=>{
    const profile=structuredClone(settings);
    profile.reinforcements=choice.value;
    profile.limitTransfers=choice.value==='strict';
    if(choice.value!==m.rule)profile.name='Custom';
    if(!launch(m,seed,profile))note.textContent='Unlock this arena or enable Unlock All Arenas first.';
  };
  panel.append(node('strong','Replay seed '+seed),note,choice,play);
  return panel;
}

export function openDashboard(onReplay){
  loadLabStyle();
  const dlg=document.createElement('dialog');
  dlg.className='balance-lab play-log';
  dlg.setAttribute('aria-label','Playtest log');
  dlg.innerHTML=`
    <header><h2>Playtest log</h2><button aria-label="Close log">×</button></header>
    <div class="log-choice"><strong>Record my matches</strong><button class="record"></button></div>
    <p>Save up to 150 match reports on this device. Includes tower actions, timing and restarts. Online games store results only. No tutorials or bot simulations.</p>
    <p role="status"></p>
    <details class="connection">
      <summary>Private sync · optional</summary>
      <p>Share new solo, Daily and test reports plus queued uploads with the developer for balancing. Includes starting positions and event times. No names, room codes, seeds or custom map text. Server reports expire after 90 days.</p>
      <p>Sharing lasts for this tab session until reload. Reconnect to retry queued reports. Stopping clears pending uploads. Sent copies remain until expiry.</p>
      <form><input type="password" placeholder="Playtest invite code" aria-label="Playtest invite code" autocomplete="off" maxlength="128"><button class="share">Start sharing</button></form>
      <button class="stop">Stop sharing &amp; cancel queue</button>
      <form class="read"><input type="password" aria-label="Owner access code" placeholder="Owner access code" autocomplete="off" maxlength="128"><button>View cloud</button></form>
      <p class="sync-status" role="status"></p>
    </details>
    <div class="log-choice"><strong class="location"></strong><button class="local">This device</button></div>
    <div class="filters"></div>
    <div class="scores"></div>
    <div class="patterns"></div>
    <section class="arenas"></section>
    <div class="log-choice"><button class="download lab-go">Export filtered JSON</button><button class="clear">Clear local log</button></div>
    <div class="matches"></div>`;
  const $=s=>dlg.querySelector(s);
  let remote=null,visible=[],filters={},busy=false;
  const syncNote=$('.sync-status');
  function detail(m,record){
    const box=document.createDocumentFragment();
    box.append(node('p',new Date(m.at).toLocaleString()+' · '+m.source+' · '+m.difficulty+' · '+m.mode+' · '+m.color+' · '+m.layout+' · v'+m.build));
    box.append(node('p',m.profile+' / '+label(m.rule)+' · Attempt '+m.attempt+' · '+quantity(m.stars,'star')+(m.personalBest?' · Best in log':'')));
    if(m.source==='online')return box;
    if(onReplay && m.source==='workshop' && record?.settings?.tiers && record.seed &&
      names.has(m.map) && m.map!=='builder' && ['victory','defeat'].includes(m.outcome)){
      box.append(rerun(record,(...args)=>{
        if(!onReplay(...args))return false;
        dlg.close();
        return true;
      }));
    }
    const s=m.stats;
    box.append(node('p','First capture '+(s.firstCapture<0?'—':duration(s.firstCapture))+' · First attack '+(s.firstAttack<0?'—':duration(s.firstAttack))+' · Pushes converted '+s.converted+'/'+s.attacksResolved));
    box.append(node('p',[quantity(s.captures,'capture'),quantity(s.losses,'loss','losses'),quantity(s.upgrades,'upgrade'),quantity(s.laserKills,'laser kill'),quantity(s.siphons,'siphon')].join(' · ')));
    box.append(node('p','Peak '+quantity(s.peak,'troop')+' · Over cap '+s.overCapSeconds+' s across towers · '+s.rallyTroops+' by rally · '+s.heldBack+' held back'));
    if(s.manualLimited!=null)box.append(node('p',
      'Manual · '+quantity(s.manualLimited,'limited order')+' ('+s.manualBlocked+' fully blocked) · '+s.manualHeld+' troops held back'),
      node('p','Rallies · '+quantity(s.rallyStops,'limited attempt')+' ('+s.rallyBlocked+' fully blocked) · '+s.rallyHeld+' held back including retries'));
    if(m.history.length>1) box.append(territory(m));
    const more=node('details','');
    more.append(node('summary','Combat & powers'),
      node('p',quantity(s.troops,'troop')+' launched · '+quantity(s.counterattacks,'counterattack')+' · '+quantity(s.recaptures,'recapture')+' · Longest capture gap '+s.longestQuiet+' s'),
      node('p','Peak Prisms '+s.peakPrisms+' · '+s.pairSeconds+' s with a pair · '+quantity(s.shellKills,'shell kill')),
      node('p',quantity(s.rallyOrders,'rally','rallies')+' · '+quantity(s.rallyStops,'limited rally','limited rallies')+' · '+quantity(s.reinforced,'troop')+' sent to allies'),
      node('p',quantity(s.overdrives,'Overdrive')+' · '+s.orangeSeconds+' s in Surge · '+s.greenSeconds+' s in Ward · '+s.purpleSeconds+' s controlling Vortex'));
    box.append(more);
    const table=node('div','','tower-rows');
    table.append(node('strong','Tower / time held / peak troops'));
    for(const t of m.towers.filter(t=>t.owned||t.start===1)){
      table.append(node('span','#'+(t.id+1)+' '+kinds[t.kind]+(t.start===1?' ★':'')+' · '+duration(t.owned)+' · '+t.peak));
    }
    box.append(table);
    box.append(eventPages(m));
    return box;
  }
  function draw(){
    const local=records(),state=status(),list=remote||local.map(r=>r.match);
    const queued=local.filter(r=>r.pending).length;
    $('.record').textContent=enabled()?'ON':'OFF';
    $('.record').setAttribute('aria-pressed',String(enabled()));
    $('.share').disabled=!enabled()||state.sharing||busy;
    $('.stop').hidden=!state.sharing&&!queued;
    $('[role=status]').textContent=state.error||local.length+' local · '+queued+' queued · '+(state.syncing||'Sharing off');
    $('.location').textContent=remote?'Cloud · latest '+remote.length:'This device';
    $('.local').hidden=!remote;
    $('.clear').hidden=!!remote;
    $('.filters').replaceChildren();
    for(const [key,title] of Object.entries({map:'arenas',difficulty:'difficulties',source:'sources',mode:'modes',profile:'profiles',rule:'rules',build:'versions'})){
      const values=[...new Set(list.map(m=>m[key]))];
      if(!values.includes(filters[key])) delete filters[key];
      if(values.length<2)continue;
      const control=document.createElement('select');
      control.setAttribute('aria-label','Filter '+title);
      control.add(new Option('All '+title,''));
      for(const v of values)control.add(new Option(label(v),v));
      control.value=filters[key]||'';
      control.onchange=()=>{filters[key]=control.value;draw();};
      $('.filters').append(control);
    }
    visible=list.filter(m=>Object.entries(filters).every(([k,v])=>!v||m[k]===v));
    const done=visible.filter(m=>['victory','defeat'].includes(m.outcome)),wins=done.filter(m=>m.outcome==='victory');
    const totals=$('.scores');totals.replaceChildren();
    for(const [n,t] of [[done.length,'Finished'],[rate(wins.length,done.length),'Wins'],[done.length?duration(done.reduce((n,m)=>n+m.seconds,0)/done.length):'—','Avg time'],[visible.length-done.length,'Left early']]){
      const stat=node('div','');stat.append(node('b',n),node('small',t));totals.append(stat);
    }
    $('.patterns').replaceChildren(insights(done),comparison(done));
    $('.arenas').replaceChildren();
    for(const map of new Set(done.map(m=>m.map))){
      const group=done.filter(m=>m.map===map),w=group.filter(m=>m.outcome==='victory').length;
      const row=node('div','','log-bar');
      const bar=node('i','');bar.style.width=rate(w,group.length);
      row.append(bar,node('span',label(map)),node('b',w+' / '+group.length));
      $('.arenas').append(row);
    }
    $('.download').disabled=!visible.length;
    $('.matches').replaceChildren();
    if(!visible.length) $('.matches').append(node('p',list.length?'No matches fit these filters.':'No reports yet. Turn on recording, then play a match.'));
    for(const m of visible){
      const row=node('details','');row.append(node('summary',label(m.map)+' · '+m.outcome+' · '+duration(m.seconds)+(m.source==='workshop'?' · '+label(m.rule):'')));
      row.ontoggle=()=>{if(row.open&&row.children.length===1)row.append(detail(m,remote?null:local.find(r=>r.match.id===m.id)));};
      $('.matches').append(row);
    }
  }
  $('.record').setAttribute('aria-label','Record my matches');
  $('.record').onclick=()=>setRecording(!enabled());
  $('.stop').onclick=()=>{stopSharing();syncNote.textContent='Sharing off.';};
  $('.local').onclick=()=>{remote=null;filters={};draw();};
  $('.clear').onclick=()=>{
    if(confirm('Clear local playtest reports and queued uploads? Game progress and uploaded reports stay intact.'))clearLog();
  };
  $('.download').onclick=()=>{
    const ids=new Set(visible.map(m=>m.id));
    const data=remote?visible.map(match=>({match})):records().filter(r=>ids.has(r.match.id));
    const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,reports:data})],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='primal-playtests.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  };
  for(const form of dlg.querySelectorAll('form')) form.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    const input=form.querySelector('input'),token=input.value.trim();
    input.value='';
    if(!token){syncNote.textContent='Enter a code first.';return;}
    busy=true;syncNote.textContent='Connecting…';draw();
    try {
      if(form.classList.contains('read')){
        const data=await cloud(token);
        remote=data.reports; filters={};
        syncNote.textContent='Showing up to 500 most recent reports.';
      } else {
        await share(token);
        syncNote.textContent=status().syncing;
      }
    }catch(err){syncNote.textContent=err.message;}
    finally{busy=false;draw();}
  };
  $('header button').onclick=()=>dlg.close();
  dlg.onkeydown=e=>e.stopPropagation();
  dlg.onclose=()=>{window.removeEventListener('play-log-change',draw);dlg.remove();};
  window.addEventListener('play-log-change',draw);
  document.body.append(dlg);draw();dlg.showModal();
}
