// Observe completed steps only. No changes to the match RNG or command queue.
export function observe(sim, seats) {
  const bot = faction => seats[sim.activeFactions.indexOf(faction)]?.id;
  const owners = new Map(sim.towers.map(t=>[t.id,t.owner]));
  const stats = {firstPrism:null, pair:null, beamKills:0, cappedTicks:0, ownedTicks:0,
    peakGarrison:0, overCapTicks:0, heldBack:0, rallyTroops:0, maxQuiet:0, earlyPair:null,
    starts:sim.activeFactions.map(f=>sim.towers.find(t=>t.owner===f)?.id??-1),
    firstAttack:null, siphons:{red:0,yellow:0,blue:0}};
  let lastChange=0;
  const prisms = {};
  function credit(faction) {
    if (!bot(faction)) return;
    prisms[faction] = (prisms[faction] || 0)+1;
    stats.firstPrism ||= bot(faction);
    if (prisms[faction]>=2) {
      stats.pair ||= bot(faction);
      if(sim.elapsed<=60) stats.earlyPair ||= bot(faction);
    }
  }
  for (const t of sim.towers) if(t.archetype==='prism') credit(t.owner);
  function sample(events, tick) {
    for (const t of sim.towers) {
      if (t.owner==='neutral') continue;
      stats.ownedTicks++;
      stats.peakGarrison=Math.max(stats.peakGarrison,t.garrison);
      if(t.garrison>t.softCap) stats.overCapTicks++;
      if (t.garrison>=t.softCap) stats.cappedTicks++;
    }
    stats.maxQuiet=Math.max(stats.maxQuiet,Math.round(sim.elapsed-lastChange));
    for (const e of events) {
      if(e.type==='capture') lastChange=sim.elapsed;
      if(e.type==='capacity') stats.heldBack+=e.held;
      if(e.type==='launch' && e.isRally) stats.rallyTroops+=e.count;
      if (e.type==='beam') stats.beamKills++;
      if (e.type==='zone_siphon') stats.siphons[e.faction]++;
      if (e.type==='launch' && !stats.firstAttack) {
        const defender = bot(owners.get(e.targetId));
        if (defender && defender!==bot(e.faction)) {
          stats.firstAttack = {tick, attacker:bot(e.faction), defender, source:e.sourceId,
            target:e.targetId, lostSource:false, stolen:false};
        }
      }
      if (e.type!=='capture') continue;
      owners.set(e.towerId,e.newOwner);
      if (e.archetype==='prism') {
        if (prisms[e.oldOwner]) prisms[e.oldOwner]--;
        credit(e.newOwner);
      }
      const a = stats.firstAttack;
      if (!a || tick-a.tick>600) continue;
      if (e.towerId===a.source && bot(e.oldOwner)===a.attacker) a.lostSource=true;
      if (e.towerId===a.target && bot(e.newOwner)!==a.attacker && bot(e.newOwner)!==a.defender) a.stolen=true;
    }
  }
  return {stats,sample};
}

export function measures(rows) {
  const games=rows.map(r=>r.metrics);
  const total=key=>games.reduce((n,g)=>n+g[key],0);
  const wins=key=>{
    const eligible=rows.filter(r=>r.metrics[key]);
    return eligible.filter(r=>r.metrics[key]===r.winner).length+' / '+eligible.length;
  };
  const attacks=games.map(g=>g.firstAttack).filter(Boolean);
  const rate=key=>attacks.filter(a=>a[key]).length+' / '+attacks.length;
  return {
    'First Prism wins':wins('firstPrism'), 'First pair wins':wins('pair'),
    'Laser kills':total('beamKills'),
    'First pair by 60s wins':wins('earlyPair'),
    'Largest garrison':games.reduce((n,g)=>Math.max(n,g.peakGarrison),0),
    'Over cap time':(100*total('overCapTicks')/Math.max(1,total('ownedTicks'))).toFixed(2)+'%',
    'Rally troops':total('rallyTroops'), 'Held back':total('heldBack'),
    'Longest quiet (s)':games.reduce((n,g)=>Math.max(n,g.maxQuiet),0),
    'Owned time at cap':(100*total('cappedTicks')/Math.max(1,total('ownedTicks'))).toFixed(1)+'%',
    'Sender lost':rate('lostSource'), 'Third party took target':rate('stolen'),
    'Siphons R / Y / B':['red','yellow','blue'].map(c=>games.reduce((s,g)=>s+g.siphons[c],0)).join(' / ')
  };
}
