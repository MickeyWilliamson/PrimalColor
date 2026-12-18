// Dev-only harness. Both the worker and live viewer advance the real game
// at its normal fixed timestep. No progress, persistence or match rewards.
import { AIController } from '../sim/ai.js';
import { GameSim } from '../sim/gameSim.js';
import { createSeededRng } from '../sim/maps.js';
import { AI_PERSONALITIES, DIFFICULTY_PRESETS, SIM_CONFIG } from '../config.js';

import { observe } from './balanceMetrics.js';
import { alternate } from './towerProfiles.js';

export const DT = SIM_CONFIG.fixedDt;
const CAP = Math.round(240 / DT);

// Rotate the entire bot, including its personality and random stream.
// Within each group the arena, spawn roll, faction slots and seed stay fixed.
export function schedule({ maps, bots, seeds, seed, mixed, profiles=[null], shift=false }) {
  if (![2,3].includes(bots.length) || bots.some(d=>!Object.hasOwn(DIFFICULTY_PRESETS,d)))
    throw Error('Choose two or three supported difficulties.');
  if (!Number.isInteger(seeds) || seeds<1 || seeds>30 || !maps.length)
    throw Error('Choose arenas and 1–30 seeds.');
  const styles=Object.keys(AI_PERSONALITIES);
  const jobs=[];
  for (let i=0;i<seeds;i++) {
    const roster=bots.map((level,k)=>({
      id:'ABC'[k], level, style:mixed ? styles[(i+k)%styles.length] : 'balanced'
    }));
    for (const original of maps) for (const [arm,tuning] of profiles.entries()) {
      const map = shift && arm===profiles.length-1 ? alternate(original) : original;
      for (let turn=0;turn<roster.length;turn++) {
        jobs.push({map,arm,tuning,seed:seed+'-'+(i+1),turn,
          seats:roster.map((_,s)=>roster[(s+turn)%roster.length])});
      }
    }
  }
  return jobs;
}

export function createMatch(job) {
  const sim=new GameSim({mapDef:job.map,tuning:job.tuning,seed:job.seed,mode:job.seats.length===2?'1v1':'3way',
    slotFactions:['red','yellow','blue'],aiControlsPlayer:true});
  const agents=job.seats.map(({id,level,style},i)=>{
    const faction=sim.activeFactions[i];
    const ai=new AIController(level,{[faction]:style},createSeededRng(job.seed+'-bot-'+id));
    // Match the normal opening stagger for each seat.
    ai.timers[faction]+=i*0.35;
    sim.cpuPersonalities[faction]=style;
    return ai;
  });
  sim.ai={step(game,dt){for(const ai of agents) ai.step(game,dt);}};
  const metrics=observe(sim,job.seats);
  let ticks=0;
  return {
    sim,
    advance(count) {
      while(count-- > 0 && sim.status==='playing' && ticks<CAP) {
        sim.step(DT);
        metrics.sample(sim.drainEvents(),ticks);
        ticks++;
      }
      if(sim.status==='playing' && ticks<CAP) return null;
      const seat=sim.activeFactions.indexOf(sim.winnerFaction);
      return {metrics:metrics.stats,seconds:Math.round(ticks*DT*10)/10,seat,
        winner:sim.status==='playing'?'timeout':job.seats[seat]?.id || 'draw'};
    }
  };
}

export function summarize(rows) {
  const wins={A:0,B:0,C:0,timeout:0,draw:0}, slots=[0,0,0];
  let time=0,decided=0;
  for(const row of rows) {
    wins[row.winner]++;
    if(row.seat>=0) {slots[row.seat]++;time+=row.seconds;decided++;}
  }
  return {wins,slots,mean:decided?Math.round(time/decided):null};
}
