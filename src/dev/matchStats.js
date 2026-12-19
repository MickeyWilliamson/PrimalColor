import { policy } from '../sim/reinforcement.js';

// No clock, game RNG, command or event-queue writes. Only the local player's
// perspective. Indices are map-local, never player or room identifiers.
export const BUILD='3.49';
// Once full, preserve the opening and overwrite the oldest event in the back half.
export const eventLimit=4096, historyLimit=720;
const half=eventLimit/2;
export const transferCounters=['manualLimited','manualBlocked','manualHeld','rallyBlocked','rallyHeld'];
export const verbs=['send','supply','capture','lost','upgrade','boost','pair','rally','limit','eliminated','zone','auto','auto-limit'];
export const kinds=['forge','prism','bastion','mortar'];
export const counters=['waves','troops','attacks','captures','recaptures','losses','upgrades','firstMove','firstAttack','firstCapture',
  'firstPrism','firstPair','peakPrisms','pairSeconds','laserKills','shellKills','shots','rallyOrders','rallySeconds','rallyWaves','rallyTroops',
  'reinforced','heldBack','rallyStops','overdrives','siphons','orangeSeconds','greenSeconds','purpleSeconds','ownedSeconds',
  'atCapSeconds','overCapSeconds','peak','maxTowers','worstDeficit','longestQuiet','counterattacks','converted','attacksResolved','clashes','eliminatedAt'];
export const towerKeys=['id','kind','start','owned','peak','above','taken','lost','upgrades','lasers','shells','reinforced','topTier','rally'];
const zeros=keys=>Object.fromEntries(keys.map(k=>[k,0]));
const round=n=>Math.round(n*10)/10;
// Fixed order allows an experiment to be reconstructed without uploading text.
export function tuningVector(p){
  if(!p)return [];
  return [p.beamMinimum,p.speed,p.attack,...kinds.flatMap(k=>p.tiers[k].flatMap(t=>[
    t.softCap,t.spawnInterval,t.shieldInterval,t.upgradeCost??0,t.beamRange??0,t.beamCooldown??0,
    t.mortarRange??0,t.mortarCooldown??0,t.mortarDamage??0
  ]))];
}
export function observeMatch(sim, meta) {
  const me=sim.playerFaction;
  const towers=sim.towers.map(t=>({...zeros(towerKeys),id:t.id,kind:kinds.indexOf(t.archetype),
    start:t.owner===me?1:t.owner==='neutral'?0:2}));
  const byId=new Map(towers.map(t=>[t.id,t]));
  const owners=new Map(sim.towers.map(t=>[t.id,t.owner]));
  const stats=zeros([...counters,...transferCounters]);
  for (const key of ['firstMove','firstAttack','firstCapture','firstPrism','firstPair','eliminatedAt']) stats[key]=-1;
  const timeline=[], history=[], taken=new Set(towers.filter(t=>t.start===1).map(t=>t.id));
  const attacks=new Map(), exposed=new Map();
  let now=0,last=0,lastChange=0,lastPoint=-10,interval=10,omitted=0;
  const event=(verb,id=-1,target=-1,n=0)=>{
    const row=[round(now),verb,id,target,n];
    if (timeline.length<eventLimit) timeline.push(row);
    else timeline[half+(omitted++ % half)]=row;
  };
  const first=k=>{ if(stats[k]<0) stats[k]=round(now); };
  function consume(e) {
    const t=byId.get(e.towerId);
    if (e.type==='launch') {
      const target=owners.get(e.targetId);
      if (e.faction!==me) {
        if (target===me) exposed.set(e.sourceId,now);
        return;
      }
      first('firstMove');
      stats.troops+=e.count;
      stats.waves++;
      if (e.isRally) {stats.rallyWaves++;stats.rallyTroops+=e.count;}
      if (target===me) {
        stats.reinforced+=e.count;
        byId.get(e.targetId).reinforced+=e.count;
      } else if (target && target!=='neutral') {
        first('firstAttack');
        stats.attacks++;
        if (now-(exposed.get(e.targetId)??-100)<=8) stats.counterattacks++;
        // Treat overlapping attacks against the same enemy tower as one push.
        if(!attacks.has(e.targetId)) attacks.set(e.targetId,now);
      }
      event(e.isRally?'auto':target===me?'supply':'send',e.sourceId,e.targetId,e.count);
    } else if(e.type==='capture') {
      stats.longestQuiet=Math.max(stats.longestQuiet,now-lastChange);
      lastChange=now;
      owners.set(e.towerId,e.newOwner);
      if(attacks.delete(e.towerId)) {
        stats.attacksResolved++;
        if(e.newOwner===me) stats.converted++;
      }
      if(e.newOwner===me){
        first('firstCapture');
        stats.captures++; t.taken++;
        if(taken.has(t.id)) stats.recaptures++;
        taken.add(t.id);
        event('capture',t.id);
      } else if(e.oldOwner===me) {
        stats.losses++; t.lost++; event('lost',t.id);
      }
    } else if(e.type==='beam' && e.owner===me) {
      stats.laserKills++; t.lasers++;
    } else if(e.type==='mortar_hit' && e.owner===me) stats.shellKills+=e.killed;
    else if(e.type==='mortar_launch' && e.owner===me) {stats.shots++;t.shells++;}
    else if(e.type==='zone_spawn') event('zone',-1,-1,['orange','green','purple'].indexOf(e.zoneType));
    else if(e.faction===me) {
      if(e.type==='rally_set') {
        if(e.targetId!=null) stats.rallyOrders++;
        event('rally',e.sourceId,e.targetId??-1);
      } else if(e.type==='capacity') {
        stats.heldBack+=e.held;
        if(e.isRally) {
          stats.rallyStops++;
          stats.rallyHeld+=e.held;
          if(!e.sent) stats.rallyBlocked++;
        } else {
          stats.manualLimited++;
          stats.manualHeld+=e.held;
          if(!e.sent) stats.manualBlocked++;
        }
        event(e.isRally?'auto-limit':'limit',e.sourceId,e.targetId,e.held);
      } else if(e.type==='upgrade') {stats.upgrades++; t.upgrades++; event('upgrade',t.id,-1,e.tier);}
      else if(e.type==='overdrive_start') {stats.overdrives++;event('boost');}
      else if(e.type==='zone_siphon') stats.siphons++;
      else if(e.type==='eliminated') {first('eliminatedAt');event('eliminated');}
    }
  }
  function sample(events=[],final=false) {
    now=sim.elapsed;
    for(const [id,time] of attacks) if(now-time>12){attacks.delete(id);stats.attacksResolved++;}
    for(const e of events) consume(e);
    // Sample at 4 Hz plus possession changes. Keep visual frame rate independent.
    if(!final && now-last<0.25 && now>0 && !events.some(e=>e.type==='capture') && sim.status==='playing') return;
    const dt=Math.max(0,now-last);
    last=now;
    let count=0,prisms=0,army=0,green=false;
    const opponents={};
    for(const t of sim.towers) {
      if(t.owner!==me) {
        if(t.owner!=='neutral') opponents[t.owner]=(opponents[t.owner]||0)+1;
        continue;
      }
      count++; army+=t.garrison;
      const x=byId.get(t.id);
      x.owned+=dt;
      x.topTier=Math.max(x.topTier,t.tier);
      x.peak=Math.max(x.peak,t.garrison);
      stats.peak=Math.max(stats.peak,x.peak);
      stats.ownedSeconds+=dt;
      if(t.garrison>=t.softCap) stats.atCapSeconds+=dt;
      if(t.garrison>t.softCap) {stats.overCapSeconds+=dt;x.above+=dt;}
      if(t.rallyTargetId!=null) {stats.rallySeconds+=dt;x.rally+=dt;}
      if(t.archetype==='prism') prisms++;
      for(const z of sim.zones) if(z.type==='green' && (t.x-z.x)**2+(t.y-z.y)**2<=(z.radius+t.radius*.5)**2) green=true;
    }
    if(green) stats.greenSeconds+=dt;
    let purple=false,orange=false;
    for(const z of sim.zones) {
      if(z.type==='purple' && z.dominantFaction===me) purple=true;
      if(z.type==='orange' && sim.troops.some(t=>t.alive && t.owner===me && t.state==='transit' &&
        (t.x-z.x)**2+(t.y-z.y)**2<=z.radius**2)) orange=true;
    }
    if(orange) stats.orangeSeconds+=dt;
    if(purple) stats.purpleSeconds+=dt;
    if(prisms) first('firstPrism');
    if(prisms>=2) {
      if(stats.firstPair<0) event('pair');
      first('firstPair'); stats.pairSeconds+=dt;
    }
    stats.maxTowers=Math.max(stats.maxTowers,count);
    stats.peakPrisms=Math.max(stats.peakPrisms,prisms);
    const leader=Math.max(0,...Object.values(opponents));
    stats.worstDeficit=Math.max(stats.worstDeficit,leader-count);
    if(now-lastPoint>=interval || final || sim.status!=='playing') {
      if(history.at(-1)?.[0]===round(now)) history.pop();
      if(history.length===historyLimit) {
        // Thin uniformly on very long sessions, keeping the original start.
        for(let i=0;i<historyLimit/2;i++) history[i]=history[i*2];
        history.length=historyLimit/2;
        interval*=2;
      }
      history.push([round(now),count,leader,army,prisms]);
      lastPoint=now;
    }
  }
  sample();
  function finish(outcome,stars=0) {
    sample([],true);
    const pivot=half+(omitted % half);
    const events=omitted ? [...timeline.slice(0,half),...timeline.slice(pivot),...timeline.slice(half,pivot)] : timeline;
    stats.longestQuiet=Math.max(stats.longestQuiet,now-lastChange);
    stats.clashes=sim.stats.clashes;
    const clean=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,round(v)]));
    return {...meta,build:BUILD,tuning:tuningVector(sim.tuning),seconds:round(now),outcome,stars,mode:sim.mode,difficulty:sim.difficultyId,
      color:me,layout:sim.layout,profile:sim.tuning?.name||'Original',rule:policy(sim.tuning),
      stats:clean(stats),towers:towers.map(clean),timeline:events,history,omitted};
  }
  return {sample,finish};
}
