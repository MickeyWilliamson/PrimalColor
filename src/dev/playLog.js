import { observeMatch } from './matchStats.js';

const setting='pc.log.opt.v1', prefix='pc.log.row.', maxRows=150;
let current=null, invite='', running=false, again=false, retry, error='', syncing='', controller;
export function enabled() {
  try {return localStorage.getItem(setting)==='yes';} catch {return false;}
}
function changed(){window.dispatchEvent(new Event('play-log-change'));}
function read(key){
  try {return JSON.parse(localStorage.getItem(key));} catch {return null;}
}
export function records(){
  try {
    return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(read)
      .filter(r=>r?.match?.stats).sort((a,b)=>b.match.at-a.match.at);
  } catch {return [];}
}
export function status(){
  return {error,syncing,sharing:!!invite};
}
export function stopSharing(){
  invite='';clearTimeout(retry);controller?.abort();syncing='';
  for(const r of records()) if(r.pending){
    r.pending=false;
    try {localStorage.setItem(prefix+r.match.id,JSON.stringify(r));} catch {}
  }
  changed();
}
export function setRecording(on){
  try {
    localStorage.setItem(setting,on?'yes':'no');
    error='';
    if(!on) {current=null;stopSharing();}
  } catch {error='Storage unavailable. Recording is off.';}
  changed();
}
export function clearLog(){
  current=null;
  stopSharing();
  try {
    for(const key of Object.keys(localStorage)) if(key.startsWith(prefix)) localStorage.removeItem(key);
    error='';
  } catch {error='Could not clear the local log.';}
  changed();
}

export function beginLog(sim,source,map,seed) {
  if(!enabled()) return;
  try {
    const meta={id:crypto.randomUUID(),at:Date.now(),map:source==='builder'?'builder':map,source};
    const online=source==='online';
    // No user-authored map text, room identifiers or opponent profiles.
    current={observer:observeMatch(sim,meta),sim,online,share:!!invite&&!online,
      seed:online||source==='builder'?null:seed,settings:sim.tuning?structuredClone(sim.tuning):null};
  } catch {current=null;error='Recording could not start.';}
}
export function sampleLog(events){
  if(!current || current.online)return;
  try {current.observer.sample(events);} catch {current=null;error='Match recording interrupted.';}
}
export function finishLog(outcome,stars=0){
  const item=current;
  current=null;
  if(!item || !enabled())return;
  try {
    const match=item.observer.finish(outcome,stars);
    // Online guests do not simulate the authoritative event stream.
    if(item.online) {
      match.timeline=[];match.history=[];match.towers=[];match.stats={};match.stars=0;
    }
    const rows=records();
    const same=r=>['map','mode','difficulty','source','profile','rule','build'].every(k=>r.match[k]===match[k]) &&
      JSON.stringify(item.settings)===JSON.stringify(r.settings) &&
      (match.source!=='daily'||item.seed===r.seed);
    const previous=rows.find(same)?.match;
    match.attempt=!previous||previous.outcome==='victory'?1:previous.attempt+1;
    const wins=rows.filter(r=>same(r)&&r.match.outcome==='victory');
    match.personalBest=outcome==='victory'&&wins.every(r=>r.match.seconds>match.seconds);
    const record={match,seed:item.seed,settings:item.settings,pending:item.share&&!!invite};
    // Never delete progress or silently discard queued reports.
    if(rows.length>=maxRows){
      const oldest=rows.reverse().find(r=>!r.pending);
      if(!oldest)throw Error('full');
      localStorage.removeItem(prefix+oldest.match.id);
    }
    localStorage.setItem(prefix+match.id,JSON.stringify(record));
    if(record.pending)void flush();
  } catch {error='Report not saved. Export and clear logs or check storage.';}
  changed();
}

export async function cloud(token,body,cursor=''){
  const response=await fetch('/api/playtests'+cursor,{
    method:body?'POST':'GET',cache:'no-store',redirect:'error',credentials:'omit',
    signal:body?controller?.signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined
  });
  if(!response.ok)throw Error([401,403].includes(response.status)?'Check the access code.':
    [404,503].includes(response.status)?'Cloud storage is not configured here.':
    'Server returned '+response.status+'.');
  const data=await response.json();
  if(!data.ok)throw Error('Sync unavailable.');
  return data;
}
export async function share(token){
  if(!enabled())throw Error('Turn on recording first.');
  await cloud(token,null,'?check=1');
  if(!enabled())return;
  invite=token;
  syncing='Sharing new solo matches in this tab.';
  changed();
  return flush();
}
export async function flush(){
  if(!invite || !enabled())return;
  if(running){again=true;return;}
  running=true;clearTimeout(retry);
  try{
    for(const r of records().reverse()){
      if(!invite || !enabled())break;
      if(!r.pending)continue;
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),15000);
      try {await cloud(invite,r.match);} finally {clearTimeout(timeout);}
      if(!invite)break;
      const key=prefix+r.match.id, row=read(key);
      if(row?.pending) localStorage.setItem(key,JSON.stringify({...row,pending:false,shared:true}));
    }
    syncing=invite?'Sharing new solo matches in this tab.':'';
  } catch {
    if(invite) {syncing='Queued offline or upload failed. Retrying in one minute.';retry=setTimeout(flush,60000);}
  } finally {
    running=false;changed();
    if(again){again=false;void flush();}
  }
}
window.addEventListener('online',flush);
window.addEventListener('storage',e=>{
  if((e.key===setting||e.key===null)&&!enabled()){current=null;stopSharing();}
});
